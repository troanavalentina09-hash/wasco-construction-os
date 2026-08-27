import MobileSiteReportForm from "@/components/mobile/mobile-site-report-form";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

export default async function MobileReportPage() {
  const context = await getAppContext();
  const supabase = await createClient();
  const { data } = await supabase.from("projects").select("id,name,progress").eq("company_id", context.companyId).in("status", ["preparation", "in_progress", "suspended"]).order("updated_at", { ascending: false });
  return <main className="mx-auto max-w-3xl p-4 sm:p-6 lg:p-8"><div className="mb-5"><p className="text-xs font-black uppercase tracking-[0.16em] text-cyan-700">Mod șantier</p><h1 className="mt-1 text-2xl font-black">Raport zilnic</h1><p className="mt-1 text-sm text-slate-500">Jurnal rapid de lucrări, personal, progres și blocaje. Dacă nu ai semnal, raportul se sincronizează ulterior.</p></div><MobileSiteReportForm companyId={context.companyId} userId={context.userId} projects={data ?? []}/></main>;
}
