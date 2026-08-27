import Link from "next/link";
import { AlertTriangle, Camera, CheckCircle2, ClipboardCheck, ClipboardPlus, PackageCheck, QrCode, TimerReset } from "lucide-react";
import AttendanceButton from "@/components/mobile/attendance-button";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format";

export default async function MobileFieldHome() {
  const context = await getAppContext();
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);

  const [projectsRes, tasksRes, purchasesRes, reportsRes, attendanceRes] = await Promise.all([
    supabase.from("projects").select("id,name,code,status,progress,deadline,updated_at").eq("company_id", context.companyId).in("status", ["preparation", "in_progress", "suspended"]).order("updated_at", { ascending: false }),
    supabase.from("tasks").select("id,title,status,due_date,priority,assignee_user_id,projects(name)").eq("company_id", context.companyId).neq("status", "done").neq("status", "not_applicable").order("due_date", { ascending: true }).limit(400),
    supabase.from("purchase_orders").select("id,code,supplier,status,expected_date,projects(name)").eq("company_id", context.companyId).in("status", ["ordered", "partial"]).order("expected_date", { ascending: true }).limit(20),
    supabase.from("site_reports").select("id,project_id,report_date").eq("company_id", context.companyId).eq("report_date", today),
    supabase.from("attendance_entries").select("event_type,project_id,occurred_at").eq("company_id", context.companyId).eq("user_id", context.userId).order("occurred_at", { ascending: false }).limit(1).maybeSingle(),
  ]);

  const projects = projectsRes.data ?? [];
  const tasks = tasksRes.data ?? [];
  const purchases = purchasesRes.data ?? [];
  const reports = reportsRes.data ?? [];
  const activeProject = projects[0] ?? null;
  const mine = tasks.filter((task) => task.assignee_user_id === context.userId);
  const todayTasks = tasks.filter((task) => task.due_date === today);
  const overdue = tasks.filter((task) => task.due_date && task.due_date < today);
  const deliveriesToday = purchases.filter((order) => order.expected_date === today);
  const hasTodayReport = activeProject ? reports.some((report) => report.project_id === activeProject.id) : false;
  const lastEvent = attendanceRes.data?.event_type === "check_in" || attendanceRes.data?.event_type === "check_out" ? attendanceRes.data.event_type : null;

  return (
    <main className="mx-auto max-w-3xl p-4 sm:p-6 lg:max-w-7xl lg:p-8">
      <section className="rounded-3xl bg-slate-950 p-5 text-white shadow-sm lg:p-7">
        <p className="text-xs font-black uppercase tracking-[0.16em] text-cyan-300">Mod șantier</p>
        <div className="mt-2 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-black">{activeProject?.name ?? "Niciun proiect activ"}</h1>
            {activeProject && <p className="mt-1 text-xs text-slate-400">{activeProject.code} · termen {formatDate(activeProject.deadline)}</p>}
          </div>
          {activeProject && <span className="shrink-0 rounded-2xl bg-white/10 px-3 py-2 text-lg font-black text-cyan-300">{Number(activeProject.progress ?? 0)}%</span>}
        </div>
        {activeProject && <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-cyan-400" style={{ width: `${Math.max(0, Math.min(100, Number(activeProject.progress ?? 0)))}%` }} /></div>}
      </section>

      <section className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Link href="/mobil/taskuri" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><ClipboardCheck className="text-cyan-700" size={22}/><p className="mt-3 text-2xl font-black">{mine.length}</p><p className="text-xs font-bold text-slate-500">Taskurile mele</p></Link>
        <Link href="/mobil/taskuri" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><TimerReset className="text-amber-600" size={22}/><p className="mt-3 text-2xl font-black">{todayTasks.length}</p><p className="text-xs font-bold text-slate-500">Scad azi</p></Link>
        <Link href="/mobil/taskuri" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><AlertTriangle className="text-red-600" size={22}/><p className="mt-3 text-2xl font-black">{overdue.length}</p><p className="text-xs font-bold text-slate-500">Întârziate</p></Link>
        <Link href="/achizitii" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><PackageCheck className="text-emerald-700" size={22}/><p className="mt-3 text-2xl font-black">{deliveriesToday.length}</p><p className="text-xs font-bold text-slate-500">Livrări azi</p></Link>
      </section>

      <section className="mt-4">
        <AttendanceButton companyId={context.companyId} projectId={activeProject?.id ?? null} userId={context.userId} lastEvent={lastEvent} />
      </section>

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between"><div><h2 className="text-lg font-black">Acțiuni rapide</h2><p className="text-xs text-slate-500">Operațiuni pentru teren</p></div></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Link href="/mobil/captura" className="flex min-h-28 flex-col justify-between rounded-3xl bg-cyan-400 p-4 text-slate-950"><Camera size={26}/><span className="font-black">Fotografie<br/>șantier</span></Link>
          <Link href="/mobil/raport" className={`flex min-h-28 flex-col justify-between rounded-3xl p-4 ${hasTodayReport ? "bg-emerald-100 text-emerald-950" : "bg-white text-slate-950 border border-slate-200"}`}><ClipboardPlus size={26}/><span className="font-black">{hasTodayReport ? "Raport azi salvat" : "Raport zilnic"}</span></Link>
          <Link href="/mobil/scan" className="flex min-h-28 flex-col justify-between rounded-3xl border border-slate-200 bg-white p-4"><QrCode size={26} className="text-violet-700"/><span className="font-black">Scanează<br/>echipament</span></Link>
          <Link href="/mobil/taskuri" className="flex min-h-28 flex-col justify-between rounded-3xl border border-slate-200 bg-white p-4"><CheckCircle2 size={26} className="text-emerald-700"/><span className="font-black">Închide<br/>task</span></Link>
        </div>
      </section>

      <section className="mt-7 grid gap-4 lg:grid-cols-2">
        <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between"><h2 className="font-black">Următoarele taskuri</h2><Link href="/mobil/taskuri" className="text-xs font-black text-cyan-700">Vezi toate</Link></div>
          <div className="mt-3 divide-y divide-slate-100">
            {tasks.slice(0, 6).map((task) => {
              const rel = task.projects as { name?: string } | { name?: string }[] | null;
              const project = Array.isArray(rel) ? rel[0] : rel;
              return <div key={task.id} className="py-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-black">{task.title}</p><p className="mt-1 truncate text-xs text-slate-500">{project?.name ?? "Fără proiect"}</p></div><span className={`shrink-0 text-xs font-black ${task.due_date && task.due_date < today ? "text-red-700" : "text-slate-500"}`}>{formatDate(task.due_date)}</span></div></div>;
            })}
            {tasks.length === 0 && <p className="py-6 text-center text-sm text-slate-500">Nu sunt taskuri deschise.</p>}
          </div>
        </article>

        <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between"><h2 className="font-black">Livrări / recepții</h2><Link href="/achizitii" className="text-xs font-black text-cyan-700">Achiziții</Link></div>
          <div className="mt-3 divide-y divide-slate-100">
            {purchases.slice(0, 6).map((order) => <div key={order.id} className="py-3"><p className="text-sm font-black">{order.code} · {order.supplier}</p><p className="mt-1 text-xs text-slate-500">Estimare livrare: {formatDate(order.expected_date)}</p></div>)}
            {purchases.length === 0 && <p className="py-6 text-center text-sm text-slate-500">Nu sunt livrări deschise.</p>}
          </div>
        </article>
      </section>
    </main>
  );
}
