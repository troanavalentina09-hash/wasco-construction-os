import { CircleDollarSign, Clock3, ReceiptText, WalletCards } from "lucide-react";
import BillingWorkspace from "@/components/billing/billing-workspace";
import PageHeader from "@/components/shared/page-header";
import StatCard from "@/components/shared/stat-card";
import { getAppContext } from "@/lib/app-context";
import { getSafeIntegration } from "@/lib/billing/integration-store";
import { formatMoney } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { requireFeature } from "@/lib/saas/feature-guard";

export default async function BillingPage(){
  const c=await getAppContext();const s=await createClient();await requireFeature(s,c.companyId,"billing");const today=new Date().toISOString().slice(0,10);
  const[i,p,cl,integration]=await Promise.all([
    s.from("invoices").select("*,projects(name),clients(name),invoice_items(*)").eq("company_id",c.companyId).order("issue_date",{ascending:false}),
    s.from("projects").select("id,name").eq("company_id",c.companyId).neq("status","archived").order("name"),
    s.from("clients").select("id,name").eq("company_id",c.companyId).order("name"),
    getSafeIntegration(s,c.companyId),
  ]);
  const invoices=i.data??[];
  const rows=invoices.map(inv=>{const pr=inv.projects as {name?:string}|{name?:string}[]|null;const cr=inv.clients as {name?:string}|{name?:string}[]|null;const computedStatus=inv.status!=="paid"&&inv.status!=="cancelled"&&inv.due_date&&inv.due_date<today?"overdue":inv.status;return{...inv,vat_total:Number(inv.vat_total??0),subtotal:Number(inv.subtotal??0),total:Number(inv.total??0),paid_amount:Number(inv.paid_amount??0),client_name:(Array.isArray(cr)?cr[0]:cr)?.name??"—",project_name:(Array.isArray(pr)?pr[0]:pr)?.name??"—",display_status:computedStatus,invoice_items:(inv.invoice_items??[]).map((item:Record<string,unknown>)=>({...item,quantity:Number(item.quantity??0),unit_price:Number(item.unit_price??0),vat_rate:Number(item.vat_rate??0)}))}});
  const ronInvoices=invoices.filter(x=>x.currency==="RON");
  const issued=ronInvoices.filter(x=>x.status!=="draft"&&x.status!=="cancelled").reduce((sum,x)=>sum+Number(x.total??0),0);
  const paid=ronInvoices.reduce((sum,x)=>sum+Number(x.paid_amount??0),0);
  const outstanding=Math.max(0,issued-paid);const overdue=ronInvoices.filter(x=>x.status!=="paid"&&x.status!=="cancelled"&&x.due_date&&x.due_date<today).reduce((sum,x)=>sum+Math.max(0,Number(x.total??0)-Number(x.paid_amount??0)),0);
  return <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8"><PageHeader eyebrow="Financiar" title="Facturare" description="Ciorne în WASCO, emitere fiscală în SmartBill / Oblio / FGO, sincronizare, PDF și încasări."/>
    <section className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><StatCard label="Facturat RON" value={formatMoney(issued)} icon={ReceiptText}/><StatCard label="Încasat RON" value={formatMoney(paid)} icon={CircleDollarSign}/><StatCard label="De încasat RON" value={formatMoney(outstanding)} icon={WalletCards}/><StatCard label="Scadent RON" value={formatMoney(overdue)} icon={Clock3}/></section>
    <BillingWorkspace invoices={rows as never} clients={cl.data??[]} projects={p.data??[]} integration={{provider:integration.provider,is_enabled:integration.is_enabled,series_name:integration.series_name,last_test_success:integration.last_test_success}}/>
  </main>;
}
