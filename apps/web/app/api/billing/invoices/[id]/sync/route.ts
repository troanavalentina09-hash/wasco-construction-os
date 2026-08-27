import { NextResponse } from "next/server";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";
import { getResolvedIntegration } from "@/lib/billing/integration-store";
import { createBillingProvider } from "@/lib/billing/providers";
import { loadInvoiceForProvider } from "@/lib/billing/invoice-loader";

export const runtime = "nodejs";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const {id}=await params; const context=await getAppContext(); const supabase=await createClient();
    const integration=await getResolvedIntegration(supabase,context.companyId); const invoice=await loadInvoiceForProvider(supabase,context.companyId,id);
    if(!invoice.externalNumber) throw new Error("Factura nu a fost încă emisă în aplicația externă.");
    const result=await createBillingProvider(integration).getInvoiceStatus(invoice);
    const update: Record<string,unknown>={ external_status:result.status??"issued", last_synced_at:new Date().toISOString(), provider_error:null, external_payload:result.raw??{} };
    if(result.status) update.status=result.status;
    if(result.paidAmount!==undefined) update.paid_amount=Math.min(result.paidAmount,invoice.total);
    if(result.pdfUrl) update.pdf_url=result.pdfUrl;
    if(result.xmlUrl) update.xml_url=result.xmlUrl;
    if(result.efacturaStatus) update.efactura_status=result.efacturaStatus;
    const {error}=await supabase.from("invoices").update(update).eq("company_id",context.companyId).eq("id",id); if(error)throw error;
    await supabase.rpc("update_billing_integration_health",{p_company_id:context.companyId,p_success:true,p_message:"",p_mark_sync:true});
    return NextResponse.json({ok:true,...result});
  } catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Sincronizarea a eșuat."},{status:400});}
}
