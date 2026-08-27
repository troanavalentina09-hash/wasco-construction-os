import { NextResponse } from "next/server";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";
import { encryptBillingSecrets } from "@/lib/billing/crypto";
import { getResolvedIntegration, getSafeIntegration } from "@/lib/billing/integration-store";
import type { BillingCredentials, BillingProviderName } from "@/lib/billing/types";

export const runtime = "nodejs";

export async function GET() {
  try {
    const context = await getAppContext();
    const supabase = await createClient();
    return NextResponse.json(await getSafeIntegration(supabase, context.companyId));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Eroare integrare." }, { status: 400 });
  }
}

export async function POST(request: Request) {
  try {
    const context = await getAppContext();
    if (!["owner", "admin"].includes(context.role)) return NextResponse.json({ error: "Doar owner/admin poate configura integrarea." }, { status: 403 });
    const supabase = await createClient();
    const body = await request.json() as {
      provider?: BillingProviderName;
      isEnabled?: boolean;
      environment?: "test" | "production";
      companyVatCode?: string;
      seriesName?: string;
      providerSettings?: Record<string, unknown>;
      credentials?: BillingCredentials;
    };
    const provider = body.provider ?? "manual";
    const current = await getSafeIntegration(supabase, context.companyId);
    let ciphertext: string | null = null;
    const supplied = Object.fromEntries(Object.entries(body.credentials ?? {}).filter(([, value]) => typeof value === "string" && value.trim() !== "")) as BillingCredentials;

    if (Object.keys(supplied).length > 0) {
      let existing: BillingCredentials = {};
      if (current.has_credentials && current.provider === provider) {
        try { existing = (await getResolvedIntegration(supabase, context.companyId)).credentials; } catch { existing = {}; }
      }
      ciphertext = encryptBillingSecrets({ ...existing, ...supplied });
    } else if (current.id && current.provider !== provider) {
      ciphertext = encryptBillingSecrets({});
    }

    const { error } = await supabase.rpc("upsert_billing_integration", {
      p_company_id: context.companyId,
      p_provider: provider,
      p_is_enabled: Boolean(body.isEnabled) && provider !== "manual",
      p_environment: body.environment === "test" ? "test" : "production",
      p_company_vat_code: String(body.companyVatCode ?? ""),
      p_series_name: String(body.seriesName ?? ""),
      p_provider_settings: body.providerSettings ?? {},
      p_credentials_ciphertext: ciphertext,
    });
    if (error) throw error;
    return NextResponse.json({ ok: true, integration: await getSafeIntegration(supabase, context.companyId) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Nu am putut salva integrarea." }, { status: 400 });
  }
}
