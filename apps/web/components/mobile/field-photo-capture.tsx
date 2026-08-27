/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Fingerprint, ImagePlus, LocateFixed, UploadCloud } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { queueFieldPhoto } from "@/lib/offline/field-queue";

type Project = { id: string; name: string };
type Task = { id: string; project_id: string | null; title: string };
type Location = { id: string; project_id: string; code?: string | null; name: string };
type Asset = { id: string; project_id: string; qr_code: string; name: string };
type Requirement = { id: string; project_id: string; code?: string | null; title: string };
type Props = { companyId: string; userId: string; projects: Project[]; tasks: Task[]; locations: Location[]; assets: Asset[]; requirements: Requirement[] };

function position(): Promise<{ latitude: number | null; longitude: number | null }> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve({ latitude: null, longitude: null });
    navigator.geolocation.getCurrentPosition((p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }), () => resolve({ latitude: null, longitude: null }), { enableHighAccuracy: true, timeout: 7000, maximumAge: 30000 });
  });
}

async function sha256(file: File) {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest)).map((b)=>b.toString(16).padStart(2,"0")).join("");
}

export default function FieldPhotoCapture({ companyId, userId, projects, tasks, locations, assets, requirements }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [taskId, setTaskId] = useState(""); const [locationId,setLocationId]=useState(""); const [assetId,setAssetId]=useState(""); const [requirementId,setRequirementId]=useState("");
  const [caption, setCaption] = useState(""); const [file, setFile] = useState<File | null>(null); const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState(""); const [online, setOnline] = useState(() => typeof navigator === "undefined" ? true : navigator.onLine);

  useEffect(() => { const update=()=>setOnline(navigator.onLine); window.addEventListener("online",update);window.addEventListener("offline",update);return()=>{window.removeEventListener("online",update);window.removeEventListener("offline",update);}; }, []);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const projectTasks=useMemo(()=>tasks.filter((x)=>x.project_id===projectId),[tasks,projectId]);
  const projectLocations=useMemo(()=>locations.filter((x)=>x.project_id===projectId),[locations,projectId]);
  const projectAssets=useMemo(()=>assets.filter((x)=>x.project_id===projectId),[assets,projectId]);
  const projectRequirements=useMemo(()=>requirements.filter((x)=>x.project_id===projectId),[requirements,projectId]);
  const isTechnicalEvidence=Boolean(locationId||assetId||requirementId);

  function resetProjectContext(id:string){setProjectId(id);setTaskId("");setLocationId("");setAssetId("");setRequirementId("");}
  function pick(selected: File | null) { setFile(selected); if (preview) URL.revokeObjectURL(preview); setPreview(selected ? URL.createObjectURL(selected) : null); setMessage(""); }

  async function save() {
    if (!projectId) return setMessage("Selectează proiectul."); if (!file) return setMessage("Fă sau selectează o fotografie.");
    setBusy(true); setMessage("");
    try {
      const [geo,hash]=await Promise.all([position(),sha256(file)]);
      const safeName=file.name.replace(/[^a-zA-Z0-9._-]+/g,"-"); const storagePath=`${companyId}/${projectId}/${new Date().toISOString().slice(0,10)}/${crypto.randomUUID()}-${safeName}`;
      const evidenceTitle=caption.trim() || `Fotografie ${file.name}`;
      const payload={companyId,projectId,taskId:taskId||null,caption:caption.trim()||null,latitude:geo.latitude,longitude:geo.longitude,fileName:file.name,mimeType:file.type||"image/jpeg",storagePath,uploadedBy:userId,locationId:locationId||null,assetId:assetId||null,requirementId:requirementId||null,evidenceTitle,sha256:hash};
      if(!online){await queueFieldPhoto(payload,file);window.dispatchEvent(new CustomEvent("wasco:offline-queued"));setMessage(isTechnicalEvidence?"Fotografia + contextul de evidence au fost salvate offline și vor fi sincronizate automat.":"Fotografia a fost salvată offline și va fi sincronizată automat.");pick(null);setCaption("");return;}
      const supabase=createClient();
      const {error:uploadError}=await supabase.storage.from("wasco-field-media").upload(storagePath,file,{contentType:file.type||"image/jpeg",upsert:false}); if(uploadError) throw uploadError;
      const {data:photo,error:photoError}=await supabase.from("field_photos").insert({company_id:companyId,project_id:projectId,task_id:taskId||null,storage_path:storagePath,file_name:file.name,caption:caption.trim()||null,latitude:geo.latitude,longitude:geo.longitude,uploaded_by:userId}).select("id").single(); if(photoError||!photo) throw photoError??new Error("Fotografia nu a putut fi înregistrată.");
      if(isTechnicalEvidence){
        const {data:evidence,error:evidenceError}=await supabase.from("technical_evidence").insert({company_id:companyId,project_id:projectId,evidence_type:"photo",title:evidenceTitle,field_photo_id:photo.id,task_id:taskId||null,asset_id:assetId||null,location_id:locationId||null,source_sha256:hash,original_file_name:file.name,captured_at:new Date().toISOString(),verification_status:"pending",created_by:userId}).select("id").single(); if(evidenceError||!evidence) throw evidenceError??new Error("Evidence-ul nu a putut fi înregistrat.");
        if(requirementId){const {error:linkError}=await supabase.from("technical_requirement_evidence").insert({requirement_id:requirementId,evidence_id:evidence.id,relation_type:"supports",accepted:false});if(linkError)throw linkError;}
      }
      setMessage(isTechnicalEvidence?`Fotografia a fost înregistrată ca evidence cu SHA-256 ${hash.slice(0,12)}… și așteaptă verificarea.`:"Fotografia a fost încărcată în proiect."); pick(null);setCaption("");setRequirementId("");
    } catch(error){setMessage(error instanceof Error?error.message:"Salvarea a eșuat.");} finally{setBusy(false);}
  }

  return <div className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-2"><label><span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">Proiect</span><select value={projectId} onChange={(e)=>resetProjectContext(e.target.value)} className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-bold"><option value="">Selectează</option>{projects.map((p)=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label><span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">Task asociat</span><select value={taskId} onChange={(e)=>setTaskId(e.target.value)} className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm"><option value="">Fără task</option>{projectTasks.map((t)=><option key={t.id} value={t.id}>{t.title}</option>)}</select></label></div>
    <section className="rounded-2xl border border-cyan-100 bg-cyan-50/40 p-3"><div className="flex items-center gap-2"><Fingerprint size={16} className="text-cyan-700"/><p className="text-xs font-black uppercase text-cyan-800">Context evidence opțional</p></div><div className="mt-3 grid gap-3 sm:grid-cols-2"><label><span className="mb-1 block text-xs font-bold text-slate-500">Locație tehnică</span><select value={locationId} onChange={(e)=>setLocationId(e.target.value)} className="h-11 w-full rounded-xl border bg-white px-3 text-sm"><option value="">Fără locație</option>{projectLocations.map((x)=><option key={x.id} value={x.id}>{[x.code,x.name].filter(Boolean).join(" · ")}</option>)}</select></label><label><span className="mb-1 block text-xs font-bold text-slate-500">Asset / echipament</span><select value={assetId} onChange={(e)=>setAssetId(e.target.value)} className="h-11 w-full rounded-xl border bg-white px-3 text-sm"><option value="">Fără asset</option>{projectAssets.map((x)=><option key={x.id} value={x.id}>{x.qr_code} · {x.name}</option>)}</select></label><label className="sm:col-span-2"><span className="mb-1 block text-xs font-bold text-slate-500">Cerință demonstrată</span><select value={requirementId} onChange={(e)=>setRequirementId(e.target.value)} className="h-11 w-full rounded-xl border bg-white px-3 text-sm"><option value="">Fără cerință</option>{projectRequirements.map((x)=><option key={x.id} value={x.id}>{x.code?`${x.code} · `:""}{x.title}</option>)}</select></label></div></section>
    <input ref={inputRef} type="file" accept="image/*" capture="environment" onChange={(e)=>pick(e.target.files?.[0]??null)} className="hidden"/><button type="button" onClick={()=>inputRef.current?.click()} className="flex min-h-40 w-full flex-col items-center justify-center rounded-3xl border-2 border-dashed border-cyan-300 bg-cyan-50/50 p-5 text-cyan-900">{preview?<img src={preview} alt="Previzualizare" className="max-h-72 w-full rounded-2xl object-cover"/>:<><Camera size={38}/><span className="mt-3 text-base font-black">Deschide camera</span><span className="mt-1 text-xs text-cyan-700">sau selectează o fotografie din telefon</span></>}</button>
    {file&&<div className="flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600"><ImagePlus size={15}/>{file.name}</div>}<label><span className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">Observație</span><textarea value={caption} onChange={(e)=>setCaption(e.target.value)} rows={3} placeholder="Ce se vede? Etaj, zonă, element, progres, diferență..." className="w-full rounded-2xl border border-slate-200 bg-white p-3 text-sm"/></label><div className="flex items-center gap-2 text-xs text-slate-500"><LocateFixed size={14}/>Coordonatele GPS, dacă sunt permise, rămân pe fotografia originală; locația tehnică este separată.</div>{message&&<div className="rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-700">{message}</div>}<button type="button" disabled={busy||!file||!projectId} onClick={()=>void save()} className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-slate-950 text-sm font-black text-white disabled:opacity-50"><UploadCloud size={18}/>{busy?"Se salvează...":online?(isTechnicalEvidence?"Salvează ca evidence":"Salvează în proiect"):(isTechnicalEvidence?"Salvează evidence offline":"Salvează offline")}</button>
  </div>;
}
