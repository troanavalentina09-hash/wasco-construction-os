"use client";

import { useMemo, useState } from "react";
import { BookOpenCheck, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Project = { id: string; name: string };
type Asset = { id: string; project_id: string; qr_code: string; name: string };
type Location = { id: string; project_id: string; code?: string | null; name: string };
type LibraryItem = {
  id: string;
  source_title: string;
  source_reference: string;
  source_clause?: string | null;
  requirement_title: string;
  requirement_text: string;
  specialty?: string | null;
  required_stage: string;
};

export default function ComplianceApply({ projects, assets, locations, library }: { projects: Project[]; assets: Asset[]; locations: Location[]; library: LibraryItem[] }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [libraryId, setLibraryId] = useState(library[0]?.id ?? "");
  const [assetId, setAssetId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const projectAssets = useMemo(() => assets.filter((x) => x.project_id === projectId), [assets, projectId]);
  const projectLocations = useMemo(() => locations.filter((x) => x.project_id === projectId), [locations, projectId]);
  const selected = library.find((x) => x.id === libraryId);

  async function apply() {
    if (!projectId || !libraryId) return setMessage("Selectează proiectul și regula din bibliotecă.");
    setBusy(true); setMessage("");
    const supabase = createClient();
    const { data, error } = await supabase.rpc("apply_technical_compliance_item", {
      p_library_id: libraryId,
      p_project_id: projectId,
      p_asset_id: assetId || null,
      p_location_id: locationId || null,
    });
    setBusy(false);
    if (error) return setMessage(error.message);
    setMessage(`Cerința a fost aplicată proiectului și este în așteptarea validării umane. ID: ${String(data).slice(0, 8)}…`);
    window.location.reload();
  }

  return <section className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm">
    <div className="flex items-start gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700"><BookOpenCheck size={20}/></span><div><h2 className="font-black">Compliance Library</h2><p className="mt-1 text-xs leading-5 text-slate-500">Aplică o regulă curată, cu sursă și clauză, într-un proiect. WASCO o păstrează ca cerință „pending” până când un utilizator o validează.</p></div></div>
    {library.length === 0 ? <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-500">Biblioteca este goală. Adaugă mai jos reguli și surse înainte de aplicare.</p> : <>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <label><span className="mb-1 block text-xs font-black uppercase text-slate-500">Proiect</span><select value={projectId} onChange={(e)=>{setProjectId(e.target.value);setAssetId("");setLocationId("");}} className="h-11 w-full rounded-xl border bg-white px-3 text-sm font-bold">{projects.map((x)=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <label><span className="mb-1 block text-xs font-black uppercase text-slate-500">Regulă</span><select value={libraryId} onChange={(e)=>setLibraryId(e.target.value)} className="h-11 w-full rounded-xl border bg-white px-3 text-sm">{library.map((x)=><option key={x.id} value={x.id}>{x.requirement_title} · {x.source_reference}</option>)}</select></label>
        <label><span className="mb-1 block text-xs font-black uppercase text-slate-500">Asset opțional</span><select value={assetId} onChange={(e)=>setAssetId(e.target.value)} className="h-11 w-full rounded-xl border bg-white px-3 text-sm"><option value="">Toată lucrarea / fără asset</option>{projectAssets.map((x)=><option key={x.id} value={x.id}>{x.qr_code} · {x.name}</option>)}</select></label>
        <label><span className="mb-1 block text-xs font-black uppercase text-slate-500">Locație opțională</span><select value={locationId} onChange={(e)=>setLocationId(e.target.value)} className="h-11 w-full rounded-xl border bg-white px-3 text-sm"><option value="">Fără locație specifică</option>{projectLocations.map((x)=><option key={x.id} value={x.id}>{[x.code,x.name].filter(Boolean).join(" · ")}</option>)}</select></label>
      </div>
      {selected && <div className="mt-3 rounded-xl bg-indigo-50/60 p-3 text-xs leading-5 text-slate-700"><strong>{selected.source_title}</strong> · {selected.source_reference}{selected.source_clause ? ` · ${selected.source_clause}` : ""}<br/>{selected.requirement_text}</div>}
      <button type="button" disabled={busy || !projectId || !libraryId} onClick={()=>void apply()} className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-black text-white disabled:opacity-40"><Plus size={17}/>{busy ? "Aplic..." : "Aplică în proiect"}</button>
    </>}
    {message && <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600">{message}</p>}
  </section>;
}
