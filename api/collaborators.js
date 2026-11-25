import { createClient } from "@supabase/supabase-js";
export default async function handler(req,res) {
 if(req.method!=="POST") return res.status(405).json({error:"Método não permitido."});
 const url=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL;
 const anon=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY;
 const service=process.env.SUPABASE_SECRET_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY;
 const missing=[!url&&"SUPABASE_URL",!anon&&"SUPABASE_ANON_KEY",!service&&"SUPABASE_SECRET_KEY"].filter(Boolean);
 if(missing.length) return res.status(500).json({error:"Variáveis ausentes na função: "+missing.join(", ")+". Confira o ambiente Production da Vercel."});
 const token=(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
 const auth=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:authData,error:authErr}=await auth.auth.getUser(token);
 if(authErr||!authData.user) return res.status(401).json({error:"Sessão inválida."});
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:actor}=await admin.from("store_members").select("owner_id,role").eq("user_id",authData.user.id).single();
 if(!actor||!["owner","admin"].includes(actor.role)) return res.status(403).json({error:"Você não tem permissão para adicionar usuários."});
 const name=String(req.body?.name||"").trim(),email=String(req.body?.email||"").trim().toLowerCase(),password=String(req.body?.password||"");
 const requestedRole=String(req.body?.role||"collaborator");
 if(!name||!email||password.length<8) return res.status(400).json({error:"Informe nome, e-mail e senha com pelo menos 8 caracteres."});
 if(!["admin","collaborator"].includes(requestedRole)) return res.status(400).json({error:"Nível de acesso inválido."});
 if(requestedRole==="admin"&&actor.role!=="owner") return res.status(403).json({error:"Somente o administrador principal pode criar administradores."});
 const {data:created,error}=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{full_name:name}});
 if(error) return res.status(400).json({error:error.message});
 const {error:memberErr}=await admin.from("store_members").insert({user_id:created.user.id,owner_id:actor.owner_id,role:requestedRole,display_name:name});
 if(memberErr){await admin.auth.admin.deleteUser(created.user.id);return res.status(500).json({error:"Não foi possível vincular a conta à loja: "+memberErr.message});}
 return res.status(201).json({ok:true});
}
