"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function RegenerateProjectTasksButton({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function regenerate() {
    setBusy(true);
    setMessage("");
    const supabase = createClient();
    const { error } = await supabase.rpc("generate_project_tasks", { target_project_id: projectId });
    if (error) {
      setMessage(error.message);
      setBusy(false);
      return;
    }
    setMessage("Plan actualizat");
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={regenerate}
        disabled={busy}
        className="inline-flex h-11 items-center gap-2 rounded-xl border border-cyan-200 bg-cyan-50 px-4 text-sm font-bold text-cyan-800 shadow-sm transition hover:bg-cyan-100 disabled:opacity-60"
      >
        <RefreshCw size={17} className={busy ? "animate-spin" : ""} />
        {busy ? "Se actualizează..." : "Regenerează taskurile"}
      </button>
      {message && <span className="max-w-xs text-right text-xs font-semibold text-slate-500">{message}</span>}
    </div>
  );
}
