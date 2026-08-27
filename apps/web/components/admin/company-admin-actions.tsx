"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, ShieldOff } from "lucide-react";

type Props = { companyId: string; planCode: string | null; status: string | null; founding: boolean };

export default function CompanyAdminActions({ companyId, planCode, status, founding }: Props) {
  const router = useRouter();
  const [plan, setPlan] = useState(planCode ?? "professional");
  const [state, setState] = useState(status ?? "trialing");
  const [isFounding, setIsFounding] = useState(founding);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function save() {
    setBusy(true); setMessage("");
    const response = await fetch("/api/admin/company", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ companyId, planCode: plan, status: state, foundingCustomer: isFounding }) });
    const data = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) { setMessage(data.error ?? "Actualizarea a eșuat."); return; }
    setMessage("Actualizat."); router.refresh();
  }

  return <div className="flex flex-wrap items-center gap-2">
    <select value={plan} onChange={e=>setPlan(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold"><option value="starter">Starter</option><option value="professional">Professional</option><option value="enterprise">Enterprise</option></select>
    <select value={state} onChange={e=>setState(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold"><option value="trialing">Trial</option><option value="active">Activ</option><option value="past_due">Past due</option><option value="paused">Suspendat</option><option value="canceled">Anulat</option></select>
    <label className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-2 text-xs font-bold"><input type="checkbox" checked={isFounding} onChange={e=>setIsFounding(e.target.checked)}/>Founding</label>
    <button type="button" onClick={save} disabled={busy} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-950 px-3 text-xs font-bold text-white disabled:opacity-50">{state==="paused"?<ShieldOff size={14}/>:<Save size={14}/>}Salvează</button>
    {message&&<span className="text-xs font-bold text-slate-500">{message}</span>}
  </div>;
}
