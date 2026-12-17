import { createClient } from "@supabase/supabase-js";
export default async function handler(req,res) {
 if(req.method!=="PATCH") return res.status(405).json({error:"Método não permitido."});
 const url=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL;
 const anon=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY;
 const service=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!anon||!service) return res.status(500).json({error:"Configuração do Supabase incompleta na Vercel."});
 const token=(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
 const auth=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:authData,error:authErr}=await auth.auth.getUser(token);
 if(authErr||!authData.user) return res.status(401).json({error:"Sessão inválida."});
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:actor}=await admin.from("store_members").select("owner_id,role").eq("user_id",authData.user.id).single();
 if(!actor||!["owner","admin"].includes(actor.role)) return res.status(403).json({error:"Você não tem permissão para gerenciar a equipe."});
 const userId=String(req.body?.user_id||"").trim(),role=String(req.body?.role||"");
 if(!userId||!["admin","collaborator"].includes(role)) return res.status(400).json({error:"Informe o usuário e um nível de acesso válido."});
 if(userId===authData.user.id) return res.status(400).json({error:"Você não pode alterar seu próprio nível de acesso."});
 const {data:target}=await admin.from("store_members").select("user_id,owner_id,role").eq("user_id",userId).single();
 if(!target||target.owner_id!==actor.owner_id||target.role==="owner") return res.status(404).json({error:"Usuário não encontrado ou protegido."});
 if(actor.role!=="owner"&&(target.role!=="collaborator"||role!=="collaborator")) return res.status(403).json({error:"Administradores só podem gerenciar usuários comuns."});
 const {error}=await admin.from("store_members").update({role}).eq("user_id",userId).eq("owner_id",actor.owner_id);
 if(error) return res.status(500).json({error:"Não foi possível atualizar o acesso: "+error.message});
 return res.status(200).json({ok:true});
}
