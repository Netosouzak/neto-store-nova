import { createClient } from "@supabase/supabase-js";

// Prefer the values synchronized by the official Supabase ↔ Vercel integration.
// Keep the VITE_* fallback for existing deployments until the integration values are present.
const url = import.meta.env.NEXT_PUBLIC_SUPABASE_URL || import.meta.env.VITE_SUPABASE_URL || import.meta.env.SUPABASE_URL;
const anonKey = import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.SUPABASE_PUBLISHABLE_KEY || import.meta.env.SUPABASE_ANON_KEY;

export const isConfigured = Boolean(url && anonKey && !url.includes("SEU-PROJETO"));
export const supabase = isConfigured ? createClient(url, anonKey) : null;
