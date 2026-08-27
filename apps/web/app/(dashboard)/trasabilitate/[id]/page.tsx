/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Boxes, FileCheck2, Fingerprint, MapPinned, QrCode, ShieldAlert, Wrench } from "lucide-react";
import PageHeader from "@/components/shared/page-header";
import StatCard from "@/components/shared/stat-card";
import StatusPill from "@/components/shared/status-pill";
import { getAppContext } from "@/lib/app-context";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

function labelRelation(value: any, fallback = "—") {
  const row = Array.isArray(value) ? value[0] : value;
  return row ? `${row.code ? `${row.code} · ` : ""}${row.name ?? row.title ?? fallback}` : fallback;
}

export default async function AssetPassportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const context = await getAppContext();
  const supabase = await createClient();
  const [assetRes, requirementsRes, evidenceDirectRes, installationsRes, findingsRes, edgesRes] = await Promise.all([
    supabase.from("project_assets").select("*,projects(id,code,name),technical_locations(id,code,name,location_type)").eq("company_id", context.companyId).eq("id", id).maybeSingle(),
    supabase.from("technical_requirements").select("id,code,title,requirement_text,required_stage,required_evidence,source_reference,source_page,source_section,human_validation_status,status").eq("company_id", context.companyId).eq("asset_id", id).order("created_at", { ascending: false }).limit(1000),
    supabase.from("technical_evidence").select("id,evidence_type,title,verification_status,source_sha256,document_id,field_photo_id,captured_at,created_at").eq("company_id", context.companyId).eq("asset_id", id).order("created_at", { ascending: false }).limit(1000),
    supabase.from("technical_installations").select("id,material_lot_id,location_id,task_id,subcontractor_id,quantity,unit,installed_at,status,notes,technical_locations(code,name),tasks(title),subcontractors(name)").eq("company_id", context.companyId).eq("asset_id", id).order("installed_at", { ascending: false }).limit(1000),
    supabase.from("technical_findings").select("id,finding_type,severity,title,description,expected_value,observed_value,human_status,wasco_action_type,wasco_action_id,created_at").eq("company_id", context.companyId).eq("asset_id", id).order("created_at", { ascending: false }).limit(1000),
    supabase.from("technical_graph_edges").select("id,from_type,from_id,relation_type,to_type,to_id,metadata,created_at").eq("company_id", context.companyId).or(`and(from_type.eq.asset,from_id.eq.${id}),and(to_type.eq.asset,to_id.eq.${id})`).order("created_at", { ascending: false }).limit(500),
  ]);
  const asset: any = assetRes.data;
  if (!asset) notFound();
  const requirements: any[] = requirementsRes.data ?? [];
  const reqIds = requirements.map((r) => r.id);
  const { data: reqLinks = [] } = reqIds.length
    ? await supabase.from("technical_requirement_evidence").select("requirement_id,evidence_id,accepted").in("requirement_id", reqIds)
    : { data: [] as any[] };
  const linkedEvidenceIds = [...new Set((reqLinks ?? []).map((x: any) => x.evidence_id))];
  const directEvidence: any[] = evidenceDirectRes.data ?? [];
  const missingEvidenceIds = linkedEvidenceIds.filter((evidenceId) => !directEvidence.some((e) => e.id === evidenceId));
  const { data: linkedEvidence = [] } = missingEvidenceIds.length
    ? await supabase.from("technical_evidence").select("id,evidence_type,title,verification_status,source_sha256,document_id,field_photo_id,captured_at,created_at").eq("company_id", context.companyId).in("id", missingEvidenceIds)
    : { data: [] as any[] };
  const evidence = [...directEvidence, ...(linkedEvidence ?? [])];
  const acceptedByRequirement = new Set((reqLinks ?? []).filter((x: any) => x.accepted).map((x: any) => x.requirement_id));
  const installations: any[] = installationsRes.data ?? [];
  const lotIds = [...new Set(installations.map((x) => x.material_lot_id).filter(Boolean))] as string[];
  const { data: lots = [] } = lotIds.length
    ? await supabase.from("technical_material_lots").select("id,lot_number,batch_number,manufacturer,model,delivery_note,received_at,status,dop_document_id,certificate_document_id,technical_sheet_document_id,materials(sku,name)").eq("company_id", context.companyId).in("id", lotIds)
    : { data: [] as any[] };
  const lotMap = new Map((lots ?? []).map((x: any) => [x.id, x]));
  const findings: any[] = findingsRes.data ?? [];
  const openFindings = findings.filter((x) => ["needs_review", "confirmed"].includes(x.human_status));
  const coveredReq = requirements.filter((x) => acceptedByRequirement.has(x.id)).length;
  const evidenceCoverage = requirements.length ? (100 * coveredReq) / requirements.length : 100;
  const project = Array.isArray(asset.projects) ? asset.projects[0] : asset.projects;
  const location = Array.isArray(asset.technical_locations) ? asset.technical_locations[0] : asset.technical_locations;

  return <main className="mx-auto max-w-[1500px] space-y-7 p-4 sm:p-6 lg:p-8">
    <PageHeader eyebrow="Asset Digital Passport" title={`${asset.qr_code} · ${asset.name}`} description={[project?.code, project?.name, location ? `${location.code ?? ""} ${location.name}`.trim() : asset.location].filter(Boolean).join(" · ")} actions={<Link href="/trasabilitate" className="inline-flex h-11 items-center gap-2 rounded-xl border bg-white px-4 text-sm font-black"><ArrowLeft size={17}/>Înapoi la trasabilitate</Link>}/>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
      <StatCard label="Evidence Coverage" value={`${evidenceCoverage.toFixed(1)}%`} note={`${coveredReq}/${requirements.length} requirements acoperite`} icon={Fingerprint}/>
      <StatCard label="Dovezi" value={String(evidence.length)} note={`${evidence.filter((x) => x.verification_status === "verified").length} verificate`} icon={FileCheck2}/>
      <StatCard label="Instalări" value={String(installations.length)} note={`${lotIds.length} loturi distincte`} icon={Wrench}/>
      <StatCard label="Findings deschise" value={String(openFindings.length)} note={`${findings.length} total`} icon={ShieldAlert}/>
      <StatCard label="Commissioning" value={String(asset.commissioning_status ?? "not_started")} note="status asset" icon={QrCode}/>
      <StatCard label="Handover" value={String(asset.handover_status ?? "not_ready")} note="status asset" icon={Boxes}/>
    </section>

    <section className="grid gap-5 lg:grid-cols-3">
      <article className="rounded-2xl border bg-white p-5 shadow-sm lg:col-span-2"><h2 className="font-black">Identitate & proiect</h2><dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 xl:grid-cols-3">
        {[['Proiect',labelRelation(asset.projects)],['Locație tehnică',labelRelation(asset.technical_locations,asset.location ?? '—')],['Tip',asset.asset_type],['Producător',asset.manufacturer],['Model',asset.model],['Serie',asset.serial_number],['Referință proiect',asset.design_reference],['Referință V-CAD/BIM',asset.external_ref],['Instalat',formatDate(asset.installed_at)],['Garanție până la',formatDate(asset.warranty_expires_at)]].map(([k,v])=><div key={String(k)} className="rounded-xl bg-slate-50 p-3"><dt className="text-[10px] font-black uppercase text-slate-400">{k}</dt><dd className="mt-1 font-bold">{v || '—'}</dd></div>)}
      </dl></article>
      <article className="rounded-2xl border bg-white p-5 shadow-sm"><h2 className="font-black">Statusuri</h2><div className="mt-4 space-y-3 text-sm"><div className="flex items-center justify-between"><span>Registru</span><StatusPill status={asset.status}/></div><div className="flex items-center justify-between"><span>Tehnic</span><StatusPill status={asset.technical_status}/></div><div className="flex items-center justify-between"><span>Commissioning</span><StatusPill status={asset.commissioning_status}/></div><div className="flex items-center justify-between"><span>Handover</span><StatusPill status={asset.handover_status}/></div></div>{asset.notes && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">{asset.notes}</p>}</article>
    </section>

    <section className="grid gap-5 xl:grid-cols-2">
      <article className="overflow-hidden rounded-2xl border bg-white shadow-sm"><div className="border-b px-5 py-4"><h2 className="font-black">Requirements & provenance</h2></div><div className="max-h-[650px] divide-y overflow-y-auto">{requirements.length===0?<p className="p-5 text-sm text-slate-500">Nu sunt cerințe legate direct de acest asset.</p>:requirements.map((r)=><div key={r.id} className="p-4"><div className="flex items-center justify-between gap-3"><p className="text-xs font-black text-cyan-700">{r.code ?? 'REQ'} · {r.required_stage}</p><span className={`rounded-full px-2 py-1 text-[10px] font-black ${acceptedByRequirement.has(r.id)?'bg-emerald-50 text-emerald-700':'bg-amber-50 text-amber-700'}`}>{acceptedByRequirement.has(r.id)?'COVERED':'MISSING EVIDENCE'}</span></div><p className="mt-1 text-sm font-black">{r.title}</p><p className="mt-1 text-xs leading-5 text-slate-600">{r.requirement_text}</p><p className="mt-2 text-[11px] text-slate-500">Sursă: {r.source_reference || 'nespecificată'}{r.source_page?` · p. ${r.source_page}`:''}{r.source_section?` · § ${r.source_section}`:''}</p></div>)}</div></article>
      <article className="overflow-hidden rounded-2xl border bg-white shadow-sm"><div className="border-b px-5 py-4"><h2 className="font-black">Evidence</h2></div><div className="max-h-[650px] divide-y overflow-y-auto">{evidence.length===0?<p className="p-5 text-sm text-slate-500">Nu există dovezi asociate.</p>:evidence.map((e:any)=><div key={e.id} className="p-4"><div className="flex items-center justify-between gap-3"><p className="text-xs font-black uppercase text-cyan-700">{e.evidence_type}</p><StatusPill status={e.verification_status}/></div><p className="mt-1 text-sm font-bold">{e.title}</p><p className="mt-1 text-[11px] text-slate-500">{e.captured_at?`Capturat ${formatDate(e.captured_at)}`:`Înregistrat ${formatDate(e.created_at)}`}{e.source_sha256?` · SHA-256 ${String(e.source_sha256).slice(0,16)}…`:''}</p></div>)}</div></article>
    </section>

    <section className="grid gap-5 xl:grid-cols-2">
      <article className="overflow-hidden rounded-2xl border bg-white shadow-sm"><div className="border-b px-5 py-4"><h2 className="font-black">Genealogie material → instalare</h2></div><div className="divide-y">{installations.length===0?<p className="p-5 text-sm text-slate-500">Nu există instalări înregistrate.</p>:installations.map((inst:any)=>{const lot:any=inst.material_lot_id?lotMap.get(inst.material_lot_id):null;const material=lot?(Array.isArray(lot.materials)?lot.materials[0]:lot.materials):null;return <div key={inst.id} className="p-4"><p className="text-xs font-black text-cyan-700">{lot?.lot_number||lot?.batch_number||'Fără lot'} · {[lot?.manufacturer,lot?.model].filter(Boolean).join(' · ')||material?.name||'Material'}</p><p className="mt-1 text-sm font-bold">{inst.quantity} {inst.unit} · {labelRelation(inst.technical_locations)}</p><p className="mt-1 text-xs text-slate-500">Montat: {formatDate(inst.installed_at)} · Executant: {labelRelation(inst.subcontractors)} · Task: {labelRelation(inst.tasks)}</p><p className="mt-1 text-[11px] text-slate-500">Documente lot: {lot?.dop_document_id?'DoP ✓':'DoP —'} · {lot?.certificate_document_id?'Certificat ✓':'Certificat —'} · {lot?.technical_sheet_document_id?'Fișă ✓':'Fișă —'}</p></div>})}</div></article>
      <article className="overflow-hidden rounded-2xl border bg-white shadow-sm"><div className="border-b px-5 py-4"><h2 className="font-black">Findings & acțiuni WASCO</h2></div><div className="divide-y">{findings.length===0?<p className="p-5 text-sm text-slate-500">Nu există constatări pentru acest asset.</p>:findings.map((f:any)=><div key={f.id} className="p-4"><div className="flex items-center justify-between gap-3"><p className="text-xs font-black uppercase text-red-700">{f.finding_type} · {f.severity}</p><StatusPill status={f.human_status}/></div><p className="mt-1 text-sm font-bold">{f.title}</p><p className="mt-1 text-xs text-slate-500">Expected: {f.expected_value||'—'} · Observed: {f.observed_value||'—'}</p>{f.wasco_action_type&&<p className="mt-2 text-[11px] font-black text-cyan-700">Acțiune WASCO: {f.wasco_action_type} · {String(f.wasco_action_id??'')}</p>}</div>)}</div></article>
    </section>

    <section className="rounded-2xl border bg-white p-5 shadow-sm"><div className="flex items-center gap-2"><MapPinned size={18} className="text-cyan-700"/><h2 className="font-black">Technical Truth Graph — relații directe</h2></div><div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">{(edgesRes.data??[]).length===0?<p className="text-sm text-slate-500">Nu există încă relații graph directe.</p>:(edgesRes.data??[]).map((e:any)=><div key={e.id} className="rounded-xl bg-slate-50 p-3 text-xs"><p className="font-black text-cyan-700">{e.relation_type}</p><p className="mt-1 text-slate-600">{e.from_type}:{String(e.from_id).slice(0,8)} → {e.to_type}:{String(e.to_id).slice(0,8)}</p></div>)}</div></section>
  </main>;
}
