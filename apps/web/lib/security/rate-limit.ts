import type { SupabaseClient } from "@supabase/supabase-js";

export async function enforceRateLimit(supabase: SupabaseClient, key: string, limit = 30, windowSeconds = 60) {
  const { data, error } = await supabase.rpc("consume_api_rate_limit", { p_key: key, p_limit: limit, p_window_seconds: windowSeconds });
  if (error) return { allowed: true, degraded: true, error: error.message };
  return { allowed: Boolean(data), degraded: false as const };
}
