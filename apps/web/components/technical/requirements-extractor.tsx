"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FileSearch2, Save, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Project = { id: string; name: string };
type DocumentOption = { id: string; project_id: string | null; title: string; number?: string | null; revision?: string | null };
type Draft = {
  title: string;
  requirement_text: string;
  acceptance_criteria?: string | null;
  required_evidence?: string | null;
  required_stage?: string;
  blocking_before_close?: boolean;
  source_reference?: string | null;
  source_page?: string | null;
  source_section?: string | null;
  source_excerpt?: string | null;
  specialty?: string | null;
  system?: string | null;
  ai_confidence?: number | null;
  extraction_method: "local" | "openai";
};

export default function RequirementsExtractor({ companyId, userId, projects, documents }: { companyId: string; userId: string; projects: Project[]; documents: DocumentOption[] }) {
  const router = useRouter();
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [documentId, setDocumentId] = useState("");
  const [sourceRef, setSourceRef] = useState("");
  const [text, setText] = useState("");
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const projectDocuments = useMemo(() => documents.filter((doc) => !doc.project_id || doc.project_id === projectId), [documents, projectId]);

  async function extract(fromDocument = false) {
    if (!projectId || (!fromDocument && !text.trim())) return setMessage("Selectează proiectul și introdu textul sau alege un document.");
    if (fromDocument && !documentId) return setMessage("Selectează documentul pe care vrei să îl analizezi.");
    setBusy(true); setMessage(""); setDrafts([]);
    try {
      const response = await fetch("/api/technical/requirements/extract", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId, documentId: documentId || null, text: fromDocument ? null : text, sourceReference: sourceRef || null, fromDocument }) });
      const data = await response.json() as { requirements?: Draft[]; error?: string; warning?: string; mode?: string };
      if (!response.ok) throw new Error(data.error || "Extracția a eșuat.");
      setDrafts(data.requirements ?? []);
      setMessage(`${data.requirements?.length ?? 0} cerințe propuse · mod ${data.mode ?? "local"}.${data.warning ? ` ${data.warning}` : ""}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Extracția a eșuat.");
    } finally { setBusy(false); }
  }

  async function saveAll() {
    if (!drafts.length || !projectId) return;
    setBusy(true); setMessage("");
    const supabase = createClient();
    const rows = drafts.map((draft, index) => ({
      company_id: companyId,
      project_id: projectId,
      source_document_id: documentId || null,
      code: `REQ-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${String(index + 1).padStart(3, "0")}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`,
      title: draft.title || `Cerință ${index + 1}`,
      requirement_type: "technical",
      specialty: draft.specialty ?? null,
      system: draft.system ?? null,
      requirement_text: draft.requirement_text,
      acceptance_criteria: draft.acceptance_criteria ?? null,
      required_evidence: draft.required_evidence ?? null,
      required_stage: draft.required_stage || "execution",
      blocking_before_close: Boolean(draft.blocking_before_close),
      source_reference: draft.source_reference ?? (sourceRef || null),
      source_page: draft.source_page ?? null,
      source_section: draft.source_section ?? null,
      source_excerpt: draft.source_excerpt ?? null,
      extraction_method: draft.extraction_method,
      ai_confidence: draft.ai_confidence ?? null,
      human_validation_status: "pending",
      created_by: userId,
    }));
    const { error } = await supabase.from("technical_requirements").insert(rows);
    setBusy(false);
    if (error) return setMessage(error.message);
    setMessage(`${rows.length} cerințe au fost salvate pentru validare umană.`);
    setDrafts([]); setText("");
    router.refresh();
  }

  return (
    <section className="rounded-2xl border border-cyan-100 bg-white p-5 shadow-sm">
      <div className="flex items-start gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700"><FileSearch2 size={20}/></span><div><h2 className="font-black">Requirements Engine</h2><p className="mt-1 text-xs leading-5 text-slate-500">Extrage cerințe numai din textul furnizat și păstrează proveniența. Orice rezultat rămâne „pending” până la validarea unui utilizator.</p></div></div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <label><span className="mb-1 block text-xs font-black uppercase text-slate-500">Proiect</span><select value={projectId} onChange={(e) => { setProjectId(e.target.value); setDocumentId(""); }} className="h-11 w-full rounded-xl border bg-white px-3 text-sm font-bold">{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
        <label><span className="mb-1 block text-xs font-black uppercase text-slate-500">Document sursă</span><select value={documentId} onChange={(e) => setDocumentId(e.target.value)} className="h-11 w-full rounded-xl border bg-white px-3 text-sm"><option value="">Fără document asociat</option>{projectDocuments.map((doc) => <option key={doc.id} value={doc.id}>{[doc.number, doc.title, doc.revision ? `REV ${doc.revision}` : null].filter(Boolean).join(" · ")}</option>)}</select></label>
        <label className="md:col-span-2"><span className="mb-1 block text-xs font-black uppercase text-slate-500">Referință exactă</span><input value={sourceRef} onChange={(e) => setSourceRef(e.target.value)} placeholder="Ex. MEP-SPEC-04 REV03 §8.4.2 / P118 art. ..." className="h-11 w-full rounded-xl border px-3 text-sm"/></label>
        <label className="md:col-span-2"><span className="mb-1 block text-xs font-black uppercase text-slate-500">Text sursă</span><textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} placeholder="Lipește aici fragmentul din proiect, caiet de sarcini, memoriu, standard sau procedură..." className="w-full rounded-xl border p-3 text-sm"/></label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2"><button type="button" disabled={busy || !text.trim()} onClick={() => void extract(false)} className="inline-flex h-11 items-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-black text-white disabled:opacity-40"><Sparkles size={17}/>{busy ? "Analizez..." : "Extrage din text"}</button><button type="button" disabled={busy || !documentId} onClick={() => void extract(true)} className="inline-flex h-11 items-center gap-2 rounded-xl border border-cyan-300 bg-cyan-50 px-4 text-sm font-black text-cyan-800 disabled:opacity-40"><FileSearch2 size={17}/>Extrage direct din fișier</button>{drafts.length > 0 && <button type="button" disabled={busy} onClick={() => void saveAll()} className="inline-flex h-11 items-center gap-2 rounded-xl bg-cyan-400 px-4 text-sm font-black text-slate-950"><Save size={17}/>Salvează toate ({drafts.length})</button>}</div>
      {message && <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600">{message}</p>}
      {drafts.length > 0 && <div className="mt-4 max-h-96 space-y-2 overflow-y-auto rounded-xl border bg-slate-50 p-3">{drafts.map((draft, index) => <article key={`${draft.requirement_text}-${index}`} className="rounded-xl border bg-white p-3"><div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-cyan-50 px-2 py-1 text-[10px] font-black uppercase text-cyan-700">{draft.required_stage || "execution"}</span>{draft.blocking_before_close && <span className="rounded-full bg-red-50 px-2 py-1 text-[10px] font-black uppercase text-red-700">Before close</span>}<span className="text-[10px] font-bold text-slate-400">{draft.extraction_method}{draft.ai_confidence != null ? ` · ${draft.ai_confidence}%` : ""}</span></div><p className="mt-2 text-sm font-bold">{draft.requirement_text}</p><p className="mt-1 text-xs text-slate-500">Dovadă: {draft.required_evidence || "de definit la validare"}</p></article>)}</div>}
    </section>
  );
}
