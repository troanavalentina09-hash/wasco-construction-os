import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, FileText, Fingerprint, ReceiptText, Settings2, ShieldCheck, ShoppingCart, WalletCards } from "lucide-react";
import PageHeader from "@/components/shared/page-header";
import RegenerateProjectTasksButton from "@/components/projects/regenerate-project-tasks-button";
import StatCard from "@/components/shared/stat-card";
import StatusPill from "@/components/shared/status-pill";
import { getAppContext } from "@/lib/app-context";
import { formatDate, formatMoney } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { specialtyLabel } from "@/lib/project-systems";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const context = await getAppContext();
  const supabase = await createClient();
  const [projectRes, tasksRes, offersRes, purchasesRes, invoicesRes, reportsRes, readinessRes] = await Promise.all([
    supabase.from("projects").select("*,clients(name,contact_name,phone,email)").eq("company_id", context.companyId).eq("id", id).maybeSingle(),
    supabase.from("tasks").select("id,title,status,start_date,due_date,progress,priority,specialty,phase,work_package,task_class,applicability,auto_generated,sort_order").eq("company_id", context.companyId).eq("project_id", id).order("sort_order").order("due_date"),
    supabase.from("offers").select("id,code,title,status,total_value,currency").eq("company_id", context.companyId).eq("project_id", id).order("created_at", { ascending: false }),
    supabase.from("purchase_orders").select("id,code,supplier,status,total_value,currency").eq("company_id", context.companyId).eq("project_id", id).order("created_at", { ascending: false }),
    supabase.from("invoices").select("id,number,status,total,paid_amount,currency,due_date").eq("company_id", context.companyId).eq("project_id", id).order("issue_date", { ascending: false }),
    supabase.from("site_reports").select("id,report_date,summary,workers_count,progress_percent").eq("company_id", context.companyId).eq("project_id", id).order("report_date", { ascending: false }).limit(5),
    supabase.from("technical_project_readiness").select("execution_readiness,blocked_execution_tasks,evidence_coverage,handover_readiness,missing_evidence,before_close_blockers,open_findings,unreviewed_changes").eq("company_id", context.companyId).eq("project_id", id).maybeSingle(),
  ]);
  const project = projectRes.data;
  if (!project) notFound();
  const tasks = tasksRes.data ?? [];
  const offers = offersRes.data ?? [];
  const purchases = purchasesRes.data ?? [];
  const invoices = invoicesRes.data ?? [];
  const reports = reportsRes.data ?? [];
  const readiness = readinessRes.data;
  const clientRelation = project.clients as { name?: string; contact_name?: string; phone?: string; email?: string } | { name?: string; contact_name?: string; phone?: string; email?: string }[] | null;
  const client = Array.isArray(clientRelation) ? clientRelation[0] : clientRelation;
  const openTasks = tasks.filter((task) => !["done", "not_applicable"].includes(task.status)).length;
  const generatedTasks = tasks.filter((task) => task.auto_generated).length;
  const notApplicableTasks = tasks.filter((task) => task.status === "not_applicable").length;
  const conditionalTasks = tasks.filter((task) => task.task_class === "conditional").length;
  const projectSpecialties = Array.isArray(project.specialties) && project.specialties.length > 0
    ? project.specialties.map((item: string) => specialtyLabel(item)).join(" · ")
    : specialtyLabel(project.category);
  const ordered = purchases.filter((order) => order.currency === project.currency).reduce((sum, order) => sum + Number(order.total_value ?? 0), 0);
  const invoiced = invoices.filter((invoice) => invoice.currency === project.currency).reduce((sum, invoice) => sum + Number(invoice.total ?? 0), 0);

  return (
    <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
      <PageHeader
        eyebrow={project.code}
        title={project.name}
        description={[projectSpecialties, client?.name].filter(Boolean).join(" · ") || "Fișă proiect"}
        actions={
          <div className="flex flex-wrap items-start justify-end gap-2">
            <RegenerateProjectTasksButton projectId={id} />
            <Link href="/proiecte" className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold shadow-sm">
              <ArrowLeft size={18}/> Înapoi
            </Link>
          </div>
        }
      />

      <section className="mb-5 flex flex-wrap gap-2 rounded-2xl border border-cyan-100 bg-cyan-50/60 p-3">
        {[
          ["Gantt & Critical Path","/gantt"],["Riscuri","/riscuri"],["QA/QC","/calitate"],["Subcontractori","/subcontractori"],
          ["RFI & Submittals","/rfi-submittals"],["Change Orders","/schimbari"],["Cost Control","/cost-control"],
          ["Dovadă & conformitate","/evidenta-tehnica"],["Trasabilitate","/trasabilitate"],["Recepție & Handover","/receptie"],["Acces & Portal",`/proiecte/${id}/acces`],
        ].map(([label,href])=><Link key={label} href={href} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-cyan-100 bg-white px-3 text-xs font-black text-cyan-800 shadow-sm"><Settings2 size={14}/>{label}</Link>)}
      </section>

      <section className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <StatusPill status={project.status} />
        <span className="text-sm font-semibold text-slate-600">Progres: <strong className="text-slate-950">{project.progress ?? 0}%</strong></span>
        <span className="text-sm font-semibold text-slate-600">Termen: <strong className="text-slate-950">{formatDate(project.deadline)}</strong></span>
        <span className="text-sm font-semibold text-slate-600">Locație: <strong className="text-slate-950">{[project.address, project.city, project.county].filter(Boolean).join(", ") || "—"}</strong></span>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-7">
        <StatCard label="Valoare contract" value={formatMoney(project.contract_value, project.currency)} note={`Cost estimat ${formatMoney(project.estimated_cost, project.currency)}`} icon={WalletCards}/>
        <StatCard label="Taskuri deschise" value={String(openTasks)} note={`${generatedTasks} generate · ${conditionalTasks} condiționale`} icon={CalendarDays}/>
        <StatCard label="Achiziții" value={formatMoney(ordered, project.currency)} note={`${purchases.length} comenzi`} icon={ShoppingCart}/>
        <StatCard label="Facturat" value={formatMoney(invoiced, project.currency)} note={`${invoices.length} facturi`} icon={ReceiptText}/>
        <StatCard label="Execution Readiness" value={`${Number(readiness?.execution_readiness ?? 100).toFixed(1)}%`} note={`${readiness?.blocked_execution_tasks ?? 0} taskuri blocate`} icon={CalendarDays}/>
        <StatCard label="Evidence Coverage" value={`${Number(readiness?.evidence_coverage ?? 100).toFixed(1)}%`} note={`${readiness?.missing_evidence ?? 0} dovezi lipsă · ${readiness?.before_close_blockers ?? 0} before-close`} icon={Fingerprint}/>
        <StatCard label="Handover Readiness" value={`${Number(readiness?.handover_readiness ?? 100).toFixed(1)}%`} note={`${readiness?.open_findings ?? 0} constatări · ${readiness?.unreviewed_changes ?? 0} revizii`} icon={ShieldCheck}/>
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-2">
        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h2 className="font-black">Taskuri</h2><p className="text-xs text-slate-500">Planificare și progres</p></div><Link href="/planificare" className="text-sm font-bold text-cyan-700">Gestionează</Link></div>
          {tasks.length === 0 ? <p className="p-6 text-sm text-slate-500">Nu există taskuri.</p> : <div className="divide-y divide-slate-100">{tasks.slice(0,8).map((task) => <div key={task.id} className="flex items-center justify-between gap-3 px-5 py-3"><div><p className="text-sm font-bold">{task.title}</p><p className="text-xs text-slate-500">{[task.specialty, task.work_package, task.phase].filter(Boolean).join(" · ")} · {formatDate(task.due_date)} · {task.progress ?? 0}%</p></div><StatusPill status={task.status}/></div>)}</div>}
        </article>

        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h2 className="font-black">Oferte</h2><p className="text-xs text-slate-500">Devize asociate</p></div><Link href={`/ofertare/nou?project=${id}`} className="text-sm font-bold text-cyan-700">Ofertă nouă</Link></div>
          {offers.length === 0 ? <p className="p-6 text-sm text-slate-500">Nu există oferte.</p> : <div className="divide-y divide-slate-100">{offers.slice(0,6).map((offer) => <Link href={`/ofertare/${offer.id}`} key={offer.id} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50"><div><p className="text-xs font-black text-cyan-700">{offer.code}</p><p className="text-sm font-bold">{offer.title}</p></div><div className="text-right"><StatusPill status={offer.status}/><p className="mt-1 text-xs font-semibold text-slate-500">{formatMoney(offer.total_value, offer.currency)}</p></div></Link>)}</div>}
        </article>

        <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h2 className="font-black">Rapoarte de șantier</h2><p className="text-xs text-slate-500">Ultimele înregistrări</p></div><Link href="/executie" className="text-sm font-bold text-cyan-700">Execuție</Link></div>
          {reports.length === 0 ? <p className="p-6 text-sm text-slate-500">Nu există rapoarte.</p> : <div className="divide-y divide-slate-100">{reports.map((report) => <div key={report.id} className="px-5 py-3"><div className="flex justify-between gap-3"><p className="text-sm font-bold">{formatDate(report.report_date)}</p><span className="text-xs font-bold text-slate-500">{report.workers_count ?? 0} oameni · {report.progress_percent ?? 0}%</span></div><p className="mt-1 line-clamp-2 text-xs text-slate-500">{report.summary || "Fără sumar"}</p></div>)}</div>}
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3"><FileText className="text-cyan-700" size={20}/><h2 className="font-black">Date proiect</h2></div>
          <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="text-xs font-bold uppercase text-slate-400">Client</dt><dd className="mt-1 font-semibold">{client?.name || "—"}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-slate-400">Contact</dt><dd className="mt-1 font-semibold">{client?.contact_name || "—"}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-slate-400">Start</dt><dd className="mt-1 font-semibold">{formatDate(project.start_date)}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-slate-400">Prioritate</dt><dd className="mt-1 font-semibold capitalize">{project.priority || "—"}</dd></div>
            <div className="sm:col-span-2"><dt className="text-xs font-bold uppercase text-slate-400">Sisteme configurate</dt><dd className="mt-1 text-xs font-semibold text-slate-600">{Array.isArray(project.systems)&&project.systems.length?project.systems.map((value:string)=>value.split("::").slice(1).join("::")||value).join(" · "):"Toate pachetele specialităților selectate"}</dd></div>
            <div className="sm:col-span-2"><dt className="text-xs font-bold uppercase text-slate-400">Descriere</dt><dd className="mt-1 whitespace-pre-wrap text-slate-600">{project.description || "—"}</dd></div>
          </dl>
        </article>
      </section>
    </main>
  );
}
