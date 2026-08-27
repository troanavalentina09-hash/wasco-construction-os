"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Plus, Printer, Save, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { downloadCsv, formatMoney } from "@/lib/format";
import { calculateOfferTotals } from "@/lib/domain/finance";

type Option = { id: string; name: string };
type ExistingOffer = {
  id: string;
  code: string;
  title: string;
  project_id: string | null;
  client_id: string | null;
  status: string;
  valid_until: string | null;
  currency: string;
  vat_percent: number;
  discount_percent: number;
  notes: string | null;
};
type ExistingItem = {
  id?: string;
  category: string | null;
  description: string;
  unit: string;
  quantity: number;
  unit_cost: number;
  unit_price: number;
};
type Props = {
  companyId: string;
  userId: string;
  projects: Option[];
  clients: Option[];
  existing?: ExistingOffer | null;
  existingItems?: ExistingItem[];
  initialProjectId?: string;
  defaultCode?: string;
};

type Item = {
  key: string;
  category: string;
  description: string;
  unit: string;
  quantity: string;
  unitCost: string;
  unitPrice: string;
};

function makeItem(item?: ExistingItem): Item {
  return {
    key: crypto.randomUUID(),
    category: item?.category ?? "Material",
    description: item?.description ?? "",
    unit: item?.unit ?? "buc",
    quantity: String(item?.quantity ?? 1),
    unitCost: String(item?.unit_cost ?? 0),
    unitPrice: String(item?.unit_price ?? 0),
  };
}

export default function OfferEditor({ companyId, userId, projects, clients, existing, existingItems = [], initialProjectId = "", defaultCode = "OF-NOU" }: Props) {
  const router = useRouter();
  const [code, setCode] = useState(existing?.code ?? defaultCode);
  const [title, setTitle] = useState(existing?.title ?? "Ofertă instalații");
  const [projectId, setProjectId] = useState(existing?.project_id ?? initialProjectId);
  const [clientId, setClientId] = useState(existing?.client_id ?? "");
  const [status, setStatus] = useState(existing?.status ?? "draft");
  const [validUntil, setValidUntil] = useState(existing?.valid_until ?? "");
  const [currency, setCurrency] = useState(existing?.currency ?? "RON");
  const [vatPercent, setVatPercent] = useState(String(existing?.vat_percent ?? 21));
  const [discountPercent, setDiscountPercent] = useState(String(existing?.discount_percent ?? 0));
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [items, setItems] = useState<Item[]>(existingItems.length ? existingItems.map(makeItem) : [makeItem()]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const totals = useMemo(() => calculateOfferTotals(
    items.map((item) => ({ quantity: Number(item.quantity || 0), unitCost: Number(item.unitCost || 0), unitPrice: Number(item.unitPrice || 0) })),
    Number(discountPercent || 0),
    Number(vatPercent || 0),
  ), [items, discountPercent, vatPercent]);

  function updateItem(key: string, patch: Partial<Item>) {
    setItems((current) => current.map((item) => item.key === key ? { ...item, ...patch } : item));
  }

  async function save() {
    if (!code.trim() || !title.trim()) {
      setError("Codul și titlul ofertei sunt obligatorii.");
      return;
    }
    if (items.some((item) => !item.description.trim() || Number(item.quantity) <= 0)) {
      setError("Completează descrierea și o cantitate mai mare de 0 pentru fiecare poziție.");
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    const supabase = createClient();
    const header = {
      company_id: companyId,
      project_id: projectId || null,
      client_id: clientId || null,
      code: code.trim().toUpperCase(),
      title: title.trim(),
      status,
      valid_until: validUntil || null,
      currency,
      vat_percent: Number(vatPercent || 0),
      discount_percent: Number(discountPercent || 0),
      subtotal: totals.subtotal,
      total_cost: totals.cost,
      total_value: totals.total,
      notes: notes.trim() || null,
      updated_at: new Date().toISOString(),
    };

    let offerId = existing?.id;
    if (offerId) {
      const { error: updateError } = await supabase.from("offers").update(header).eq("id", offerId).eq("company_id", companyId);
      if (updateError) { setError(updateError.message); setSaving(false); return; }
    } else {
      const { data, error: insertError } = await supabase.from("offers").insert({ ...header, created_by: userId }).select("id").single();
      if (insertError || !data) { setError(insertError?.message ?? "Oferta nu a putut fi creată."); setSaving(false); return; }
      offerId = data.id;
    }

    const { error: deleteError } = await supabase.from("offer_items").delete().eq("offer_id", offerId);
    if (deleteError) { setError(deleteError.message); setSaving(false); return; }
    const itemRows = items.map((item, index) => ({
      company_id: companyId,
      offer_id: offerId,
      sort_order: index + 1,
      category: item.category || null,
      description: item.description.trim(),
      unit: item.unit.trim() || "buc",
      quantity: Number(item.quantity || 0),
      unit_cost: Number(item.unitCost || 0),
      unit_price: Number(item.unitPrice || 0),
    }));
    const { error: itemsError } = await supabase.from("offer_items").insert(itemRows);
    if (itemsError) { setError(itemsError.message); setSaving(false); return; }

    setSaving(false);
    setMessage("Oferta a fost salvată.");
    if (!existing) router.replace(`/ofertare/${offerId}`);
    router.refresh();
  }

  function exportCsv() {
    downloadCsv(`${code || "oferta"}.csv`, [
      ["Nr.", "Categorie", "Descriere", "UM", "Cantitate", "Cost unitar", "Preț unitar", "Valoare"],
      ...items.map((item, index) => [index + 1, item.category, item.description, item.unit, item.quantity, item.unitCost, item.unitPrice, Number(item.quantity || 0) * Number(item.unitPrice || 0)]),
      [], ["Subtotal", totals.subtotal], ["Discount", totals.discount], ["TVA", totals.vat], ["TOTAL", totals.total], ["Marjă", totals.margin],
    ]);
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm print:border-0 print:shadow-none">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <label><span className="mb-1.5 block text-xs font-bold uppercase text-slate-500">Cod</span><input value={code} onChange={(e) => setCode(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 px-3 font-bold outline-none focus:border-cyan-500" /></label>
          <label className="md:col-span-1 xl:col-span-2"><span className="mb-1.5 block text-xs font-bold uppercase text-slate-500">Titlu</span><input value={title} onChange={(e) => setTitle(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 px-3 font-bold outline-none focus:border-cyan-500" /></label>
          <label><span className="mb-1.5 block text-xs font-bold uppercase text-slate-500">Status</span><select value={status} onChange={(e) => setStatus(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 outline-none"><option value="draft">Ciornă</option><option value="sent">Trimisă</option><option value="accepted">Acceptată</option><option value="rejected">Respinsă</option><option value="expired">Expirată</option></select></label>
          <label><span className="mb-1.5 block text-xs font-bold uppercase text-slate-500">Proiect</span><select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3"><option value="">Fără proiect</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>
          <label><span className="mb-1.5 block text-xs font-bold uppercase text-slate-500">Client</span><select value={clientId} onChange={(e) => setClientId(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3"><option value="">Fără client</option>{clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}</select></label>
          <label><span className="mb-1.5 block text-xs font-bold uppercase text-slate-500">Valabilă până la</span><input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 px-3" /></label>
          <label><span className="mb-1.5 block text-xs font-bold uppercase text-slate-500">Monedă</span><select value={currency} onChange={(e) => setCurrency(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3">{["RON", "EUR", "USD"].map((value) => <option key={value}>{value}</option>)}</select></label>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm print:shadow-none">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 print:hidden">
          <div><h2 className="font-black">Poziții ofertă</h2><p className="text-xs text-slate-500">Materiale, echipamente și manoperă</p></div>
          <button type="button" onClick={() => setItems((current) => [...current, makeItem()])} className="inline-flex h-10 items-center gap-2 rounded-xl bg-cyan-50 px-3 text-sm font-bold text-cyan-800"><Plus size={17}/> Adaugă poziție</button>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-[1050px] w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-bold uppercase tracking-wide text-slate-500"><tr><th className="px-3 py-3 w-10">#</th><th className="px-3 py-3 w-32">Categorie</th><th className="px-3 py-3">Descriere</th><th className="px-3 py-3 w-20">UM</th><th className="px-3 py-3 w-24">Cant.</th><th className="px-3 py-3 w-28">Cost</th><th className="px-3 py-3 w-28">Preț</th><th className="px-3 py-3 w-32">Valoare</th><th className="w-12 print:hidden"></th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item, index) => (
                <tr key={item.key}>
                  <td className="px-3 py-2 font-bold text-slate-400">{index + 1}</td>
                  <td className="px-3 py-2"><select value={item.category} onChange={(e) => updateItem(item.key, { category: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2"><option>Material</option><option>Echipament</option><option>Manoperă</option><option>Transport</option><option>Serviciu</option></select></td>
                  <td className="px-3 py-2"><input value={item.description} onChange={(e) => updateItem(item.key, { description: e.target.value })} placeholder="Descriere poziție" className="h-10 w-full min-w-64 rounded-lg border border-slate-200 px-2" /></td>
                  <td className="px-3 py-2"><input value={item.unit} onChange={(e) => updateItem(item.key, { unit: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-2" /></td>
                  <td className="px-3 py-2"><input type="number" min="0" step="0.01" value={item.quantity} onChange={(e) => updateItem(item.key, { quantity: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-2 text-right" /></td>
                  <td className="px-3 py-2"><input type="number" min="0" step="0.01" value={item.unitCost} onChange={(e) => updateItem(item.key, { unitCost: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-2 text-right" /></td>
                  <td className="px-3 py-2"><input type="number" min="0" step="0.01" value={item.unitPrice} onChange={(e) => updateItem(item.key, { unitPrice: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-2 text-right" /></td>
                  <td className="px-3 py-2 text-right font-black">{formatMoney(Number(item.quantity || 0) * Number(item.unitPrice || 0), currency)}</td>
                  <td className="px-2 py-2 print:hidden"><button type="button" onClick={() => setItems((current) => current.filter((entry) => entry.key !== item.key))} disabled={items.length === 1} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-30"><Trash2 size={17}/></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[1fr_390px]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <label><span className="mb-1.5 block text-sm font-bold text-slate-700">Observații / condiții comerciale</span><textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={7} className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-cyan-500" placeholder="Termene de plată, excluderi, condiții de livrare..." /></label>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="grid grid-cols-2 gap-3">
            <label><span className="mb-1 block text-xs font-bold uppercase text-slate-500">Discount %</span><input type="number" min="0" max="100" step="0.01" value={discountPercent} onChange={(e) => setDiscountPercent(e.target.value)} className="h-10 w-full rounded-lg border border-slate-200 px-2 text-right" /></label>
            <label><span className="mb-1 block text-xs font-bold uppercase text-slate-500">TVA %</span><input type="number" min="0" step="0.01" value={vatPercent} onChange={(e) => setVatPercent(e.target.value)} className="h-10 w-full rounded-lg border border-slate-200 px-2 text-right" /></label>
          </div>
          <dl className="mt-5 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-slate-500">Cost estimat</dt><dd className="font-bold">{formatMoney(totals.cost, currency)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd className="font-bold">{formatMoney(totals.subtotal, currency)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">Discount</dt><dd className="font-bold">-{formatMoney(totals.discount, currency)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-500">TVA</dt><dd className="font-bold">{formatMoney(totals.vat, currency)}</dd></div>
            <div className="border-t border-slate-200 pt-3 flex justify-between text-lg"><dt className="font-black">TOTAL</dt><dd className="font-black">{formatMoney(totals.total, currency)}</dd></div>
            <div className="flex justify-between rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800"><dt className="font-bold">Marjă</dt><dd className="font-black">{formatMoney(totals.margin, currency)} ({totals.marginPercent.toFixed(1)}%)</dd></div>
          </dl>
        </div>
      </section>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">{error}</div>}
      {message && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">{message}</div>}

      <div className="flex flex-wrap justify-end gap-2 print:hidden">
        <button type="button" onClick={exportCsv} className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold"><Download size={18}/> Excel/CSV</button>
        <button type="button" onClick={() => window.print()} className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold"><Printer size={18}/> Print / PDF</button>
        <button type="button" onClick={save} disabled={saving} className="inline-flex h-11 items-center gap-2 rounded-xl bg-slate-950 px-5 text-sm font-bold text-white disabled:opacity-60"><Save size={18}/> {saving ? "Se salvează..." : "Salvează oferta"}</button>
      </div>
    </div>
  );
}
