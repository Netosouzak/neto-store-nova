import { createClient } from "@supabase/supabase-js";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[char]));

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error:"Método não permitido." });

  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  const missing = [];
  if (!token || token === "undefined" || token === "null") missing.push("sessão do usuário");
  if (!url) missing.push("VITE_SUPABASE_URL");
  if (!serviceKey) missing.push("SUPABASE_SECRET_KEY");
  if (missing.length) return res.status(500).json({ error:"Configuração de autenticação indisponível: " + missing.join(", ") + "." });
  if (!resendKey || !from) return res.status(503).json({ error:"O serviço de e-mail ainda não está configurado." });

  try {
    const db = createClient(url, serviceKey, { auth:{ persistSession:false, autoRefreshToken:false } });
    const { data:{ user }, error:authError } = await db.auth.getUser(token);
    if (authError || !user) return res.status(401).json({ error:"Sessão inválida. Saia da gestão e entre novamente." });
    const { data:member, error:memberError } = await db.from("store_members")
      .select("owner_id").eq("user_id", user.id).maybeSingle();
    if (memberError || !member) return res.status(403).json({ error:"Acesso não autorizado." });

    const orderId = req.body?.order_id;
    if (!orderId) return res.status(400).json({ error:"Pedido não informado." });
    const { data:order, error:orderError } = await db.from("web_orders")
      .select("id,owner_id,status,customer_name,customer_email,total,confirmation_email_status")
      .eq("id", orderId).eq("owner_id", member.owner_id).maybeSingle();
    if (orderError || !order) return res.status(404).json({ error:"Pedido não encontrado." });
    if (order.status !== "paid") return res.status(409).json({ error:"Só é possível enviar a confirmação de pedidos pagos." });
    if (!order.customer_email) return res.status(400).json({ error:"Este pedido não possui e-mail do cliente." });

    const previousStatus = order.confirmation_email_status || "pending";
    const { data:claimed, error:claimError } = await db.from("web_orders")
      .update({ confirmation_email_status:"sending" })
      .eq("id", order.id).in("confirmation_email_status", ["pending","sent"])
      .select("id").maybeSingle();
    if (claimError) throw claimError;
    if (!claimed) return res.status(409).json({ error:"Já existe um envio em andamento. Aguarde alguns instantes." });

    try {
      const { data:items, error:itemsError } = await db.from("web_order_items")
        .select("product_name,quantity,unit_price").eq("order_id", order.id);
      if (itemsError) throw itemsError;
      const itemLines = (items || []).map(item => `• ${item.quantity}x ${item.product_name} — R$ ${Number(item.quantity*item.unit_price).toFixed(2).replace(".", ",")}`);
      const itemHtml = (items || []).map(item => `<li>${escapeHtml(item.quantity)}x ${escapeHtml(item.product_name)} — R$ ${Number(item.quantity*item.unit_price).toFixed(2).replace(".", ",")}</li>`).join("");
      const total = Number(order.total).toFixed(2).replace(".", ",");
      const customer = escapeHtml(order.customer_name);
      const response = await fetch("https://api.resend.com/emails", {
        method:"POST",
        headers:{ Authorization:`Bearer ${resendKey}`, "Content-Type":"application/json" },
        body:JSON.stringify({
          from, to:[order.customer_email],
          subject:"Compra confirmada! Seu pedido foi recebido — Neto Store",
          text:[`Olá, ${order.customer_name}!`,"","Seu pagamento foi aprovado e seu pedido na Neto Store está confirmado.","","Resumo do pedido:",...itemLines,"",`Total pago: R$ ${total}`,"","Nossa equipe entrará em contato pelo WhatsApp para combinar a entrega e, se necessário, o valor do frete.","","Obrigado por comprar na Neto Store!"].join("\n"),
          html:`<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#222"><h2>Compra confirmada!</h2><p>Olá, ${customer}!</p><p>Seu pagamento foi aprovado e seu pedido na <strong>Neto Store</strong> está confirmado.</p><h3>Resumo do pedido</h3><ul>${itemHtml}</ul><p><strong>Total pago: R$ ${total}</strong></p><p>Nossa equipe entrará em contato pelo WhatsApp para combinar a entrega e, se necessário, o valor do frete.</p><p>Obrigado por comprar na Neto Store!</p></div>`
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || result.error || `Resend HTTP ${response.status}`);
      await db.from("web_orders").update({ confirmation_email_status:"sent", confirmation_email_sent_at:new Date().toISOString() })
        .eq("id", order.id).eq("confirmation_email_status","sending");
      return res.status(200).json({ ok:true });
    } catch (error) {
      await db.from("web_orders").update({ confirmation_email_status:previousStatus })
        .eq("id", order.id).eq("confirmation_email_status","sending");
      throw error;
    }
  } catch (error) {
    console.error("[resend-order-email] failed", error?.message || error);
    return res.status(500).json({ error:error?.message || "Não foi possível enviar o e-mail." });
  }
}
