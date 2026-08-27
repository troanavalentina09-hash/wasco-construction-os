import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import OfferEditor from "@/components/offers/offer-editor";
import PageHeader from "@/components/shared/page-header";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

export default async function OfferPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const context = await getAppContext(); const supabase = await createClient();
  const [offerRes, itemsRes, projectsRes, clientsRes] = await Promise.all([
    supabase.from("offers").select("*").eq("company_id", context.companyId).eq("id", id).maybeSingle(),
    supabase.from("offer_items").select("*").eq("company_id", context.companyId).eq("offer_id", id).order("sort_order"),
    supabase.from("projects").select("id,name").eq("company_id", context.companyId).neq("status", "archived").order("name"),
    supabase.from("clients").select("id,name").eq("company_id", context.companyId).order("name"),
  ]);
  if (!offerRes.data) notFound();
  return <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8"><PageHeader eyebrow={offerRes.data.code} title={offerRes.data.title} description="Editează devizul, prețurile și condițiile comerciale." actions={<Link href="/ofertare" className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold"><ArrowLeft size={18}/> Înapoi</Link>}/><OfferEditor companyId={context.companyId} userId={context.userId} projects={projectsRes.data ?? []} clients={clientsRes.data ?? []} existing={offerRes.data} existingItems={itemsRes.data ?? []}/></main>;
}
