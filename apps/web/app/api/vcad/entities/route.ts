import { NextResponse } from "next/server";
import { recordReviewFeedback } from "@/lib/vcad/learning";
import { getVcadRequestContext } from "@/lib/vcad/server";

type EntityDecision = "pending" | "approved" | "rejected" | "modified";

type EntityFeedbackBody = {
  jobId?: string;
  handle?: string;
  layer?: string;
  entityType?: string;
  text?: string | null;
  x?: number | null;
  y?: number | null;
  length?: number | null;
  decision?: EntityDecision;
  code?: string | null;
  label?: string | null;
  discipline?: string | null;
  category?: string | null;
  properties?: Record<string, unknown> | null;
};

function clean(value: unknown) {
  const result = String(value ?? "").trim();
  return result || null;
}

function safeNumber(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export async function POST(request: Request) {
  const { supabase, user, companyId } = await getVcadRequestContext(request);
  if (!user) return NextResponse.json({ error: "Neautorizat." }, { status: 401 });
  if (!companyId) return NextResponse.json({ error: "Compania activă nu a fost găsită." }, { status: 403 });

  const body = (await request.json().catch(() => ({}))) as EntityFeedbackBody;
  const jobId = clean(body.jobId);
  const handle = clean(body.handle)?.toUpperCase();
  if (!jobId || !handle) {
    return NextResponse.json({ error: "jobId și handle-ul entității CAD sunt obligatorii." }, { status: 400 });
  }

  const { data: job, error: jobError } = await supabase
    .from("cad_analysis_jobs")
    .select("id,company_id,project_id,drawing_id,status")
    .eq("id", jobId)
    .eq("company_id", companyId)
    .maybeSingle();
  if (jobError) return NextResponse.json({ error: jobError.message }, { status: 400 });
  if (!job) return NextResponse.json({ error: "Analiza V-CAD nu există." }, { status: 404 });

  const { data: result, error: resultError } = await supabase
    .from("cad_analysis_results")
    .select("id")
    .eq("job_id", jobId)
    .eq("company_id", companyId)
    .maybeSingle();
  if (resultError) return NextResponse.json({ error: resultError.message }, { status: 400 });
  if (!result) return NextResponse.json({ error: "Analiza nu are încă un rezultat editabil." }, { status: 409 });

  const externalId = `MANUAL-CAD:${jobId}:${handle}`;
  const now = new Date().toISOString();
  const decision: EntityDecision = ["approved", "rejected", "modified"].includes(String(body.decision))
    ? body.decision as EntityDecision
    : "pending";
  const layer = clean(body.layer) ?? "0";
  const entityType = clean(body.entityType) ?? "ENTITY";
  const code = clean(body.code);
  const label = clean(body.label) ?? `${entityType} · ${layer}`;
  const discipline = clean(body.discipline);
  const category = clean(body.category) ?? "cad-entity";
  const text = clean(body.text);
  const length = safeNumber(body.length);

  const parameters = {
    cadEntity: {
      handle,
      layer,
      entityType,
      text,
      length,
      properties: body.properties && typeof body.properties === "object" ? body.properties : {},
    },
    manualSelection: true,
    manualDecision: decision,
    selectedAt: now,
    selectedBy: user.id,
  };
  const evidence = [
    "source:cad-control-center",
    `handle:${handle}`,
    `layer:${layer}`,
    `entity-type:${entityType}`,
    ...(text ? [`text:${text.slice(0, 240)}`] : []),
  ];

  const values = {
    company_id: companyId,
    project_id: job.project_id,
    drawing_id: job.drawing_id,
    result_id: result.id,
    external_id: externalId,
    category,
    discipline,
    source_id: handle,
    code,
    label,
    x: safeNumber(body.x),
    y: safeNumber(body.y),
    confidence: code ? 1 : null,
    resolution_status: "manual",
    default_decision: "pending",
    parameters,
    evidence,
    source_ids: [handle],
    decision,
    reviewed_by: decision === "pending" ? null : user.id,
    reviewed_at: decision === "pending" ? null : now,
    updated_at: now,
  };

  const { data: existing, error: existingError } = await supabase
    .from("cad_review_items")
    .select("id")
    .eq("company_id", companyId)
    .eq("result_id", result.id)
    .eq("external_id", externalId)
    .maybeSingle();
  if (existingError) return NextResponse.json({ error: existingError.message }, { status: 400 });

  const write = existing?.id
    ? supabase.from("cad_review_items").update(values).eq("id", existing.id).eq("company_id", companyId).select("*").single()
    : supabase.from("cad_review_items").insert(values).select("*").single();
  const { data, error } = await write;
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  let learning: unknown = null;
  let warning: string | null = null;
  if (code && decision !== "pending") {
    try {
      learning = await recordReviewFeedback(supabase, {
        companyId,
        userId: user.id,
        item: data,
        decision: decision === "rejected" ? "rejected" : decision === "modified" ? "modified" : "approved",
        origin: "cad-control-center",
      });
    } catch (cause) {
      warning = cause instanceof Error
        ? `Selecția a fost salvată, dar memoria V-CAD nu a putut fi actualizată: ${cause.message}`
        : "Selecția a fost salvată, dar memoria V-CAD nu a putut fi actualizată.";
    }
  }

  return NextResponse.json({ item: data, created: !existing?.id, learning, warning });
}
