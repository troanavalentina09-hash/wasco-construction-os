"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Camera, QrCode, Search, SquareStop } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Asset = {
  id: string;
  qr_code: string;
  asset_type: string;
  name: string;
  manufacturer: string | null;
  model: string | null;
  serial_number: string | null;
  location: string | null;
  status: string;
  notes: string | null;
  projects?: { name?: string } | { name?: string }[] | null;
};

type BarcodeDetectorLike = {
  detect: (source: ImageBitmapSource) => Promise<{ rawValue?: string }[]>;
};

type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;

export default function QrAssetScanner({ companyId }: { companyId: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const [code, setCode] = useState("");
  const [asset, setAsset] = useState<Asset | null>(null);
  const [message, setMessage] = useState("");
  const [scanning, setScanning] = useState(false);

  useEffect(() => () => stop(), []);

  async function lookup(value = code) {
    const normalized = value.trim();
    if (!normalized) return;
    setMessage("Se caută...");
    const supabase = createClient();
    const { data, error } = await supabase.from("project_assets").select("*,projects(name)").eq("company_id", companyId).eq("qr_code", normalized).maybeSingle();
    if (error) { setAsset(null); return setMessage(error.message); }
    if (!data) { setAsset(null); return setMessage("Codul nu există în registrul de echipamente WASCO."); }
    setAsset(data as Asset); setCode(normalized); setMessage("");
  }

  function stop() {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setScanning(false);
  }

  async function start() {
    const Ctor = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
    if (!Ctor) return setMessage("Scannerul QR web nu este disponibil în browserul acesta. Folosește câmpul de cod sau aplicația nativă WASCO.");
    if (!navigator.mediaDevices?.getUserMedia) return setMessage("Camera nu este disponibilă în browser.");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const detector = new Ctor({ formats: ["qr_code"] });
      setScanning(true); setMessage("Îndreaptă camera spre codul QR.");
      timerRef.current = window.setInterval(async () => {
        if (!videoRef.current || videoRef.current.readyState < 2) return;
        try {
          const results = await detector.detect(videoRef.current);
          const value = results[0]?.rawValue;
          if (value) { setCode(value); stop(); await lookup(value); }
        } catch { /* keep scanning */ }
      }, 500);
    } catch {
      setMessage("Nu am primit acces la cameră.");
      stop();
    }
  }

  const projectRelation = asset?.projects;
  const projectName = Array.isArray(projectRelation) ? projectRelation[0]?.name : projectRelation?.name;

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1"><QrCode className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18}/><input value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void lookup(); }} placeholder="Scanează sau introdu codul" className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-3 text-sm font-bold"/></div>
        <button type="button" onClick={() => void lookup()} className="touch-target flex items-center justify-center rounded-2xl bg-slate-950 px-4 text-white"><Search size={19}/></button>
      </div>

      <div className="overflow-hidden rounded-3xl bg-slate-950">
        <video ref={videoRef} playsInline muted className={`aspect-[4/3] w-full object-cover ${scanning ? "block" : "hidden"}`} />
        {!scanning && <div className="flex aspect-[4/3] flex-col items-center justify-center p-6 text-center text-white"><Camera size={38} className="text-cyan-300"/><p className="mt-3 font-black">Scanner QR echipamente</p><p className="mt-1 text-xs text-slate-400">Identifică CTA, pompe, chillere, tablouri, echipamente și alte active înregistrate.</p></div>}
      </div>
      <button type="button" onClick={scanning ? stop : () => void start()} className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-cyan-400 text-sm font-black text-slate-950">{scanning ? <SquareStop size={18}/> : <QrCode size={18}/>} {scanning ? "Oprește scanarea" : "Pornește camera"}</button>
      {message && <p className="rounded-xl bg-slate-100 p-3 text-sm font-bold text-slate-600">{message}</p>}

      {asset && (
        <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-black uppercase tracking-wide text-cyan-700">{asset.asset_type}</p><h2 className="mt-1 text-xl font-black">{asset.name}</h2><p className="mt-1 text-sm text-slate-500">{projectName ?? "Proiect"}</p></div><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-700">{asset.status}</span></div>
          <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-slate-50 p-3"><dt className="text-[10px] font-black uppercase text-slate-400">Producător</dt><dd className="mt-1 font-bold">{asset.manufacturer || "—"}</dd></div>
            <div className="rounded-2xl bg-slate-50 p-3"><dt className="text-[10px] font-black uppercase text-slate-400">Model</dt><dd className="mt-1 font-bold">{asset.model || "—"}</dd></div>
            <div className="rounded-2xl bg-slate-50 p-3"><dt className="text-[10px] font-black uppercase text-slate-400">Serie</dt><dd className="mt-1 font-bold">{asset.serial_number || "—"}</dd></div>
            <div className="rounded-2xl bg-slate-50 p-3"><dt className="text-[10px] font-black uppercase text-slate-400">Locație</dt><dd className="mt-1 font-bold">{asset.location || "—"}</dd></div>
          </dl>
          {asset.notes && <p className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">{asset.notes}</p>}
          <Link href={`/trasabilitate/${asset.id}`} className="mt-4 flex h-11 items-center justify-center rounded-xl bg-slate-950 text-sm font-black text-white">Deschide Digital Passport</Link>
        </article>
      )}
    </div>
  );
}
