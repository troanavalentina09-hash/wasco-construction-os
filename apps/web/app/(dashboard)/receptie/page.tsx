/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { AlertTriangle, CheckCircle2, FileArchive, ShieldCheck } from "lucide-react";
import PageHeader from "@/components/shared/page-header";
import StatCard from "@/components/shared/stat-card";
import HandoverExport from "@/components/technical/handover-export";
import BeforeCloseActions from "@/components/technical/before-close-actions";
import DocumentGenerator from "@/components/technical/document-generator";
import TechnicalAlertRunner from "@/components/technical/technical-alert-runner";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

function scoreClass(value: number) {
  if (value >= 90) return "text-emerald-700 bg-emerald-50";
  if (value >= 70) return "text-amber-700 bg-amber-50";
  return "text-red-700 bg-red-50";
}

export default async function HandoverPage() {
  const context = await getAppContext();
  const supabase = await createClient();
  const [projectsRes, readinessRes, requirementsRes, linksRes, assetsRes, templatesRes] = await Promise.all([
    supabase.from("projects").select("id,name,code,status,progress").eq("company_id", context.companyId).neq("status", "archived").order("name"),
    supabase.from("technical_project_readiness").select("*").eq("company_id", context.companyId),
    supabase.from("technical_requirements").select("id,project_id,code,title,required_stage,blocking_before_close,required_evidence,source_reference,due_date,status,task_id").eq("company_id", context.companyId).eq("status", "active").order("due_date", { ascending: true }).limit(10000),
    supabase.from("technical_requirement_evidence").select("requirement_id,accepted").eq("accepted", true).limit(20000),
    supabase.from("project_assets").select("id,project_id,qr_code,name,technical_status,commissioning_status,handover_status").eq("company_id", context.companyId).eq("status", "active").order("name").limit(10000),
    supabase.from("technical_document_templates").select("id,name,category,description,default_title,fields,sections").eq("active", true).order("category").order("name"),
  ]);
  const projects = projectsRes.data ?? []; const readiness = readinessRes.data ?? []; const requirements = requirementsRes.data ?? []; const links = linksRes.data ?? []; const assets = assetsRes.data ?? []; const templates = templatesRes.data ?? [];
  const acceptedReq = new Set(links.map((x) => x.requirement_id));
  const projectName = new Map(projects.map((x) => [x.id, `${x.code ?? ""} · ${x.name}`]));
  const readinessMap = new Map(readiness.map((x: any) => [x.project_id, x]));
  const beforeClose = requirements.filter((x) => x.blocking_before_close && !acceptedReq.has(x.id));
  const handoverMissing = requirements.filter((x) => x.required_stage === "handover" && !acceptedReq.has(x.id));
  const assetNotReady = assets.filter((x: any) => x.handover_status !== "ready" && x.handover_status !== "handed_over");
  const totalReq = readiness.reduce((sum: number, x: any) => sum + Number(x.active_requirements ?? 0), 0);
  const covered = readiness.reduce((sum: number, x: any) => sum + Number(x.covered_requirements ?? 0), 0);
  const handoverReq = readiness.reduce((sum: number, x: any) => sum + Number(x.handover_requirements ?? 0), 0);
  const handoverCovered = readiness.reduce((sum: number, x: any) => sum + Number(x.covered_handover ?? 0), 0);
  const activeExecution = readiness.reduce((sum: number, x: any) => sum + Number(x.active_execution_tasks ?? 0), 0);
  const blockedExecution = readiness.reduce((sum: number, x: any) => sum + Number(x.blocked_execution_tasks ?? 0), 0);
  const executionScore = activeExecution ? 100 * (activeExecution - blockedExecution) / activeExecution : 100;
  const evidenceScore = totalReq ? 100 * covered / totalReq : 100;
  const handoverScore = handoverReq ? 100 * handoverCovered / handoverReq : 100;

  return <main className="mx-auto max-w-[1600px] space-y-8 p-4 sm:p-6 lg:p-8">
    <PageHeader eyebrow="Closeout / Reception" title="Recepție & Handover" description="Evidence Coverage și Handover Readiness sunt calculate din cerințe și dovezi acceptate. WASCO evidențiază ce blochează acoperirea/închiderea și ce lipsește înainte de predare."/>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5"><StatCard label="Execution Readiness" value={`${executionScore.toFixed(1)}%`} note={`${blockedExecution}/${activeExecution} taskuri active blocate`} icon={CheckCircle2}/><StatCard label="Evidence Coverage" value={`${evidenceScore.toFixed(1)}%`} note={`${covered}/${totalReq} cerințe acoperite`} icon={ShieldCheck}/><StatCard label="Handover Readiness" value={`${handoverScore.toFixed(1)}%`} note={`${handoverCovered}/${handoverReq} cerințe de predare`} icon={FileArchive}/><StatCard label="Before-close blockers" value={String(beforeClose.length)} note="nu acoperi/închide înainte de rezolvare" icon={AlertTriangle}/><StatCard label="Assets not ready" value={String(assetNotReady.length)} note="asset-uri fără status ready/handed over" icon={FileArchive}/></section>
    <div className="grid gap-6 xl:grid-cols-2"><HandoverExport projects={projects}/><TechnicalAlertRunner/></div>
    <DocumentGenerator projects={projects} templates={templates as any}/>

    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-5 py-4"><h2 className="font-black">Readiness pe proiect</h2><p className="mt-1 text-xs text-slate-500">Execution Readiness este derivat din taskurile WASCO blocate; Evidence/Handover din cerințe și dovezi acceptate.</p></div>
      <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead className="bg-slate-50"><tr>{["Proiect","Execution","Evidence","Handover","Lipsă evidence","Lipsă handover","Before close","Findings","Revision changes"].map((x) => <th key={x} className="px-4 py-3 text-left text-xs font-black uppercase text-slate-500">{x}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{projects.map((project) => { const r: any = readinessMap.get(project.id) ?? {}; const ex = Number(r.execution_readiness ?? 100); const ev = Number(r.evidence_coverage ?? 100); const ho = Number(r.handover_readiness ?? 100); return <tr key={project.id}><td className="px-4 py-3"><Link href={`/proiecte/${project.id}`} className="font-black text-cyan-700">{projectName.get(project.id)}</Link></td><td className="px-4 py-3"><span className={`rounded-lg px-2 py-1 text-xs font-black ${scoreClass(ex)}`}>{ex.toFixed(1)}%</span></td><td className="px-4 py-3"><span className={`rounded-lg px-2 py-1 text-xs font-black ${scoreClass(ev)}`}>{ev.toFixed(1)}%</span></td><td className="px-4 py-3"><span className={`rounded-lg px-2 py-1 text-xs font-black ${scoreClass(ho)}`}>{ho.toFixed(1)}%</span></td><td className="px-4 py-3 font-bold">{Number(r.missing_evidence ?? 0)}</td><td className="px-4 py-3 font-bold">{Number(r.missing_handover ?? 0)}</td><td className="px-4 py-3 font-bold text-red-700">{Number(r.before_close_blockers ?? 0)}</td><td className="px-4 py-3">{Number(r.open_findings ?? 0)}</td><td className="px-4 py-3">{Number(r.unreviewed_changes ?? 0)}</td></tr>; })}</tbody></table></div>
    </section>

    <section className="grid gap-6 xl:grid-cols-2">
      <article className="overflow-hidden rounded-2xl border border-red-200 bg-white shadow-sm"><div className="border-b border-red-100 bg-red-50 px-5 py-4"><h2 className="font-black text-red-900">Before You Close It</h2><p className="mt-1 text-xs text-red-700">Cerințe marcate ca obligatorii înainte de acoperire/închidere și încă fără dovadă acceptată.</p></div><div className="max-h-[600px] divide-y divide-slate-100 overflow-y-auto"><BeforeCloseActions requirements={beforeClose.map((req)=>({...req,project_label:projectName.get(req.project_id)??"Proiect"}))}/></div></article>
      <article className="overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-sm"><div className="border-b border-amber-100 bg-amber-50 px-5 py-4"><h2 className="font-black text-amber-900">Lipsuri pentru handover</h2><p className="mt-1 text-xs text-amber-700">As-built, PIF, O&M, certificate, garanții și alte cerințe definite pentru etapa handover.</p></div><div className="max-h-[600px] divide-y divide-slate-100 overflow-y-auto">{handoverMissing.length === 0 ? <p className="p-6 text-sm text-slate-500">Nu există cerințe handover neacoperite.</p> : handoverMissing.map((req) => <div key={req.id} className="p-4"><p className="text-xs font-black text-amber-700">{projectName.get(req.project_id)} · {req.code ?? "REQ"}</p><p className="mt-1 text-sm font-bold">{req.title}</p><p className="mt-1 text-xs text-slate-500">{req.required_evidence || "Dovadă necesară nespecificată"}</p></div>)}</div></article>
    </section>

    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-black">Asset readiness</h2><p className="mt-1 text-xs text-slate-500">Primele asset-uri care încă nu sunt pregătite de predare.</p><div className="mt-4 grid gap-2 md:grid-cols-2 xl:grid-cols-3">{assetNotReady.slice(0, 60).map((asset: any) => <div key={asset.id} className="rounded-xl border bg-slate-50 p-3"><p className="text-xs font-black text-cyan-700">{projectName.get(asset.project_id)}</p><p className="mt-1 text-sm font-bold">{asset.qr_code} · {asset.name}</p><p className="mt-1 text-xs text-slate-500">Tehnic: {asset.technical_status} · Commissioning: {asset.commissioning_status} · Handover: {asset.handover_status}</p></div>)}</div>{assetNotReady.length > 60 && <p className="mt-3 text-xs font-bold text-slate-500">+ {assetNotReady.length - 60} asset-uri. Vezi Trasabilitate.</p>}</section>
  </main>;
}
