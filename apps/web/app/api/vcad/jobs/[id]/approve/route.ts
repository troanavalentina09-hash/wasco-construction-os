import { NextResponse } from "next/server";
import { getVcadRequestContext } from "@/lib/vcad/server";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { supabase, user, companyId } = await getVcadRequestContext(request);
  if (!user) return NextResponse.json({ error: "Neautorizat." }, { status: 401 });
  if (!companyId) return NextResponse.json({ error: "Compania activă nu a fost găsită." }, { status: 403 });
  const { id } = await context.params;

  const { data: result } = await supabase
    .from("cad_analysis_results")
    .select("id")
    .eq("job_id", id)
    .eq("company_id", companyId)
    .maybeSingle();
  if (!result) return NextResponse.json({ error: "Rezultatul analizei nu există." }, { status: 404 });

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("cad_bom_items")
    .update({ decision: "approved", approved_by: user.id, approved_at: now, updated_at: now })
    .eq("result_id", result.id)
    .eq("company_id", companyId)
    .eq("decision", "pending")
    .gte("confidence", 0.9)
    .select("id");

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true, approved: data?.length ?? 0 });
}
