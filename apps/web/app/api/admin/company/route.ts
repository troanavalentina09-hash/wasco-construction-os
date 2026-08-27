import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isWascoAdmin } from "@/lib/saas/admin";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user || !isWascoAdmin(data.user.email)) return NextResponse.json({ error: "Acces interzis." }, { status: 403 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY nu este configurată." }, { status: 503 });
  const body = await request.json();
  const companyId = String(body.companyId ?? "");
  const planCode = String(body.planCode ?? "professional");
  const status = String(body.status ?? "active");
  if (!companyId || !["starter","professional","enterprise"].includes(planCode) || !["trialing","active","past_due","paused","canceled"].includes(status)) return NextResponse.json({ error: "Date invalide." }, { status: 400 });
  const { error } = await admin.from("company_subscriptions").upsert({ company_id: companyId, plan_code: planCode, status, founding_customer: Boolean(body.foundingCustomer), updated_at: new Date().toISOString() }, { onConflict: "company_id" });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
