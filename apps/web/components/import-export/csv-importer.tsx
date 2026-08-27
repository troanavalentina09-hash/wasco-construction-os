"use client";

import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";

const DATASETS = [
  { value: "clients", label: "Clienți", example: "name,cui,email,phone,city,county" },
  { value: "materials", label: "Materiale", example: "sku,name,unit,stock_qty,min_stock,unit_cost,currency" },
  { value: "tasks", label: "Taskuri manuale", example: "project_id,title,description,status,priority,start_date,due_date,specialty,phase,work_package" },
  { value: "cost_codes", label: "Coduri de cost", example: "code,name,category" },
  { value: "subcontractors", label: "Subcontractori", example: "name,cui,contact_name,email,phone,status" },
] as const;

function parseCsv(text:string){
  const rows:string[][]=[];let row:string[]=[];let cell="";let quoted=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(ch==='"'){
      if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;
    }else if(ch===','&&!quoted){row.push(cell.trim());cell="";}
    else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell.trim());cell="";if(row.some(Boolean))rows.push(row);row=[];}
    else cell+=ch;
  }
  if(cell.length||row.length){row.push(cell.trim());if(row.some(Boolean))rows.push(row);}
  if(rows.length<2)return [];
  const headers=rows[0].map(h=>h.replace(/^\uFEFF/,"").trim());
  return rows.slice(1).map(values=>Object.fromEntries(headers.map((h,j)=>[h,values[j]??""])));
}

export default function CsvImporter(){
  const [dataset,setDataset]=useState("clients");const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");const input=useRef<HTMLInputElement>(null);
  const current=DATASETS.find(d=>d.value===dataset)!;
  async function upload(file:File){setBusy(true);setMessage("");try{const text=await file.text();const rows=parseCsv(text);if(!rows.length)throw new Error("CSV-ul nu conține rânduri de importat.");if(rows.length>2000)throw new Error("Importă maximum 2.000 de rânduri într-un lot.");const res=await fetch("/api/import/csv",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({dataset,rows})});const data=await res.json();if(!res.ok)throw new Error(data.error??"Import eșuat");setMessage(`${data.inserted} rânduri importate în ${current.label}.`);}catch(e){setMessage(e instanceof Error?e.message:"Import eșuat");}finally{setBusy(false);if(input.current)input.current.value="";}}
  function template(){const blob=new Blob([`\uFEFF${current.example}\n`],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`wasco-${dataset}-template.csv`;a.click();URL.revokeObjectURL(url);}
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="text-lg font-black">Import CSV</h2><p className="mt-1 text-sm text-slate-500">Import controlat, maximum 2.000 rânduri/lot. Câmpurile company_id, id și created_by sunt controlate de WASCO.</p><div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]"><select value={dataset} onChange={e=>setDataset(e.target.value)} className="h-11 rounded-xl border border-slate-200 px-3 font-semibold">{DATASETS.map(d=><option key={d.value} value={d.value}>{d.label}</option>)}</select><button type="button" onClick={template} className="h-11 rounded-xl border border-slate-200 px-4 text-sm font-bold"><Download className="mr-2 inline" size={17}/>Template</button><label className="inline-flex h-11 cursor-pointer items-center justify-center rounded-xl bg-slate-950 px-4 text-sm font-black text-white"><Upload className="mr-2" size={17}/>{busy?"Import...":"Alege CSV"}<input ref={input} type="file" accept=".csv,text/csv" className="hidden" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void upload(f);}}/></label></div><p className="mt-3 rounded-xl bg-slate-50 p-3 font-mono text-xs text-slate-600">{current.example}</p>{message&&<p className={`mt-3 rounded-xl p-3 text-sm font-bold ${message.includes("importate")?"bg-emerald-50 text-emerald-700":"bg-red-50 text-red-700"}`}>{message}</p>}</div>
}
