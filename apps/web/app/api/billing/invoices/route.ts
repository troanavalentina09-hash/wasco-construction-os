import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const context = await getAppContext();
    const supabase = await createClient();
    const body = await request.json() as { clientId?: string; projectId?: string; issueDate?: string; dueDate?: string; currency?: string; notes?: string; lines?: Array<{ name?: string; code?: string; description?: string; quantity?: number; unit?: string; unitPrice?: number; vatRate?: number; vatName?: string }> };
    if (!body.clientId) throw new Error("Selectează clientul.");
    const lines = (body.lines ?? []).filter((line) => line.name?.trim());
    if (!lines.length) throw new Error("Adaugă cel puțin o poziție pe factură.");
    for (const line of lines) {
      if (!Number.isFinite(Number(line.quantity)) || Number(line.quantity) === 0) throw new Error(`Cantitate invalidă pentru „${line.name}”.`);
      if (!Number.isFinite(Number(line.unitPrice)) || Number(line.unitPrice) < 0) throw new Error(`Preț invalid pentru „${line.name}”.`);
    }
    const reference = `WASCO-${new Date().toISOString().slice(0,10).replaceAll("-","")}-${crypto.randomUUID().slice(0,8).toUpperCase()}`;
    const { data: invoice, error: invoiceError } = await supabase.from("invoices").insert({
      company_id: context.companyId,
      client_id: body.clientId,
      project_id: body.projectId || null,
      number: reference,
      issue_date: body.issueDate || new Date().toISOString().slice(0,10),
      due_date: body.dueDate || null,
      status: "draft",
      subtotal: 0,
      vat_total: 0,
      currency: body.currency || "RON",
      notes: body.notes?.trim() || null,
      created_by: context.userId,
    }).select("id").single();
    if (invoiceError) throw invoiceError;
    const { error: itemError } = await supabase.from("invoice_items").insert(lines.map((line, index) => ({
      company_id: context.companyId,
      invoice_id: invoice.id,
      position: index + 1,
      name: line.name!.trim(),
      code: line.code?.trim() || null,
      description: line.description?.trim() || null,
      quantity: Number(line.quantity ?? 1),
      unit: line.unit?.trim() || "buc",
      unit_price: Number(line.unitPrice ?? 0),
      vat_rate: Number(line.vatRate ?? 21),
      vat_name: line.vatName?.trim() || null,
    })));
    if (itemError) { await supabase.from("invoices").delete().eq("id", invoice.id); throw itemError; }
    return NextResponse.json({ ok: true, id: invoice.id });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Nu am putut crea factura." }, { status: 400 });
  }
}
