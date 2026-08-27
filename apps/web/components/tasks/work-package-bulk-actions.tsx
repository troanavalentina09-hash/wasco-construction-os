"use client";

import { useMemo, useState } from "react";
import { Ban, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type PackageCombination = {
  projectId: string;
  projectName: string;
  specialty: string;
  workPackage: string;
};

export default function WorkPackageBulkActions({ combinations }: { combinations: PackageCombination[] }) {
  const router = useRouter();
  const [projectId, setProjectId] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [workPackage, setWorkPackage] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const projects = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of combinations) map.set(item.projectId, item.projectName);
    return [...map].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label, "ro"));
  }, [combinations]);

  const specialties = useMemo(() => [...new Set(combinations.filter((item) => item.projectId === projectId).map((item) => item.specialty))].sort((a, b) => a.localeCompare(b, "ro")), [combinations, projectId]);
  const packages = useMemo(() => [...new Set(combinations.filter((item) => item.projectId === projectId && item.specialty === specialty).map((item) => item.workPackage))].sort((a, b) => a.localeCompare(b, "ro")), [combinations, projectId, specialty]);

  async function setApplicability(applies: boolean) {
    if (!projectId || !specialty || !workPackage) return;
    setSaving(true);
    setMessage("");
    const supabase = createClient();
    const { error } = await supabase
      .from("tasks")
      .update({ status: applies ? "todo" : "not_applicable", updated_at: new Date().toISOString() })
      .eq("project_id", projectId)
      .eq("specialty", specialty)
      .eq("work_package", workPackage)
      .eq("task_class", "conditional")
      .eq("auto_generated", true)
      .eq("progress", 0)
      .in("status", ["todo", "not_applicable"]);

    if (error) {
      setMessage(error.message);
    } else {
      setMessage(applies ? "Pachet reactivat." : "Pachet marcat «Nu se aplică». Taskurile deja începute nu sunt afectate.");
      router.refresh();
    }
    setSaving(false);
  }

  return (
    <section className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3">
        <h2 className="font-black text-slate-950">Aplicabilitate pachet de lucrări</h2>
        <p className="mt-1 text-xs text-slate-500">Catalogul este intenționat exhaustiv. Alege un pachet care nu există în proiect și marchează toate taskurile lui automate dintr-o singură acțiune.</p>
      </div>
      <div className="grid gap-2 lg:grid-cols-[1fr_1fr_1.4fr_auto_auto]">
        <select value={projectId} onChange={(event) => { setProjectId(event.target.value); setSpecialty(""); setWorkPackage(""); }} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-cyan-500">
          <option value="">Proiect...</option>
          {projects.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <select value={specialty} disabled={!projectId} onChange={(event) => { setSpecialty(event.target.value); setWorkPackage(""); }} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-cyan-500 disabled:bg-slate-50">
          <option value="">Specialitate...</option>
          {specialties.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
        <select value={workPackage} disabled={!specialty} onChange={(event) => setWorkPackage(event.target.value)} className="h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold outline-none focus:border-cyan-500 disabled:bg-slate-50">
          <option value="">Pachet...</option>
          {packages.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
        <button type="button" disabled={saving || !workPackage} onClick={() => setApplicability(false)} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40"><Ban size={17}/> Nu se aplică</button>
        <button type="button" disabled={saving || !workPackage} onClick={() => setApplicability(true)} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-slate-950 px-3 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-40"><RotateCcw size={17}/> Reactivează</button>
      </div>
      {message && <p className="mt-3 text-xs font-semibold text-slate-600">{message}</p>}
    </section>
  );
}
