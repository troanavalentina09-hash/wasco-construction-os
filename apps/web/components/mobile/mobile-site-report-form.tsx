"use client";

import { useEffect, useState } from "react";
import { CloudSun, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { queueSiteReport } from "@/lib/offline/field-queue";

type Project = { id: string; name: string; progress: number | null };
type Props = { companyId: string; userId: string; projects: Project[] };

export default function MobileSiteReportForm({ companyId, userId, projects }: Props) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [weather, setWeather] = useState("");
  const [workers, setWorkers] = useState("0");
  const [progress, setProgress] = useState(projects[0]?.progress ? String(projects[0].progress) : "");
  const [works, setWorks] = useState("");
  const [blockers, setBlockers] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  async function save() {
    if (!projectId) return setMessage("Selectează proiectul.");
    if (!works.trim()) return setMessage("Completează lucrările executate.");
    const payload = {
      company_id: companyId, project_id: projectId, report_date: new Date().toISOString().slice(0, 10),
      weather: weather.trim() || null, workers_count: Number(workers || 0),
      progress_percent: progress === "" ? null : Number(progress),
      summary: works.trim().slice(0, 180), works_performed: works.trim(), blockers: blockers.trim() || null,
      notes: notes.trim() || null, created_by: userId, submitted_from: "pwa",
    };
    setBusy(true);
    if (!online) {
      await queueSiteReport(payload);
      window.dispatchEvent(new CustomEvent("wasco:offline-queued"));
      setBusy(false); setMessage("Raportul a fost salvat offline și va fi sincronizat automat.");
      setWorks(""); setBlockers(""); setNotes("");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.from("site_reports").insert(payload);
    setBusy(false);
    if (error) return setMessage(error.message);
    setMessage("Raportul de șantier a fost salvat.");
    setWorks(""); setBlockers(""); setNotes("");
  }

  return (
    <div className="space-y-4">
      <label><span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">Proiect</span><select value={projectId} onChange={(e) => { setProjectId(e.target.value); const p = projects.find((x) => x.id === e.target.value); setProgress(p?.progress ? String(p.progress) : ""); }} className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-bold">{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <div className="grid grid-cols-2 gap-3">
        <label><span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">Meteo</span><div className="relative"><CloudSun className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17}/><input value={weather} onChange={(e) => setWeather(e.target.value)} placeholder="Senin, 24°C" className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-9 pr-3 text-sm"/></div></label>
        <label><span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">Personal</span><input type="number" min="0" value={workers} onChange={(e) => setWorkers(e.target.value)} className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm"/></label>
      </div>
      <label><span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">Progres proiect %</span><input type="number" min="0" max="100" value={progress} onChange={(e) => setProgress(e.target.value)} className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm"/></label>
      <label><span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">Lucrări executate *</span><textarea rows={5} value={works} onChange={(e) => setWorks(e.target.value)} placeholder="Ce s-a executat astăzi, pe zone și specialități..." className="w-full rounded-2xl border border-slate-200 bg-white p-3 text-sm"/></label>
      <label><span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">Blocaje / neconformități</span><textarea rows={3} value={blockers} onChange={(e) => setBlockers(e.target.value)} className="w-full rounded-2xl border border-slate-200 bg-white p-3 text-sm"/></label>
      <label><span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">Observații</span><textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-2xl border border-slate-200 bg-white p-3 text-sm"/></label>
      {message && <div className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-700">{message}</div>}
      <button type="button" disabled={busy || !projectId} onClick={() => void save()} className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-cyan-400 text-sm font-black text-slate-950 disabled:opacity-50"><Save size={18}/>{busy ? "Se salvează..." : online ? "Salvează raportul" : "Salvează offline"}</button>
    </div>
  );
}
