import { NextResponse } from "next/server";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";
import { getResolvedIntegration } from "@/lib/billing/integration-store";
import { createBillingProvider } from "@/lib/billing/providers";
import { loadInvoiceForProvider } from "@/lib/billing/invoice-loader";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const context = await getAppContext();
    const supabase = await createClient();
    const invoice = await loadInvoiceForProvider(supabase, context.companyId, id);
    const integration = await getResolvedIntegration(supabase, context.companyId);
    const adapter = createBillingProvider(integration);
    if (!adapter.downloadPdf) {
      const { data } = await supabase.from("invoices").select("pdf_url").eq("company_id", context.companyId).eq("id", id).maybeSingle();
      if (data?.pdf_url) return NextResponse.redirect(data.pdf_url);
      throw new Error("Providerul nu oferă descărcare PDF prin această rută.");
    }
    const pdf = await adapter.downloadPdf(invoice);
    return new Response(pdf.bytes, { headers: { "Content-Type": pdf.contentType, "Content-Disposition": `inline; filename="factura-${invoice.externalSeries ?? ""}${invoice.externalNumber ?? invoice.number}.pdf"`, "Cache-Control": "private, no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "PDF indisponibil." }, { status: 400 });
  }
}
