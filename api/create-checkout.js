import { createClient } from "@supabase/supabase-js";

export default async function handler(req, res) {
  if (req.method !== "POST")
    return res.status(405).json({ error: "Método não permitido." });

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const mpToken = process.env.MERCADOPAGO_ACCESS_TOKEN;

  if (!url || !service || !mpToken)
    return res.status(500).json({ error: "Configuração do pagamento pendente na Vercel." });

  const { name, phone, email, items } = req.body || {};
  const analyticsVisitorId = String(req.body?.analytics_visitor_id || "").slice(0,100) || null;
  const analyticsSessionId = String(req.body?.analytics_session_id || "").slice(0,100) || null;
  const couponCode = String(req.body?.coupon_code || "").trim().toUpperCase().replace(/\s/g, "");
  if (couponCode.length > 30) return res.status(400).json({ error: "Código de cupom inválido." });
  const n = String(name || "").trim();
  const p = String(phone || "").trim();
  const e = String(email || "").trim().toLowerCase();

  if (n.length < 2 || p.length < 8 || !e.includes("@") ||
      !Array.isArray(items) || !items.length || items.length > 30)
    return res.status(400).json({ error: "Informe nome, WhatsApp, e-mail e itens válidos." });

  const db = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const ownerId = "62aaeb91-84a0-4933-bb5b-b20302888e07";

  const ids = [...new Set(items.map(x => String(x?.id || "")))];
  if (ids.length !== items.length || ids.some(x => !x))
    return res.status(400).json({ error: "Itens inválidos." });

  // Valida diretamente na tabela products, evitando depender da view storefront_products.
  const { data: products, error: pe } = await db
    .from("products")
    .select("id,name,price,stock,user_id")
    .in("id", ids)
    .eq("user_id", ownerId);

  if (pe) {
    console.error("checkout product lookup", pe);
    return res.status(500).json({ error: "Falha Supabase: " + (pe.message || "erro desconhecido") + (pe.code ? " [" + pe.code + "]" : "") });
  }
  if (!products || products.length !== ids.length)
    return res.status(400).json({ error: "Não foi possível confirmar os produtos do carrinho." });

  const lines = [];
  for (const x of items) {
    const product = products.find(y => String(y.id) === String(x.id));
    if (!product) return res.status(400).json({ error: "Produto não encontrado no catálogo." });

    const q = Number(x.quantity);
    if (!Number.isInteger(q) || q < 1 || q > 20)
      return res.status(400).json({ error: "Quantidade inválida." });

    if (Number(product.stock) < q)
      return res.status(409).json({ error: "Estoque insuficiente: " + product.name });

    const price = Number(product.price);
    if (!Number.isFinite(price) || price <= 0)
      return res.status(400).json({ error: "Preço inválido para: " + product.name });

    lines.push({ product_id: product.id, product_name: product.name, quantity: q, unit_price: price });
  }

  const subtotalCents = lines.reduce((s, x) => s + x.quantity * Math.round(x.unit_price * 100), 0);
  let coupon = null;
  let discountCents = 0;
  if (couponCode) {
    const { data, error: couponError } = await db.from("discount_coupons")
      .select("id,code,discount_type,value,min_purchase,starts_at,ends_at,max_uses,used_count,active")
      .eq("owner_id", ownerId).eq("code", couponCode).maybeSingle();
    if (couponError) {
      console.error("[checkout] coupon lookup", couponError);
      return res.status(500).json({ error: "Não foi possível validar o cupom agora." });
    }
    if (!data || !data.active) return res.status(400).json({ error: "Cupom inválido ou desativado." });
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    if (data.starts_at && today < data.starts_at) return res.status(400).json({ error: "Este cupom ainda não está válido." });
    if (data.ends_at && today > data.ends_at) return res.status(400).json({ error: "Este cupom está vencido." });
    if (data.max_uses != null && Number(data.used_count || 0) >= Number(data.max_uses)) return res.status(400).json({ error: "Este cupom atingiu o limite de utilizações." });
    if (subtotalCents < Math.round(Number(data.min_purchase || 0) * 100)) return res.status(400).json({ error: "Seu pedido não atingiu o valor mínimo deste cupom." });
    const rawDiscount = data.discount_type === "percent" ? Math.round(subtotalCents * Number(data.value) / 100) : Math.round(Number(data.value) * 100);
    discountCents = Math.min(subtotalCents, Math.max(0, rawDiscount));
    coupon = data;
  }
  const totalCents = Math.max(0, subtotalCents - discountCents);
  const total = totalCents / 100;
  if (!Number.isFinite(total) || total <= 0)
    return res.status(400).json({ error: "Total inválido." });

  const { data: order, error: ie } = await db.from("web_orders").insert({
    owner_id: ownerId, customer_name: n, customer_phone: p,
    customer_email: e, total, status: "pending_payment",
    analytics_visitor_id: analyticsVisitorId, analytics_session_id: analyticsSessionId,
    coupon_id: coupon?.id || null, coupon_code: coupon?.code || null, discount_amount: discountCents / 100
  }).select("id").single();

  if (ie || !order) {
    console.error("checkout order insert", ie);
    return res.status(500).json({ error: "Não foi possível registrar o pedido." });
  }

  const { error: itemError } = await db.from("web_order_items")
    .insert(lines.map(x => ({ ...x, order_id: order.id })));

  if (itemError) {
    console.error("checkout order items insert", itemError);
    await db.from("web_orders").delete().eq("id", order.id);
    return res.status(500).json({ error: "Falha ao salvar itens do pedido." });
  }

  const site = "https://netostore.com.br";
  const body = {
    type: "online",
    processing_mode: "manual",
    total_amount: total.toFixed(2),
    external_reference: order.id,
    payer: { email: e },
    items: coupon ? [{ title: "Pedido Neto Store · cupom " + coupon.code, quantity: 1, unit_price: total.toFixed(2) }] : lines.map(x => ({ title: x.product_name, quantity: x.quantity, unit_price: x.unit_price.toFixed(2) })),
    config: { online: {
      success_url: site + "/pagamento-confirmado.html?pedido=" + encodeURIComponent(order.id),
      failure_url: site + "/?pagamento=erro",
      pending_url: site + "/?pagamento=pendente",
      auto_return: "approved"
    }}
  };

  try {
    const response = await fetch("https://api.mercadopago.com/v1/orders", {
      method: "POST",
      headers: { Authorization: "Bearer " + mpToken, "Content-Type": "application/json", "X-Idempotency-Key": order.id },
      body: JSON.stringify(body)
    });
    const result = await response.json();

    if (!response.ok || !result.checkout_url)
      throw new Error(result.message || result.error || "Mercado Pago não retornou checkout.");

    const { error: updateError } = await db.from("web_orders").update({ mp_order_id: result.id }).eq("id", order.id);
    if (updateError) throw updateError;

    return res.status(200).json({ checkout_url: result.checkout_url, order_id: order.id, subtotal: subtotalCents / 100, discount: discountCents / 100, total, coupon_code: coupon?.code || null });
  } catch (err) {
    console.error("checkout Mercado Pago", err);
    await db.from("web_order_items").delete().eq("order_id", order.id);
    await db.from("web_orders").delete().eq("id", order.id);
    return res.status(502).json({ error: "Não foi possível gerar o pagamento. " + (err.message || "Erro desconhecido") });
  }
}
