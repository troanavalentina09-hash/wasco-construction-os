import { NextResponse } from "next/server";
import { getVcadRequestContext } from "@/lib/vcad/server";

type Patch = { decision?: "pending" | "approved" | "rejected" | "modified"; quantity?: number; materialId?: string | null };

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { supabase, user, companyId } = await getVcadRequestContext(request);
  if (!user) return NextResponse.json({ error: "Neautorizat." }, { status: 401 });
  if (!companyId) return NextResponse.json({ error: "Compania activă nu a fost găsită." }, { status: 403 });
  const { id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as Patch;
  const values: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.decision) {
    values.decision = body.decision;
    values.approved_by = body.decision === "pending" ? null : user.id;
    values.approved_at = body.decision === "pending" ? null : new Date().toISOString();
  }
  if (Number.isFinite(body.quantity) && Number(body.quantity) >= 0) values.quantity = Number(body.quantity);
  if (body.materialId !== undefined) values.wasco_material_id = body.materialId || null;

  const { data, error } = await supabase
    .from("cad_bom_items")
    .update(values)
    .eq("id", id)
    .eq("company_id", companyId)
    .select("*")
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  if (!data) return NextResponse.json({ error: "Linia BOM nu există." }, { status: 404 });
  return NextResponse.json({ item: data });
}
