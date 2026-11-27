import { createClient } from "@supabase/supabase-js";
export default async function handler(req,res){
 if(req.method!=="GET") return res.status(405).json({error:"Método não permitido."});
 const url=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL;
 const service=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!service) return res.status(500).json({error:"Configuração do banco indisponível."});
 const db=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:owner,error:ownerError}=await db.from("store_members").select("owner_id").eq("role","owner").limit(1).maybeSingle();
 if(ownerError||!owner) return res.status(500).json({error:"Não foi possível localizar a loja."});
 const {data:products,error}=await db.from("products").select("id,name,sku,price,promo_price,stock,image_url,additional_images").eq("user_id",owner.owner_id).gt("stock",0).order("name");
 if(error) return res.status(500).json({error:"Não foi possível carregar o catálogo."});
 return res.status(200).json({store:"Neto Store",products:products||[]});
}
