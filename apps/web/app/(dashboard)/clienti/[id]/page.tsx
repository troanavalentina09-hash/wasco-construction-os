import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FolderKanban, Mail, MapPin, Phone } from "lucide-react";
import PageHeader from "@/components/shared/page-header";
import StatusPill from "@/components/shared/status-pill";
import { getAppContext } from "@/lib/app-context";
import { formatMoney } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export default async function ClientDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const context = await getAppContext();
  const supabase = await createClient();
  const [{ data: client }, { data: projects = [] }, { data: invoices = [] }] = await Promise.all([
    supabase.from("clients").select("*").eq("company_id", context.companyId).eq("id", id).maybeSingle(),
    supabase.from("projects").select("id,code,name,status,contract_value,currency").eq("company_id", context.companyId).eq("client_id", id).order("created_at", { ascending: false }),
    supabase.from("invoices").select("id,total,paid_amount,status,currency").eq("company_id", context.companyId).eq("client_id", id),
  ]);
  if (!client) notFound();
  const projectRows = projects ?? [];
  const invoiceRows = invoices ?? [];
  const receivablesByCurrency = invoiceRows.reduce<Record<string, number>>((totals, invoice) => {
    if (["draft", "cancelled"].includes(invoice.status)) return totals;
    const currency = invoice.currency || "RON";
    totals[currency] = (totals[currency] ?? 0) + Math.max(0, Number(invoice.total ?? 0) - Number(invoice.paid_amount ?? 0));
    return totals;
  }, {});

  return (
    <main className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">
      <PageHeader
        eyebrow="Fișă client"
        title={client.name}
        description={client.legal_name || "Date client și proiecte asociate"}
        actions={<Link href="/clienti" className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold"><ArrowLeft size={18}/> Înapoi</Link>}
      />
      <section className="grid gap-5 lg:grid-cols-[1fr_1.5fr]">
        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-black">Date de contact</h2>
          <div className="mt-5 space-y-3 text-sm text-slate-600">
            <p><strong className="text-slate-900">CUI:</strong> {client.cui || "—"}</p>
            <p><strong className="text-slate-900">Contact:</strong> {client.contact_name || "—"}</p>
            <p className="flex items-center gap-2"><Phone size={16}/> {client.phone || "—"}</p>
            <p className="flex items-center gap-2"><Mail size={16}/> {client.email || "—"}</p>
            <p className="flex items-start gap-2"><MapPin className="mt-0.5" size={16}/> {[client.address, client.city, client.county].filter(Boolean).join(", ") || "—"}</p>
          </div>
          <div className="mt-5 rounded-xl bg-slate-50 p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">De încasat</p>
            <div className="mt-1 space-y-1">{Object.entries(receivablesByCurrency).length ? Object.entries(receivablesByCurrency).map(([currency, value]) => <p key={currency} className="text-xl font-black">{formatMoney(value, currency)}</p>) : <p className="text-xl font-black">{formatMoney(0)}</p>}</div>
          </div>
        </article>
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4"><FolderKanban className="text-cyan-700" size={20}/><h2 className="font-black">Proiecte</h2></div>
          {projectRows.length === 0 ? <p className="p-6 text-sm text-slate-500">Nu există proiecte asociate.</p> : (
            <div className="divide-y divide-slate-100">
              {projectRows.map((project) => (
                <Link key={project.id} href={`/proiecte/${project.id}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50">
                  <div><p className="text-xs font-black text-cyan-700">{project.code}</p><p className="mt-1 font-bold">{project.name}</p></div>
                  <div className="text-right"><StatusPill status={project.status}/><p className="mt-2 text-xs font-semibold text-slate-500">{formatMoney(project.contract_value, project.currency)}</p></div>
                </Link>
              ))}
            </div>
          )}
        </article>
      </section>
    </main>
  );
}
