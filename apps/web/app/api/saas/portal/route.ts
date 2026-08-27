import { NextResponse } from "next/server";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";
import { createCustomerPortalSession } from "@/lib/saas/stripe-rest";

export async function POST(request: Request) {
  try {
    const context = await getAppContext();
    if (!["owner", "admin"].includes(context.role)) return NextResponse.json({ error: "Acces interzis." }, { status: 403 });
    const supabase = await createClient();
    const { data } = await supabase.from("company_subscriptions").select("stripe_customer_id").eq("company_id", context.companyId).maybeSingle();
    if (!data?.stripe_customer_id) return NextResponse.json({ error: "Compania nu are încă un client Stripe asociat." }, { status: 400 });
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
    const session = await createCustomerPortalSession(data.stripe_customer_id, appUrl);
    return NextResponse.json({ url: session.url });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Portal indisponibil." }, { status: 500 });
  }
}
