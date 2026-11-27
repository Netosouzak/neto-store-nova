import { createClient } from "@supabase/supabase-js";

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[char]));

async function sendOwnerWhatsAppSaleAlert(db, orderId, requestId) {
  const token=process.env.WA_ACCESS_TOKEN, phoneId=process.env.WA_PHONE_NUMBER_ID, to=process.env.WA_ALERT_TO;
  if(!token||!phoneId||!to){console.info("[mp-webhook] owner WhatsApp alert not configured",{requestId,orderId});return;}
  try{
    const {data:order,error}=await db.from("web_orders").select("id,customer_name,customer_phone,total").eq("id",orderId).maybeSingle();
    if(error||!order)throw error||new Error("Order missing");
    const {data:items,error:itemsError}=await db.from("web_order_items").select("product_name,quantity,unit_price").eq("order_id",orderId);
    if(itemsError)throw itemsError;
    const lines=(items||[]).map(i=>i.quantity+"x "+i.product_name+" (R$ "+Number(i.unit_price).toFixed(2).replace(".",",")+")").join("\\n");
    const message="🛒 NOVA VENDA CONFIRMADA — NETO STORE\\nPedido: "+order.id+"\\nCliente: "+order.customer_name+"\\nTelefone: "+order.customer_phone+"\\nItens:\\n"+lines+"\\nTotal: R$ "+Number(order.total).toFixed(2).replace(".",",")+"\\nPagamento confirmado pelo Mercado Pago.";
    const response=await fetch("https://graph.facebook.com/v22.0/"+encodeURIComponent(phoneId)+"/messages",{method:"POST",headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({messaging_product:"whatsapp",to, type:"template",template:{name:process.env.WA_ALERT_TEMPLATE||"neto_store_sale_alert",language:{code:"pt_BR"},components:[{type:"body",parameters:[{type:"text",text:order.id},{type:"text",text:order.customer_name},{type:"text",text:order.customer_phone},{type:"text",text:lines||"—"},{type:"text",text:"R$ "+Number(order.total).toFixed(2).replace(".",",")}] }]}})});
    if(!response.ok)throw new Error("WhatsApp API HTTP "+response.status);
    console.info("[mp-webhook] owner WhatsApp sale alert sent",{requestId,orderId});
  }catch(error){console.error("[mp-webhook] owner WhatsApp sale alert failed",{requestId,orderId,message:error?.message});}
}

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
        html:`<div style="margin:0;background:#050705;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#f4f4f4"><div style="max-width:600px;margin:0 auto;border:1px solid #263526;border-radius:16px;overflow:hidden;background:#0b0e0b"><div style="padding:28px 24px;text-align:center;background:#080b08"><img src="https://netostore.com.br/71D5758F-D8F3-4452-84F8-1A94AF478443.png" alt="Neto Store" style="width:120px;max-width:100%;height:auto;display:block;margin:0 auto 16px"><div style="color:#8cff00;font-size:12px;letter-spacing:3px;font-weight:bold">TECNOLOGIA &amp; ESTILO</div></div><div style="padding:28px 24px"><div style="color:#8cff00;font-size:28px;text-align:center;margin-bottom:12px">✓</div><h1 style="margin:0 0 18px;text-align:center;font-size:25px;color:#fff">Compra confirmada!</h1><p style="font-size:16px;line-height:1.7;color:#d2d2d2">Olá, ${customer}! Seu pagamento foi aprovado e seu pedido na <strong style="color:#8cff00">Neto Store</strong> está confirmado.</p><h2 style="font-size:17px;color:#8cff00;margin:28px 0 12px">RESUMO DO PEDIDO</h2><ul style="padding-left:20px;line-height:1.8;color:#eee">${itemHtml}</ul><div style="margin:24px 0;padding:18px;background:#121812;border:1px solid #263526;border-radius:10px"><div style="color:#aaa;font-size:13px;margin-bottom:6px">TOTAL DO PEDIDO</div><strong style="font-size:22px;color:#8cff00">R$ ${total}</strong></div><p style="font-size:15px;line-height:1.7;color:#ccc">Obrigado por comprar com a gente! Em breve entraremos em contato pelo WhatsApp para combinar os detalhes da entrega e, se necessário, do frete.</p><a href="https://wa.me/5532998249327" style="display:block;margin:28px auto 18px;padding:16px 20px;text-align:center;background:#8cff00;color:#071007;text-decoration:none;font-weight:bold;border-radius:9px">FALAR COM A NETO STORE</a><a href="https://netostore.com.br" style="display:block;text-align:center;color:#8cff00;text-decoration:none;font-weight:bold">VISITAR NOSSA LOJA</a></div><div style="border-top:1px solid #263526;padding:20px;text-align:center;color:#888;font-size:12px;line-height:1.6">Neto Store · Tecnologia &amp; Estilo<br>Obrigado por fazer parte da nossa história.</div></div></div>`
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

    await sendOrderConfirmation(db, local.id, requestId);\n    await sendOwnerWhatsAppSaleAlert(db, local.id, requestId);
    return res.status(200).send("ok");
  } catch (error) {
    console.error("[mp-webhook] unexpected error", {
      requestId, name:error?.name, message:error?.message
    });
    return res.status(500).send("webhook error");
  }
}
