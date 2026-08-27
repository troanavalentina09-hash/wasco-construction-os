"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Clock3, Filter, Play, Search, TriangleAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { queueTaskUpdate } from "@/lib/offline/field-queue";

export type TaskRow = {
  id: string;
  company_id: string;
  project_id: string | null;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  progress: number | null;
  start_date: string | null;
  due_date: string | null;
  specialty: string | null;
  phase: string | null;
  work_package: string | null;
  assignee_user_id: string | null;
  project_name: string;
};

type Props = { tasks: TaskRow[]; userId: string };

type View = "mine" | "today" | "overdue" | "all";

function fmt(date: string | null) {
  if (!date) return "Fără termen";
  return new Intl.DateTimeFormat("ro-RO", { day: "2-digit", month: "short" }).format(new Date(`${date}T12:00:00`));
}

export default function MobileTaskList({ tasks, userId }: Props) {
  const router = useRouter();
  const [view, setView] = useState<View>("mine");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("ro");
    return tasks.filter((task) => {
      if (view === "mine" && task.assignee_user_id !== userId) return false;
      if (view === "today" && task.due_date !== today) return false;
      if (view === "overdue" && (!task.due_date || task.due_date >= today)) return false;
      if (!q) return true;
      return [task.title, task.project_name, task.specialty, task.phase, task.work_package]
        .some((value) => String(value ?? "").toLocaleLowerCase("ro").includes(q));
    });
  }, [tasks, query, view, userId, today]);

  async function updateTask(task: TaskRow, status: "in_progress" | "done") {
    const progress = status === "done" ? 100 : Math.max(5, Number(task.progress ?? 0));
    setBusy(task.id);
    if (!navigator.onLine) {
      await queueTaskUpdate({ taskId: task.id, companyId: task.company_id, projectId: task.project_id, userId, status, progress, fromStatus: task.status });
      window.dispatchEvent(new CustomEvent("wasco:offline-queued"));
      setBusy(null);
      return;
    }

    const supabase = createClient();
    const { error } = await supabase.from("tasks").update({ status, progress, updated_at: new Date().toISOString() }).eq("id", task.id);
    if (!error) {
      await supabase.from("task_activity").insert({ company_id: task.company_id, project_id: task.project_id, task_id: task.id, user_id: userId, action: "status_change", from_status: task.status, to_status: status });
      router.refresh();
    } else {
      alert(error.message);
    }
    setBusy(null);
  }

  return (
    <div>
      <div className="sticky top-16 z-20 -mx-4 border-b border-slate-200 bg-slate-100/95 px-4 pb-3 pt-3 backdrop-blur lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0">
        <div className="relative">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Caută task, proiect, pachet..." className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none focus:border-cyan-500" />
        </div>
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {([
            ["mine", "Ale mele"], ["today", "Azi"], ["overdue", "Întârziate"], ["all", "Toate"],
          ] as const).map(([key, label]) => (
            <button key={key} type="button" onClick={() => setView(key)} className={`whitespace-nowrap rounded-full px-3 py-2 text-xs font-black ${view === key ? "bg-slate-950 text-white" : "border border-slate-200 bg-white text-slate-600"}`}>{label}</button>
          ))}
        </div>
      </div>

      <div className="mt-4 space-y-3 lg:mt-5">
        {filtered.length === 0 && (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <Filter className="mx-auto text-slate-400" />
            <p className="mt-3 font-black">Nu sunt taskuri în filtrul acesta.</p>
            <p className="mt-1 text-sm text-slate-500">Schimbă filtrul sau atribuirea taskurilor din Planificare.</p>
          </div>
        )}
        {filtered.map((task) => {
          const overdue = Boolean(task.due_date && task.due_date < today);
          return (
            <article key={task.id} className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {overdue && <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-1 text-[10px] font-black text-red-700"><TriangleAlert size={11}/>ÎNTÂRZIAT</span>}
                    {task.specialty && <span className="rounded-full bg-cyan-50 px-2 py-1 text-[10px] font-black text-cyan-800">{task.specialty}</span>}
                    <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-black text-slate-600">{task.priority}</span>
                  </div>
                  <h2 className="mt-2 text-base font-black leading-5 text-slate-950">{task.title}</h2>
                  <p className="mt-1 text-xs font-bold text-slate-500">{task.project_name}</p>
                </div>
                <span className={`shrink-0 rounded-xl px-2.5 py-1.5 text-xs font-black ${overdue ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-600"}`}>{fmt(task.due_date)}</span>
              </div>
              {(task.phase || task.work_package) && <p className="mt-3 text-xs leading-5 text-slate-500">{[task.phase, task.work_package].filter(Boolean).join(" · ")}</p>}
              {task.description && <details className="mt-2"><summary className="cursor-pointer text-xs font-bold text-cyan-700">Criteriu / descriere</summary><p className="mt-2 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-600">{task.description}</p></details>}
              <div className="mt-4 flex gap-2">
                {task.status !== "in_progress" && <button disabled={busy === task.id} onClick={() => void updateTask(task, "in_progress")} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-sm font-black text-slate-700 disabled:opacity-50"><Play size={16}/>Începe</button>}
                <button disabled={busy === task.id} onClick={() => void updateTask(task, "done")} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-cyan-400 text-sm font-black text-slate-950 disabled:opacity-50"><Check size={17}/>Finalizează</button>
              </div>
              {task.status === "in_progress" && <div className="mt-3 flex items-center gap-2 text-xs font-bold text-cyan-700"><Clock3 size={14}/>În lucru · {Number(task.progress ?? 0)}%</div>}
            </article>
          );
        })}
      </div>
    </div>
  );
}
