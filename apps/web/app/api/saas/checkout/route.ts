import { NextResponse } from "next/server";
import { getAppContext } from "@/lib/app-context";
import { createCheckoutSession } from "@/lib/saas/stripe-rest";

function priceFor(plan: string, cycle: string) {
  const key = `STRIPE_PRICE_${plan.toUpperCase()}_${cycle.toUpperCase()}`;
  const fallback = `STRIPE_PRICE_${plan.toUpperCase()}`;
  return process.env[key] || process.env[fallback];
}

export async function POST(request: Request) {
  try {
    const context = await getAppContext();
    if (!["owner", "admin"].includes(context.role)) return NextResponse.json({ error: "Doar owner/admin poate modifica abonamentul." }, { status: 403 });
    const body = await request.json().catch(() => ({})) as { plan?: string; cycle?: string };
    const plan = ["starter", "professional", "enterprise"].includes(body.plan ?? "") ? body.plan! : "professional";
    const cycle = body.cycle === "annual" ? "annual" : "monthly";
    const priceId = priceFor(plan, cycle);
    if (!priceId) return NextResponse.json({ error: `Prețul Stripe pentru ${plan}/${cycle} nu este configurat.` }, { status: 503 });
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
    const session = await createCheckoutSession({ companyId: context.companyId, email: context.email, priceId, appUrl });
    return NextResponse.json({ url: session.url });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Checkout indisponibil." }, { status: 500 });
  }
}
