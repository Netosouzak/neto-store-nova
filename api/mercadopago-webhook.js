import { createClient } from "@supabase/supabase-js";
export default async function handler(req,res){
 if(req.method!=="POST")return res.status(405).send("Method not allowed");
 const eventId=req.body?.data?.id||req.query?.["data.id"]||req.body?.id||req.query?.id,token=process.env.MERCADOPAGO_ACCESS_TOKEN,url=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL,service=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!token||!url||!service)return res.status(500).send("Server configuration missing");if(!eventId)return res.status(200).send("ignored");
 try{const response=await fetch("https://api.mercadopago.com/v1/orders/"+encodeURIComponent(String(eventId)),{headers:{Authorization:"Bearer "+token}});if(!response.ok)return res.status(200).send("event not ready");const mpOrder=await response.json();if(mpOrder.type!=="online"||mpOrder.status!=="processed"||!mpOrder.external_reference)return res.status(200).send("not paid");
 const db=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});const {data:local,error}=await db.from("web_orders").select("id,total,mp_order_id,status,sale_id,coupon_id,coupon_code,discount_amount").eq("id",mpOrder.external_reference).maybeSingle();if(error||!local||local.mp_order_id!==mpOrder.id)return res.status(200).send("unknown order");if(Math.abs(Number(mpOrder.total_amount)-Number(local.total))>.01)return res.status(200).send("amount mismatch");if(!(local.status==="paid"&&local.sale_id)){
  const {data:saleId,error:rpcError}=await db.rpc("finalize_web_order",{p_order_id:local.id,p_mp_order_id:mpOrder.id});
  if(rpcError){console.error("finalize_web_order",rpcError);return res.status(200).send("paid; fulfillment requires review");}
  if(local.coupon_id && saleId){
   const {error:saleCouponError}=await db.from("sales").update({total:Number(local.total),coupon_id:local.coupon_id,coupon_code:local.coupon_code,discount_amount:Number(local.discount_amount||0)}).eq("id",saleId);
   if(saleCouponError) console.error("save online sale coupon",saleCouponError);
  }
  const {error:redeemError}=await db.rpc("redeem_web_order_coupon",{p_order_id:local.id});
  if(redeemError) console.error("redeem_web_order_coupon",redeemError);
 }return res.status(200).send("ok");}catch(err){console.error("Mercado Pago webhook",err);return res.status(500).send("webhook error");}
}