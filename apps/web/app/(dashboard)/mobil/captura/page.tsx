import FieldPhotoCapture from "@/components/mobile/field-photo-capture";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

export default async function MobileCapturePage() {
  const context = await getAppContext();
  const supabase = await createClient();
  const [projectsRes, tasksRes, locationsRes, assetsRes, requirementsRes] = await Promise.all([
    supabase.from("projects").select("id,name").eq("company_id", context.companyId).in("status", ["preparation", "in_progress", "suspended"]).order("name"),
    supabase.from("tasks").select("id,project_id,title").eq("company_id", context.companyId).neq("status", "done").neq("status", "not_applicable").order("due_date", { ascending: true }).limit(1500),
    supabase.from("technical_locations").select("id,project_id,code,name").eq("company_id", context.companyId).order("sort_order").order("name").limit(4000),
    supabase.from("project_assets").select("id,project_id,qr_code,name").eq("company_id", context.companyId).neq("status", "retired").order("name").limit(4000),
    supabase.from("technical_requirements").select("id,project_id,code,title").eq("company_id", context.companyId).eq("status", "active").order("created_at", { ascending: false }).limit(4000),
  ]);
  return <main className="mx-auto max-w-3xl p-4 sm:p-6 lg:p-8"><div className="mb-5"><p className="text-xs font-black uppercase tracking-[0.16em] text-cyan-700">Mod șantier</p><h1 className="mt-1 text-2xl font-black">Fotografie din teren</h1><p className="mt-1 text-sm text-slate-500">Poza poate deveni direct dovadă tehnică legată de task, locație, asset și cerință. Contextul se păstrează și offline.</p></div><FieldPhotoCapture companyId={context.companyId} userId={context.userId} projects={projectsRes.data ?? []} tasks={tasksRes.data ?? []} locations={locationsRes.data ?? []} assets={assetsRes.data ?? []} requirements={requirementsRes.data ?? []}/></main>;
}
