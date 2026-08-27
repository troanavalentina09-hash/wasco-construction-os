/* eslint-disable @typescript-eslint/no-explicit-any */
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { planFromStripePrice, verifyStripeWebhook } from "@/lib/saas/stripe-rest";

function isoFromEpoch(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? new Date(value * 1000).toISOString() : null;
}

export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyStripeWebhook(raw, request.headers.get("stripe-signature"))) return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY lipsește." }, { status: 503 });
  const event = JSON.parse(raw) as { id?: string; type?: string; data?: { object?: Record<string, any> } };
  const object = event.data?.object ?? {};
  try {
    if (event.type === "checkout.session.completed") {
      const companyId = object.client_reference_id || object.metadata?.company_id;
      if (companyId) {
        await admin.from("company_subscriptions").upsert({
          company_id: companyId,
          stripe_customer_id: typeof object.customer === "string" ? object.customer : object.customer?.id,
          stripe_subscription_id: typeof object.subscription === "string" ? object.subscription : object.subscription?.id,
          status: "active",
          updated_at: new Date().toISOString(),
        }, { onConflict: "company_id" });
      }
    }
    if (["customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted"].includes(event.type ?? "")) {
      const companyId = object.metadata?.company_id;
      const priceId = object.items?.data?.[0]?.price?.id ?? null;
      const customerId = typeof object.customer === "string" ? object.customer : object.customer?.id;
      const subscriptionId = object.id;
      let targetCompanyId = companyId;
      if (!targetCompanyId && customerId) {
        const { data } = await admin.from("company_subscriptions").select("company_id").eq("stripe_customer_id", customerId).maybeSingle();
        targetCompanyId = data?.company_id;
      }
      if (targetCompanyId) {
        await admin.from("company_subscriptions").upsert({
          company_id: targetCompanyId,
          plan_code: planFromStripePrice(priceId),
          status: event.type === "customer.subscription.deleted" ? "canceled" : (object.status ?? "active"),
          stripe_customer_id: customerId,
          stripe_subscription_id: subscriptionId,
          stripe_price_id: priceId,
          current_period_start: isoFromEpoch(object.current_period_start),
          current_period_end: isoFromEpoch(object.current_period_end),
          cancel_at_period_end: Boolean(object.cancel_at_period_end),
          updated_at: new Date().toISOString(),
        }, { onConflict: "company_id" });
      }
    }
    if (["invoice.payment_failed", "invoice.paid"].includes(event.type ?? "")) {
      const customerId = typeof object.customer === "string" ? object.customer : object.customer?.id;
      if (customerId) {
        await admin.from("company_subscriptions").update({ status: event.type === "invoice.paid" ? "active" : "past_due", updated_at: new Date().toISOString() }).eq("stripe_customer_id", customerId);
      }
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("WASCO Stripe webhook", event.type, error);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
