import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptBillingSecrets } from "./crypto";
import type { BillingCredentials, BillingIntegrationResolved, BillingIntegrationSafe, BillingProviderName } from "./types";

export const EMPTY_INTEGRATION: BillingIntegrationSafe = {
  provider: "manual",
  is_enabled: false,
  environment: "production",
  company_vat_code: "",
  series_name: "",
  provider_settings: {},
  has_credentials: false,
  last_test_at: null,
  last_test_success: null,
  last_test_message: null,
  last_sync_at: null,
};

function normalizeSafe(row: Record<string, unknown> | null | undefined): BillingIntegrationSafe {
  if (!row) return EMPTY_INTEGRATION;
  return {
    id: row.id ? String(row.id) : undefined,
    provider: (row.provider as BillingProviderName) || "manual",
    is_enabled: Boolean(row.is_enabled),
    environment: row.environment === "test" ? "test" : "production",
    company_vat_code: String(row.company_vat_code ?? ""),
    series_name: String(row.series_name ?? ""),
    provider_settings: (row.provider_settings && typeof row.provider_settings === "object" ? row.provider_settings : {}) as Record<string, unknown>,
    has_credentials: Boolean(row.has_credentials),
    last_test_at: row.last_test_at ? String(row.last_test_at) : null,
    last_test_success: row.last_test_success === null || row.last_test_success === undefined ? null : Boolean(row.last_test_success),
    last_test_message: row.last_test_message ? String(row.last_test_message) : null,
    last_sync_at: row.last_sync_at ? String(row.last_sync_at) : null,
  };
}

export async function getSafeIntegration(supabase: SupabaseClient, companyId: string) {
  const { data, error } = await supabase.rpc("get_billing_integration_safe", { p_company_id: companyId });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  return normalizeSafe(row as Record<string, unknown> | undefined);
}

export async function getResolvedIntegration(supabase: SupabaseClient, companyId: string): Promise<BillingIntegrationResolved> {
  const safe = await getSafeIntegration(supabase, companyId);
  if (!safe.id) throw new Error("Nu există o integrare de facturare configurată.");
  const { data: ciphertext, error } = await supabase.rpc("get_billing_integration_ciphertext", { p_company_id: companyId });
  if (error) throw error;
  const credentials = decryptBillingSecrets<BillingCredentials>(typeof ciphertext === "string" ? ciphertext : null);
  return { ...safe, credentials };
}
