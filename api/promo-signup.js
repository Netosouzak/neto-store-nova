import { createClient } from "@supabase/supabase-js";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};

export default async function handler(req, res) {
  Object.entries(headers).forEach(([k,v]) => res.setHeader(k,v));
  if (req.method === "OPTIONS") return res.status(204).end();
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return res.status(500).json({ error: "Configuração do cadastro pendente." });
  const db = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

  if (req.method === "GET") {
    const { data, error } = await db.from("promo_popup_settings").select("active,discount_percent,coupon_code,title").eq("id",1).maybeSingle();
    if (error) { console.error("[promo-popup] settings",error.message); return res.status(500).json({ error: "Não foi possível carregar a promoção." }); }
    return res.status(200).json(data || { active:false });
  }
  if (req.method !== "POST") return res.status(405).json({ error: "Método não permitido." });

  const full_name = String(req.body?.full_name || "").trim().replace(/\s+/g," ");
  const email = String(req.body?.email || "").trim().toLowerCase();
  const phone = String(req.body?.phone || "").trim();
  const marketing_consent = req.body?.marketing_consent === true;
  if (full_name.length < 3 || full_name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || phone.replace(/\D/g,"").length < 8 || phone.length > 30 || !marketing_consent) {
    return res.status(400).json({ error: "Preencha nome, e-mail e telefone e aceite receber ofertas." });
  }
  const { data:settings, error:settingsError } = await db.from("promo_popup_settings").select("active,discount_percent,coupon_code").eq("id",1).maybeSingle();
  if (settingsError || !settings?.active) return res.status(400).json({ error: "A promoção está indisponível no momento." });
  const lead = { full_name, email, phone, coupon_code: settings.coupon_code, discount_percent: settings.discount_percent, marketing_consent };
  const { error } = await db.from("promo_popup_leads").insert(lead);
  if (error?.code === "23505") return res.status(409).json({ error: "Este e-mail já foi cadastrado. Confira se recebeu seu cupom." });
  if (error) { console.error("[promo-popup] lead insert",error.message); return res.status(500).json({ error: "Não foi possível concluir o cadastro." }); }
  return res.status(201).json({ success:true, coupon_code:settings.coupon_code, discount_percent:settings.discount_percent });
}
