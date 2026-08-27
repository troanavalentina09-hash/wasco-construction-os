"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ClipboardCheck, FileQuestion, ListTodo, ReceiptText, ShieldAlert } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const ACTIONS = [
  { value: "task", label: "Task", icon: ListTodo },
  { value: "risk", label: "Risk", icon: ShieldAlert },
  { value: "ncr", label: "NCR", icon: AlertTriangle },
  { value: "rfi", label: "RFI", icon: FileQuestion },
  { value: "change", label: "Change", icon: ReceiptText },
] as const;

type Finding = {
  id: string;
  title: string;
  human_status: string;
  wasco_action_type?: string | null;
  wasco_action_id?: string | null;
};

export default function FindingActions({ findings }: { findings: Finding[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  async function createAction(findingId: string, action: string) {
    if (!window.confirm(`Confirmi constatarea și creezi ${action.toUpperCase()} în WASCO?`)) return;
    setBusy(`${findingId}:${action}`);
    setMessage("");
    const supabase = createClient();
    const { data, error } = await supabase.rpc("create_wasco_action_from_finding", {
      p_finding_id: findingId,
      p_action_type: action,
    });
    setBusy(null);
    if (error) {
      setMessage(error.message);
      return;
    }
    setMessage(`Acțiunea WASCO a fost creată: ${String(data ?? "")}`);
    router.refresh();
  }

  if (findings.length === 0) return null;

  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800"><ClipboardCheck size={20}/></span>
        <div>
          <h2 className="font-black">Constatări → acțiuni WASCO</h2>
          <p className="mt-1 text-xs leading-5 text-slate-600">AI-ul sau V-CAD pot propune o constatare, dar Task/Risk/NCR/RFI/Change se creează numai după confirmarea explicită a unui utilizator.</p>
        </div>
      </div>
      {message && <p className="mt-4 rounded-xl bg-white px-3 py-2 text-xs font-bold text-slate-700">{message}</p>}
      <div className="mt-4 space-y-3">
        {findings.map((finding) => (
          <div key={finding.id} className="rounded-xl border border-amber-100 bg-white p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <p className="font-bold text-slate-950">{finding.title}</p>
                <p className="mt-1 text-xs text-slate-500">Status: {finding.human_status}{finding.wasco_action_type ? ` · trimis ca ${finding.wasco_action_type}` : ""}</p>
              </div>
              {finding.wasco_action_id ? (
                <span className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700">Acțiune creată</span>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {ACTIONS.map((action) => {
                    const Icon = action.icon;
                    const key = `${finding.id}:${action.value}`;
                    return <button key={action.value} type="button" disabled={busy !== null} onClick={() => void createAction(finding.id, action.value)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-black text-slate-700 hover:border-cyan-300 hover:bg-cyan-50 disabled:opacity-40"><Icon size={14}/>{busy === key ? "Se creează..." : action.label}</button>;
                  })}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
