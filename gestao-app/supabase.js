import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
// Reuse the same public Supabase key already used by the storefront.
// Never expose a service-role or secret API key in browser code.
const anonKey = "sb_publishable_PSaTvPk0-ctXxinOGcMKDQ_m-SfaWr9";

export const isConfigured = Boolean(url && anonKey && !url.includes("SEU-PROJETO"));
export const supabase = isConfigured ? createClient(url, anonKey) : null;
