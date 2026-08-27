"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Plus, Save, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatMoney } from "@/lib/format";

type Named = { id: string; name: string };
type Material = Named & { sku: string; unit: string; unit_cost: number; supplier: string | null };
type Header = { id: string; code: string; project_id: string | null; supplier: string; status: string; order_date: string | null; expected_date: string | null; currency: string; notes: string | null };
type ExistingItem = { material_id: string | null; description: string; unit: string; quantity: number; unit_price: number; received_qty: number };
type Row = { key: string; materialId: string; description: string; unit: string; quantity: string; unitPrice: string; receivedQty: string };

function rowFrom(item?: ExistingItem): Row { return { key: crypto.randomUUID(), materialId: item?.material_id ?? "", description: item?.description ?? "", unit: item?.unit ?? "buc", quantity: String(item?.quantity ?? 1), unitPrice: String(item?.unit_price ?? 0), receivedQty: String(item?.received_qty ?? 0) }; }

export default function PurchaseEditor({ companyId, userId, projects, materials, existing, existingItems = [], defaultCode = "PO-NOU", defaultOrderDate = "" }: { companyId: string; userId: string; projects: Named[]; materials: Material[]; existing?: Header | null; existingItems?: ExistingItem[]; defaultCode?: string; defaultOrderDate?: string }) {
  const router = useRouter();
  const [code, setCode] = useState(existing?.code ?? defaultCode);
  const [projectId, setProjectId] = useState(existing?.project_id ?? "");
  const [supplier, setSupplier] = useState(existing?.supplier ?? "");
  const [status, setStatus] = useState(existing?.status ?? "draft");
  const [orderDate, setOrderDate] = useState(existing?.order_date ?? defaultOrderDate);
  const [expectedDate, setExpectedDate] = useState(existing?.expected_date ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? "RON");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [rows, setRows] = useState<Row[]>(existingItems.length ? existingItems.map(rowFrom) : [rowFrom()]);
  const [saving, setSaving] = useState(false); const [message, setMessage] = useState(""); const [error, setError] = useState("");
  const total = useMemo(() => rows.reduce((sum, row) => sum + Number(row.quantity || 0) * Number(row.unitPrice || 0), 0), [rows]);
  function patch(key: string, values: Partial<Row>) { setRows((current) => current.map((row) => row.key === key ? { ...row, ...values } : row)); }
  function selectMaterial(key: string, materialId: string) {
    const material = materials.find((entry) => entry.id === materialId);
    patch(key, material ? { materialId, description: material.name, unit: material.unit || "buc", unitPrice: String(material.unit_cost ?? 0) } : { materialId });
    if (!supplier && material?.supplier) setSupplier(material.supplier);
  }
  async function save() {
    if (!code.trim() || !supplier.trim()) { setError("Codul comenzii și furnizorul sunt obligatorii."); return; }
    if (rows.some((row) => !row.description.trim() || Number(row.quantity) <= 0)) { setError("Completează toate pozițiile și cantitățile."); return; }
    setSaving(true); setError(""); setMessage(""); const supabase = createClient();
    const header = { company_id: companyId, code: code.trim().toUpperCase(), project_id: projectId || null, supplier: supplier.trim(), status, order_date: orderDate || null, expected_date: expectedDate || null, currency, total_value: total, notes: notes.trim() || null, updated_at: new Date().toISOString() };
    let orderId = existing?.id;
    if (orderId) { const { error: e } = await supabase.from("purchase_orders").update(header).eq("company_id", companyId).eq("id", orderId); if (e) { setError(e.message); setSaving(false); return; } }
    else { const { data, error: e } = await supabase.from("purchase_orders").insert({ ...header, created_by: userId }).select("id").single(); if (e || !data) { setError(e?.message ?? "Comanda nu a putut fi creată."); setSaving(false); return; } orderId = data.id; }
    const { error: deleteError } = await supabase.from("purchase_order_items").delete().eq("purchase_order_id", orderId); if (deleteError) { setError(deleteError.message); setSaving(false); return; }
    const { error: itemError } = await supabase.from("purchase_order_items").insert(rows.map((row, index) => ({ company_id: companyId, purchase_order_id: orderId, material_id: row.materialId || null, sort_order: index + 1, description: row.description.trim(), unit: row.unit.trim() || "buc", quantity: Number(row.quantity || 0), unit_price: Number(row.unitPrice || 0), received_qty: Number(row.receivedQty || 0) })));
    if (itemError) { setError(itemError.message); setSaving(false); return; }
    setSaving(false); setMessage("Comanda a fost salvată."); if (!existing) router.replace(`/achizitii/${orderId}`); router.refresh();
  }
  async function receiveAll() {
    if (!existing?.id) { setError("Salvează comanda înainte de recepție."); return; }
    if (!window.confirm("Confirmi recepția integrală? Stocurile materialelor vor fi actualizate.")) return;
    setSaving(true); setError(""); const supabase = createClient(); const { error: rpcError } = await supabase.rpc("receive_purchase_order", { p_order_id: existing.id });
    if (rpcError) { setError(rpcError.message); setSaving(false); return; }
    setMessage("Recepția a fost înregistrată și stocurile au fost actualizate."); setSaving(false); router.refresh();
  }
  return <div className="space-y-5">
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      <label><span className="mb-1 block text-xs font-bold uppercase text-slate-500">Cod comandă</span><input value={code} onChange={(e)=>setCode(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 px-3 font-bold"/></label>
      <label><span className="mb-1 block text-xs font-bold uppercase text-slate-500">Furnizor</span><input value={supplier} onChange={(e)=>setSupplier(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 px-3"/></label>
      <label><span className="mb-1 block text-xs font-bold uppercase text-slate-500">Proiect</span><select value={projectId} onChange={(e)=>setProjectId(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3"><option value="">Fără proiect</option>{projects.map((p)=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <label><span className="mb-1 block text-xs font-bold uppercase text-slate-500">Status</span><select value={status} onChange={(e)=>setStatus(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3"><option value="draft">Ciornă</option><option value="ordered">Comandată</option><option value="partial">Parțial</option><option value="received">Recepționată</option><option value="cancelled">Anulată</option></select></label>
      <label><span className="mb-1 block text-xs font-bold uppercase text-slate-500">Data comenzii</span><input type="date" value={orderDate} onChange={(e)=>setOrderDate(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 px-3"/></label>
      <label><span className="mb-1 block text-xs font-bold uppercase text-slate-500">Livrare estimată</span><input type="date" value={expectedDate} onChange={(e)=>setExpectedDate(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 px-3"/></label>
      <label><span className="mb-1 block text-xs font-bold uppercase text-slate-500">Monedă</span><select value={currency} onChange={(e)=>setCurrency(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3">{["RON","EUR","USD"].map(v=><option key={v}>{v}</option>)}</select></label>
      <div className="rounded-xl bg-slate-950 px-4 py-3 text-white"><p className="text-xs font-bold uppercase text-slate-400">Total comandă</p><p className="mt-1 text-xl font-black">{formatMoney(total,currency)}</p></div>
    </div></section>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h2 className="font-black">Poziții comandă</h2><p className="text-xs text-slate-500">Materiale și cantități</p></div><button onClick={()=>setRows(c=>[...c,rowFrom()])} className="inline-flex h-10 items-center gap-2 rounded-xl bg-cyan-50 px-3 text-sm font-bold text-cyan-800"><Plus size={17}/> Poziție</button></div><div className="overflow-x-auto"><table className="min-w-[900px] w-full text-sm"><thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-500"><tr><th className="px-3 py-3">Material catalog</th><th className="px-3 py-3">Descriere</th><th className="px-3 py-3">UM</th><th className="px-3 py-3">Cant.</th><th className="px-3 py-3">Preț</th><th className="px-3 py-3">Recepționat</th><th className="px-3 py-3 text-right">Valoare</th><th></th></tr></thead><tbody className="divide-y divide-slate-100">{rows.map(row=><tr key={row.key}><td className="px-3 py-2"><select value={row.materialId} onChange={(e)=>selectMaterial(row.key,e.target.value)} className="h-10 w-full min-w-48 rounded-lg border border-slate-200 bg-white px-2"><option value="">Manual</option>{materials.map(m=><option key={m.id} value={m.id}>{m.sku} · {m.name}</option>)}</select></td><td className="px-3 py-2"><input value={row.description} onChange={(e)=>patch(row.key,{description:e.target.value})} className="h-10 w-full min-w-56 rounded-lg border border-slate-200 px-2"/></td><td className="px-3 py-2"><input value={row.unit} onChange={(e)=>patch(row.key,{unit:e.target.value})} className="h-10 w-20 rounded-lg border border-slate-200 px-2"/></td><td className="px-3 py-2"><input type="number" min="0" step="0.01" value={row.quantity} onChange={(e)=>patch(row.key,{quantity:e.target.value})} className="h-10 w-24 rounded-lg border border-slate-200 px-2 text-right"/></td><td className="px-3 py-2"><input type="number" min="0" step="0.01" value={row.unitPrice} onChange={(e)=>patch(row.key,{unitPrice:e.target.value})} className="h-10 w-28 rounded-lg border border-slate-200 px-2 text-right"/></td><td className="px-3 py-2"><input type="number" min="0" step="0.01" value={row.receivedQty} onChange={(e)=>patch(row.key,{receivedQty:e.target.value})} className="h-10 w-24 rounded-lg border border-slate-200 px-2 text-right"/></td><td className="px-3 py-2 text-right font-black">{formatMoney(Number(row.quantity||0)*Number(row.unitPrice||0),currency)}</td><td className="px-2"><button onClick={()=>setRows(c=>c.filter(x=>x.key!==row.key))} disabled={rows.length===1} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-30"><Trash2 size={17}/></button></td></tr>)}</tbody></table></div></section>
    <section className="grid gap-4 lg:grid-cols-[1fr_auto]"><textarea value={notes} onChange={(e)=>setNotes(e.target.value)} rows={4} placeholder="Observații comandă..." className="rounded-2xl border border-slate-200 bg-white p-4 text-sm shadow-sm"/><div className="flex flex-col justify-end gap-2"><button onClick={receiveAll} disabled={saving||!existing||status==="received"} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-bold text-emerald-800 disabled:opacity-40"><CheckCircle2 size={18}/> Recepționează integral</button><button onClick={save} disabled={saving} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 text-sm font-bold text-white disabled:opacity-60"><Save size={18}/> {saving?"Se salvează...":"Salvează comanda"}</button></div></section>
    {error&&<div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{error}</div>}{message&&<div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">{message}</div>}
  </div>;
}
