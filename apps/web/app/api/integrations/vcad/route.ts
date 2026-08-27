import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

type VcadLocation = { externalRef: string; code?: string | null; name: string; type?: string; parentExternalRef?: string | null; metadata?: Record<string, unknown> };
type VcadAsset = { externalRef: string; name: string; assetType?: string; manufacturer?: string | null; model?: string | null; serialNumber?: string | null; locationExternalRef?: string | null; designReference?: string | null; metadata?: Record<string, unknown> };
type VcadRequirement = { externalRef?: string; code?: string; title: string; requirementText: string; acceptanceCriteria?: string | null; requiredEvidence?: string | null; requiredStage?: string; blockingBeforeClose?: boolean; specialty?: string | null; system?: string | null; sourceReference?: string | null; sourcePage?: string | null; sourceSection?: string | null; sourceExcerpt?: string | null; assetExternalRef?: string | null; locationExternalRef?: string | null; confidence?: number | null };
type VcadChange = { changeType?: string; elementType?: string | null; elementRef?: string | null; beforeValue?: string | null; afterValue?: string | null; executionImpact?: string; confidence?: number | null; assetExternalRef?: string | null; locationExternalRef?: string | null; metadata?: Record<string, unknown> };
type Payload = { companyId?: string; projectId?: string; eventId?: string; eventType?: string; locations?: VcadLocation[]; assets?: VcadAsset[]; requirements?: VcadRequirement[]; revisionChanges?: VcadChange[] };

type DbError = { message?: string } | null;
function assertDb(error: DbError, context: string) {
  if (error) throw new Error(`${context}: ${error.message || "eroare DB"}`);
}

export async function POST(request: Request) {
  const configuredSecret = process.env.VCAD_INTEGRATION_SECRET;
  const providedSecret = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") || request.headers.get("x-wasco-integration-secret");
  if (!configuredSecret || !providedSecret || providedSecret !== configuredSecret) return NextResponse.json({ error: "Integrarea V-CAD nu este autorizată." }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY lipsește." }, { status: 503 });
  const body = (await request.json().catch(() => ({}))) as Payload;
  if (!body.companyId || !body.projectId) return NextResponse.json({ error: "companyId și projectId sunt obligatorii." }, { status: 400 });
  const { data: project, error: projectError } = await admin.from("projects").select("id,company_id").eq("id", body.projectId).eq("company_id", body.companyId).maybeSingle();
  if (projectError) return NextResponse.json({ error: projectError.message }, { status: 400 });
  if (!project) return NextResponse.json({ error: "Proiectul nu aparține companiei." }, { status: 403 });

  if (body.eventId) {
    const { data: existing, error } = await admin.from("integration_events").select("id,status,processed_at").eq("source", "vcad").eq("external_id", body.eventId).maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    if (existing) return NextResponse.json({ ok: true, duplicate: true, event: existing });
  }
  const { data: event, error: eventError } = await admin.from("integration_events").insert({ company_id: body.companyId, project_id: body.projectId, source: "vcad", event_type: body.eventType || "technical_snapshot", external_id: body.eventId || null, payload: body, status: "processing" }).select("id").single();
  if (eventError || !event) return NextResponse.json({ error: eventError?.message || "Evenimentul nu a putut fi înregistrat." }, { status: 400 });

  try {
    const locationMap = new Map<string, string>();
    for (const location of body.locations ?? []) {
      if (!location.externalRef || !location.name) continue;
      const { data: existing, error: lookupError } = await admin.from("technical_locations").select("id").eq("company_id", body.companyId).eq("project_id", body.projectId).eq("external_ref", location.externalRef).maybeSingle();
      assertDb(lookupError, `Lookup location ${location.externalRef}`);
      if (existing) {
        const { error } = await admin.from("technical_locations").update({ code: location.code ?? null, name: location.name, location_type: location.type || "zone", metadata: location.metadata || {}, updated_at: new Date().toISOString() }).eq("id", existing.id).eq("company_id", body.companyId).eq("project_id", body.projectId);
        assertDb(error, `Update location ${location.externalRef}`);
        locationMap.set(location.externalRef, existing.id);
      } else {
        const { data, error } = await admin.from("technical_locations").insert({ company_id: body.companyId, project_id: body.projectId, external_ref: location.externalRef, code: location.code ?? null, name: location.name, location_type: location.type || "zone", metadata: location.metadata || {} }).select("id").single();
        assertDb(error, `Insert location ${location.externalRef}`);
        if (!data) throw new Error(`Insert location ${location.externalRef}: fără ID`);
        locationMap.set(location.externalRef, data.id);
      }
    }
    for (const location of body.locations ?? []) {
      if (!location.parentExternalRef) continue;
      const id = locationMap.get(location.externalRef);
      const parentId = locationMap.get(location.parentExternalRef);
      if (!id || !parentId) throw new Error(`Ierarhie locație incompletă: ${location.externalRef} → ${location.parentExternalRef}`);
      const { error } = await admin.from("technical_locations").update({ parent_id: parentId, updated_at: new Date().toISOString() }).eq("id", id).eq("company_id", body.companyId).eq("project_id", body.projectId);
      assertDb(error, `Set parent ${location.externalRef}`);
    }

    const assetMap = new Map<string, string>();
    for (const asset of body.assets ?? []) {
      if (!asset.externalRef || !asset.name) continue;
      const locationId = asset.locationExternalRef ? locationMap.get(asset.locationExternalRef) ?? null : null;
      if (asset.locationExternalRef && !locationId) throw new Error(`Asset ${asset.externalRef}: locația ${asset.locationExternalRef} nu a fost rezolvată.`);
      const { data: existing, error: lookupError } = await admin.from("project_assets").select("id,qr_code").eq("company_id", body.companyId).eq("project_id", body.projectId).eq("external_ref", asset.externalRef).maybeSingle();
      assertDb(lookupError, `Lookup asset ${asset.externalRef}`);
      const values = { name: asset.name, asset_type: asset.assetType || "equipment", manufacturer: asset.manufacturer ?? null, model: asset.model ?? null, serial_number: asset.serialNumber ?? null, location_id: locationId, external_ref: asset.externalRef, design_reference: asset.designReference ?? null, passport_metadata: asset.metadata || {}, updated_at: new Date().toISOString() };
      if (existing) {
        const { error } = await admin.from("project_assets").update(values).eq("id", existing.id).eq("company_id", body.companyId).eq("project_id", body.projectId);
        assertDb(error, `Update asset ${asset.externalRef}`);
        assetMap.set(asset.externalRef, existing.id);
      } else {
        const qr = `VCAD:${body.projectId}:${asset.externalRef}`;
        const { data, error } = await admin.from("project_assets").insert({ company_id: body.companyId, project_id: body.projectId, qr_code: qr, ...values }).select("id").single();
        assertDb(error, `Insert asset ${asset.externalRef}`);
        if (!data) throw new Error(`Insert asset ${asset.externalRef}: fără ID`);
        assetMap.set(asset.externalRef, data.id);
      }
    }

    let requirementsProcessed = 0;
    for (const req of body.requirements ?? []) {
      if (!req.title || !req.requirementText) continue;
      const code = req.code || (req.externalRef ? `VCAD-${req.externalRef}`.slice(0, 120) : null);
      const assetId = req.assetExternalRef ? assetMap.get(req.assetExternalRef) ?? null : null;
      const locationId = req.locationExternalRef ? locationMap.get(req.locationExternalRef) ?? null : null;
      if (req.assetExternalRef && !assetId) throw new Error(`Requirement ${req.title}: asset ${req.assetExternalRef} nu a fost rezolvat.`);
      if (req.locationExternalRef && !locationId) throw new Error(`Requirement ${req.title}: locația ${req.locationExternalRef} nu a fost rezolvată.`);
      const values = {
        title: req.title, requirement_text: req.requirementText, acceptance_criteria: req.acceptanceCriteria ?? null, required_evidence: req.requiredEvidence ?? null, required_stage: req.requiredStage || "execution", blocking_before_close: Boolean(req.blockingBeforeClose), specialty: req.specialty ?? null, system: req.system ?? null, source_reference: req.sourceReference ?? null, source_page: req.sourcePage ?? null, source_section: req.sourceSection ?? null, source_excerpt: req.sourceExcerpt ?? null, extraction_method: "vcad", ai_confidence: req.confidence ?? null, human_validation_status: "pending", asset_id: assetId, location_id: locationId, updated_at: new Date().toISOString(),
      };
      const { data: existing, error: lookupError } = code
        ? await admin.from("technical_requirements").select("id").eq("company_id", body.companyId).eq("project_id", body.projectId).eq("code", code).maybeSingle()
        : { data: null, error: null };
      assertDb(lookupError, `Lookup requirement ${code ?? req.title}`);
      if (existing) {
        const { error } = await admin.from("technical_requirements").update(values).eq("id", existing.id).eq("company_id", body.companyId).eq("project_id", body.projectId);
        assertDb(error, `Update requirement ${code ?? req.title}`);
      } else {
        const { error } = await admin.from("technical_requirements").insert({ company_id: body.companyId, project_id: body.projectId, code, ...values });
        assertDb(error, `Insert requirement ${code ?? req.title}`);
      }
      requirementsProcessed += 1;
    }

    let changesProcessed = 0;
    for (const change of body.revisionChanges ?? []) {
      const assetId = change.assetExternalRef ? assetMap.get(change.assetExternalRef) ?? null : null;
      const locationId = change.locationExternalRef ? locationMap.get(change.locationExternalRef) ?? null : null;
      if (change.assetExternalRef && !assetId) throw new Error(`Revision change ${change.elementRef ?? ""}: asset nerecunoscut.`);
      if (change.locationExternalRef && !locationId) throw new Error(`Revision change ${change.elementRef ?? ""}: locație nerecunoscută.`);
      const { error } = await admin.from("technical_revision_changes").insert({ company_id: body.companyId, project_id: body.projectId, change_type: change.changeType || "modified", element_type: change.elementType ?? null, element_ref: change.elementRef ?? null, before_value: change.beforeValue ?? null, after_value: change.afterValue ?? null, execution_impact: change.executionImpact || "unknown", ai_confidence: change.confidence ?? null, asset_id: assetId, location_id: locationId, source: "vcad", metadata: change.metadata || {}, status: "needs_review" });
      assertDb(error, `Insert revision change ${change.elementRef ?? changesProcessed + 1}`);
      changesProcessed += 1;
    }

    const { error: completeError } = await admin.from("integration_events").update({ status: "processed", processed_at: new Date().toISOString(), error_message: null }).eq("id", event.id);
    assertDb(completeError, "Finalize V-CAD event");
    return NextResponse.json({ ok: true, eventId: event.id, processed: { locations: locationMap.size, assets: assetMap.size, requirements: requirementsProcessed, revisionChanges: changesProcessed } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown V-CAD processing error";
    await admin.from("integration_events").update({ status: "failed", error_message: message, processed_at: new Date().toISOString() }).eq("id", event.id);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
