import { createClient } from "@supabase/supabase-js";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Método não permitido." });
  const orderId = String(req.query?.order_id || "");
  if (!orderId || orderId.length > 80) return res.status(400).json({ error: "Pedido inválido." });
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !service) return res.status(500).json({ error: "Configuração pendente." });
  const db = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.from("web_orders").select("id,status,customer_name,total").eq("id", orderId).maybeSingle();
  if (error) { console.error("order status", error); return res.status(500).json({ error: "Não foi possível consultar o pedido." }); }
  if (!data) return res.status(404).json({ error: "Pedido não encontrado." });
  return res.status(200).json({ status: data.status, customer_name: data.customer_name, total: data.total });
}
