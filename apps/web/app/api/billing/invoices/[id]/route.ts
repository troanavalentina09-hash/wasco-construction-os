import { NextResponse } from "next/server";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const context = await getAppContext(); const supabase = await createClient();
    const { data: current, error: currentError } = await supabase.from("invoices").select("external_number,status").eq("company_id",context.companyId).eq("id",id).maybeSingle();
    if (currentError) throw currentError; if (!current) throw new Error("Factura nu există.");
    if (current.external_number) throw new Error("O factură emisă extern nu mai poate fi modificată. Folosește storno/anulare conform fluxului fiscal.");
    if (current.status !== "draft") throw new Error("Doar ciornele pot fi modificate.");
    const body = await request.json() as { clientId?: string; projectId?: string; issueDate?: string; dueDate?: string; currency?: string; notes?: string; lines?: Array<{ name?: string; code?: string; description?: string; quantity?: number; unit?: string; unitPrice?: number; vatRate?: number; vatName?: string }> };
    const lines = (body.lines ?? []).filter((line) => line.name?.trim()); if (!lines.length) throw new Error("Adaugă cel puțin o poziție.");
    const { error: updateError } = await supabase.from("invoices").update({ client_id: body.clientId, project_id: body.projectId || null, issue_date: body.issueDate, due_date: body.dueDate || null, currency: body.currency || "RON", notes: body.notes?.trim() || null, vat_total: 0 }).eq("company_id",context.companyId).eq("id",id);
    if (updateError) throw updateError;
    const { error: deleteError } = await supabase.from("invoice_items").delete().eq("company_id",context.companyId).eq("invoice_id",id); if (deleteError) throw deleteError;
    const { error: itemError } = await supabase.from("invoice_items").insert(lines.map((line,index)=>({ company_id:context.companyId, invoice_id:id, position:index+1, name:line.name!.trim(), code:line.code?.trim()||null, description:line.description?.trim()||null, quantity:Number(line.quantity??1), unit:line.unit?.trim()||"buc", unit_price:Number(line.unitPrice??0), vat_rate:Number(line.vatRate??21), vat_name:line.vatName?.trim()||null })));
    if (itemError) throw itemError;
    return NextResponse.json({ ok:true });
  } catch (error) { return NextResponse.json({ error:error instanceof Error?error.message:"Nu am putut actualiza factura." },{status:400}); }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try { const {id}=await params; const context=await getAppContext(); const supabase=await createClient(); const {data:inv,error:e}=await supabase.from("invoices").select("external_number,status").eq("company_id",context.companyId).eq("id",id).maybeSingle(); if(e)throw e;if(!inv)throw new Error("Factura nu există."); if(inv.external_number)throw new Error("Factura emisă extern nu poate fi ștearsă local."); if(inv.status!=="draft")throw new Error("Doar ciornele pot fi șterse."); const {error}=await supabase.from("invoices").delete().eq("company_id",context.companyId).eq("id",id);if(error)throw error; return NextResponse.json({ok:true}); } catch(error){return NextResponse.json({error:error instanceof Error?error.message:"Nu am putut șterge factura."},{status:400});}
}
