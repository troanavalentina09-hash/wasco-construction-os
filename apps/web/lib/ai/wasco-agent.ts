import type { SupabaseClient } from "@supabase/supabase-js";

export type AgentCitation = { type: string; label: string; sourceId?: string; projectId?: string; detail?: string };
export type AgentToolResult = { tool: string; title: string; summary: string; data: unknown; citations: AgentCitation[] };
export type ProposedAction = { actionType: "create_task"|"create_risk"|"create_ncr"|"create_rfi"|"create_change"|"generate_technical_document"|"save_memory"; title: string; rationale: string; projectId?: string; riskLevel: "low"|"medium"|"high"; payload: Record<string,unknown> };

type AgentContext = { supabase: SupabaseClient; companyId: string; userId: string; projectId?: string | null };

function today(){ return new Date().toISOString().slice(0,10); }
function includesAny(text:string, tokens:string[]){ return tokens.some((token)=>text.includes(token)); }
function short(value:unknown, max=240){ const s=String(value??"").replace(/\s+/g," ").trim(); return s.length>max?`${s.slice(0,max-1)}…`:s; }

async function toolProjectHealth(ctx:AgentContext):Promise<AgentToolResult>{
  let readinessQuery=ctx.supabase.from("technical_project_readiness").select("project_id,execution_readiness,evidence_coverage,handover_readiness,missing_evidence,missing_handover,before_close_blockers,open_findings,unreviewed_changes").eq("company_id",ctx.companyId).limit(100);
  if(ctx.projectId) readinessQuery=readinessQuery.eq("project_id",ctx.projectId);
  let projectQuery=ctx.supabase.from("projects").select("id,name,status,progress,deadline,contract_value,currency").eq("company_id",ctx.companyId).neq("status","archived").limit(100);
  if(ctx.projectId) projectQuery=projectQuery.eq("id",ctx.projectId);
  let taskQuery=ctx.supabase.from("tasks").select("id,project_id,title,status,priority,due_date,progress").eq("company_id",ctx.companyId).neq("status","done").neq("status","not_applicable").order("due_date").limit(1000);
  if(ctx.projectId) taskQuery=taskQuery.eq("project_id",ctx.projectId);
  const [readiness,projects,tasks]=await Promise.all([readinessQuery,projectQuery,taskQuery]);
  const names=new Map((projects.data??[]).map((p:any)=>[p.id,p.name]));
  const late=(tasks.data??[]).filter((t:any)=>t.due_date&&t.due_date<today());
  const rows=(readiness.data??[]).map((r:any)=>({projectId:r.project_id,project:names.get(r.project_id)??r.project_id,execution:Number(r.execution_readiness??100),evidence:Number(r.evidence_coverage??100),handover:Number(r.handover_readiness??100),missingEvidence:Number(r.missing_evidence??0),missingHandover:Number(r.missing_handover??0),beforeClose:Number(r.before_close_blockers??0),openFindings:Number(r.open_findings??0),unreviewedChanges:Number(r.unreviewed_changes??0)}));
  const citations:AgentCitation[]=rows.map((r)=>({type:"project",sourceId:r.projectId,projectId:r.projectId,label:`Proiect ${r.project}`,detail:`Execution ${r.execution.toFixed(1)}% · Evidence ${r.evidence.toFixed(1)}% · Handover ${r.handover.toFixed(1)}%`}));
  return {tool:"project_health",title:"Sănătatea proiectelor",summary:`${rows.length} proiecte analizate; ${late.length} taskuri deschise cu termen depășit.`,data:{projects:rows,overdueTasks:late.slice(0,20)},citations};
}

async function toolMissingEvidence(ctx:AgentContext):Promise<AgentToolResult>{
  let rq=ctx.supabase.from("technical_requirements").select("id,project_id,code,title,requirement_text,required_evidence,required_stage,source_reference,source_document_id,source_page,source_section,human_validation_status,status").eq("company_id",ctx.companyId).eq("status","active").neq("human_validation_status","rejected").limit(2500);
  if(ctx.projectId) rq=rq.eq("project_id",ctx.projectId);
  const req=await rq; const ids=(req.data??[]).map((r:any)=>r.id);
  const links=ids.length?await ctx.supabase.from("technical_requirement_evidence").select("requirement_id,evidence_id,accepted").in("requirement_id",ids).eq("accepted",true).limit(10000):{data:[] as any[]};
  const covered=new Set((links.data??[]).map((x:any)=>x.requirement_id));
  const missing=(req.data??[]).filter((r:any)=>!covered.has(r.id)).slice(0,200);
  const citations:AgentCitation[]=missing.slice(0,50).map((r:any)=>({type:"requirement",sourceId:r.id,projectId:r.project_id,label:r.code?`${r.code} · ${r.title}`:r.title,detail:[r.source_reference,r.source_page?`pag. ${r.source_page}`:null,r.source_section].filter(Boolean).join(" · ")||"Sursă neprecizată"}));
  return {tool:"missing_evidence",title:"Dovezi lipsă",summary:`${missing.length} cerințe active fără dovadă acceptată${ctx.projectId?" în proiectul selectat":""}.`,data:missing,citations};
}

async function toolDocumentSearch(ctx:AgentContext, query:string):Promise<AgentToolResult>{
  const token=query.trim().replace(/[%_]/g," ").slice(0,120);
  if(!token) return {tool:"document_search",title:"Căutare documente",summary:"Nu a fost furnizat un termen de căutare.",data:[],citations:[]};
  let q=ctx.supabase.from("document_text_chunks").select("id,document_id,project_id,page_ref,section_ref,chunk_index,content,extraction_method,documents(title,number)").eq("company_id",ctx.companyId).ilike("content",`%${token}%`).limit(30);
  if(ctx.projectId) q=q.eq("project_id",ctx.projectId);
  const res=await q;
  const rows=(res.data??[]).map((r:any)=>({id:r.id,documentId:r.document_id,projectId:r.project_id,page:r.page_ref,section:r.section_ref,excerpt:short(r.content,420),document:Array.isArray(r.documents)?r.documents[0]:r.documents,method:r.extraction_method}));
  const citations:AgentCitation[]=rows.map((r:any)=>({type:"document",sourceId:r.documentId,projectId:r.projectId,label:`${r.document?.number?`${r.document.number} · `:""}${r.document?.title??"Document"}`,detail:[r.page?`pag. ${r.page}`:null,r.section].filter(Boolean).join(" · ")||`chunk ${r.id}`}));
  return {tool:"document_search",title:"Căutare în documente indexate",summary:`${rows.length} fragmente găsite pentru „${token}”.`,data:rows,citations};
}

async function toolTechnicalFindings(ctx:AgentContext):Promise<AgentToolResult>{
  let q=ctx.supabase.from("technical_findings").select("id,project_id,title,finding_type,severity,human_status,expected_value,observed_value,ai_confidence,created_at").eq("company_id",ctx.companyId).in("human_status",["needs_review","confirmed"]).order("created_at",{ascending:false}).limit(100);
  if(ctx.projectId) q=q.eq("project_id",ctx.projectId);
  const res=await q; const rows=res.data??[];
  return {tool:"technical_findings",title:"Constatări tehnice",summary:`${rows.length} constatări deschise / de verificat.`,data:rows,citations:rows.slice(0,50).map((r:any)=>({type:"finding",sourceId:r.id,projectId:r.project_id,label:r.title,detail:`${r.severity} · ${r.human_status} · AI ${r.ai_confidence??"—"}%`}))};
}

async function toolRevisionChanges(ctx:AgentContext):Promise<AgentToolResult>{
  let q=ctx.supabase.from("technical_revision_changes").select("id,project_id,change_type,element_type,element_ref,before_value,after_value,execution_impact,status,ai_confidence,created_at").eq("company_id",ctx.companyId).neq("status","dismissed").order("created_at",{ascending:false}).limit(150);
  if(ctx.projectId) q=q.eq("project_id",ctx.projectId);
  const res=await q; const rows=res.data??[];
  return {tool:"revision_changes",title:"Schimbări de revizie",summary:`${rows.length} schimbări tehnice înregistrate.`,data:rows,citations:rows.slice(0,50).map((r:any)=>({type:"revision_change",sourceId:r.id,projectId:r.project_id,label:`${r.change_type}${r.element_ref?` · ${r.element_ref}`:""}`,detail:`${short(r.before_value,80)} → ${short(r.after_value,80)} · ${r.execution_impact}`}))};
}

async function toolMaterialTraceability(ctx:AgentContext):Promise<AgentToolResult>{
  let q=ctx.supabase.from("technical_material_lots").select("id,project_id,manufacturer,model,lot_number,batch_number,delivery_note,received_at,dop_document_id,certificate_document_id,technical_sheet_document_id,status").eq("company_id",ctx.companyId).order("received_at",{ascending:false}).limit(250);
  if(ctx.projectId) q=q.eq("project_id",ctx.projectId);
  const res=await q; const rows=res.data??[];
  const incomplete=rows.filter((r:any)=>!r.dop_document_id||!r.certificate_document_id||!r.technical_sheet_document_id||["needs_review","mismatch","rejected"].includes(r.status));
  return {tool:"material_traceability",title:"Trasabilitate materiale",summary:`${rows.length} loturi analizate; ${incomplete.length} au documentație incompletă sau necesită review.`,data:{lots:rows,incomplete:incomplete.slice(0,100)},citations:incomplete.slice(0,50).map((r:any)=>({type:"material_lot",sourceId:r.id,projectId:r.project_id,label:[r.manufacturer,r.model,r.lot_number?`lot ${r.lot_number}`:null].filter(Boolean).join(" · ")||"Lot material",detail:`DoP ${r.dop_document_id?"OK":"lipsește"} · certificat ${r.certificate_document_id?"OK":"lipsește"} · fișă ${r.technical_sheet_document_id?"OK":"lipsește"}`}))};
}

async function toolScheduleRisk(ctx:AgentContext):Promise<AgentToolResult>{
  let q=ctx.supabase.from("tasks").select("id,project_id,title,status,priority,start_date,due_date,progress,specialty,phase,work_package").eq("company_id",ctx.companyId).neq("status","done").neq("status","not_applicable").order("due_date").limit(1500);
  if(ctx.projectId) q=q.eq("project_id",ctx.projectId);
  const res=await q; const rows=res.data??[]; const overdue=rows.filter((r:any)=>r.due_date&&r.due_date<today()); const urgent=rows.filter((r:any)=>["high","urgent","critical"].includes(String(r.priority)));
  return {tool:"schedule_risk",title:"Program & termene",summary:`${overdue.length} taskuri întârziate; ${urgent.length} taskuri deschise cu prioritate ridicată.`,data:{overdue:overdue.slice(0,100),urgent:urgent.slice(0,100)},citations:overdue.slice(0,50).map((r:any)=>({type:"task",sourceId:r.id,projectId:r.project_id,label:r.title,detail:`termen ${r.due_date} · progres ${Number(r.progress??0)}%`}))};
}

async function toolCashSummary(ctx:AgentContext):Promise<AgentToolResult>{
  let q=ctx.supabase.from("invoices").select("id,project_id,number,status,total,paid_amount,due_date,currency").eq("company_id",ctx.companyId).neq("status","cancelled").limit(1000);
  if(ctx.projectId) q=q.eq("project_id",ctx.projectId);
  const res=await q; const rows=res.data??[]; const byCurrency:Record<string,{invoiced:number;paid:number;outstanding:number;overdue:number}>={};
  for(const r of rows as any[]){const c=r.currency||"RON";byCurrency[c]??={invoiced:0,paid:0,outstanding:0,overdue:0};const total=Number(r.total??0),paid=Number(r.paid_amount??0);byCurrency[c].invoiced+=total;byCurrency[c].paid+=paid;byCurrency[c].outstanding+=Math.max(0,total-paid);if(r.due_date&&r.due_date<today()&&r.status!=="paid")byCurrency[c].overdue++;}
  return {tool:"cash_summary",title:"Facturare & încasări",summary:Object.entries(byCurrency).map(([c,v])=>`${c}: de încasat ${v.outstanding.toFixed(2)}, ${v.overdue} scadente`).join(" · ")||"Nu există facturi.",data:{byCurrency},citations:rows.filter((r:any)=>r.due_date&&r.due_date<today()&&r.status!=="paid").slice(0,30).map((r:any)=>({type:"invoice",sourceId:r.id,projectId:r.project_id,label:`Factura ${r.number}`,detail:`${r.total} ${r.currency} · scadent ${r.due_date}`}))};
}

async function toolCompliance(ctx:AgentContext):Promise<AgentToolResult>{
  const res=await ctx.supabase.from("technical_compliance_library").select("id,specialty,system,requirement_title,requirement_text,required_evidence,source_title,source_reference,source_url,verification_required,last_verified_at,status").eq("company_id",ctx.companyId).eq("status","active").limit(250);
  const rows=res.data??[];
  return {tool:"compliance_sources",title:"Bibliotecă de compliance",summary:`${rows.length} reguli active. Cerințele marcate verification_required trebuie verificate în sursa oficială înainte de utilizare contractuală/legală.`,data:rows,citations:rows.slice(0,50).map((r:any)=>({type:"compliance",sourceId:r.id,label:`${r.specialty?`${r.specialty} · `:""}${r.requirement_title}`,detail:[r.source_title,r.source_reference].filter(Boolean).join(" · ")}))};
}

async function toolAlerts(ctx:AgentContext):Promise<AgentToolResult>{
  let q=ctx.supabase.from("technical_alerts").select("id,project_id,alert_type,severity,title,message,source_type,source_id,due_at,status,created_at").eq("company_id",ctx.companyId).eq("status","open").order("severity").order("due_at").limit(150);
  if(ctx.projectId) q=q.eq("project_id",ctx.projectId);
  const res=await q; const rows=res.data??[];
  return {tool:"technical_alerts",title:"Alerte tehnice",summary:`${rows.length} alerte tehnice deschise.`,data:rows,citations:rows.slice(0,50).map((r:any)=>({type:"alert",sourceId:r.id,projectId:r.project_id,label:r.title,detail:`${r.severity}${r.due_at?` · ${r.due_at}`:""}`}))};
}

async function toolMemory(ctx:AgentContext):Promise<AgentToolResult>{
  if(!ctx.projectId)return {tool:"project_memory",title:"Memorie proiect",summary:"Selectează un proiect pentru memoria persistentă.",data:[],citations:[]};
  const res=await ctx.supabase.from("ai_project_memory").select("id,memory_type,title,content,source_type,source_id,confidence,updated_at").eq("company_id",ctx.companyId).eq("project_id",ctx.projectId).eq("status","active").order("updated_at",{ascending:false}).limit(100);
  const rows=res.data??[];
  return {tool:"project_memory",title:"Memorie proiect",summary:`${rows.length} informații persistente memorate pentru proiect.`,data:rows,citations:rows.slice(0,30).map((r:any)=>({type:"memory",sourceId:r.id,projectId:ctx.projectId??undefined,label:r.title,detail:short(r.content,140)}))};
}

export function selectTools(question:string){
  const q=question.toLocaleLowerCase("ro"); const tools=new Set<string>();
  if(includesAny(q,["recep","handover","dovad","evidence","cartea tehn","pif","as-built","as built","lipsește","lipsesc"]))tools.add("missing_evidence");
  if(includesAny(q,["document","caiet","memoriu","specifica","clauz","găsește","caută","unde scrie","ce spune"]))tools.add("document_search");
  if(includesAny(q,["neconform","constat","reality","observat","montat greșit"]))tools.add("technical_findings");
  if(includesAny(q,["reviz","modificat","schimbare tehnică","desen"]))tools.add("revision_changes");
  if(includesAny(q,["material","lot","dop","certificat","trasabil","livrare"]))tools.add("material_traceability");
  if(includesAny(q,["întâr","termen","program","schedule","critical","task","blocat"]))tools.add("schedule_risk");
  if(includesAny(q,["cash","factur","încas","plată","scaden"])){tools.add("cash_summary");}
  if(includesAny(q,["normativ","compliance","cerință legal","reglement","de ce trebuie","sursă oficial"])){tools.add("compliance_sources");}
  if(includesAny(q,["alert","atenție azi","urgent","închide plafon","before close"]))tools.add("technical_alerts");
  if(includesAny(q,["memorie","amintește","ce știm despre proiect"]))tools.add("project_memory");
  if(!tools.size||includesAny(q,["rezumat","status","sănătate","cum stăm","proiecte"]))tools.add("project_health");
  if(tools.size>5){return Array.from(tools).slice(0,5);} return Array.from(tools);
}

function extractSearchTerm(question:string){
  const quoted=question.match(/[„\"']([^”\"']{2,100})[”\"']/); if(quoted)return quoted[1];
  const cleaned=question.replace(/\b(caută|cauta|găsește|gaseste|în documente|in documente|unde scrie|ce spune|documentul|documentele)\b/gi," ").replace(/\s+/g," ").trim();
  return cleaned.slice(0,100);
}

export async function runAgentTools(ctx:AgentContext, question:string){
  const names=selectTools(question); const out:AgentToolResult[]=[];
  for(const name of names){
    const started=Date.now(); let result:AgentToolResult;
    try{
      if(name==="missing_evidence")result=await toolMissingEvidence(ctx);
      else if(name==="document_search")result=await toolDocumentSearch(ctx,extractSearchTerm(question));
      else if(name==="technical_findings")result=await toolTechnicalFindings(ctx);
      else if(name==="revision_changes")result=await toolRevisionChanges(ctx);
      else if(name==="material_traceability")result=await toolMaterialTraceability(ctx);
      else if(name==="schedule_risk")result=await toolScheduleRisk(ctx);
      else if(name==="cash_summary")result=await toolCashSummary(ctx);
      else if(name==="compliance_sources")result=await toolCompliance(ctx);
      else if(name==="technical_alerts")result=await toolAlerts(ctx);
      else if(name==="project_memory")result=await toolMemory(ctx);
      else result=await toolProjectHealth(ctx);
      out.push(result);
      await ctx.supabase.from("ai_tool_runs").insert({company_id:ctx.companyId,project_id:ctx.projectId??null,user_id:ctx.userId,tool_name:name,input:{question},output:{summary:result.summary,count:Array.isArray(result.data)?result.data.length:undefined},status:"success",duration_ms:Date.now()-started});
    }catch(error){
      result={tool:name,title:name,summary:`Instrumentul ${name} nu a putut fi executat.`,data:{error:error instanceof Error?error.message:String(error)},citations:[]}; out.push(result);
      await ctx.supabase.from("ai_tool_runs").insert({company_id:ctx.companyId,project_id:ctx.projectId??null,user_id:ctx.userId,tool_name:name,input:{question},output:{error:result.data},status:"error",duration_ms:Date.now()-started});
    }
  }
  return out;
}

export function localAgentAnswer(results:AgentToolResult[]){
  if(!results.length)return "Nu am suficiente date pentru analiză.";
  return results.map((r)=>`### ${r.title}\n${r.summary}${Array.isArray(r.data)&&r.data.length?`\n${r.data.slice(0,8).map((x:any)=>`• ${short(x.title??x.label??x.name??x.requirement_text??JSON.stringify(x),180)}`).join("\n")}`:""}`).join("\n\n");
}

export function inferProposedActions(question:string, results:AgentToolResult[], projectId?:string|null):ProposedAction[]{
  const q=question.toLocaleLowerCase("ro"); const actions:ProposedAction[]=[];
  const wantsCreate=includesAny(q,["creează","creaza","fă un","fa un","deschide un","generează un","adauga","adaugă"]);
  const findings=results.find((r)=>r.tool==="technical_findings")?.data as any[]|undefined;
  const firstFinding=findings?.[0];
  if((wantsCreate&&q.includes("ncr"))||(q.includes("ce fac")&&firstFinding?.human_status==="confirmed")) actions.push({actionType:"create_ncr",title:`NCR: ${firstFinding?.title??"neconformitate tehnică"}`,rationale:"Constatarea tehnică necesită workflow QA/QC și confirmare umană înainte de creare.",projectId:firstFinding?.project_id??projectId??undefined,riskLevel:"high",payload:{findingId:firstFinding?.id,title:firstFinding?.title??"Neconformitate tehnică",description:firstFinding?`Așteptat: ${firstFinding.expected_value??"—"}. Observat: ${firstFinding.observed_value??"—"}.`:"Propunere creată de WASCO AI.",severity:firstFinding?.severity??"minor"}});
  if(wantsCreate&&includesAny(q,["task","sarcin"]))actions.push({actionType:"create_task",title:"Task propus de WASCO AI",rationale:"Utilizatorul a solicitat crearea unei acțiuni operaționale.",projectId:projectId??undefined,riskLevel:"low",payload:{title:question.replace(/^(creează|creaza|fă|fa|adauga|adaugă)\s*/i,"").slice(0,180)||"Task WASCO AI",description:`Creat după confirmare din conversația WASCO AI: ${question}`,priority:q.includes("urgent")?"high":"medium"}});
  if(wantsCreate&&includesAny(q,["rfi","clarificare"]))actions.push({actionType:"create_rfi",title:"RFI propus de WASCO AI",rationale:"Întrebarea indică necesitatea unei clarificări formale de proiect.",projectId:projectId??undefined,riskLevel:"medium",payload:{subject:question.slice(0,180),question}});
  if(wantsCreate&&includesAny(q,["risc","risk"]))actions.push({actionType:"create_risk",title:"Risc propus de WASCO AI",rationale:"Utilizatorul a solicitat înregistrarea riscului în registrul nativ WASCO.",projectId:projectId??undefined,riskLevel:"medium",payload:{title:question.slice(0,180),cause:question,category:"Tehnic",probability:2,impact:3}});
  if(wantsCreate&&includesAny(q,["change","schimbare","variație","variatie"]))actions.push({actionType:"create_change",title:"Change propus de WASCO AI",rationale:"Situația trebuie evaluată comercial înainte de înregistrarea unui Change Order.",projectId:projectId??undefined,riskLevel:"high",payload:{title:question.slice(0,180),description:question,origin:"technical"}});
  const docTemplate=q.includes("lucrări ascunse")||q.includes("lucrari ascunse")?"hidden-works":q.includes("probă")||q.includes("proba")?"pressure-test":q.includes("pif")||q.includes("punere în funcțiune")?"pif":q.includes("commissioning")?"commissioning":q.includes("aprobare material")?"material-approval":q.includes("carte tehnică")||q.includes("cartea tehnica")?"technical-book-index":null;
  if(wantsCreate&&projectId&&docTemplate&&includesAny(q,["document","pv","proces-verbal","proces verbal","fișă","fisa","index","generează","genereaza"]))actions.push({actionType:"generate_technical_document",title:"Document tehnic propus de WASCO AI",rationale:"Agentul poate pregăti un draft DOCX din template-ul WASCO; emiterea și semnarea rămân sub control uman.",projectId,riskLevel:"medium",payload:{templateId:docTemplate,title:question.slice(0,160),data:{context_ai:question}}});
  if(wantsCreate&&includesAny(q,["memorează","memoreaza","ține minte","tine minte"])&&projectId)actions.push({actionType:"save_memory",title:"Memorie proiect",rationale:"Utilizatorul a cerut memorarea explicită a informației pentru proiect.",projectId,riskLevel:"low",payload:{title:"Notă WASCO AI",content:question.replace(/.*?(memorează|memoreaza|ține minte|tine minte)/i,"").trim()||question,memory_type:"fact"}});
  const unique=new Map(actions.map((a)=>[a.actionType,a])); return Array.from(unique.values()).slice(0,4);
}
