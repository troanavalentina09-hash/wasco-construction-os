"use client";
import { Download } from "lucide-react";
import { downloadCsv } from "@/lib/format";
export default function ReportExport({ rows }: { rows: (string | number | null)[][] }) {
  return <button type="button" onClick={()=>downloadCsv(`wasco-raport-${new Date().toISOString().slice(0,10)}.csv`,rows)} className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold shadow-sm hover:bg-slate-50"><Download size={18}/> Export CSV</button>;
}
