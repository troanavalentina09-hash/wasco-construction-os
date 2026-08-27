"use client";

import { useMemo, useState } from "react";
import { GitBranch } from "lucide-react";

type Project = { id: string; name: string };
type Edge = { id: string; project_id: string; from_type: string; from_id: string; relation_type: string; to_type: string; to_id: string };

export default function GraphExplorer({ projects, edges }: { projects: Project[]; edges: Edge[] }) {
  const [projectId,setProjectId]=useState(projects[0]?.id??"");
  const rows=useMemo(()=>edges.filter((x)=>x.project_id===projectId).slice(0,250),[edges,projectId]);
  return <section className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div className="flex items-start gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><GitBranch size={20}/></span><div><h2 className="font-black">Technical Truth Graph</h2><p className="mt-1 text-xs leading-5 text-slate-500">Relațiile sunt generate automat din cerințe, dovezi, asset-uri, locații, inspecții, taskuri și instalații.</p></div></div><select value={projectId} onChange={(e)=>setProjectId(e.target.value)} className="h-10 max-w-64 rounded-xl border bg-white px-3 text-xs font-bold">{projects.map((x)=><option key={x.id} value={x.id}>{x.name}</option>)}</select></div>{rows.length===0?<p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-500">Graful se populează automat pe măsură ce legi dovezi și înregistrezi instalații.</p>:<div className="mt-4 max-h-80 overflow-auto rounded-xl border"><table className="w-full text-left text-xs"><thead className="sticky top-0 bg-slate-50 text-[10px] uppercase text-slate-500"><tr><th className="p-2">De la</th><th className="p-2">Relație</th><th className="p-2">Către</th></tr></thead><tbody className="divide-y">{rows.map((x)=><tr key={x.id}><td className="p-2 font-bold">{x.from_type} · {x.from_id.slice(0,8)}</td><td className="p-2 text-violet-700">{x.relation_type}</td><td className="p-2 font-bold">{x.to_type} · {x.to_id.slice(0,8)}</td></tr>)}</tbody></table></div>}</section>;
}
