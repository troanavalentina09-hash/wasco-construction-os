import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createZip, type ZipEntry } from "@/lib/technical/zip";

export const runtime = "nodejs";
export const maxDuration = 60;

function safe(value: string) {
  return value.normalize("NFKD").replace(/[^a-zA-Z0-9._ -]+/g, "_").replace(/\s+/g, "_").slice(0, 120) || "file";
}
function csv(value: unknown) { return `"${String(value ?? "").replaceAll('"', '""')}"`; }
function chapter(stage?: string | null, evidenceType?: string | null) {
  const value = `${stage ?? ""} ${evidenceType ?? ""}`.toLowerCase();
  if (/operation|maintenance|warranty|manual|o&m/.test(value)) return "D_EXPLOATARE";
  if (/handover|reception|recep|pif|as_built|as-built/.test(value)) return "C_RECEPTIE";
  if (/design|project|proiect|drawing|spec/.test(value)) return "A_PROIECTARE";
  return "B_EXECUTIE";
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const projectId = url.searchParams.get("projectId");
  if (!projectId) return NextResponse.json({ error: "projectId lipsește." }, { status: 400 });

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return NextResponse.json({ error: "Neautorizat." }, { status: 401 });
  const { data: membership } = await supabase.from("company_members").select("company_id").eq("user_id", authData.user.id).eq("is_active", true).maybeSingle();
  if (!membership) return NextResponse.json({ error: "Compania activă lipsește." }, { status: 403 });
  const companyId = membership.company_id;

  const [projectRes, readinessRes, requirementsRes] = await Promise.all([
    supabase.from("projects").select("id,code,name,city,county").eq("id", projectId).eq("company_id", companyId).maybeSingle(),
    supabase.from("technical_project_readiness").select("*").eq("project_id", projectId).maybeSingle(),
    supabase.from("technical_requirements").select("id,code,title,required_stage,source_reference,source_page,source_section,status").eq("company_id", companyId).eq("project_id", projectId).eq("status", "active").order("created_at"),
  ]);
  const project = projectRes.data;
  if (!project) return NextResponse.json({ error: "Proiect invalid." }, { status: 404 });
  const requirements = requirementsRes.data ?? [];
  const requirementIds = requirements.map((item) => item.id);
  const { data: links = [] } = requirementIds.length
    ? await supabase.from("technical_requirement_evidence").select("requirement_id,evidence_id,accepted,verified_at").in("requirement_id", requirementIds).eq("accepted", true)
    : { data: [] as { requirement_id: string; evidence_id: string; accepted: boolean; verified_at: string | null }[] };
  const evidenceIds = [...new Set((links ?? []).map((item) => item.evidence_id))];
  const { data: evidence = [] } = evidenceIds.length
    ? await supabase.from("technical_evidence").select("id,evidence_type,title,description,document_id,field_photo_id,asset_id,location_id,source_sha256,original_file_name,verification_status,captured_at,created_at").eq("company_id", companyId).eq("project_id", projectId).in("id", evidenceIds)
    : { data: [] as Record<string, unknown>[] };
  const documentIds = [...new Set((evidence ?? []).map((item) => item.document_id).filter(Boolean) as string[])];
  const photoIds = [...new Set((evidence ?? []).map((item) => item.field_photo_id).filter(Boolean) as string[])];
  const assetIds = [...new Set((evidence ?? []).map((item) => item.asset_id).filter(Boolean) as string[])];
  const locationIds = [...new Set((evidence ?? []).map((item) => item.location_id).filter(Boolean) as string[])];
  const [docsRes, photosRes, assetsRes, locationsRes] = await Promise.all([
    documentIds.length ? supabase.from("documents").select("id,title,number,category,revision,storage_path,file_name,document_status").eq("company_id", companyId).in("id", documentIds) : Promise.resolve({ data: [] }),
    photoIds.length ? supabase.from("field_photos").select("id,storage_path,file_name,caption,taken_at").eq("company_id", companyId).in("id", photoIds) : Promise.resolve({ data: [] }),
    assetIds.length ? supabase.from("project_assets").select("id,qr_code,name,manufacturer,model,serial_number").eq("company_id", companyId).in("id", assetIds) : Promise.resolve({ data: [] }),
    locationIds.length ? supabase.from("technical_locations").select("id,code,name,location_type").eq("company_id", companyId).in("id", locationIds) : Promise.resolve({ data: [] }),
  ]);
  const docs = new Map((docsRes.data ?? []).map((item) => [item.id, item]));
  const photos = new Map((photosRes.data ?? []).map((item) => [item.id, item]));
  const assets = new Map((assetsRes.data ?? []).map((item) => [item.id, item]));
  const locations = new Map((locationsRes.data ?? []).map((item) => [item.id, item]));
  const reqMap = new Map(requirements.map((item) => [item.id, item]));
  const firstReqForEvidence = new Map<string, string>();
  for (const link of links ?? []) if (!firstReqForEvidence.has(link.evidence_id)) firstReqForEvidence.set(link.evidence_id, link.requirement_id);

  const entries: ZipEntry[] = [];
  const manifest: Record<string, unknown>[] = [];
  const warnings: string[] = [];
  let totalBytes = 0;
  const MAX_FILES = 200;
  const MAX_BYTES = 250 * 1024 * 1024;

  for (const item of evidence ?? []) {
    const requirement = reqMap.get(firstReqForEvidence.get(item.id) ?? "");
    const folder = chapter(requirement?.required_stage, item.evidence_type);
    const asset = item.asset_id ? assets.get(item.asset_id) : null;
    const location = item.location_id ? locations.get(item.location_id) : null;
    let storedFile: Buffer | null = null;
    let fileName = item.original_file_name || item.title;
    let sourceType = "record";

    if (item.document_id) {
      const doc = docs.get(item.document_id);
      if (doc?.storage_path) {
        const { data: blob, error } = await supabase.storage.from("documents").download(doc.storage_path);
        if (blob && !error) { storedFile = Buffer.from(await blob.arrayBuffer()); fileName = doc.file_name || fileName; sourceType = "document"; }
        else warnings.push(`Nu s-a putut descărca documentul ${doc.title}.`);
      }
    } else if (item.field_photo_id) {
      const photo = photos.get(item.field_photo_id);
      if (photo?.storage_path) {
        const { data: blob, error } = await supabase.storage.from("wasco-field-media").download(photo.storage_path);
        if (blob && !error) { storedFile = Buffer.from(await blob.arrayBuffer()); fileName = photo.file_name || fileName; sourceType = "photo"; }
        else warnings.push(`Nu s-a putut descărca fotografia ${photo.file_name ?? item.title}.`);
      }
    }

    let calculatedHash: string | null = null;
    let integrity = item.source_sha256 ? "not_checked" : "no_baseline_hash";
    if (storedFile) {
      calculatedHash = createHash("sha256").update(storedFile).digest("hex");
      integrity = item.source_sha256 ? (calculatedHash === item.source_sha256 ? "verified" : "HASH_MISMATCH") : "captured_at_export";
      if (integrity === "HASH_MISMATCH") warnings.push(`HASH MISMATCH: ${fileName}`);
      if (entries.length < MAX_FILES && totalBytes + storedFile.length <= MAX_BYTES) {
        const prefix = requirement?.code ? `${safe(requirement.code)}_` : "";
        const evidencePrefix = `${safe(String(item.id)).slice(0, 8)}_`;
        entries.push({ name: `${folder}/${evidencePrefix}${prefix}${safe(String(fileName))}`, data: storedFile });
        totalBytes += storedFile.length;
      } else {
        warnings.push(`Fișier omis din ZIP din cauza limitei de pachet: ${fileName}`);
      }
    }

    manifest.push({
      evidence_id: item.id,
      evidence_title: item.title,
      evidence_type: item.evidence_type,
      verification_status: item.verification_status,
      requirement_code: requirement?.code ?? null,
      requirement_title: requirement?.title ?? null,
      required_stage: requirement?.required_stage ?? null,
      source_reference: requirement?.source_reference ?? null,
      source_page: requirement?.source_page ?? null,
      source_section: requirement?.source_section ?? null,
      asset: asset ? `${asset.qr_code} · ${asset.name}` : null,
      location: location ? `${location.code ?? ""} ${location.name}`.trim() : null,
      file_name: fileName,
      source_type: sourceType,
      baseline_sha256: item.source_sha256,
      export_sha256: calculatedHash,
      integrity,
      chapter: folder,
    });
  }

  const readiness = readinessRes.data ?? { execution_readiness: 100, evidence_coverage: 100, handover_readiness: 100, missing_evidence: 0, missing_handover: 0, before_close_blockers: 0 };
  const readme = [
    `WASCO · Pachet de predare / Cartea Tehnică asistată`,
    `Proiect: ${project.code} · ${project.name}`,
    `Generat: ${new Date().toISOString()}`,
    `Execution Readiness: ${readiness.execution_readiness ?? 0}%`,
    `Evidence Coverage: ${readiness.evidence_coverage ?? 0}%`,
    `Handover Readiness: ${readiness.handover_readiness ?? 0}%`,
    `Dovezi lipsă: ${readiness.missing_evidence ?? 0}`,
    `Elemente handover lipsă: ${readiness.missing_handover ?? 0}`,
    `Before-close blockers: ${readiness.before_close_blockers ?? 0}`,
    ``,
    `Structură orientativă A-D:`,
    `A_PROIECTARE · documentația privind proiectarea`,
    `B_EXECUTIE · documentația privind execuția`,
    `C_RECEPTIE · documentația privind recepția`,
    `D_EXPLOATARE · documentația privind exploatarea / urmărirea în timp`,
    ``,
    `Referință de lucru: Legea nr. 10/1995 și Regulamentul de recepție aprobat prin HG nr. 273/1994, în forma modificată inclusiv prin HG nr. 343/2017.`,
    `WASCO organizează și verifică trasabilitatea documentară; pachetul trebuie validat de persoanele responsabile ale proiectului înainte de predare oficială.`,
    warnings.length ? `\nATENȚIONĂRI:\n${warnings.map((x) => `- ${x}`).join("\n")}` : "",
  ].join("\n");
  const csvRows = [
    ["Cerință","Titlu cerință","Etapă","Dovadă","Tip","Capitol","Asset","Locație","SHA-256 baseline","SHA-256 export","Integritate"].map(csv).join(","),
    ...manifest.map((row) => [row.requirement_code,row.requirement_title,row.required_stage,row.evidence_title,row.evidence_type,row.chapter,row.asset,row.location,row.baseline_sha256,row.export_sha256,row.integrity].map(csv).join(",")),
  ].join("\r\n");
  entries.unshift(
    { name: "00_INDEX/README.txt", data: Buffer.from(readme, "utf8") },
    { name: "00_INDEX/manifest.json", data: Buffer.from(JSON.stringify({ project, readiness, generated_at: new Date().toISOString(), warnings, evidence: manifest }, null, 2), "utf8") },
    { name: "00_INDEX/evidence-register.csv", data: Buffer.from(`\ufeff${csvRows}`, "utf8") },
  );

  const zip = createZip(entries);
  const filename = `WASCO-HANDOVER-${safe(project.code || project.name)}-${new Date().toISOString().slice(0, 10)}.zip`;
  return new Response(new Uint8Array(zip), { status: 200, headers: { "Content-Type": "application/zip", "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "no-store" } });
}
