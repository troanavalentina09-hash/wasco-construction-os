"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Fingerprint, Link2, ShieldCheck } from "lucide-react";

type Project = { id: string; name: string };
type Requirement = { id: string; project_id: string; code?: string | null; title: string };
type DocumentRow = { id: string; project_id: string | null; title: string; revision?: string | null };
type Photo = { id: string; project_id: string; caption?: string | null; file_name?: string | null; taken_at?: string | null };
type Inspection = { id: string; project_id: string; code: string; inspection_type?: string | null };
type Task = { id: string; project_id: string | null; title: string };
type Asset = { id: string; project_id: string; name: string; qr_code: string };
type Location = { id: string; project_id: string; name: string; code?: string | null };

export default function EvidenceRegister({ projects, requirements, documents, photos, inspections, tasks, assets, locations }: { projects: Project[]; requirements: Requirement[]; documents: DocumentRow[]; photos: Photo[]; inspections: Inspection[]; tasks: Task[]; assets: Asset[]; locations: Location[] }) {
  const router = useRouter();
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [sourceType, setSourceType] = useState<"document" | "photo" | "inspection" | "task">("document");
  const [sourceId, setSourceId] = useState("");
  const [requirementId, setRequirementId] = useState("");
  const [assetId, setAssetId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [title, setTitle] = useState("");
  const [evidenceType, setEvidenceType] = useState("document");
  const [acceptNow, setAcceptNow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const sources = useMemo(() => {
    if (sourceType === "document") return documents.filter((x) => !x.project_id || x.project_id === projectId).map((x) => ({ id: x.id, label: `${x.title}${x.revision ? ` · REV ${x.revision}` : ""}` }));
    if (sourceType === "photo") return photos.filter((x) => x.project_id === projectId).map((x) => ({ id: x.id, label: x.caption || x.file_name || `Foto ${x.taken_at ?? ""}` }));
    if (sourceType === "inspection") return inspections.filter((x) => x.project_id === projectId).map((x) => ({ id: x.id, label: `${x.code} · ${x.inspection_type ?? "inspecție"}` }));
    return tasks.filter((x) => x.project_id === projectId).map((x) => ({ id: x.id, label: x.title }));
  }, [documents, inspections, photos, projectId, sourceType, tasks]);

  async function register() {
    if (!projectId || !sourceId || !title.trim()) return setMessage("Completează proiectul, sursa și titlul.");
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/technical/evidence/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId, requirementId: requirementId || null, sourceType, sourceId, title, evidenceType, assetId: assetId || null, locationId: locationId || null, acceptNow }) });
      const data = await response.json() as { ok?: boolean; error?: string; sha256?: string | null };
      if (!response.ok) throw new Error(data.error || "Înregistrarea a eșuat.");
      setMessage(`Dovada a fost înregistrată${data.sha256 ? ` · SHA-256 ${data.sha256.slice(0, 16)}…` : ""}`);
      setSourceId(""); setTitle(""); setRequirementId(""); setAssetId(""); setLocationId(""); setAcceptNow(false);
      router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Înregistrarea a eșuat."); }
    finally { setBusy(false); }
  }

  return (
    <section className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-sm">
      <div className="flex items-start gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><Fingerprint size={20}/></span><div><h2 className="font-black">Înregistrează dovadă</h2><p className="mt-1 text-xs leading-5 text-slate-500">Leagă un document, foto, test sau task existent de o cerință. Pentru fișiere, WASCO calculează SHA-256 și îl păstrează în auditul dovezii.</p></div></div>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <label><span className="mb-1 block text-xs font-black uppercase text-slate-500">Proiect</span><select value={projectId} onChange={(e) => { setProjectId(e.target.value); setSourceId(""); setRequirementId(""); }} className="h-11 w-full rounded-xl border bg-white px-3 text-sm font-bold">{projects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <label><span className="mb-1 block text-xs font-black uppercase text-slate-500">Tip sursă</span><select value={sourceType} onChange={(e) => { setSourceType(e.target.value as typeof sourceType); setSourceId(""); }} className="h-11 w-full rounded-xl border bg-white px-3 text-sm"><option value="document">Document</option><option value="photo">Fotografie</option><option value="inspection">Inspecție / test</option><option value="task">Task</option></select></label>
        <label><span className="mb-1 block text-xs font-black uppercase text-slate-500">Sursă</span><select value={sourceId} onChange={(e) => setSourceId(e.target.value)} className="h-11 w-full rounded-xl border bg-white px-3 text-sm"><option value="">Selectează</option>{sources.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
        <label className="xl:col-span-2"><span className="mb-1 block text-xs font-black uppercase text-slate-500">Cerință susținută</span><select value={requirementId} onChange={(e) => setRequirementId(e.target.value)} className="h-11 w-full rounded-xl border bg-white px-3 text-sm"><option value="">Dovadă generală</option>{requirements.filter((x) => x.project_id === projectId).map((x) => <option key={x.id} value={x.id}>{[x.code, x.title].filter(Boolean).join(" · ")}</option>)}</select></label>
        <label><span className="mb-1 block text-xs font-black uppercase text-slate-500">Tip dovadă</span><select value={evidenceType} onChange={(e) => setEvidenceType(e.target.value)} className="h-11 w-full rounded-xl border bg-white px-3 text-sm">{["document","photo","inspection","test","certificate","dop","pif","commissioning","as_built","warranty","email","other"].map((x) => <option key={x} value={x}>{x}</option>)}</select></label>
        <label><span className="mb-1 block text-xs font-black uppercase text-slate-500">Asset</span><select value={assetId} onChange={(e) => setAssetId(e.target.value)} className="h-11 w-full rounded-xl border bg-white px-3 text-sm"><option value="">Fără asset</option>{assets.filter((x) => x.project_id === projectId).map((x) => <option key={x.id} value={x.id}>{x.qr_code} · {x.name}</option>)}</select></label>
        <label><span className="mb-1 block text-xs font-black uppercase text-slate-500">Locație</span><select value={locationId} onChange={(e) => setLocationId(e.target.value)} className="h-11 w-full rounded-xl border bg-white px-3 text-sm"><option value="">Fără locație</option>{locations.filter((x) => x.project_id === projectId).map((x) => <option key={x.id} value={x.id}>{[x.code, x.name].filter(Boolean).join(" · ")}</option>)}</select></label>
        <label className="xl:col-span-2"><span className="mb-1 block text-xs font-black uppercase text-slate-500">Titlu dovadă</span><input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex. PV probă presiune CHW-02" className="h-11 w-full rounded-xl border px-3 text-sm"/></label>
        <label className="flex items-end"><span className="flex h-11 w-full cursor-pointer items-center gap-2 rounded-xl border bg-slate-50 px-3 text-sm font-bold"><input type="checkbox" checked={acceptNow} onChange={(e) => setAcceptNow(e.target.checked)} className="h-4 w-4 accent-emerald-600"/><ShieldCheck size={16} className="text-emerald-700"/>Validează acum</span></label>
      </div>
      <button type="button" disabled={busy || !sourceId || !title.trim()} onClick={() => void register()} className="mt-4 inline-flex h-11 items-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-black text-white disabled:opacity-40"><Link2 size={17}/>{busy ? "Înregistrez..." : "Leagă dovada"}</button>
      {message && <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600">{message}</p>}
    </section>
  );
}
