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

  // A view é a lista oficial de produtos publicados na vitrine.
  const { data: published, error: catalogError } = await db
    .from("storefront_products")
    .select("id")
    .in("id", ids);

  if (catalogError) {
    console.error("checkout catalog lookup", catalogError);
    return res.status(500).json({ error: "Não foi possível validar o catálogo da loja." });
  }
  if (!published || published.length !== ids.length)
    return res.status(400).json({ error: "Um ou mais produtos não estão mais disponíveis na loja." });

  // Busca preços e estoque reais (não os valores normalizados da view pública).
  const { data: products, error: pe } = await db
    .from("products")
    .select("id,name,price,stock,user_id")
    .in("id", ids)
    .eq("user_id", ownerId);

  if (pe) {
    console.error("checkout product lookup", pe);
    return res.status(500).json({ error: "Falha ao consultar os produtos da loja." });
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

  const totalCents = lines.reduce((s, x) => s + x.quantity * Math.round(x.unit_price * 100), 0);
  const total = totalCents / 100;
  if (!Number.isFinite(total) || total <= 0)
    return res.status(400).json({ error: "Total inválido." });

  const { data: order, error: ie } = await db.from("web_orders").insert({
    owner_id: ownerId, customer_name: n, customer_phone: p,
    customer_email: e, total, status: "pending_payment"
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
    items: lines.map(x => ({ title: x.product_name, quantity: x.quantity, unit_price: x.unit_price.toFixed(2) })),
    config: { online: {
      success_url: site + "/?pagamento=sucesso",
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

    return res.status(200).json({ checkout_url: result.checkout_url, order_id: order.id });
  } catch (err) {
    console.error("checkout Mercado Pago", err);
    await db.from("web_order_items").delete().eq("order_id", order.id);
    await db.from("web_orders").delete().eq("id", order.id);
    return res.status(502).json({ error: "Não foi possível gerar o pagamento. " + (err.message || "Erro desconhecido") });
  }
}
