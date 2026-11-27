import { createClient } from "@supabase/supabase-js";
export default async function handler(req,res){
 if(req.method!=="POST") return res.status(405).json({error:"Método não permitido."});
 const url=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL;
 const service=process.env.SUPABASE_SERVICE_ROLE_KEY;
 const mpToken=process.env.MERCADOPAGO_ACCESS_TOKEN;
 if(!url||!service||!mpToken) return res.status(500).json({error:"Configuração de pagamento incompleta."});
 const {name,phone,email,items}=req.body||{};
 const customerName=String(name||"").trim(), customerPhone=String(phone||"").trim(), customerEmail=String(email||"").trim().toLowerCase();
 if(customerName.length<2||customerPhone.length<8||customerEmail.includes(" ")||!customerEmail.includes("@")||customerEmail.lastIndexOf(".")<=customerEmail.indexOf("@")+1||customerEmail.endsWith(".")||!Array.isArray(items)||!items.length||items.length>30)
  return res.status(400).json({error:"Informe nome, telefone, e-mail e produtos válidos."});
 const db=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:owner,error:ownerError}=await db.from("store_members").select("owner_id").eq("role","owner").limit(1).maybeSingle();
 if(ownerError||!owner) return res.status(500).json({error:"Loja não encontrada."});
 const ids=[...new Set(items.map(x=>String(x.id||"")))];
 if(ids.length!==items.length||ids.some(x=>!x)) return res.status(400).json({error:"Itens inválidos."});
 const {data:products,error:productsError}=await db.from("products").select("id,name,price,promo_price,stock,image_url").eq("user_id",owner.owner_id).in("id",ids);
 if(productsError||!products||products.length!==ids.length) return res.status(400).json({error:"Um ou mais produtos não estão disponíveis."});
 const lines=[];
 for(const input of items){
  const product=products.find(p=>p.id===String(input.id));
  const quantity=Number(input.quantity);
  if(!Number.isInteger(quantity)||quantity<1||quantity>20) return res.status(400).json({error:"Quantidade inválida."});
  if(product.stock<quantity) return res.status(409).json({error:"Estoque insuficiente para "+product.name+"."});
  const salePrice=Number(product.promo_price)>0&&Number(product.promo_price)<Number(product.price)?Number(product.promo_price):Number(product.price);
  lines.push({product_id:product.id,product_name:product.name,quantity,unit_price:salePrice});
 }
 const totalCents=lines.reduce((sum,x)=>sum+x.quantity*Math.round(x.unit_price*100),0);
 const total=totalCents/100;
 if(!Number.isFinite(total)||total<=0) return res.status(400).json({error:"Valor do pedido inválido."});
 const {data:order,error:insertError}=await db.from("web_orders").insert({
  owner_id:owner.owner_id,customer_name:customerName,customer_phone:customerPhone,customer_email:customerEmail,total,status:"pending_payment"
 }).select("id").single();
 if(insertError) return res.status(500).json({error:"Não foi possível registrar o pedido."});
 const {error:itemError}=await db.from("web_order_items").insert(lines.map(x=>({...x,order_id:order.id})));
 if(itemError){await db.from("web_orders").delete().eq("id",order.id);return res.status(500).json({error:"Não foi possível registrar os itens."});}
 const rawSite=process.env.PUBLIC_APP_URL||"https://netostore.com.br";
 const site=rawSite.endsWith("/")?rawSite.slice(0,-1):rawSite;
 const returnUrl=site+"/pagamento-confirmado.html?pedido="+encodeURIComponent(order.id);
 const mpBody={
  type:"online",processing_mode:"manual",
  total_amount:total.toFixed(2),external_reference:order.id,
  payer:{email:customerEmail},
  items:lines.map(x=>({title:x.product_name,quantity:x.quantity,unit_price:(Math.round(x.unit_price*100)/100).toFixed(2)})),
  config:{online:{success_url:returnUrl,failure_url:returnUrl+"&retorno=erro",pending_url:returnUrl+"&retorno=pendente",auto_return:"approved"}}
 };
 let mpResponse;
 try{
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),20000);
  let response;
  try {
   response=await fetch("https://api.mercadopago.com/v1/orders",{
    method:"POST",headers:{"Authorization":"Bearer "+mpToken,"Content-Type":"application/json","X-Idempotency-Key":order.id},body:JSON.stringify(mpBody),signal:controller.signal
   });
  } finally { clearTimeout(timeout); }
  mpResponse=await response.json();
  if(!response.ok||!mpResponse.checkout_url){
   const safeCause=Array.isArray(mpResponse?.cause)?mpResponse.cause.map(item=>({
    code:item?.code,
    description:item?.description
   })):undefined;
   const safeErrors=Array.isArray(mpResponse?.errors)?mpResponse.errors.map(item=>({
    code:item?.code,
    message:item?.message,
    description:item?.description,
    field:item?.field,
    property:item?.property,
    details:Array.isArray(item?.details)?item.details.map(detail=>({
     code:detail?.code,
     field:detail?.field,
     description:detail?.description,
     message:detail?.message
    })):undefined
   })):undefined;
   console.error("[mercadopago-checkout] API rejected request",{
    order_id:order.id,
    http_status:response.status,
    mp_error:mpResponse?.error,
    mp_message:mpResponse?.message,
    mp_cause:safeCause,
    mp_errors_json:JSON.stringify(safeErrors||[]),
    mp_response_json:JSON.stringify(mpResponse).slice(0,4000),
    request_id:response.headers.get("x-request-id"),
    checkout_url_present:Boolean(mpResponse?.checkout_url)
   });
   throw new Error(mpResponse.message||mpResponse.error||"Mercado Pago não criou o checkout.");
  }
 }catch(error){
  console.error("[mercadopago-checkout] request failed",{
   order_id:order.id,
   error_name:error?.name,
   error_message:error?.message
  });
  await db.from("web_order_items").delete().eq("order_id",order.id);
  await db.from("web_orders").delete().eq("id",order.id);
  const message=error?.name==="AbortError"?"O Mercado Pago demorou para responder. Tente novamente.":"Não foi possível iniciar o pagamento. "+error.message;
  return res.status(502).json({error:message});
 }
 const {error:updateError}=await db.from("web_orders").update({mp_order_id:mpResponse.id}).eq("id",order.id);
 if(updateError){console.error("[mercadopago-checkout] failed saving MP order id",{order_id:order.id,error:updateError.message});return res.status(500).json({error:"Pagamento criado, mas não conseguimos vincular o pedido. Entre em contato com a loja."});}
 return res.status(200).json({checkout_url:mpResponse.checkout_url,order_id:order.id});
}
