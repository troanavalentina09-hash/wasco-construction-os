import Link from "next/link";
import { FileText, Plus } from "lucide-react";
import PageHeader from "@/components/shared/page-header";
import StatusPill from "@/components/shared/status-pill";
import { getAppContext } from "@/lib/app-context";
import { formatDate, formatMoney } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export default async function OffersPage() {
  const context = await getAppContext();
  const supabase = await createClient();
  const { data: offersData } = await supabase.from("offers").select("id,code,title,status,valid_until,subtotal,discount_percent,total_value,total_cost,currency,projects(name),clients(name)").eq("company_id", context.companyId).order("created_at", { ascending: false });
  const offers = offersData ?? [];
  return (
    <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
      <PageHeader eyebrow="Comercial" title="Ofertare & devize" description="Construiește devize cu costuri, prețuri, marjă, discount și TVA." actions={<Link href="/ofertare/nou" className="inline-flex h-11 items-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-bold text-white"><Plus size={18}/> Ofertă nouă</Link>} />
      {offers.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center"><FileText className="mx-auto text-slate-400" size={36}/><p className="mt-4 font-bold">Nu există oferte.</p><p className="mt-1 text-sm text-slate-500">Creează prima ofertă și adaugă pozițiile de deviz.</p></div> : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="overflow-x-auto"><table className="min-w-full text-sm"><thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-500"><tr><th className="px-4 py-3">Ofertă</th><th className="px-4 py-3">Proiect / client</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Valabilitate</th><th className="px-4 py-3 text-right">Cost</th><th className="px-4 py-3 text-right">Valoare</th><th className="px-4 py-3 text-right">Marjă</th></tr></thead><tbody className="divide-y divide-slate-100">{offers.map((offer) => {
          const projectRel = offer.projects as { name?: string } | { name?: string }[] | null; const clientRel = offer.clients as { name?: string } | { name?: string }[] | null;
          const project = Array.isArray(projectRel) ? projectRel[0] : projectRel; const client = Array.isArray(clientRel) ? clientRel[0] : clientRel;
          const netSales = Number(offer.subtotal ?? 0) * (1 - Number(offer.discount_percent ?? 0) / 100);
          const margin = netSales - Number(offer.total_cost ?? 0);
          return <tr key={offer.id} className="hover:bg-slate-50"><td className="px-4 py-3"><Link href={`/ofertare/${offer.id}`} className="block"><span className="text-xs font-black text-cyan-700">{offer.code}</span><span className="mt-1 block font-bold text-slate-950">{offer.title}</span></Link></td><td className="px-4 py-3 text-slate-600"><p>{project?.name || "—"}</p><p className="text-xs text-slate-400">{client?.name || "—"}</p></td><td className="px-4 py-3"><StatusPill status={offer.status}/></td><td className="px-4 py-3 text-slate-600">{formatDate(offer.valid_until)}</td><td className="px-4 py-3 text-right text-slate-600">{formatMoney(offer.total_cost, offer.currency)}</td><td className="px-4 py-3 text-right font-black">{formatMoney(offer.total_value, offer.currency)}</td><td className={`px-4 py-3 text-right font-black ${margin >= 0 ? "text-emerald-700" : "text-red-700"}`}>{formatMoney(margin, offer.currency)}</td></tr>;
        })}</tbody></table></div></div>
      )}
    </main>
  );
}
