import type { SupabaseClient } from "@supabase/supabase-js";

export type Entitlements = {
  plan_code: string;
  plan_name: string;
  subscription_status: string;
  trial_ends_at?: string | null;
  office_users_limit: number;
  field_users_limit: number;
  active_projects_limit: number;
  ai_actions_limit: number;
  ai_actions_used: number;
  active: boolean;
  features: Record<string, boolean | string | number>;
};

export async function getEntitlements(supabase: SupabaseClient, companyId: string): Promise<Entitlements | null> {
  const { data, error } = await supabase.rpc("get_company_entitlements", { p_company_id: companyId });
  if (error || !data) return null;
  return data as Entitlements;
}

export function hasFeature(entitlements: Entitlements | null, feature: string) {
  if (!entitlements?.active) return false;
  const value = entitlements.features?.[feature];
  return value === true || value === "full" || (typeof value === "number" && value > 0);
}
