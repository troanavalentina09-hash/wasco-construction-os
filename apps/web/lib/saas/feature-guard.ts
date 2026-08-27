import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getEntitlements, hasFeature } from "@/lib/saas/entitlements";
export async function requireFeature(supabase:SupabaseClient,companyId:string,feature:string){const ent=await getEntitlements(supabase,companyId);if(!ent)return null;if(!hasFeature(ent,feature))redirect(`/abonament?upgrade=${encodeURIComponent(feature)}`);return ent;}
