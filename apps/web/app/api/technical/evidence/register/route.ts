import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type Body = {
  projectId?: string;
  requirementId?: string | null;
  sourceType?: "document" | "photo" | "inspection" | "task";
  sourceId?: string;
  title?: string;
  evidenceType?: string;
  assetId?: string | null;
  locationId?: string | null;
  acceptNow?: boolean;
};

async function sha256Blob(blob: Blob) {
  const buffer = Buffer.from(await blob.arrayBuffer());
  return createHash("sha256").update(buffer).digest("hex");
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Body;
  if (!body.projectId || !body.sourceType || !body.sourceId || !body.title?.trim()) {
    return NextResponse.json({ error: "Proiectul, sursa și titlul dovezii sunt obligatorii." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return NextResponse.json({ error: "Neautorizat." }, { status: 401 });
  const { data: membership } = await supabase.from("company_members").select("company_id").eq("user_id", authData.user.id).eq("is_active", true).maybeSingle();
  if (!membership) return NextResponse.json({ error: "Compania activă nu a fost găsită." }, { status: 403 });
  const companyId = membership.company_id;
  const { data: project } = await supabase.from("projects").select("id").eq("id", body.projectId).eq("company_id", companyId).maybeSingle();
  if (!project) return NextResponse.json({ error: "Proiect invalid." }, { status: 403 });

  let documentId: string | null = null;
  let fieldPhotoId: string | null = null;
  let inspectionId: string | null = null;
  let taskId: string | null = null;
  let sourceSha256: string | null = null;
  let originalFileName: string | null = null;
  let capturedAt: string | null = null;

  if (body.sourceType === "document") {
    const { data } = await supabase.from("documents").select("id,project_id,storage_path,file_name").eq("id", body.sourceId).eq("company_id", companyId).maybeSingle();
    if (!data || (data.project_id && data.project_id !== body.projectId)) return NextResponse.json({ error: "Documentul nu aparține proiectului." }, { status: 403 });
    documentId = data.id; originalFileName = data.file_name;
    if (data.storage_path) {
      const { data: file, error: downloadError } = await supabase.storage.from("documents").download(data.storage_path);
      if (downloadError || !file) return NextResponse.json({ error: downloadError?.message || "Fișierul documentului nu a putut fi citit pentru calculul SHA-256." }, { status: 502 });
      sourceSha256 = await sha256Blob(file);
    }
  } else if (body.sourceType === "photo") {
    const { data } = await supabase.from("field_photos").select("id,project_id,storage_path,file_name,taken_at").eq("id", body.sourceId).eq("company_id", companyId).maybeSingle();
    if (!data || data.project_id !== body.projectId) return NextResponse.json({ error: "Fotografia nu aparține proiectului." }, { status: 403 });
    fieldPhotoId = data.id; originalFileName = data.file_name; capturedAt = data.taken_at;
    if (data.storage_path) {
      const { data: file, error: downloadError } = await supabase.storage.from("wasco-field-media").download(data.storage_path);
      if (downloadError || !file) return NextResponse.json({ error: downloadError?.message || "Fotografia nu a putut fi citită pentru calculul SHA-256." }, { status: 502 });
      sourceSha256 = await sha256Blob(file);
    }
  } else if (body.sourceType === "inspection") {
    const { data } = await supabase.from("quality_inspections").select("id,project_id,inspected_at").eq("id", body.sourceId).eq("company_id", companyId).maybeSingle();
    if (!data || data.project_id !== body.projectId) return NextResponse.json({ error: "Inspecția nu aparține proiectului." }, { status: 403 });
    inspectionId = data.id; capturedAt = data.inspected_at;
  } else {
    const { data } = await supabase.from("tasks").select("id,project_id").eq("id", body.sourceId).eq("company_id", companyId).maybeSingle();
    if (!data || data.project_id !== body.projectId) return NextResponse.json({ error: "Taskul nu aparține proiectului." }, { status: 403 });
    taskId = data.id;
  }

  if (body.requirementId) {
    const { data: requirement } = await supabase.from("technical_requirements").select("id,project_id").eq("id", body.requirementId).eq("company_id", companyId).maybeSingle();
    if (!requirement || requirement.project_id !== body.projectId) return NextResponse.json({ error: "Cerința nu aparține proiectului." }, { status: 403 });
  }

  const { data: evidence, error } = await supabase.from("technical_evidence").insert({
    company_id: companyId,
    project_id: body.projectId,
    evidence_type: body.evidenceType || body.sourceType,
    title: body.title.trim(),
    document_id: documentId,
    field_photo_id: fieldPhotoId,
    inspection_id: inspectionId,
    task_id: taskId,
    asset_id: body.assetId || null,
    location_id: body.locationId || null,
    source_sha256: sourceSha256,
    original_file_name: originalFileName,
    captured_at: capturedAt,
    verification_status: body.acceptNow ? "verified" : "pending",
    created_by: authData.user.id,
    verified_by: body.acceptNow ? authData.user.id : null,
    verified_at: body.acceptNow ? new Date().toISOString() : null,
  }).select("id").single();
  if (error || !evidence) return NextResponse.json({ error: error?.message || "Dovada nu a putut fi creată." }, { status: 400 });

  if (body.requirementId) {
    const { error: linkError } = await supabase.from("technical_requirement_evidence").insert({
      requirement_id: body.requirementId,
      evidence_id: evidence.id,
      relation_type: "supports",
      accepted: Boolean(body.acceptNow),
      verified_by: body.acceptNow ? authData.user.id : null,
      verified_at: body.acceptNow ? new Date().toISOString() : null,
    });
    if (linkError) {
      await supabase.from("technical_evidence").delete().eq("id", evidence.id);
      return NextResponse.json({ error: linkError.message }, { status: 400 });
    }
  }

  return NextResponse.json({ ok: true, evidenceId: evidence.id, sha256: sourceSha256 });
}
