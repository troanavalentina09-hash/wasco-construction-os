import { createHmac, timingSafeEqual } from "node:crypto";

const STRIPE_API = "https://api.stripe.com/v1";

function secret() {
  const value = process.env.STRIPE_SECRET_KEY;
  if (!value) throw new Error("STRIPE_SECRET_KEY lipsește.");
  return value;
}

async function stripePost(path: string, params: URLSearchParams) {
  const response = await fetch(`${STRIPE_API}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secret()}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
    cache: "no-store",
  });
  const payload = await response.json() as Record<string, unknown>;
  if (!response.ok) {
    const error = payload.error as { message?: string } | undefined;
    throw new Error(error?.message || `Stripe API ${response.status}`);
  }
  return payload;
}

export async function createCheckoutSession(input: { companyId: string; email: string; priceId: string; appUrl: string }) {
  const p = new URLSearchParams();
  p.set("mode", "subscription");
  p.set("line_items[0][price]", input.priceId);
  p.set("line_items[0][quantity]", "1");
  p.set("success_url", `${input.appUrl}/abonament?checkout=success`);
  p.set("cancel_url", `${input.appUrl}/abonament?checkout=cancelled`);
  p.set("client_reference_id", input.companyId);
  p.set("customer_email", input.email);
  p.set("metadata[company_id]", input.companyId);
  p.set("subscription_data[metadata][company_id]", input.companyId);
  p.set("allow_promotion_codes", "true");
  p.set("billing_address_collection", "required");
  p.set("tax_id_collection[enabled]", "true");
  return stripePost("/checkout/sessions", p);
}

export async function createCustomerPortalSession(customerId: string, appUrl: string) {
  const p = new URLSearchParams();
  p.set("customer", customerId);
  p.set("return_url", `${appUrl}/abonament`);
  return stripePost("/billing_portal/sessions", p);
}

export function verifyStripeWebhook(rawBody: string, signature: string | null) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret || !signature) return false;
  const parts = signature.split(",").map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith("t="))?.slice(2);
  const signatures = parts.filter((part) => part.startsWith("v1=")).map((part) => part.slice(3));
  if (!timestamp || !signatures.length) return false;
  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
  if (!Number.isFinite(age) || age > 300) return false;
  const expected = createHmac("sha256", webhookSecret).update(`${timestamp}.${rawBody}`, "utf8").digest("hex");
  const expectedBuffer = Buffer.from(expected, "utf8");
  return signatures.some((candidate) => {
    const candidateBuffer = Buffer.from(candidate, "utf8");
    return candidateBuffer.length === expectedBuffer.length && timingSafeEqual(candidateBuffer, expectedBuffer);
  });
}

export function planFromStripePrice(priceId?: string | null) {
  const candidates: Array<[string, string | undefined]> = [
    ["starter", process.env.STRIPE_PRICE_STARTER_MONTHLY],
    ["starter", process.env.STRIPE_PRICE_STARTER_ANNUAL],
    ["starter", process.env.STRIPE_PRICE_STARTER],
    ["professional", process.env.STRIPE_PRICE_PROFESSIONAL_MONTHLY],
    ["professional", process.env.STRIPE_PRICE_PROFESSIONAL_ANNUAL],
    ["professional", process.env.STRIPE_PRICE_PROFESSIONAL],
    ["enterprise", process.env.STRIPE_PRICE_ENTERPRISE_MONTHLY],
    ["enterprise", process.env.STRIPE_PRICE_ENTERPRISE_ANNUAL],
    ["enterprise", process.env.STRIPE_PRICE_ENTERPRISE],
  ];
  return candidates.find(([, value]) => value && value === priceId)?.[0] ?? "professional";
}
