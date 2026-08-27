import MobileTaskList, { type TaskRow } from "@/components/mobile/mobile-task-list";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

export default async function MobileTasksPage() {
  const context = await getAppContext();
  const supabase = await createClient();
  const { data } = await supabase.from("tasks").select("id,company_id,project_id,title,description,status,priority,progress,start_date,due_date,specialty,phase,work_package,assignee_user_id,projects(name)").eq("company_id", context.companyId).neq("status", "done").neq("status", "not_applicable").order("due_date", { ascending: true }).order("sort_order", { ascending: true }).limit(1500);
  const tasks: TaskRow[] = (data ?? []).map((task) => {
    const rel = task.projects as { name?: string } | { name?: string }[] | null;
    return { ...task, project_name: (Array.isArray(rel) ? rel[0] : rel)?.name ?? "Fără proiect" } as TaskRow;
  });
  return <main className="mx-auto max-w-3xl p-4 sm:p-6 lg:max-w-6xl lg:p-8"><div className="mb-4"><p className="text-xs font-black uppercase tracking-[0.16em] text-cyan-700">Mod șantier</p><h1 className="mt-1 text-2xl font-black">Taskuri</h1><p className="mt-1 text-sm text-slate-500">Pornește și închide taskurile direct din teren. Acțiunile se pun în coadă dacă rămâi fără internet.</p></div><MobileTaskList tasks={tasks} userId={context.userId}/></main>;
}
