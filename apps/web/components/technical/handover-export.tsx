"use client";

import { useState } from "react";
import { Archive, Download } from "lucide-react";

type Project = { id: string; name: string; code?: string | null };
export default function HandoverExport({ projects }: { projects: Project[] }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function download() {
    if (!projectId) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/technical/handover?projectId=${encodeURIComponent(projectId)}`);
      if (!response.ok) {
        const data = await response.json().catch(() => ({})) as { error?: string };
        throw new Error(data.error || "Pachetul nu a putut fi generat.");
      }
      const blob = await response.blob();
      const disposition = response.headers.get("content-disposition") || "";
      const match = disposition.match(/filename="([^"]+)"/);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = match?.[1] || "WASCO-HANDOVER.zip"; document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
      setMessage("Pachetul ZIP a fost generat cu index, registru de dovezi, hash-uri și fișierele disponibile.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Pachetul nu a putut fi generat."); }
    finally { setBusy(false); }
  }
  return <section className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm"><div className="flex items-start gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><Archive size={20}/></span><div><h2 className="font-black">Handover / Cartea Tehnică</h2><p className="mt-1 text-xs leading-5 text-slate-500">Generează un ZIP structurat A-D, index JSON/CSV, registrul dovezilor și fișierele validate disponibile în WASCO.</p></div></div><div className="mt-4 flex flex-col gap-2 sm:flex-row"><select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="h-11 min-w-0 flex-1 rounded-xl border bg-white px-3 text-sm font-bold">{projects.map((p) => <option key={p.id} value={p.id}>{[p.code,p.name].filter(Boolean).join(" · ")}</option>)}</select><button type="button" disabled={busy || !projectId} onClick={() => void download()} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-black text-white disabled:opacity-40"><Download size={17}/>{busy ? "Generez..." : "Generează ZIP"}</button></div>{message && <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600">{message}</p>}</section>;
}
