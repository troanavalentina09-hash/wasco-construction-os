"use client";

import Link from "next/link";
import { useState } from "react";
import { ListTodo } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Requirement = { id: string; project_label: string; code?: string | null; title: string; required_evidence?: string | null; source_reference?: string | null; task_id?: string | null };
export default function BeforeCloseActions({ requirements }: { requirements: Requirement[] }) {
  const [busy,setBusy]=useState<string|null>(null); const [message,setMessage]=useState("");
  async function createTask(id:string){setBusy(id);setMessage("");const supabase=createClient();const {data,error}=await supabase.rpc("create_wasco_task_from_requirement",{p_requirement_id:id});setBusy(null);if(error)return setMessage(error.message);setMessage(`Task WASCO creat/asociat: ${String(data).slice(0,8)}…`);window.location.reload();}
  if(!requirements.length)return <p className="p-6 text-sm text-slate-500">Nu există blocaje before-close.</p>;
  return <>{requirements.map((req)=><div key={req.id} className="p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-black text-red-700">{req.project_label} · {req.code??"REQ"}</p><p className="mt-1 text-sm font-bold">{req.title}</p><p className="mt-1 text-xs text-slate-500">Dovadă: {req.required_evidence||"de definit"}</p>{req.source_reference&&<p className="mt-1 text-[11px] font-semibold text-slate-400">Sursă: {req.source_reference}</p>}</div><div className="flex shrink-0 flex-col gap-2">{req.task_id?<Link href="/planificare" className="rounded-lg border px-2 py-1 text-xs font-black text-cyan-700">Task asociat</Link>:<button type="button" disabled={busy===req.id} onClick={()=>void createTask(req.id)} className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2 py-1.5 text-xs font-black text-white disabled:opacity-50"><ListTodo size={13}/>{busy===req.id?"Creez...":"Creează task"}</button>}<Link href="/evidenta-tehnica" className="rounded-lg border px-2 py-1 text-center text-xs font-black text-cyan-700">Evidence</Link></div></div></div>)}{message&&<p className="m-3 rounded-xl bg-slate-50 p-3 text-xs font-bold text-slate-600">{message}</p>}</>;
}
