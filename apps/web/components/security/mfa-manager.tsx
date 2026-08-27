"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, ShieldPlus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Factor = { id: string; friendly_name?: string | null; status?: string };

export default function MfaManager(){
  const [factors,setFactors]=useState<Factor[]>([]);
  const [qr,setQr]=useState("");
  const [secret,setSecret]=useState("");
  const [factorId,setFactorId]=useState("");
  const [code,setCode]=useState("");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);

  const load=useCallback(async()=>{
    const supabase=createClient();
    const {data,error}=await supabase.auth.mfa.listFactors();
    if(error){setMessage(error.message);return;}
    setFactors((data?.totp??[]) as Factor[]);
  },[]);

  useEffect(()=>{
    let active=true;
    const supabase=createClient();
    void supabase.auth.mfa.listFactors().then(({data,error})=>{
      if(!active)return;
      if(error){setMessage(error.message);return;}
      setFactors((data?.totp??[]) as Factor[]);
    });
    return ()=>{active=false;};
  },[]);

  async function enroll(){setBusy(true);setMessage("");const supabase=createClient();const {data,error}=await supabase.auth.mfa.enroll({factorType:"totp",friendlyName:"WASCO Authenticator"});setBusy(false);if(error){setMessage(error.message);return;}setFactorId(data.id);setQr(data.totp.qr_code);setSecret(data.totp.secret);}
  async function verify(){if(!factorId||code.length<6)return;setBusy(true);const supabase=createClient();const {error}=await supabase.auth.mfa.challengeAndVerify({factorId,code:code.trim()});setBusy(false);if(error){setMessage(error.message);return;}setMessage("MFA a fost activat. Sesiunea curentă este acum AAL2.");setQr("");setSecret("");setFactorId("");setCode("");await load();}
  async function remove(id:string){if(!confirm("Dezactivezi acest factor MFA?"))return;setBusy(true);const supabase=createClient();const {error}=await supabase.auth.mfa.unenroll({factorId:id});setBusy(false);setMessage(error?error.message:"Factor MFA eliminat.");if(!error)await load();}

  return <div className="space-y-4"><div className="flex items-center justify-between rounded-xl bg-slate-50 p-4"><div className="flex items-center gap-3"><ShieldCheck className="text-cyan-700" size={20}/><div><p className="font-bold">Authenticator MFA (TOTP)</p><p className="text-xs text-slate-500">{factors.length?`${factors.length} factor(i) înscris(și)`:"MFA nu este activat"}</p></div></div>{!qr&&<button disabled={busy} onClick={enroll} className="inline-flex h-10 items-center gap-2 rounded-lg bg-slate-950 px-3 text-xs font-bold text-white disabled:opacity-50"><ShieldPlus size={16}/>Activează MFA</button>}</div>{qr&&<div className="rounded-xl border border-cyan-200 bg-cyan-50 p-4"><p className="font-black text-cyan-950">Scanează codul în Google/Microsoft Authenticator</p><div className="mt-3 flex flex-col gap-4 sm:flex-row"><div className="rounded-xl bg-white p-3"><Image src={qr} alt="QR MFA" width={176} height={176} unoptimized className="h-44 w-44"/></div><div className="flex-1"><p className="text-xs text-slate-600">Dacă nu poți scana, introdu manual secretul:</p><code className="mt-1 block break-all rounded-lg bg-white p-2 text-xs font-bold">{secret}</code><label className="mt-3 block"><span className="mb-1 block text-xs font-black uppercase text-slate-500">Cod 6 cifre</span><input value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,"").slice(0,6))} inputMode="numeric" className="h-11 w-full rounded-lg border border-cyan-200 bg-white px-3 text-lg font-black tracking-[0.35em]"/></label><button disabled={busy||code.length!==6} onClick={verify} className="mt-2 h-10 rounded-lg bg-cyan-700 px-4 text-sm font-bold text-white disabled:opacity-50">Verifică și activează</button></div></div></div>}{factors.length>0&&<div className="space-y-2">{factors.map(f=><div key={f.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3"><div><p className="text-sm font-bold">{f.friendly_name||"Authenticator"}</p><p className="text-xs text-slate-500">{f.status||"verified"} · {f.id.slice(0,8)}…</p></div><button disabled={busy} onClick={()=>remove(f.id)} className="rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 size={17}/></button></div>)}</div>}{message&&<p className="rounded-lg bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700">{message}</p>}</div>;
}
