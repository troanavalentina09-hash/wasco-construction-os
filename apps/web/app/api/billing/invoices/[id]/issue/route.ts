import { NextResponse } from "next/server";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";
import { getResolvedIntegration } from "@/lib/billing/integration-store";
import { createBillingProvider } from "@/lib/billing/providers";
import { loadInvoiceForProvider } from "@/lib/billing/invoice-loader";

export const runtime = "nodejs";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const context = await getAppContext(); const supabase = await createClient();
    const integration = await getResolvedIntegration(supabase, context.companyId);
    if (!integration.is_enabled) throw new Error("Integrarea de facturare nu este activă.");
    const invoice = await loadInvoiceForProvider(supabase, context.companyId, id);
    if (invoice.externalNumber) throw new Error(`Factura este deja emisă extern: ${invoice.externalSeries ?? ""}${invoice.externalNumber}.`);
    const result = await createBillingProvider(integration).issueInvoice(invoice);
    const { error } = await supabase.from("invoices").update({
      status: "issued",
      external_provider: integration.provider,
      external_id: result.externalId ?? null,
      external_series: result.series,
      external_number: result.number,
      external_status: result.status ?? "issued",
      efactura_status: result.efacturaStatus ?? null,
      pdf_url: result.pdfUrl ?? (integration.provider === "smartbill" ? `/api/billing/invoices/${id}/pdf` : null),
      xml_url: result.xmlUrl ?? null,
      issued_externally_at: new Date().toISOString(),
      last_synced_at: new Date().toISOString(),
      provider_error: null,
      external_payload: result.raw ?? {},
    }).eq("company_id", context.companyId).eq("id", id);
    if (error) throw error;
    await supabase.rpc("update_billing_integration_health", { p_company_id: context.companyId, p_success: true, p_message: "", p_mark_sync: true });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Emiterea facturii a eșuat.";
    try { const { id } = await params; const c=await getAppContext(); const s=await createClient(); await s.from("invoices").update({provider_error:message}).eq("company_id",c.companyId).eq("id",id); } catch {}
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
