import { NextResponse } from "next/server";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";
import { getResolvedIntegration } from "@/lib/billing/integration-store";
import { createBillingProvider } from "@/lib/billing/providers";
import { loadInvoiceForProvider } from "@/lib/billing/invoice-loader";

export const runtime = "nodejs";

export async function POST(_request:Request,{params}:{params:Promise<{id:string}>}){
  try{const{id}=await params;const context=await getAppContext();const supabase=await createClient();const invoice=await loadInvoiceForProvider(supabase,context.companyId,id);if(!invoice.externalNumber)throw new Error("Factura nu este emisă extern.");const integration=await getResolvedIntegration(supabase,context.companyId);const result=await createBillingProvider(integration).cancelInvoice(invoice);const{error}=await supabase.from("invoices").update({status:"cancelled",external_status:"cancelled",last_synced_at:new Date().toISOString(),provider_error:null}).eq("company_id",context.companyId).eq("id",id);if(error)throw error;return NextResponse.json(result);}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Anularea a eșuat."},{status:400});}
}
