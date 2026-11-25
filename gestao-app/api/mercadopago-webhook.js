import { createClient } from "@supabase/supabase-js";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[char]));

async function sendOrderConfirmation(db, orderId, requestId) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) {
    console.info("[mp-webhook] confirmation email not configured; keeping pending", { requestId, orderId });
    return;
  }

  const { data: claimed, error: claimError } = await db.from("web_orders")
    .update({ confirmation_email_status:"sending" })
    .eq("id", orderId).eq("confirmation_email_status", "pending")
    .select("id,customer_name,customer_email,total")
    .maybeSingle();
  if (claimError) {
    console.error("[mp-webhook] could not claim confirmation email", { requestId, orderId, error:claimError.message });
    return;
  }
  if (!claimed) return;

  try {
    const { data: items, error: itemsError } = await db.from("web_order_items")
      .select("product_name,quantity,unit_price")
      .eq("order_id", orderId);
    if (itemsError) throw itemsError;

    const itemLines = (items || []).map(item =>
      `• ${item.quantity}x ${item.product_name} — R$ ${Number(item.quantity * item.unit_price).toFixed(2).replace(".", ",")}`
    );
    const itemHtml = (items || []).map(item =>
      `<li>${escapeHtml(item.quantity)}x ${escapeHtml(item.product_name)} — R$ ${Number(item.quantity * item.unit_price).toFixed(2).replace(".", ",")}</li>`
    ).join("");
    const customer = escapeHtml(claimed.customer_name);
    const total = Number(claimed.total).toFixed(2).replace(".", ",");
    const textBody = [
      `Olá, ${claimed.customer_name}!`,
      "",
      "Seu pagamento foi aprovado e seu pedido na Neto Store está confirmado.",
      "",
      "Resumo do pedido:",
      ...itemLines,
      "",
      `Total pago: R$ ${total}`,
      "",
      "Nossa equipe entrará em contato pelo WhatsApp para combinar a entrega e, se necessário, o valor do frete.",
      "",
      "Obrigado por comprar na Neto Store!"
    ].join("\n");

    const response = await fetch("https://api.resend.com/emails", {
      method:"POST",
      headers:{ Authorization:`Bearer ${apiKey}`, "Content-Type":"application/json" },
      body:JSON.stringify({
        from,
        to:[claimed.customer_email],
        subject:"Compra confirmada! Seu pedido foi recebido — Neto Store",
        text:textBody,
        html:`<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#222"><h2>Compra confirmada!</h2><p>Olá, ${customer}!</p><p>Seu pagamento foi aprovado e seu pedido na <strong>Neto Store</strong> está confirmado.</p><h3>Resumo do pedido</h3><ul>${itemHtml}</ul><p><strong>Total pago: R$ ${total}</strong></p><p>Nossa equipe entrará em contato pelo WhatsApp para combinar a entrega e, se necessário, o valor do frete.</p><p>Obrigado por comprar na Neto Store!</p></div>`
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.message || result.error || `Resend HTTP ${response.status}`);

    await db.from("web_orders")
      .update({ confirmation_email_status:"sent", confirmation_email_sent_at:new Date().toISOString() })
      .eq("id", orderId).eq("confirmation_email_status", "sending");
    console.info("[mp-webhook] confirmation email sent", { requestId, orderId });
  } catch (error) {
    await db.from("web_orders")
      .update({ confirmation_email_status:"pending" })
      .eq("id", orderId).eq("confirmation_email_status", "sending");
    console.error("[mp-webhook] confirmation email failed", {
      requestId, orderId, message:error?.message
    });
  }
}

export default async function handler(req, res) {
  const requestId = req.headers["x-vercel-id"] || "unknown";
  const eventType = req.body?.type || req.query?.type || req.body?.topic || req.query?.topic || "unknown";
  const eventAction = req.body?.action || req.query?.action || "unknown";
  const eventId = req.body?.data?.id || req.query?.["data.id"] || req.body?.id || req.query?.id;

  console.info("[mp-webhook] received", {
    requestId, method:req.method, eventType, eventAction,
    hasEventId:Boolean(eventId),
    bodyKeys:req.body && typeof req.body === "object" ? Object.keys(req.body) : [],
    queryKeys:req.query && typeof req.query === "object" ? Object.keys(req.query) : []
  });

  if (req.method !== "POST") return res.status(405).send("Method not allowed");

  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!token || !url || !service) {
    console.error("[mp-webhook] missing server configuration", {
      hasToken:Boolean(token), hasSupabaseUrl:Boolean(url), hasServiceRole:Boolean(service)
    });
    return res.status(500).send("Server configuration missing");
  }
  if (!eventId) {
    console.warn("[mp-webhook] event without id", { requestId, eventType, eventAction });
    return res.status(200).send("ignored: missing event id");
  }

  try {
    const mp = await fetch("https://api.mercadopago.com/v1/orders/" + encodeURIComponent(String(eventId)), {
      headers:{ Authorization:"Bearer " + token }
    });
    if (!mp.ok) {
      const detail = (await mp.text()).slice(0, 1000);
      console.warn("[mp-webhook] Mercado Pago order lookup not ready", {
        requestId, eventId:String(eventId), httpStatus:mp.status, response:detail
      });
      return res.status(200).send("event not ready");
    }

    const order = await mp.json();
    console.info("[mp-webhook] order fetched", {
      requestId, eventId:String(eventId), orderId:order.id,
      type:order.type, status:order.status,
      hasExternalReference:Boolean(order.external_reference), totalAmount:order.total_amount
    });

    if (order.type !== "online" || order.status !== "processed" || !order.external_reference) {
      console.info("[mp-webhook] order not eligible for fulfillment", {
        requestId, orderId:order.id, type:order.type, status:order.status,
        hasExternalReference:Boolean(order.external_reference)
      });
      return res.status(200).send("not paid or unsupported order");
    }

    const db = createClient(url, service, { auth:{ persistSession:false, autoRefreshToken:false } });
    const { data:local, error:lookupError } = await db.from("web_orders")
      .select("id,total,mp_order_id,status,sale_id")
      .eq("id", order.external_reference)
      .maybeSingle();

    if (lookupError || !local || local.mp_order_id !== order.id) {
      console.error("[mp-webhook] local order mismatch", {
        requestId, orderId:order.id, externalReference:order.external_reference,
        lookupError:lookupError?.message || null,
        localOrderFound:Boolean(local),
        localMpOrderMatches:Boolean(local && local.mp_order_id === order.id)
      });
      return res.status(200).send("unknown order");
    }

    if (Math.abs(Number(order.total_amount) - Number(local.total)) > 0.01) {
      console.error("[mp-webhook] amount mismatch", {
        requestId, orderId:order.id, mpAmount:order.total_amount, localAmount:local.total
      });
      return res.status(200).send("amount mismatch");
    }

    let saleId = local.sale_id;
    if (!(local.status === "paid" && local.sale_id)) {
      const { data, error } = await db.rpc("finalize_web_order", {
        p_order_id:local.id, p_mp_order_id:order.id
      });
      if (error) {
        console.error("[mp-webhook] fulfillment RPC failed", {
          requestId, localOrderId:local.id, error:error.message
        });
        return res.status(200).send("paid; fulfillment requires review");
      }
      saleId = data;
      console.info("[mp-webhook] order fulfilled", { requestId, localOrderId:local.id, saleId:saleId || null });
    } else {
      console.info("[mp-webhook] order already fulfilled; checking confirmation email", { requestId, localOrderId:local.id });
    }

    await sendOrderConfirmation(db, local.id, requestId);
    return res.status(200).send("ok");
  } catch (error) {
    console.error("[mp-webhook] unexpected error", {
      requestId, name:error?.name, message:error?.message
    });
    return res.status(500).send("webhook error");
  }
}
