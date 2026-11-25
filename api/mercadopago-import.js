import { createClient } from "@supabase/supabase-js";

const REPORTS = ["activities_collection","activities_after_collection","activities_withdraw"];
const COLUMNS = ["date_created","operation_id","external_reference","status","status_detail","operation_type","transaction_amount","net_received_amount","mercadopago_fee","payment_type","counterpart_name"];
const headers = token => ({ Authorization: "Bearer "+token, "Content-Type":"application/json" });

async function mpRequest(path, token, options={}) {
  const response = await fetch("https://api.mercadopago.com"+path,{...options,headers:{...headers(token),...(options.headers||{})}});
  const type=response.headers.get("content-type")||"";
  const body=type.includes("json")?await response.json():await response.text();
  if(!response.ok) throw new Error(body?.message||body?.error||"Mercado Pago retornou erro ("+response.status+").");
  return body;
}

async function ensureConfig(report, token) {
  const path="/v1/reporting/operations/"+report+"/config";
  try { return await mpRequest(path,token); }
  catch(error) {
    const body={
      structure:{
        name:"neto-store-"+report,
        columns:COLUMNS.filter(key=>report!=="activities_withdraw"||!["external_reference","status_detail","mercadopago_fee","payment_type"].includes(key)).map(key=>({key})),
        file_format:{column_separator:",",decimal_separator:".",date_format:"yyyy-MM-dd HH:mm:ss",name:report,prefix:"netostore_"},
        display_timezone:"GMT-03"
      },
      notifiers:[{type:"internal_sftp",data:{},description:"Neto Store Gestão"}]
    };
    return await mpRequest(path,token,{method:"POST",body:JSON.stringify(body)});
  }
}

function parseCsv(text) {
  const rows=[]; let row=[], field="", quoted=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(ch==='"' && quoted && text[i+1]==='"'){field+='"';i++;}
    else if(ch==='"') quoted=!quoted;
    else if(ch===","&&!quoted){row.push(field);field="";}
    else if((ch==="\n"||ch==="\r")&&!quoted){if(ch==="\r"&&text[i+1]==="\n")i++;row.push(field);if(row.some(v=>v.trim()))rows.push(row);row=[];field="";}
    else field+=ch;
  }
  row.push(field);if(row.some(v=>v.trim()))rows.push(row);
  if(rows.length<2)return [];
  const keys=rows[0].map(v=>v.trim().toLowerCase().replace(/^\uFEFF/,""));
  return rows.slice(1).map(values=>Object.fromEntries(keys.map((key,i)=>[key,(values[i]||"").trim()])));
}
function val(row,key) {
  if(row[key]!=null)return row[key];
  const found=Object.keys(row).find(k=>k.toLowerCase().replace(/[^a-z0-9]/g,"")===key.toLowerCase().replace(/[^a-z0-9]/g,""));
  return found?row[found]:"";
}
function number(v) {
  if(v==null||v==="")return 0;
  const s=String(v).replace(/\s/g,"").replace(/\.(?=\d{3}(?:\D|$))/g,"").replace(",",".").replace(/[^0-9.-]/g,"");
  const n=Number(s);return Number.isFinite(n)?n:0;
}
export default async function handler(req,res) {
  if(req.method!=="POST")return res.status(405).json({error:"Método não permitido."});
  const url=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL;
  const anon=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY;
  const service=process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SECRET_KEY;
  const token=process.env.MERCADOPAGO_ACCESS_TOKEN;
  if(!url||!anon||!service||!token)return res.status(500).json({error:"Integração Mercado Pago/Supabase incompleta na Vercel."});
  const bearer=(req.headers.authorization||"").replace(/^Bearer\s+/i,"");
  const auth=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:authData,error:authError}=await auth.auth.getUser(bearer);
  if(authError||!authData.user)return res.status(401).json({error:"Sessão expirada. Entre novamente."});
  const db=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:member}=await db.from("store_members").select("owner_id,role").eq("user_id",authData.user.id).single();
  if(!member)return res.status(403).json({error:"Acesso não autorizado."});
  const action=req.body?.action;
  try {
    if(action==="start") {
      const start=String(req.body.start||""),end=String(req.body.end||"");
      if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||start>end||((Date.parse(end)-Date.parse(start))/86400000)>366)
        return res.status(400).json({error:"Escolha um período válido de até um ano."});
      const results=[];
      for(const report of REPORTS) {
        await ensureConfig(report,token);
        const from=start+"T00:00:00.000-03:00",to=end+"T23:59:59.999-03:00";
        const created=await mpRequest("/v1/reporting/operations/"+report+"/statements",token,{method:"POST",body:JSON.stringify({filters:{creation_date:{range:{gte:from,lte:to}}},file_format:"application/csv"})});
        const record=created.record_id;
        if(!record)throw new Error("Mercado Pago não retornou o identificador do relatório.");
        await db.from("mercadopago_report_jobs").upsert({owner_id:member.owner_id,report_type:report,record_id:record,period_start:start,period_end:end,status:"pending"},{onConflict:"owner_id,report_type,record_id"});
        results.push({report,status:"pending"});
      }
      return res.status(200).json({ok:true,results,message:"Relatórios solicitados. Aguarde a geração e toque em consultar/importar."});
    }
    if(action==="status") {
      const {data:jobs,error:jobsError}=await db.from("mercadopago_report_jobs").select("*").eq("owner_id",member.owner_id).in("status",["pending","available"]).order("created_at",{ascending:false}).limit(12);
      if(jobsError)throw jobsError;
      let imported=0,pending=0;
      for(const job of jobs||[]) {
        const base="/v1/reporting/operations/"+job.report_type+"/statements/"+encodeURIComponent(job.record_id);
        const state=await mpRequest(base,token);
        const status=state.status||state.result||"pending";
        if(status==="pending"){pending++;continue;}
        if(status==="failed"||status==="empty"){
          await db.from("mercadopago_report_jobs").update({status}).eq("id",job.id);continue;
        }
        if(status!=="available"){pending++;continue;}
        const file=await mpRequest(base+"/download?format=csv",token);
        if(typeof file!=="string")throw new Error("O relatório não veio em CSV simples. Tente novamente ou baixe o CSV no Mercado Pago.");
        const rows=parseCsv(file);
        const records=rows.map(row=>{
          const operationId=val(row,"operation_id")||val(row,"external_reference");
          if(!operationId)return null;
          const gross=number(val(row,"transaction_amount"));
          const net=number(val(row,"net_received_amount"));
          const fee=number(val(row,"mercadopago_fee"));
          const date=val(row,"date_created");
          const withdrawal=job.report_type==="activities_withdraw";
          const post=job.report_type==="activities_after_collection";
          return {
            owner_id:member.owner_id,report_type:job.report_type,operation_id:String(operationId),
            movement_date:date?new Date(date).toISOString():null,
            movement_type:withdrawal||post?"saida":"entrada",
            amount:Math.abs(gross),fee_amount:Math.abs(fee),net_amount:Math.abs(net||gross+fee),
            payment_method:val(row,"payment_type")||null,operation_type:val(row,"operation_type")||null,
            status:val(row,"status")||null,counterpart:val(row,"counterpart_name")||null,
            external_reference:val(row,"external_reference")||null,
            category:withdrawal?"Saque/transferência":post?"Estorno/ajuste":"Recebimento Mercado Pago",
            description:[val(row,"operation_type"),val(row,"counterpart_name")].filter(Boolean).join(" · ")||"Movimentação Mercado Pago",
            raw_data:row
          };
        }).filter(Boolean);
        if(records.length) {
          const {error:upsertError}=await db.from("mercadopago_movements").upsert(records,{onConflict:"owner_id,report_type,operation_id",ignoreDuplicates:true});
          if(upsertError)throw upsertError;
          imported+=records.length;
        }
        await db.from("mercadopago_report_jobs").update({status:"completed",completed_at:new Date().toISOString()}).eq("id",job.id);
      }
      const {data:movements,error:movementError}=await db.from("mercadopago_movements").select("*").eq("owner_id",member.owner_id).order("movement_date",{ascending:false}).limit(200);
      if(movementError)throw movementError;
      return res.status(200).json({ok:true,imported,pending,movements:movements||[]});
    }
    return res.status(400).json({error:"Ação inválida."});
  } catch(error) {
    return res.status(502).json({error:error.message||"Falha ao consultar o Mercado Pago."});
  }
}
