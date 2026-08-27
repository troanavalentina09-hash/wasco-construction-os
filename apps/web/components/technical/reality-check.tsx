"use client";

import { useMemo, useState } from "react";
import { Camera, Save, ScanSearch } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Project = { id: string; name: string };
type Requirement = { id: string; project_id: string; title: string; requirement_text: string; acceptance_criteria?: string | null; asset_id?: string | null; location_id?: string | null };
type Evidence = { id: string; project_id: string; title: string; evidence_type: string; field_photo_id?: string | null; asset_id?: string | null; location_id?: string | null };
type Result = { observed_value: string; matches: boolean | null; severity: string; confidence: number; rationale: string };

export default function RealityCheck({ companyId, userId, projects, requirements, evidence }: { companyId: string; userId: string; projects: Project[]; requirements: Requirement[]; evidence: Evidence[] }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [requirementId, setRequirementId] = useState("");
  const [evidenceId, setEvidenceId] = useState("");
  const [expected, setExpected] = useState("");
  const [observed, setObserved] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const projectReqs = useMemo(()=>requirements.filter((x)=>x.project_id===projectId),[requirements,projectId]);
  const projectEvidence = useMemo(()=>evidence.filter((x)=>x.project_id===projectId),[evidence,projectId]);
  const selectedReq = requirements.find((x)=>x.id===requirementId);
  const selectedEvidence = evidence.find((x)=>x.id===evidenceId);

  function chooseRequirement(id: string) {
    setRequirementId(id); setResult(null);
    const req = requirements.find((x)=>x.id===id);
    setExpected(req ? [req.requirement_text, req.acceptance_criteria].filter(Boolean).join(" | Criteriu: ") : "");
  }

  async function analyze() {
    if (!projectId || !evidenceId || !expected.trim()) return setMessage("Selectează dovada și definește starea așteptată.");
    setBusy(true); setMessage(""); setResult(null);
    const response = await fetch("/api/technical/reality-check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId, evidenceId, requirementId: requirementId || null, expected, observed: observed || null }) });
    const data = await response.json() as { error?: string; result?: Result; mode?: string };
    setBusy(false);
    if (!response.ok || !data.result) return setMessage(data.error || "Analiza nu a reușit.");
    setResult(data.result); setMessage(`Rezultat ${data.mode === "openai" ? "AI" : "manual"}. Nu devine NCR/task până la confirmarea utilizatorului.`);
  }

  async function saveFinding() {
    if (!result || !projectId || !evidenceId) return;
    setBusy(true); setMessage("");
    const supabase = createClient();
    const { error } = await supabase.from("technical_findings").insert({
      company_id: companyId, project_id: projectId, finding_type: "design_vs_reality", severity: result.severity,
      title: result.matches === false ? "Diferență potențială între proiect și realitate" : "Verificare Reality vs Design",
      description: result.rationale, requirement_id: requirementId || null, evidence_id: evidenceId,
      asset_id: selectedEvidence?.asset_id ?? selectedReq?.asset_id ?? null, location_id: selectedEvidence?.location_id ?? selectedReq?.location_id ?? null,
      expected_value: expected, observed_value: result.observed_value, ai_confidence: result.confidence, human_status: "needs_review", created_by: userId,
    });
    setBusy(false);
    if (error) return setMessage(error.message);
    setMessage("Constatarea a fost salvată pentru verificare umană. De acolo poate fi transformată explicit în Task/Risk/NCR/RFI/Change.");
    setResult(null); window.location.reload();
  }

  return <section className="rounded-2xl border border-amber-100 bg-white p-5 shadow-sm">
    <div className="flex items-start gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700"><ScanSearch size={20}/></span><div><h2 className="font-black">Reality vs Design</h2><p className="mt-1 text-xs leading-5 text-slate-500">Compară o fotografie/evidence cu cerința de proiect. AI-ul produce doar o constatare propusă; un utilizator decide dacă devine acțiune WASCO.</p></div></div>
    <div className="mt-4 grid gap-3 md:grid-cols-2">
      <label><span className="mb-1 block text-xs font-black uppercase text-slate-500">Proiect</span><select value={projectId} onChange={(e)=>{setProjectId(e.target.value);setRequirementId("");setEvidenceId("");setExpected("");setResult(null);}} className="h-11 w-full rounded-xl border bg-white px-3 text-sm font-bold">{projects.map((x)=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
      <label><span className="mb-1 block text-xs font-black uppercase text-slate-500">Cerință</span><select value={requirementId} onChange={(e)=>chooseRequirement(e.target.value)} className="h-11 w-full rounded-xl border bg-white px-3 text-sm"><option value="">Fără cerință asociată</option>{projectReqs.map((x)=><option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
      <label className="md:col-span-2"><span className="mb-1 block text-xs font-black uppercase text-slate-500">Dovadă / fotografie</span><select value={evidenceId} onChange={(e)=>{setEvidenceId(e.target.value);setResult(null);}} className="h-11 w-full rounded-xl border bg-white px-3 text-sm"><option value="">Selectează</option>{projectEvidence.map((x)=><option key={x.id} value={x.id}>{x.field_photo_id ? "📷 " : ""}{x.evidence_type} · {x.title}</option>)}</select></label>
      <label className="md:col-span-2"><span className="mb-1 block text-xs font-black uppercase text-slate-500">Așteptat conform proiectului/sursei</span><textarea value={expected} onChange={(e)=>setExpected(e.target.value)} rows={3} className="w-full rounded-xl border p-3 text-sm"/></label>
      <label className="md:col-span-2"><span className="mb-1 block text-xs font-black uppercase text-slate-500">Observat manual (opțional)</span><textarea value={observed} onChange={(e)=>setObserved(e.target.value)} rows={2} placeholder="Dacă este completat, verificarea este manuală; dacă rămâne gol și dovada este foto, WASCO folosește AI Vision când cheia este configurată." className="w-full rounded-xl border p-3 text-sm"/></label>
    </div>
    <button type="button" disabled={busy || !evidenceId || !expected.trim()} onClick={()=>void analyze()} className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-black text-white disabled:opacity-40"><Camera size={17}/>{busy ? "Analizez..." : "Analizează"}</button>
    {result && <div className={`mt-4 rounded-xl border p-4 ${result.matches === false ? "border-red-200 bg-red-50" : "border-slate-200 bg-slate-50"}`}><div className="flex flex-wrap gap-2 text-xs font-black"><span>{result.matches === false ? "DIFERENȚĂ POTENȚIALĂ" : result.matches === true ? "POSIBIL MATCH" : "NECONCLUDENT"}</span><span>Confidence {result.confidence}%</span><span>Severitate {result.severity}</span></div><p className="mt-2 text-sm"><strong>Observat:</strong> {result.observed_value}</p><p className="mt-2 text-xs leading-5 text-slate-600">{result.rationale}</p><button type="button" onClick={()=>void saveFinding()} disabled={busy} className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl bg-amber-500 px-3 text-xs font-black text-slate-950"><Save size={15}/>Salvează pentru review uman</button></div>}
    {message && <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600">{message}</p>}
  </section>;
}
