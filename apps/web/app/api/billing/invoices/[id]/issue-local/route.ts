import { NextResponse } from "next/server";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params; const context = await getAppContext(); const supabase = await createClient();
    const { data: invoice, error: readError } = await supabase.from("invoices").select("status,external_number").eq("company_id", context.companyId).eq("id", id).maybeSingle();
    if (readError) throw readError; if (!invoice) throw new Error("Factura nu există.");
    if (invoice.external_number) throw new Error("Factura este deja emisă extern.");
    if (invoice.status !== "draft") throw new Error("Doar o ciornă poate fi marcată ca emisă local.");
    const { error } = await supabase.from("invoices").update({ status: "issued", external_status: "local", issued_externally_at: null }).eq("company_id", context.companyId).eq("id", id); if (error) throw error;
    return NextResponse.json({ ok: true });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Operațiunea a eșuat." }, { status: 400 }); }
}
