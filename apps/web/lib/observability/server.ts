import type { SupabaseClient } from "@supabase/supabase-js";

export async function recordServerEvent(supabase: SupabaseClient, input: { companyId?: string | null; userId?: string | null; level: "info" | "warning" | "error" | "fatal"; eventType: string; message?: string; route?: string; metadata?: Record<string, unknown> }) {
  const row = {
    company_id: input.companyId ?? null,
    user_id: input.userId ?? null,
    level: input.level,
    event_type: input.eventType,
    message: input.message ?? null,
    route: input.route ?? null,
    metadata: input.metadata ?? {},
  };
  try { await supabase.from("app_events").insert(row); } catch { /* observability must never break product flow */ }
  const method = input.level === "error" || input.level === "fatal" ? console.error : input.level === "warning" ? console.warn : console.info;
  method(`[WASCO:${input.eventType}]`, input.message ?? "", input.metadata ?? {});
}
