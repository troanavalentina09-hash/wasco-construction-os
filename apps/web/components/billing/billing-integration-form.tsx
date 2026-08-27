"use client";

import { useState } from "react";
import { CheckCircle2, PlugZap, Save, ShieldCheck, TestTube2, XCircle } from "lucide-react";
import type { BillingIntegrationSafe, BillingProviderName } from "@/lib/billing/types";

const providerLabels: Record<BillingProviderName,string> = { manual:"Fără integrare", smartbill:"SmartBill", oblio:"Oblio", fgo:"FGO" };

export default function BillingIntegrationForm({ initial, canManage }: { initial: BillingIntegrationSafe; canManage: boolean }) {
  const [integration,setIntegration]=useState(initial);
  const [credentials,setCredentials]=useState({username:"",token:"",email:"",clientSecret:"",privateKey:""});
  const [platformUrl,setPlatformUrl]=useState(String(initial.provider_settings.platformUrl??""));
  const [saving,setSaving]=useState(false); const [testing,setTesting]=useState(false); const [message,setMessage]=useState(""); const [error,setError]=useState("");

  async function parse(res:Response){const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(data.error||data.message||"Cererea a eșuat.");return data;}
  async function persist(){const data=await parse(await fetch("/api/billing/integration",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({provider:integration.provider,isEnabled:integration.is_enabled,environment:integration.environment,companyVatCode:integration.company_vat_code,seriesName:integration.series_name,providerSettings:{platformUrl},credentials})}));setIntegration(data.integration);setCredentials({username:"",token:"",email:"",clientSecret:"",privateKey:""});return data;}
  async function save(){setSaving(true);setError("");setMessage("");try{await persist();setMessage("Integrarea a fost salvată. Credentialele sunt criptate server-side.");}catch(e){setError(e instanceof Error?e.message:"Eroare la salvare.");}finally{setSaving(false)}}
  async function test(){setTesting(true);setError("");setMessage("");try{await persist();const data=await parse(await fetch("/api/billing/integration/test",{method:"POST"}));setMessage(data.message||"Conexiunea funcționează.");setIntegration(x=>({...x,last_test_success:true,last_test_message:data.message||"OK",last_test_at:new Date().toISOString(),has_credentials:true}));}catch(e){setError(e instanceof Error?e.message:"Testul a eșuat.");}finally{setTesting(false)}}

  const disabled=!canManage||saving||testing;
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 ${integration.is_enabled&&integration.last_test_success?"bg-emerald-50 text-emerald-700":"bg-slate-100 text-slate-600"}`}>
        {integration.is_enabled&&integration.last_test_success?<CheckCircle2 size={14}/>:<PlugZap size={14}/>} {integration.is_enabled?"Integrare activă":"Integrare inactivă"}
      </span>
      {integration.last_test_success===false&&<span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-3 py-1.5 text-red-700"><XCircle size={14}/> Ultimul test a eșuat</span>}
      {integration.has_credentials&&<span className="inline-flex items-center gap-1 rounded-full bg-cyan-50 px-3 py-1.5 text-cyan-700"><ShieldCheck size={14}/> Credentiale salvate criptat</span>}
    </div>

    <div className="grid gap-4 sm:grid-cols-2">
      <label><span className="mb-1.5 block text-sm font-bold text-slate-700">Program facturare</span><select disabled={!canManage} value={integration.provider} onChange={e=>setIntegration(x=>({...x,provider:e.target.value as BillingProviderName,is_enabled:e.target.value==="manual"?false:x.is_enabled}))} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm">{Object.entries(providerLabels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
      <label><span className="mb-1.5 block text-sm font-bold text-slate-700">Mediu</span><select disabled={!canManage||integration.provider!=="fgo"} value={integration.environment} onChange={e=>setIntegration(x=>({...x,environment:e.target.value as "test"|"production"}))} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="production">Producție</option><option value="test">Test / UAT (FGO)</option></select></label>
      <label><span className="mb-1.5 block text-sm font-bold text-slate-700">CIF companie</span><input disabled={!canManage} value={integration.company_vat_code} onChange={e=>setIntegration(x=>({...x,company_vat_code:e.target.value}))} placeholder="RO12345678" className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"/></label>
      <label><span className="mb-1.5 block text-sm font-bold text-slate-700">Serie implicită</span><input disabled={!canManage} value={integration.series_name} onChange={e=>setIntegration(x=>({...x,series_name:e.target.value}))} placeholder="FCT / AG / BV" className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"/></label>
    </div>

    {integration.provider==="smartbill"&&<div className="grid gap-4 sm:grid-cols-2 rounded-xl bg-slate-50 p-4"><label><span className="mb-1 block text-xs font-bold text-slate-600">Email / username SmartBill</span><input disabled={!canManage} value={credentials.username} onChange={e=>setCredentials(x=>({...x,username:e.target.value}))} placeholder={integration.has_credentials?"Lasă gol pentru a păstra":"email@firma.ro"} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"/></label><label><span className="mb-1 block text-xs font-bold text-slate-600">Token API</span><input type="password" disabled={!canManage} value={credentials.token} onChange={e=>setCredentials(x=>({...x,token:e.target.value}))} placeholder={integration.has_credentials?"•••••••• (păstrează)":"Token API"} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"/></label></div>}
    {integration.provider==="oblio"&&<div className="grid gap-4 sm:grid-cols-2 rounded-xl bg-slate-50 p-4"><label><span className="mb-1 block text-xs font-bold text-slate-600">Email Oblio</span><input disabled={!canManage} value={credentials.email} onChange={e=>setCredentials(x=>({...x,email:e.target.value}))} placeholder={integration.has_credentials?"Lasă gol pentru a păstra":"email@firma.ro"} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"/></label><label><span className="mb-1 block text-xs font-bold text-slate-600">API secret</span><input type="password" disabled={!canManage} value={credentials.clientSecret} onChange={e=>setCredentials(x=>({...x,clientSecret:e.target.value}))} placeholder={integration.has_credentials?"•••••••• (păstrează)":"API secret"} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"/></label></div>}
    {integration.provider==="fgo"&&<div className="grid gap-4 sm:grid-cols-2 rounded-xl bg-slate-50 p-4"><label><span className="mb-1 block text-xs font-bold text-slate-600">Cheie privată API FGO</span><input type="password" disabled={!canManage} value={credentials.privateKey} onChange={e=>setCredentials(x=>({...x,privateKey:e.target.value}))} placeholder={integration.has_credentials?"•••••••• (păstrează)":"Cheie privată"} className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"/></label><label><span className="mb-1 block text-xs font-bold text-slate-600">URL WASCO public</span><input disabled={!canManage} value={platformUrl} onChange={e=>setPlatformUrl(e.target.value)} placeholder="https://wasco.exemplu.ro" className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm"/></label></div>}

    {integration.provider!=="manual"&&<label className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3"><input type="checkbox" disabled={!canManage} checked={integration.is_enabled} onChange={e=>setIntegration(x=>({...x,is_enabled:e.target.checked}))} className="h-4 w-4"/><span><span className="block text-sm font-bold">Activează integrarea</span><span className="block text-xs text-slate-500">Facturile pot fi emise și sincronizate din WASCO.</span></span></label>}

    {integration.last_test_message&&<p className="text-xs text-slate-500">Ultimul test: {integration.last_test_message}</p>}
    {message&&<div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">{message}</div>}
    {error&&<div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div>}
    {canManage&&<div className="flex flex-wrap gap-2"><button disabled={disabled} onClick={save} className="inline-flex h-10 items-center gap-2 rounded-xl bg-slate-950 px-4 text-sm font-bold text-white disabled:opacity-50"><Save size={16}/>{saving?"Salvez...":"Salvează"}</button>{integration.provider!=="manual"&&<button disabled={disabled} onClick={test} className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 disabled:opacity-50"><TestTube2 size={16}/>{testing?"Testez...":"Testează conexiunea"}</button>}</div>}
  </div>;
}
