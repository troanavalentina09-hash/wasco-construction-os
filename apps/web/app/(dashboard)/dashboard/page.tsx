import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  FileCheck2,
  FolderKanban,
  Plus,
  ShoppingCart,
  TrendingUp,
  WalletCards,
} from "lucide-react";
import PageHeader from "@/components/shared/page-header";
import StatCard from "@/components/shared/stat-card";
import StatusPill from "@/components/shared/status-pill";
import { getAppContext } from "@/lib/app-context";
import { formatDate, formatMoney } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const context = await getAppContext();
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);

  const [projectsRes, offersRes, purchasesRes, invoicesRes, tasksRes] = await Promise.all([
    supabase
      .from("projects")
      .select("id,code,name,status,progress,deadline,contract_value,currency,clients(name)")
      .eq("company_id", context.companyId)
      .neq("status", "archived")
      .order("updated_at", { ascending: false }),
    supabase
      .from("offers")
      .select("id,status,total_value")
      .eq("company_id", context.companyId),
    supabase
      .from("purchase_orders")
      .select("id,status,total_value")
      .eq("company_id", context.companyId),
    supabase
      .from("invoices")
      .select("id,status,total,paid_amount,due_date,currency")
      .eq("company_id", context.companyId),
    supabase
      .from("tasks")
      .select("id,title,status,due_date,projects(name)")
      .eq("company_id", context.companyId)
      .neq("status", "done")
      .neq("status", "not_applicable")
      .order("due_date", { ascending: true })
      .limit(8),
  ]);

  const projects = projectsRes.data ?? [];
  const offers = offersRes.data ?? [];
  const purchases = purchasesRes.data ?? [];
  const invoices = invoicesRes.data ?? [];
  const tasks = tasksRes.data ?? [];

  const activeProjects = projects.filter((project) => ["preparation", "in_progress"].includes(project.status)).length;
  const contractValue = projects.filter((project) => project.currency === "RON").reduce((sum, project) => sum + Number(project.contract_value ?? 0), 0);
  const acceptedOffers = offers.filter((offer) => offer.status === "accepted").length;
  const openPurchases = purchases.filter((order) => ["draft", "ordered", "partial"].includes(order.status)).length;
  const receivables = invoices.filter((invoice) => invoice.currency === "RON").reduce((sum, invoice) => {
    if (["cancelled", "draft"].includes(invoice.status)) return sum;
    return sum + Math.max(0, Number(invoice.total ?? 0) - Number(invoice.paid_amount ?? 0));
  }, 0);
  const overdueInvoices = invoices.filter(
    (invoice) => invoice.due_date && invoice.due_date < today && !["paid", "cancelled"].includes(invoice.status),
  ).length;
  const delayedTasks = tasks.filter((task) => task.due_date && task.due_date < today).length;

  return (
    <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
      <PageHeader
        eyebrow="Centru operațional"
        title={`Bun venit${context.firstName ? `, ${context.firstName}` : ""}`}
        description="Situația proiectelor, ofertelor, achizițiilor și încasărilor companiei tale într-un singur loc."
        actions={
          <>
            <Link href="/ofertare/nou" className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50">
              <FileCheck2 size={18} /> Ofertă nouă
            </Link>
            <Link href="/proiecte" className="inline-flex h-11 items-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-bold text-white hover:bg-slate-800">
              <Plus size={18} /> Proiect nou
            </Link>
          </>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Proiecte active" value={String(activeProjects)} note={`${projects.length} proiecte în total`} icon={FolderKanban} />
        <StatCard label="Valoare contracte RON" value={formatMoney(contractValue)} note={`${acceptedOffers} oferte acceptate`} icon={TrendingUp} />
        <StatCard label="De încasat RON" value={formatMoney(receivables)} note={`${overdueInvoices} facturi scadente`} icon={WalletCards} />
        <StatCard label="Achiziții deschise" value={String(openPurchases)} note={`${delayedTasks} taskuri întârziate`} icon={ShoppingCart} />
      </section>

      {(overdueInvoices > 0 || delayedTasks > 0) && (
        <section className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 shrink-0" size={20} />
            <div>
              <p className="font-black">Necesită atenție</p>
              <p className="mt-1">Ai {overdueInvoices} facturi depășite și {delayedTasks} taskuri cu termen depășit.</p>
            </div>
          </div>
        </section>
      )}

      <section className="mt-7 grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="font-black">Proiecte recente</h2>
              <p className="text-xs text-slate-500">Ultimele proiecte actualizate</p>
            </div>
            <Link href="/proiecte" className="text-sm font-bold text-cyan-700">Vezi toate</Link>
          </div>
          {projects.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">Nu există încă proiecte.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {projects.slice(0, 7).map((project) => {
                const relation = project.clients as { name?: string } | { name?: string }[] | null;
                const client = Array.isArray(relation) ? relation[0] : relation;
                return (
                  <Link key={project.id} href={`/proiecte/${project.id}`} className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-slate-50">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-cyan-700">{project.code}</span>
                        <StatusPill status={project.status} />
                      </div>
                      <p className="mt-1 truncate font-bold text-slate-950">{project.name}</p>
                      <p className="truncate text-xs text-slate-500">{client?.name ?? "Fără client"}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-black">{project.progress ?? 0}%</p>
                      <p className="mt-1 text-xs text-slate-500">{formatDate(project.deadline)}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </article>

        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <div>
              <h2 className="font-black">De făcut</h2>
              <p className="text-xs text-slate-500">Următoarele termene</p>
            </div>
            <CalendarClock className="text-cyan-700" size={20} />
          </div>
          {tasks.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">Nu ai taskuri deschise.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {tasks.map((task) => {
                const relation = task.projects as { name?: string } | { name?: string }[] | null;
                const project = Array.isArray(relation) ? relation[0] : relation;
                const overdue = Boolean(task.due_date && task.due_date < today);
                return (
                  <div key={task.id} className="px-5 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">{task.title}</p>
                        <p className="mt-1 truncate text-xs text-slate-500">{project?.name ?? "Fără proiect"}</p>
                      </div>
                      <span className={`whitespace-nowrap text-xs font-bold ${overdue ? "text-red-700" : "text-slate-500"}`}>
                        {formatDate(task.due_date)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>
      </section>
    </main>
  );
}
