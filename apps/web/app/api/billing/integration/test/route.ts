import { NextResponse } from "next/server";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";
import { getResolvedIntegration } from "@/lib/billing/integration-store";
import { createBillingProvider } from "@/lib/billing/providers";

export const runtime = "nodejs";

export async function POST() {
  try {
    const context = await getAppContext();
    if (!["owner", "admin"].includes(context.role)) return NextResponse.json({ error: "Doar owner/admin poate testa integrarea." }, { status: 403 });
    const supabase = await createClient();
    const integration = await getResolvedIntegration(supabase, context.companyId);
    if (integration.provider === "manual") throw new Error("Selectează un furnizor de facturare.");
    const result = await createBillingProvider(integration).testConnection();
    await supabase.rpc("update_billing_integration_health", { p_company_id: context.companyId, p_success: result.ok, p_message: result.message, p_mark_sync: false });
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Testul conexiunii a eșuat.";
    try {
      const context = await getAppContext(); const supabase = await createClient();
      await supabase.rpc("update_billing_integration_health", { p_company_id: context.companyId, p_success: false, p_message: message, p_mark_sync: false });
    } catch {}
    return NextResponse.json({ ok: false, error: message }, { status: 400 });
  }
}
