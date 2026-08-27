/* eslint-disable @typescript-eslint/no-explicit-any */
import { redirect } from "next/navigation";
import { Activity, Building2, Bot, CreditCard, Database, Users } from "lucide-react";
import PageHeader from "@/components/shared/page-header";
import StatCard from "@/components/shared/stat-card";
import CompanyAdminActions from "@/components/admin/company-admin-actions";
import DataRequestActions from "@/components/admin/data-request-actions";
import { getAppContext } from "@/lib/app-context";
import { isWascoAdmin } from "@/lib/saas/admin";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function WascoAdminPage(){
  const context=await getAppContext(); if(!isWascoAdmin(context.email))redirect("/dashboard");
  const admin=createAdminClient();
  if(!admin)return <main className="mx-auto max-w-6xl p-6"><PageHeader eyebrow="WASCO Control" title="Admin SaaS" description="Configurează SUPABASE_SERVICE_ROLE_KEY în Vercel pentru agregările cross-company și administrare."/></main>;
  const [companies,events,requests,ai]=await Promise.all([
    admin.from("company_subscription_summary").select("*").order("company_name"),
    admin.from("app_events").select("id,created_at,level,event_type,message,route,company_id").order("created_at",{ascending:false}).limit(100),
    admin.from("data_requests").select("id,company_id,user_id,request_type,status,notes,created_at").order("created_at",{ascending:false}).limit(100),
    admin.from("ai_usage_log").select("id",{count:"exact",head:true}).gte("created_at",new Date(new Date().getFullYear(),new Date().getMonth(),1).toISOString()),
  ]);
  const rows=companies.data??[];const active=rows.filter((r:any)=>["active","trialing"].includes(r.status)).length;const users=rows.reduce((s:number,r:any)=>s+Number(r.active_users??0),0);const projects=rows.reduce((s:number,r:any)=>s+Number(r.active_projects??0),0);const mrr=rows.reduce((s:number,r:any)=>s+Number(r.mrr_eur??0),0);
  return <main className="mx-auto max-w-[1600px] space-y-6 p-4 sm:p-6 lg:p-8"><PageHeader eyebrow="WASCO Control" title="Admin SaaS" description="Companii, abonamente, utilizare, cereri GDPR și evenimente operaționale."/>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6"><StatCard label="Companii" value={String(rows.length)} icon={Building2}/><StatCard label="Active / trial" value={String(active)} icon={CreditCard}/><StatCard label="MRR" value={`€${mrr.toLocaleString("ro-RO",{maximumFractionDigits:0})}`} icon={CreditCard}/><StatCard label="Utilizatori" value={String(users)} icon={Users}/><StatCard label="Proiecte active" value={String(projects)} icon={Database}/><StatCard label="AI luna curentă" value={String(ai.count??0)} icon={Bot}/></section>
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="border-b p-4"><h2 className="font-black">Companii & abonamente</h2></div><div className="overflow-x-auto"><table className="min-w-full text-sm"><thead className="bg-slate-50 text-left text-xs font-black uppercase text-slate-500"><tr><th className="p-3">Companie</th><th className="p-3">Plan</th><th className="p-3">Utilizare</th><th className="p-3">Administrare</th></tr></thead><tbody className="divide-y">{rows.map((r:any)=><tr key={r.company_id}><td className="p-3"><p className="font-bold">{r.company_name}</p><p className="text-xs text-slate-500">{r.company_id}</p></td><td className="p-3"><p className="font-bold">{r.plan_code??"—"}</p><p className="text-xs text-slate-500">{r.status??"—"}</p></td><td className="p-3 text-xs text-slate-600">{r.active_users} utilizatori · {r.active_projects} proiecte · {r.ai_actions_this_month} AI</td><td className="p-3"><CompanyAdminActions companyId={r.company_id} planCode={r.plan_code} status={r.status} founding={Boolean(r.founding_customer)}/></td></tr>)}</tbody></table></div></section>
    <div className="grid gap-6 xl:grid-cols-2"><section className="rounded-2xl border bg-white shadow-sm"><div className="flex items-center gap-2 border-b p-4"><Activity size={18}/><h2 className="font-black">Evenimente recente</h2></div><div className="max-h-[540px] divide-y overflow-y-auto">{(events.data??[]).map((e:any)=><div key={e.id} className="p-3 text-sm"><div className="flex justify-between gap-3"><p className="font-bold">{e.event_type}</p><span className={`text-xs font-black ${e.level==="error"||e.level==="fatal"?"text-red-600":"text-slate-400"}`}>{e.level}</span></div><p className="mt-1 text-xs text-slate-500">{e.message||e.route||"—"} · {new Date(e.created_at).toLocaleString("ro-RO")}</p></div>)}</div></section>
    <section className="rounded-2xl border bg-white shadow-sm"><div className="border-b p-4"><h2 className="font-black">Cereri de date / GDPR</h2></div><div className="max-h-[540px] divide-y overflow-y-auto">{(requests.data??[]).map((r:any)=><div key={r.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-bold">{r.request_type} · {r.status}</p><p className="text-xs text-slate-500">{new Date(r.created_at).toLocaleString("ro-RO")} · {r.notes||"fără observații"}</p></div><DataRequestActions requestId={r.id} status={r.status}/></div>)}</div></section></div>
  </main>;
}
