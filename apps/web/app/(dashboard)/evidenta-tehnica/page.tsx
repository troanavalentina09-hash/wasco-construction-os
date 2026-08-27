/* eslint-disable @typescript-eslint/no-explicit-any */
import { AlertTriangle, Fingerprint, GitCompareArrows, ShieldCheck } from "lucide-react";
import PageHeader from "@/components/shared/page-header";
import StatCard from "@/components/shared/stat-card";
import EntityWorkspace, { type ColumnConfig, type FieldConfig } from "@/components/crud/entity-workspace";
import RequirementsExtractor from "@/components/technical/requirements-extractor";
import EvidenceRegister from "@/components/technical/evidence-register";
import FindingActions from "@/components/technical/finding-actions";
import ComplianceApply from "@/components/technical/compliance-apply";
import CompliancePackInstaller from "@/components/technical/compliance-pack-installer";
import RealityCheck from "@/components/technical/reality-check";
import CertificateMatcher from "@/components/technical/certificate-matcher";
import GraphExplorer from "@/components/technical/graph-explorer";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

const option = (value: string, label?: string) => ({ value, label: label ?? value });

export default async function TechnicalEvidencePage() {
  const context = await getAppContext();
  const supabase = await createClient();
  const [projectsRes, documentsRes, assetsRes, locationsRes, tasksRes, inspectionsRes, photosRes, requirementsRes, evidenceRes, findingsRes, changesRes, readinessRes, linksRes, correspondenceRes, complianceRes, lotsRes, graphRes] = await Promise.all([
    supabase.from("projects").select("id,name,code").eq("company_id", context.companyId).neq("status", "archived").order("name"),
    supabase.from("documents").select("id,project_id,title,number,revision").eq("company_id", context.companyId).order("created_at", { ascending: false }).limit(3000),
    supabase.from("project_assets").select("id,project_id,qr_code,name").eq("company_id", context.companyId).order("name").limit(5000),
    supabase.from("technical_locations").select("id,project_id,parent_id,location_type,code,name,external_ref,sort_order").eq("company_id", context.companyId).order("sort_order").order("name").limit(5000),
    supabase.from("tasks").select("id,project_id,title").eq("company_id", context.companyId).neq("status", "not_applicable").order("title").limit(5000),
    supabase.from("quality_inspections").select("id,project_id,code,inspection_type").eq("company_id", context.companyId).order("created_at", { ascending: false }).limit(3000),
    supabase.from("field_photos").select("id,project_id,caption,file_name,taken_at").eq("company_id", context.companyId).order("taken_at", { ascending: false }).limit(3000),
    supabase.from("technical_requirements").select("*").eq("company_id", context.companyId).order("created_at", { ascending: false }).limit(5000),
    supabase.from("technical_evidence").select("*").eq("company_id", context.companyId).order("created_at", { ascending: false }).limit(5000),
    supabase.from("technical_findings").select("*").eq("company_id", context.companyId).order("created_at", { ascending: false }).limit(3000),
    supabase.from("technical_revision_changes").select("*").eq("company_id", context.companyId).order("created_at", { ascending: false }).limit(3000),
    supabase.from("technical_project_readiness").select("*").eq("company_id", context.companyId),
    supabase.from("technical_requirement_evidence").select("id,requirement_id,evidence_id,relation_type,accepted,comment,verified_at").limit(10000),
    supabase.from("project_correspondence").select("*").eq("company_id", context.companyId).order("received_at", { ascending: false }).limit(2000),
    supabase.from("technical_compliance_library").select("*").eq("company_id", context.companyId).order("source_title").limit(3000),
    supabase.from("technical_material_lots").select("id,project_id,lot_number,batch_number,manufacturer,model,delivery_note").eq("company_id", context.companyId).order("created_at", { ascending: false }).limit(5000),
    supabase.from("technical_graph_edges").select("id,project_id,from_type,from_id,relation_type,to_type,to_id").eq("company_id", context.companyId).order("created_at", { ascending: false }).limit(10000),
  ]);
  const projects = projectsRes.data ?? [];
  const documents = documentsRes.data ?? [];
  const assets = assetsRes.data ?? [];
  const locations = locationsRes.data ?? [];
  const tasks = tasksRes.data ?? [];
  const inspections = inspectionsRes.data ?? [];
  const photos = photosRes.data ?? [];
  const requirements = requirementsRes.data ?? [];
  const evidence = evidenceRes.data ?? [];
  const findings = findingsRes.data ?? [];
  const changes = changesRes.data ?? [];
  const readiness = readinessRes.data ?? [];
  const links = linksRes.data ?? [];
  const correspondence = correspondenceRes.data ?? [];
  const compliance = complianceRes.data ?? [];
  const lots = lotsRes.data ?? [];
  const graph = graphRes.data ?? [];

  const projectName = new Map(projects.map((x) => [x.id, x.name]));
  const documentName = new Map(documents.map((x) => [x.id, `${x.title}${x.revision ? ` · REV ${x.revision}` : ""}`]));
  const locationName = new Map(locations.map((x) => [x.id, `${x.code ?? ""} ${x.name}`.trim()]));
  const assetName = new Map(assets.map((x) => [x.id, `${x.qr_code} · ${x.name}`]));
  const acceptedByRequirement = new Map<string, number>();
  for (const link of links) if (link.accepted) acceptedByRequirement.set(link.requirement_id, (acceptedByRequirement.get(link.requirement_id) ?? 0) + 1);
  const requirementRows = requirements.map((row: any) => ({ ...row, project_name: projectName.get(row.project_id) ?? "—", source_document_name: row.source_document_id ? documentName.get(row.source_document_id) ?? "—" : "—", location_name: row.location_id ? locationName.get(row.location_id) ?? "—" : "—", asset_name: row.asset_id ? assetName.get(row.asset_id) ?? "—" : "—", accepted_evidence: acceptedByRequirement.get(row.id) ?? 0, coverage_status: (acceptedByRequirement.get(row.id) ?? 0) > 0 ? "covered" : "missing" }));
  const evidenceRows = evidence.map((row: any) => ({ ...row, project_name: projectName.get(row.project_id) ?? "—", asset_name: row.asset_id ? assetName.get(row.asset_id) ?? "—" : "—", location_name: row.location_id ? locationName.get(row.location_id) ?? "—" : "—", hash_short: row.source_sha256 ? `${String(row.source_sha256).slice(0, 16)}…` : "—" }));
  const findingRows = findings.map((row: any) => ({ ...row, project_name: projectName.get(row.project_id) ?? "—", asset_name: row.asset_id ? assetName.get(row.asset_id) ?? "—" : "—", location_name: row.location_id ? locationName.get(row.location_id) ?? "—" : "—" }));
  const changeRows = changes.map((row: any) => ({ ...row, project_name: projectName.get(row.project_id) ?? "—", asset_name: row.asset_id ? assetName.get(row.asset_id) ?? "—" : "—", location_name: row.location_id ? locationName.get(row.location_id) ?? "—" : "—" }));
  const correspondenceRows = correspondence.map((row: any) => ({ ...row, project_name: projectName.get(row.project_id) ?? "—" }));

  const activeRequirements = readiness.reduce((sum: number, x: any) => sum + Number(x.active_requirements ?? 0), 0);
  const coveredRequirements = readiness.reduce((sum: number, x: any) => sum + Number(x.covered_requirements ?? 0), 0);
  const evidenceCoverage = activeRequirements ? (coveredRequirements / activeRequirements) * 100 : 100;
  const handoverReq = readiness.reduce((sum: number, x: any) => sum + Number(x.handover_requirements ?? 0), 0);
  const handoverCovered = readiness.reduce((sum: number, x: any) => sum + Number(x.covered_handover ?? 0), 0);
  const handoverCoverage = handoverReq ? (handoverCovered / handoverReq) * 100 : 100;
  const missing = readiness.reduce((sum: number, x: any) => sum + Number(x.missing_evidence ?? 0), 0);
  const openFindings = findings.filter((x: any) => ["needs_review", "confirmed"].includes(x.human_status)).length;

  const projectOptions = projects.map((x) => option(x.id, `${x.code ?? ""} · ${x.name}`));
  const documentOptions = documents.map((x) => option(x.id, `${x.number ?? ""} ${x.title}${x.revision ? ` · REV ${x.revision}` : ""}`.trim()));
  const assetOptions = assets.map((x) => option(x.id, `${x.qr_code} · ${x.name}`));
  const locationOptions = locations.map((x) => option(x.id, `${x.code ?? ""} · ${x.name}`.replace(/^ · /, "")));
  const taskOptions = tasks.map((x) => option(x.id, x.title));
  const requirementOptions = requirements.map((x: any) => option(x.id, `${x.code ?? "REQ"} · ${x.title}`));
  const evidenceOptions = evidence.map((x: any) => option(x.id, `${x.evidence_type} · ${x.title}`));

  const requirementFields: FieldConfig[] = [
    { key: "project_id", label: "Proiect", type: "select", required: true, options: projectOptions },
    { key: "code", label: "Cod" },
    { key: "title", label: "Titlu", required: true, colSpan: 2 },
    { key: "requirement_type", label: "Tip", type: "select", required: true, defaultValue: "technical", options: ["technical","contractual","quality","safety","handover","normative"].map((x) => option(x)) },
    { key: "required_stage", label: "Etapă", type: "select", required: true, defaultValue: "execution", options: ["design","procurement","execution","testing","commissioning","handover","operation"].map((x) => option(x)) },
    { key: "specialty", label: "Specialitate" }, { key: "system", label: "Sistem" }, { key: "work_package", label: "Pachet" },
    { key: "asset_id", label: "Asset", type: "select", options: assetOptions }, { key: "location_id", label: "Locație", type: "select", options: locationOptions }, { key: "task_id", label: "Task", type: "select", options: taskOptions },
    { key: "requirement_text", label: "Cerință", type: "textarea", required: true, colSpan: 2 },
    { key: "acceptance_criteria", label: "Criteriu de acceptare", type: "textarea", colSpan: 2 },
    { key: "required_evidence", label: "Dovadă necesară", type: "textarea", colSpan: 2 },
    { key: "blocking_before_close", label: "Blochează închiderea/acoperirea", type: "boolean", defaultValue: "false" },
    { key: "source_document_id", label: "Document sursă", type: "select", options: documentOptions },
    { key: "source_reference", label: "Referință exactă", colSpan: 2 }, { key: "source_page", label: "Pagina" }, { key: "source_section", label: "Secțiunea" },
    { key: "source_excerpt", label: "Fragment sursă", type: "textarea", colSpan: 2 },
    { key: "extraction_method", label: "Metodă", type: "select", required: true, defaultValue: "manual", options: ["manual","local","openai","vcad","import"].map((x) => option(x)) },
    { key: "ai_confidence", label: "Confidence %", type: "number", min: 0, max: 100, step: 0.1 },
    { key: "human_validation_status", label: "Validare umană", type: "select", required: true, defaultValue: "pending", options: ["pending","validated","rejected"].map((x) => option(x)) },
    { key: "status", label: "Status", type: "select", required: true, defaultValue: "active", options: ["active","waived","closed"].map((x) => option(x)) }, { key: "due_date", label: "Termen", type: "date" },
  ];
  const requirementCols: ColumnConfig[] = [{ key: "code", label: "Cod" }, { key: "project_name", label: "Proiect" }, { key: "title", label: "Cerință" }, { key: "required_stage", label: "Etapă" }, { key: "coverage_status", label: "Evidence", kind: "status" }, { key: "accepted_evidence", label: "Dovezi", kind: "number" }, { key: "human_validation_status", label: "Validare", kind: "status" }, { key: "source_reference", label: "Provenance" }];

  const evidenceFields: FieldConfig[] = [{ key: "project_id", label: "Proiect", type: "select", required: true, options: projectOptions }, { key: "evidence_type", label: "Tip", type: "select", required: true, options: ["document","photo","inspection","test","certificate","dop","pif","commissioning","as_built","warranty","email","other"].map((x) => option(x)) }, { key: "title", label: "Titlu", required: true, colSpan: 2 }, { key: "description", label: "Descriere", type: "textarea", colSpan: 2 }, { key: "asset_id", label: "Asset", type: "select", options: assetOptions }, { key: "location_id", label: "Locație", type: "select", options: locationOptions }, { key: "verification_status", label: "Verificare", type: "select", required: true, defaultValue: "pending", options: ["pending","verified","rejected","expired"].map((x) => option(x)) }, { key: "ai_confidence", label: "Confidence %", type: "number", min: 0, max: 100, step: 0.1 }];
  const evidenceCols: ColumnConfig[] = [{ key: "title", label: "Dovadă" }, { key: "project_name", label: "Proiect" }, { key: "evidence_type", label: "Tip" }, { key: "asset_name", label: "Asset" }, { key: "location_name", label: "Locație" }, { key: "verification_status", label: "Verificare", kind: "status" }, { key: "hash_short", label: "SHA-256" }];

  const linkRows = links.map((row: any) => ({ ...row, requirement_label: requirementOptions.find((x) => x.value === row.requirement_id)?.label ?? "—", evidence_label: evidenceOptions.find((x) => x.value === row.evidence_id)?.label ?? "—" }));
  const linkFields: FieldConfig[] = [{ key: "requirement_id", label: "Cerință", type: "select", required: true, options: requirementOptions }, { key: "evidence_id", label: "Dovadă", type: "select", required: true, options: evidenceOptions }, { key: "relation_type", label: "Relație", type: "select", required: true, defaultValue: "supports", options: ["supports","proves","contradicts","supersedes"].map((x) => option(x)) }, { key: "accepted", label: "Acceptată", type: "boolean", defaultValue: "false" }, { key: "comment", label: "Comentariu", type: "textarea", colSpan: 2 }];
  const linkCols: ColumnConfig[] = [{ key: "requirement_label", label: "Cerință" }, { key: "evidence_label", label: "Dovadă" }, { key: "relation_type", label: "Relație" }, { key: "accepted", label: "Acceptată" }, { key: "verified_at", label: "Verificată", kind: "date" }];

  const findingFields: FieldConfig[] = [{ key: "project_id", label: "Proiect", type: "select", required: true, options: projectOptions }, { key: "finding_type", label: "Tip", type: "select", required: true, options: ["potential_nonconformity","missing_evidence","certificate_mismatch","design_vs_reality","revision_impact","technical_risk"].map((x) => option(x)) }, { key: "severity", label: "Severitate", type: "select", required: true, options: ["low","medium","high","critical"].map((x) => option(x)) }, { key: "title", label: "Titlu", required: true, colSpan: 2 }, { key: "description", label: "Descriere", type: "textarea", colSpan: 2 }, { key: "requirement_id", label: "Cerință", type: "select", options: requirementOptions }, { key: "evidence_id", label: "Dovadă", type: "select", options: evidenceOptions }, { key: "asset_id", label: "Asset", type: "select", options: assetOptions }, { key: "location_id", label: "Locație", type: "select", options: locationOptions }, { key: "expected_value", label: "Așteptat" }, { key: "observed_value", label: "Observat" }, { key: "ai_confidence", label: "Confidence %", type: "number", min: 0, max: 100, step: 0.1 }, { key: "human_status", label: "Review", type: "select", required: true, defaultValue: "needs_review", options: ["needs_review","confirmed","dismissed","resolved"].map((x) => option(x)) }, { key: "reviewer_comment", label: "Comentariu reviewer", type: "textarea", colSpan: 2 }];
  const findingCols: ColumnConfig[] = [{ key: "title", label: "Constatare" }, { key: "project_name", label: "Proiect" }, { key: "finding_type", label: "Tip" }, { key: "severity", label: "Severitate", kind: "status" }, { key: "expected_value", label: "Așteptat" }, { key: "observed_value", label: "Observat" }, { key: "human_status", label: "Review", kind: "status" }, { key: "wasco_action_type", label: "Acțiune" }];

  const changeFields: FieldConfig[] = [{ key: "project_id", label: "Proiect", type: "select", required: true, options: projectOptions }, { key: "change_type", label: "Tip schimbare", type: "select", required: true, options: ["added","removed","modified","relocated","resized"].map((x) => option(x)) }, { key: "element_type", label: "Tip element" }, { key: "element_ref", label: "Referință element" }, { key: "asset_id", label: "Asset", type: "select", options: assetOptions }, { key: "location_id", label: "Locație", type: "select", options: locationOptions }, { key: "before_value", label: "Înainte", type: "textarea" }, { key: "after_value", label: "După", type: "textarea" }, { key: "execution_impact", label: "Impact execuție", type: "select", required: true, defaultValue: "unknown", options: ["unknown","none","not_executed","executed_rework","commercial_review"].map((x) => option(x)) }, { key: "ai_confidence", label: "Confidence %", type: "number", min: 0, max: 100, step: 0.1 }, { key: "status", label: "Status", type: "select", required: true, defaultValue: "needs_review", options: ["needs_review","accepted","dismissed","actioned"].map((x) => option(x)) }, { key: "source", label: "Sursă", type: "select", required: true, defaultValue: "manual", options: ["manual","vcad","ai"].map((x) => option(x)) }];
  const changeCols: ColumnConfig[] = [{ key: "project_name", label: "Proiect" }, { key: "change_type", label: "Schimbare" }, { key: "element_type", label: "Element" }, { key: "element_ref", label: "Ref." }, { key: "before_value", label: "Înainte" }, { key: "after_value", label: "După" }, { key: "execution_impact", label: "Impact" }, { key: "status", label: "Status", kind: "status" }];

  const correspondenceFields: FieldConfig[] = [{ key: "project_id", label: "Proiect", type: "select", required: true, options: projectOptions }, { key: "direction", label: "Direcție", type: "select", required: true, defaultValue: "inbound", options: ["inbound","outbound"].map((x) => option(x)) }, { key: "channel", label: "Canal", type: "select", required: true, defaultValue: "email", options: ["email","letter","site_instruction","meeting"].map((x) => option(x)) }, { key: "sender", label: "Expeditor" }, { key: "recipients", label: "Destinatari" }, { key: "subject", label: "Subiect", required: true, colSpan: 2 }, { key: "body_text", label: "Conținut", type: "textarea", colSpan: 2 }, { key: "classification", label: "Clasificare", type: "select", required: true, defaultValue: "general", options: ["general","approval","site_instruction","change","delay","rfi"].map((x) => option(x)) }, { key: "received_at", label: "Data", type: "date" }];
  const correspondenceCols: ColumnConfig[] = [{ key: "project_name", label: "Proiect" }, { key: "received_at", label: "Data", kind: "date" }, { key: "sender", label: "De la" }, { key: "subject", label: "Subiect" }, { key: "classification", label: "Clasificare", kind: "status" }, { key: "channel", label: "Canal" }];

  const complianceFields: FieldConfig[] = [
    { key: "jurisdiction", label: "Jurisdicție", defaultValue: "RO", required: true }, { key: "specialty", label: "Specialitate" }, { key: "system", label: "Sistem" },
    { key: "source_title", label: "Sursa / documentul", required: true, colSpan: 2 }, { key: "source_reference", label: "Referință / ediție", required: true }, { key: "source_clause", label: "Clauză / articol" },
    { key: "source_document_id", label: "Document intern sursă", type: "select", options: documentOptions }, { key: "requirement_title", label: "Titlu cerință", required: true, colSpan: 2 },
    { key: "requirement_text", label: "Cerință", type: "textarea", required: true, colSpan: 2 }, { key: "acceptance_criteria", label: "Criteriu acceptare", type: "textarea", colSpan: 2 },
    { key: "required_evidence", label: "Dovadă necesară", type: "textarea", colSpan: 2 }, { key: "required_stage", label: "Etapă", type: "select", required: true, defaultValue: "execution", options: ["design","procurement","execution","testing","commissioning","handover","operation"].map((x)=>option(x)) },
    { key: "blocking_before_close", label: "Blochează acoperirea/închiderea", type: "boolean", defaultValue: "false" }, { key: "effective_from", label: "Valabil de la", type: "date" }, { key: "effective_to", label: "Valabil până la", type: "date" },
    { key: "status", label: "Status", type: "select", required: true, defaultValue: "active", options: ["active","inactive","superseded"].map((x)=>option(x)) }, { key: "notes", label: "Note", type: "textarea", colSpan: 2 },
  ];
  const complianceCols: ColumnConfig[] = [{ key: "source_title", label: "Sursă" }, { key: "source_reference", label: "Referință" }, { key: "source_clause", label: "Clauză" }, { key: "requirement_title", label: "Cerință" }, { key: "specialty", label: "Specialitate" }, { key: "required_stage", label: "Etapă" }, { key: "status", label: "Status", kind: "status" }];

  return <main className="mx-auto max-w-[1680px] space-y-8 p-4 sm:p-6 lg:p-8">
    <PageHeader eyebrow="Technical Truth / Evidence" title="Dovadă & conformitate" description="Ce trebuia executat → ce s-a executat → ce dovadă există → de unde vine cerința → ce acțiune trebuie creată în WASCO. AI-ul propune; validarea tehnică rămâne umană."/>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Evidence Coverage" value={`${evidenceCoverage.toFixed(1)}%`} note={`${coveredRequirements}/${activeRequirements} cerințe acoperite`} icon={Fingerprint}/><StatCard label="Handover Readiness" value={`${handoverCoverage.toFixed(1)}%`} note={`${handoverCovered}/${handoverReq} cerințe handover`} icon={ShieldCheck}/><StatCard label="Dovezi lipsă" value={String(missing)} note="cerințe active fără dovadă acceptată" icon={AlertTriangle}/><StatCard label="Schimbări de verificat" value={String(changes.filter((x: any) => x.status === "needs_review").length)} note={`${openFindings} constatări deschise`} icon={GitCompareArrows}/></section>
    <CompliancePackInstaller companyId={context.companyId} currentCount={compliance.length}/>
    <ComplianceApply projects={projects} assets={assets} locations={locations} library={compliance as any}/>
    <RealityCheck companyId={context.companyId} userId={context.userId} projects={projects} requirements={requirements as any} evidence={evidence as any}/>
    <CertificateMatcher companyId={context.companyId} userId={context.userId} lots={lots as any}/>
    <GraphExplorer projects={projects} edges={graph as any}/>
    <RequirementsExtractor companyId={context.companyId} userId={context.userId} projects={projects} documents={documents}/>
    <EvidenceRegister projects={projects} requirements={requirements} documents={documents} photos={photos} inspections={inspections} tasks={tasks} assets={assets} locations={locations}/>
    <FindingActions findings={findings.filter((x: any) => x.human_status !== "resolved" && x.human_status !== "dismissed").slice(0, 50)}/>
    <section><h2 className="mb-3 text-xl font-black">Bibliotecă de compliance</h2><EntityWorkspace table="technical_compliance_library" rows={compliance as any} fields={complianceFields} columns={complianceCols} insertValues={{ company_id: context.companyId, created_by: context.userId }} updateValues={{ updated_at: new Date().toISOString() }} searchKeys={["source_title","source_reference","source_clause","requirement_title","requirement_text","specialty","system"]} pageSize={60} addLabel="Regulă nouă" exportFileName="wasco-compliance-library"/></section>
    <section><h2 className="mb-3 text-xl font-black">Cerințe & provenance</h2><EntityWorkspace table="technical_requirements" rows={requirementRows as any} fields={requirementFields} columns={requirementCols} insertValues={{ company_id: context.companyId, created_by: context.userId }} updateValues={{ updated_at: new Date().toISOString() }} searchKeys={["code","title","project_name","requirement_text","source_reference","source_excerpt","asset_name","location_name"]} filters={[{ key: "required_stage", label: "Etapă", options: ["design","procurement","execution","testing","commissioning","handover","operation"].map((x) => option(x)) }, { key: "coverage_status", label: "Evidence", options: [option("covered","Acoperită"),option("missing","Lipsă")] }]} pageSize={80} addLabel="Cerință nouă" exportFileName="wasco-technical-requirements"/></section>
    <section><h2 className="mb-3 text-xl font-black">Evidence Register</h2><EntityWorkspace table="technical_evidence" rows={evidenceRows as any} fields={evidenceFields} columns={evidenceCols} insertValues={{ company_id: context.companyId, created_by: context.userId }} updateValues={{ updated_at: new Date().toISOString() }} searchKeys={["title","project_name","evidence_type","asset_name","location_name","source_sha256"]} pageSize={80} addLabel="Dovadă manuală" exportFileName="wasco-evidence"/></section>
    <section><h2 className="mb-3 text-xl font-black">Legături cerință ↔ dovadă</h2><EntityWorkspace table="technical_requirement_evidence" rows={linkRows as any} fields={linkFields} columns={linkCols} searchKeys={["requirement_label","evidence_label","comment"]} pageSize={100} addLabel="Leagă dovadă"/></section>
    <section><h2 className="mb-3 text-xl font-black">Constatări tehnice</h2><EntityWorkspace table="technical_findings" rows={findingRows as any} fields={findingFields} columns={findingCols} insertValues={{ company_id: context.companyId, created_by: context.userId }} updateValues={{ updated_at: new Date().toISOString() }} searchKeys={["title","description","project_name","finding_type","expected_value","observed_value","asset_name","location_name"]} pageSize={80} addLabel="Constatare nouă" exportFileName="wasco-technical-findings"/></section>
    <section><h2 className="mb-3 text-xl font-black">Revision Intelligence</h2><EntityWorkspace table="technical_revision_changes" rows={changeRows as any} fields={changeFields} columns={changeCols} insertValues={{ company_id: context.companyId, created_by: context.userId }} updateValues={{ updated_at: new Date().toISOString() }} searchKeys={["project_name","element_type","element_ref","before_value","after_value","asset_name","location_name"]} pageSize={80} addLabel="Schimbare tehnică" exportFileName="wasco-revision-changes"/></section>
    <section><h2 className="mb-3 text-xl font-black">Corespondență ca dovadă</h2><EntityWorkspace table="project_correspondence" rows={correspondenceRows as any} fields={correspondenceFields} columns={correspondenceCols} insertValues={{ company_id: context.companyId, created_by: context.userId }} searchKeys={["project_name","sender","recipients","subject","body_text","classification"]} pageSize={80} addLabel="Corespondență" exportFileName="wasco-correspondence"/></section>
  </main>;
}
