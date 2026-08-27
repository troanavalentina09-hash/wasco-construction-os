import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const started = Date.now();
  try {
    const supabase = await createClient();
    const { error } = await supabase.from("saas_plan_catalog").select("code", { head: true, count: "exact" }).limit(1);
    return NextResponse.json({ ok: !error, service: "WASCO", database: error ? "degraded" : "ok", latency_ms: Date.now() - started, timestamp: new Date().toISOString() }, { status: error ? 503 : 200 });
  } catch {
    return NextResponse.json({ ok: false, service: "WASCO", database: "unavailable", latency_ms: Date.now() - started, timestamp: new Date().toISOString() }, { status: 503 });
  }
}
