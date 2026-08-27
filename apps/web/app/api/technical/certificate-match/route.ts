import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function norm(value: string) { return value.toLocaleLowerCase("ro").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim(); }

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { lotId?: string; certificateText?: string };
  if (!body.lotId || !body.certificateText?.trim()) return NextResponse.json({ error: "Lotul și textul certificatului sunt obligatorii." }, { status: 400 });
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return NextResponse.json({ error: "Neautorizat." }, { status: 401 });
  const { data: membership } = await supabase.from("company_members").select("company_id").eq("user_id", authData.user.id).eq("is_active", true).maybeSingle();
  if (!membership) return NextResponse.json({ error: "Compania activă nu a fost găsită." }, { status: 403 });
  const { data: lot } = await supabase.from("technical_material_lots").select("id,project_id,lot_number,batch_number,manufacturer,model,delivery_note").eq("id", body.lotId).eq("company_id", membership.company_id).maybeSingle();
  if (!lot) return NextResponse.json({ error: "Lotul nu a fost găsit." }, { status: 404 });
  const haystack = norm(body.certificateText);
  const checks = [
    ["manufacturer", "Producător", lot.manufacturer], ["model", "Model", lot.model], ["lot", "Lot", lot.lot_number], ["batch", "Batch", lot.batch_number],
  ] as const;
  const results = checks.filter(([, , expected]) => Boolean(expected)).map(([key,label,expected]) => ({ key, label, expected: String(expected), matched: haystack.includes(norm(String(expected))) }));
  const mismatches = results.filter((x)=>!x.matched);
  return NextResponse.json({ projectId: lot.project_id, result: { status: results.length === 0 ? "insufficient_data" : mismatches.length === 0 ? "matched" : "mismatch", checks: results, mismatchCount: mismatches.length, note: results.length === 0 ? "Lotul nu are încă suficiente metadate pentru comparație." : mismatches.length ? "Unul sau mai multe identificatoare ale lotului nu au fost găsite în textul certificatului. Verifică documentul original înainte de orice concluzie." : "Identificatoarele completate în lot au fost găsite în textul furnizat." } });
}
