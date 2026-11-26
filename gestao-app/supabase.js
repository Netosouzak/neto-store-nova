import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
// The storefront already uses this Supabase publishable key. It is public by design.
// Do not use a service-role or sb_secret key in browser code.
const storefrontPublishableKey = "sb_publishable_PSaTvPk0-ctXxinOGcMKDQ_m-SfaWr9";
const configuredKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const anonKey = configuredKey && !configuredKey.startsWith("sb_secret_") ? configuredKey : storefrontPublishableKey;

export const isConfigured = Boolean(url && anonKey && !url.includes("SEU-PROJETO"));
export const supabase = isConfigured ? createClient(url, anonKey) : null;
