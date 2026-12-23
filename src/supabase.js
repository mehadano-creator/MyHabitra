import { createClient } from "@supabase/supabase-js";

// These are public browser credentials. RLS protects database rows; never put
// a service_role or secret key in this file.
const DEFAULT_SUPABASE_URL = "https://zrmjxixfxzjfopanhfje.supabase.co";
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_y_dWTva7vyr4NCwBc2cXPA_ZebznmqO";

const supabaseUrl = (
  import.meta.env.VITE_SUPABASE_URL || DEFAULT_SUPABASE_URL
).trim();
const supabaseKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  DEFAULT_SUPABASE_PUBLISHABLE_KEY
).trim();

function isValidSupabaseUrl(value) {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "https:" || url.protocol === "http:") &&
      Boolean(url.hostname)
    );
  } catch {
    return false;
  }
}

export const supabase =
  isValidSupabaseUrl(supabaseUrl) && supabaseKey
    ? createClient(supabaseUrl, supabaseKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      })
    : null;

if (!supabase) {
  console.error(
    "LocaHome: Supabase is not configured. Check the project URL and publishable key."
  );
}
