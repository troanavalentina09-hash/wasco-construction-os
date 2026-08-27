import { NextResponse } from "next/server";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";
import { getResolvedIntegration } from "@/lib/billing/integration-store";
import { createBillingProvider } from "@/lib/billing/providers";
import { loadInvoiceForProvider } from "@/lib/billing/invoice-loader";

export const runtime="nodejs";

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
  try{const{id}=await params;const context=await getAppContext();const supabase=await createClient();const body=await request.json() as {amount?:number;date?:string;method?:string;documentNumber?:string;notes?:string};const amount=Number(body.amount??0);if(!Number.isFinite(amount)||amount<=0)throw new Error("Suma încasată trebuie să fie mai mare decât 0.");const invoice=await loadInvoiceForProvider(supabase,context.companyId,id);if(amount>Math.max(0,invoice.total-invoice.paidAmount)+0.01)throw new Error("Încasarea depășește soldul facturii.");let externalId:string|undefined;
    if(invoice.externalNumber){const integration=await getResolvedIntegration(supabase,context.companyId);const adapter=createBillingProvider(integration);if(adapter.recordPayment){const result=await adapter.recordPayment(invoice,{amount,date:body.date||new Date().toISOString().slice(0,10),method:body.method||"Ordin de plata",documentNumber:body.documentNumber});externalId=result.externalId;}}
    const{error}=await supabase.from("invoice_payments").insert({company_id:context.companyId,invoice_id:id,amount,currency:invoice.currency,paid_at:body.date||new Date().toISOString().slice(0,10),method:body.method||"Ordin de plata",document_number:body.documentNumber?.trim()||null,external_id:externalId||null,notes:body.notes?.trim()||null,created_by:context.userId});if(error)throw error;return NextResponse.json({ok:true});}catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Nu am putut înregistra încasarea."},{status:400});}
}
