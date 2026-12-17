import { createClient } from "@supabase/supabase-js";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Método não permitido." });
  const orderId = String(req.query?.order_id || "");
  if (!orderId || orderId.length > 80) return res.status(400).json({ error: "Pedido inválido." });
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN;
  if (!url || !service || !token) return res.status(500).json({ error: "Configuração pendente." });
  const db = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data:local, error } = await db.from("web_orders").select("id,status,customer_name,total,mp_order_id,sale_id,coupon_id,coupon_code,discount_amount").eq("id", orderId).maybeSingle();
  if (error) { console.error("[order-status] database lookup failed",error.message); return res.status(500).json({ error: "Não foi possível consultar o pedido." }); }
  if (!local) return res.status(404).json({ error: "Pedido não encontrado." });

  // Reconciliation fallback: while pending, verify the actual Mercado Pago Order.
  if (local.status !== "paid" && local.mp_order_id) {
    try {
      const mp = await fetch("https://api.mercadopago.com/v1/orders/" + encodeURIComponent(local.mp_order_id), {
        headers: { Authorization: "Bearer " + token }
      });
      if (mp.ok) {
        const remote = await mp.json();
        const matches = remote?.id === local.mp_order_id && remote?.external_reference === local.id &&
          remote?.type === "online" && Math.abs(Number(remote?.total_amount)-Number(local.total)) <= 0.01;
        if (matches && remote.status === "processed") {
          const { data:saleId, error:finalizeError } = await db.rpc("finalize_web_order", {
            p_order_id:local.id, p_mp_order_id:remote.id
          });
          if (finalizeError) console.error("[order-status] payment verified but fulfillment RPC failed",{orderId:local.id,error:finalizeError.message});
          else {
            if(local.coupon_id && saleId){
              const {error:saleCouponError}=await db.from("sales").update({coupon_id:local.coupon_id,coupon_code:local.coupon_code,discount_amount:Number(local.discount_amount||0)}).eq("id",saleId);
              if(saleCouponError) console.error("[order-status] save online sale coupon",saleCouponError.message);
            }
            const {error:redeemError}=await db.rpc("redeem_web_order_coupon",{p_order_id:local.id});
            if(redeemError) console.error("[order-status] redeem coupon",redeemError.message);
            console.info("[order-status] reconciled processed payment",{orderId:local.id,saleId:saleId||null});
            local.status = "paid";
            local.sale_id = saleId;
          }
        } else if (matches && ["cancelled","canceled","rejected"].includes(String(remote.status||"").toLowerCase())) {
          return res.status(200).json({ status: "not_paid", payment_status: remote.status, customer_name: local.customer_name, total: local.total });
        }
      } else {
        console.warn("[order-status] Mercado Pago reconciliation unavailable",{orderId:local.id,httpStatus:mp.status});
      }
    } catch (e) {
      console.warn("[order-status] reconciliation error",{orderId:local.id,message:e?.message});
    }
  }
  return res.status(200).json({ status: local.status, customer_name: local.customer_name, total: local.total });
}
