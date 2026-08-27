import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import OfferEditor from "@/components/offers/offer-editor";
import PageHeader from "@/components/shared/page-header";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

export default async function NewOfferPage({ searchParams }: { searchParams: Promise<{ project?: string }> }) {
  const query = await searchParams;
  const context = await getAppContext();
  const supabase = await createClient();
  const [{ data: projects = [] }, { data: clients = [] }] = await Promise.all([
    supabase.from("projects").select("id,name").eq("company_id", context.companyId).neq("status", "archived").order("name"),
    supabase.from("clients").select("id,name").eq("company_id", context.companyId).order("name"),
  ]);
  const now = new Date();
  const defaultCode = `OF-${now.getFullYear()}-${now.getTime().toString().slice(-6)}`;
  return <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8"><PageHeader eyebrow="Deviz nou" title="Creează ofertă" description="Adaugă costuri și prețuri pe fiecare poziție; WASCO calculează automat totalul și marja." actions={<Link href="/ofertare" className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold"><ArrowLeft size={18}/> Înapoi</Link>}/><OfferEditor companyId={context.companyId} userId={context.userId} projects={projects ?? []} clients={clients ?? []} initialProjectId={query.project ?? ""} defaultCode={defaultCode}/></main>;
}
