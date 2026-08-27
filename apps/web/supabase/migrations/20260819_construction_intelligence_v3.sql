-- WASCO Construction Intelligence V3
-- Adds: compliance source pack, signatures, plan annotations, OCR/indexing,
-- proactive alerts, project mailbox, document generation, IFC/BCF and agent runtime.
-- Apply AFTER 06-technical-truth-evidence.sql.

-- -----------------------------------------------------------------------------
-- Compliance library hardening + curated public-source catalog
-- -----------------------------------------------------------------------------
alter table public.technical_compliance_library add column if not exists source_url text;
alter table public.technical_compliance_library add column if not exists source_kind text not null default 'project_or_licensed_source';
alter table public.technical_compliance_library add column if not exists verification_required boolean not null default true;
alter table public.technical_compliance_library add column if not exists last_verified_at timestamptz;
create unique index if not exists technical_compliance_library_source_rule_uidx
  on public.technical_compliance_library(company_id,source_reference,requirement_title);

create table if not exists public.wasco_compliance_pack_catalog (
  id text primary key,
  jurisdiction text not null default 'RO',
  specialty text,
  system text,
  source_title text not null,
  source_reference text not null,
  source_url text not null,
  source_kind text not null default 'public_regulation',
  requirement_title text not null,
  requirement_summary text not null,
  acceptance_summary text,
  required_evidence text,
  required_stage text not null default 'execution',
  blocking_before_close boolean not null default false,
  effective_from date,
  status text not null default 'active',
  verification_note text not null default 'Rezumat operațional. Verifică forma în vigoare și cerința specifică proiectului înainte de utilizare contractuală sau legală.',
  updated_at timestamptz not null default now()
);

insert into public.wasco_compliance_pack_catalog(id,jurisdiction,specialty,system,source_title,source_reference,source_url,requirement_title,requirement_summary,acceptance_summary,required_evidence,required_stage,blocking_before_close,effective_from)
values
('RO-L10-QUALITY','RO',null,null,'Legea nr. 10/1995 privind calitatea în construcții','Legea 10/1995','https://legislatie.just.ro/Public/DetaliiDocumentAfis/5729','Trasabilitatea cerințelor de calitate','Documentează cerințele aplicabile proiectului, verificările, produsele utilizate, recepția și evidențele de calitate asociate lucrărilor.','Dovada trebuie să fie legată de proiect, sursă și elementul/lucrările la care se referă.','proiect/verificări/certificate/rapoarte/recepții','execution',false,'1995-01-18'),
('RO-HG273-HANDOVER','RO',null,null,'HG nr. 273/1994 privind recepția construcțiilor, cu modificările ulterioare','HG 273/1994 + HG 343/2017','https://legislatie.just.ro/Public/DetaliiDocument/4822','Pregătirea documentației pentru recepție și Cartea Tehnică','Păstrează și structurează documentele privind proiectarea, execuția, recepția și exploatarea care intră în documentația de recepție/Cartea Tehnică, conform formei în vigoare și responsabilităților proiectului.','Pachetul de predare trebuie verificat de persoanele responsabile înainte de recepție.','index documente + proiect + execuție + recepție + exploatare','handover',false,'1994-06-14'),
('RO-HG343-CARTE','RO',null,null,'HG nr. 343/2017','HG 343/2017','https://legislatie.just.ro/Public/DetaliiDocumentAfis/189596','Centralizarea Cărții Tehnice','Organizează centralizatorul și capitolele documentației tehnice astfel încât piesele disponibile să fie identificabile, versionate și verificabile la predare.','Fiecare piesă trebuie să aibă identificare, revizie/status și provenance în WASCO.','centralizator + documente capitole A-D','handover',false,'2017-05-18'),
('RO-P118-1-2025','RO','PSI','securitate_incendiu','Normativ privind securitatea la incendiu a construcțiilor P 118/1-2025','Ordin MDLPA 267/2025 · P 118/1-2025','https://legislatie.just.ro/public/DetaliiDocument/295242','Verificarea cerințelor proiectului de securitate la incendiu','Cerințele PSI trebuie extrase din proiectul verificat și din reglementarea tehnică aplicabilă, cu articol/plan/versiune și criteriu de acceptare păstrate ca provenance.','Nu marca automat conformitatea; validează cerința și dovada cu responsabilul tehnic competent.','proiect PSI + avize + certificate + inspecții + teste/PIF','testing',true,'2025-02-28'),
('RO-I5-2022-HVAC','RO','HVAC','ventilare_climatizare','Normativ pentru proiectarea, executarea și exploatarea instalațiilor de ventilare și climatizare I 5-2022','Ordin MDLPA nr. 173/2023 · I 5-2022','https://legislatie.just.ro/Public/DetaliiDocumentAfis/264657','Trasabilitatea cerințelor HVAC și a probelor','Extrage din proiect, caietul de sarcini și forma în vigoare a I 5-2022 cerințele aplicabile instalațiilor de ventilare/climatizare, inclusiv verificările, probele și documentele de punere în funcțiune.','Criteriile concrete de acceptare trebuie legate de articolul/specificația aplicabilă și confirmate de responsabilul tehnic.','proiect HVAC + fișe tehnice + inspecții + probe + reglaje + PIF/commissioning','commissioning',true,'2023-02-01'),
('RO-I5-2022-HVAC-EVIDENCE','RO','HVAC','ventilare_climatizare','Normativ pentru proiectarea, executarea și exploatarea instalațiilor de ventilare și climatizare I 5-2022','Ordin MDLPA nr. 173/2023 · I 5-2022','https://legislatie.just.ro/Public/DetaliiDocumentAfis/264657','Dovezi înainte de închiderea lucrărilor HVAC','Pentru lucrările care devin ascunse, păstrează înainte de închidere fotografii, verificări, rezultate de probe și documentele cerute de proiect/procedura de calitate.','Nu permite marcarea automată ca „gata de închidere” dacă lipsesc dovezile obligatorii definite pentru proiect.','fotografii + PV lucrări ascunse + inspecții + probe aplicabile','execution',true,'2023-02-01'),
('RO-I9-2022-SANITARY','RO','Sanitare','instalatii_sanitare','Normativ privind proiectarea, execuția și exploatarea instalațiilor sanitare aferente clădirilor I 9-2022','Ordin MDLPA nr. 2960/2022 · I 9-2022','https://legislatie.just.ro/Public/DetaliiDocumentAfis/262177','Trasabilitatea instalațiilor sanitare și a probelor','Extrage și urmărește cerințele aplicabile instalațiilor sanitare din proiect, specificații și I 9-2022, inclusiv probele, verificările și documentele de recepție.','Presiunile, duratele și criteriile de acceptare se preiau din sursa aplicabilă proiectului și se confirmă de personal competent.','proiect + materiale/certificate + probe + PV + as-built + PIF','testing',true,'2022-11-15'),
('RO-I7-ELECTRICAL','RO','Electrice','instalatii_electrice','Normativ I 7 privind proiectarea, execuția și exploatarea instalațiilor electrice aferente clădirilor, forma în vigoare','I 7-2011 + modificările ulterioare','https://legislatie.just.ro/public/DetaliiDocument/132892','Verificări și măsurători pentru instalațiile electrice','Extrage din proiect și forma în vigoare a I 7 cerințele de verificare, măsurare, protecție, identificare și documentare aplicabile instalației executate.','Valorile și criteriile tehnice se păstrează cu provenance la articol/proiect și necesită validare umană înainte de acceptare.','scheme + declarații/certificate + buletine de măsurători + verificări + PIF','testing',true,'2011-11-01'),
('RO-I7-2023-AMEND','RO','Electrice','instalatii_electrice','Modificarea și completarea reglementării tehnice I 7-2011','Ordin MDLPA nr. 959/2023','https://legislatie.just.ro/public/DetaliiDocument/271142','Controlul versiunii cerințelor electrice','La extragerea cerințelor I 7 păstrează ediția/modificarea folosită și verifică dacă proiectul face trimitere la o versiune anterioară sau la forma actualizată.','Orice regulă instalată din catalog rămâne „verification_required” până la confirmarea sursei aplicabile proiectului.','sursă normativă + revizie proiect + verificare proiectant/verificator','design',false,'2023-05-18'),
('RO-P118-2-FIRE-SUPPRESSION','RO','PSI','stingere_incendiu','Normativ privind securitatea la incendiu a construcțiilor, Partea a II-a – Instalații de stingere P 118/2','P 118/2-2013, forma în vigoare','https://legislatie.just.ro/Public/DetaliiDocumentAfis/198766','Trasabilitatea instalațiilor de stingere','Extrage din proiectul de securitate la incendiu și reglementarea P 118/2 cerințele aplicabile sistemelor de stingere, materialelor, încercărilor și punerii în funcțiune.','Criteriile de dimensionare/testare nu sunt deduse generic de AI; ele trebuie citate din proiect/sursa aplicabilă și confirmate de specialist.','proiect PSI + certificate + inspecții + probe + PIF + as-built','commissioning',true,'2013-08-08'),
('RO-P118-3-FIRE-ALARM','RO','PSI','detectare_alarmare_incendiu','Normativ privind securitatea la incendiu a construcțiilor, Partea a III-a – Instalații de detectare, semnalizare și alarmare P 118/3','P 118/3-2015, forma în vigoare','https://legislatie.just.ro/Public/DetaliiDocumentAfis/206832','Trasabilitatea sistemelor de detectare și alarmare','Extrage cerințele aplicabile sistemului de detectare/semnalizare/alarmare din proiect, matricea cauză-efect, P 118/3 și documentația producătorului.','Recepția tehnică trebuie susținută de teste funcționale, documente de produs și verificarea scenariilor aplicabile.','proiect + cause/effect + certificate + teste funcționale + PIF + jurnal sistem','commissioning',true,'2015-03-09'),
('RO-GAS-NTPEE-2018','RO','Gaze','gaze_naturale','Norme tehnice pentru proiectarea, executarea și exploatarea sistemelor de alimentare cu gaze naturale','Ordin ANRE nr. 89/2018 · NTPEE-2018, forma în vigoare','https://legislatie.just.ro/Public/DetaliiDocument/201309','Trasabilitatea instalațiilor de gaze naturale','Extrage din proiect și forma în vigoare a normelor ANRE cerințele aplicabile execuției, verificărilor, probelor și exploatării instalației de gaze.','Criteriile tehnice și condițiile de probă se citează din proiect/sursa aplicabilă și se confirmă de personal autorizat competent.','proiect gaze + materiale/certificate + verificări + probe + recepție/PIF','testing',true,'2018-05-10'),
('RO-CONCRETE-NE012-1','RO','Construcții','beton','Normativ pentru producerea și executarea lucrărilor din beton, beton armat și beton precomprimat – Partea 1','NE 012/1-2022 · Ordin MDLPA nr. 30/2023','https://legislatie.just.ro/Public/DetaliiDocumentAfis/264439','Trasabilitatea betonului și documentelor de producere','Pentru lucrările din beton păstrează clasa/identificarea produsului, documentele de livrare, loturile, probele și cerințele proiectului asociate elementului executat.','Criteriile de acceptare și frecvența încercărilor trebuie legate de proiect și norma aplicabilă, nu generate generic de AI.','proiect structură + bonuri/declarații + loturi + probe + rapoarte laborator','execution',true,'2023-01-11'),
('RO-CONCRETE-NE012-2','RO','Construcții','beton','Normativ pentru producerea și executarea lucrărilor din beton, beton armat și beton precomprimat – Partea 2: Executarea lucrărilor din beton','NE 012/2-2022 · Ordin MDLPA nr. 28/2023','https://legislatie.just.ro/Public/DetaliiDocumentAfis/264482','Dovezi de execuție și control pentru lucrările din beton','Extrage din proiect și NE 012/2-2022 verificările aplicabile înainte, în timpul și după executarea lucrărilor din beton și leagă dovezile de element/zonă/lot.','Hold points, toleranțe, condiții și criterii concrete se validează din sursa aplicabilă și procedurile aprobate.','inspecții + fotografii + PV + probe + rezultate + as-built','execution',true,'2023-01-11'),
('RO-L307-FIRE','RO','PSI','securitate_incendiu','Legea nr. 307/2006 privind apărarea împotriva incendiilor','Legea 307/2006','https://legislatie.just.ro/Public/DetaliiDocument/73657','Dovezi pentru măsurile de securitate la incendiu','Păstrează documentele, verificările și starea echipamentelor/sistemelor cu rol de securitate la incendiu asociate proiectului și exploatării.','Statusul tehnic trebuie confirmat prin documente și verificări aplicabile, nu dedus exclusiv de AI.','certificate + verificări + teste + mentenanță + PIF','commissioning',false,'2006-07-12')
on conflict(id) do update set source_title=excluded.source_title,source_reference=excluded.source_reference,source_url=excluded.source_url,requirement_summary=excluded.requirement_summary,acceptance_summary=excluded.acceptance_summary,required_evidence=excluded.required_evidence,required_stage=excluded.required_stage,blocking_before_close=excluded.blocking_before_close,status='active',updated_at=now();

create or replace function public.install_wasco_compliance_pack(p_company_id uuid)
returns integer language plpgsql security definer set search_path=public as $$
declare n integer; begin
  if not exists(select 1 from public.company_members where company_id=p_company_id and user_id=auth.uid() and is_active=true and role in ('owner','admin','manager')) then
    raise exception 'Not allowed';
  end if;
  insert into public.technical_compliance_library(company_id,jurisdiction,specialty,system,source_title,source_reference,source_url,source_kind,requirement_title,requirement_text,acceptance_criteria,required_evidence,required_stage,blocking_before_close,effective_from,status,verification_required,last_verified_at,notes,created_by)
  select p_company_id,c.jurisdiction,c.specialty,c.system,c.source_title,c.source_reference,c.source_url,c.source_kind,c.requirement_title,c.requirement_summary,c.acceptance_summary,c.required_evidence,c.required_stage,c.blocking_before_close,c.effective_from,c.status,true,now(),c.verification_note,auth.uid()
  from public.wasco_compliance_pack_catalog c where c.status='active'
  on conflict(company_id,source_reference,requirement_title) do update set source_url=excluded.source_url,source_kind=excluded.source_kind,requirement_text=excluded.requirement_text,acceptance_criteria=excluded.acceptance_criteria,required_evidence=excluded.required_evidence,required_stage=excluded.required_stage,blocking_before_close=excluded.blocking_before_close,effective_from=excluded.effective_from,status='active',verification_required=true,last_verified_at=now(),notes=excluded.notes,updated_at=now();
  get diagnostics n=row_count; return n;
end $$;

-- -----------------------------------------------------------------------------
-- Document integrity, malware/quarantine metadata and signatures
-- -----------------------------------------------------------------------------
alter table public.documents add column if not exists sha256 text;
alter table public.documents add column if not exists mime_type text;
alter table public.documents add column if not exists scan_status text not null default 'not_scanned';
alter table public.documents add column if not exists scan_provider text;
alter table public.documents add column if not exists scan_result text;
alter table public.documents add column if not exists quarantined boolean not null default false;
alter table public.documents add column if not exists indexed_at timestamptz;
alter table public.document_versions add column if not exists sha256 text;
alter table public.document_versions add column if not exists mime_type text;
alter table public.document_versions add column if not exists scan_status text not null default 'not_scanned';
alter table public.document_versions add column if not exists quarantined boolean not null default false;

create table if not exists public.document_signatures (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  version_id uuid references public.document_versions(id) on delete set null,
  signer_user_id uuid references auth.users(id) on delete set null,
  signer_name text not null,
  signer_email text,
  signer_role text,
  signature_type text not null default 'drawn',
  signature_storage_path text,
  document_sha256 text not null,
  provider text,
  provider_transaction_id text,
  provider_validation jsonb not null default '{}'::jsonb,
  status text not null default 'signed',
  signed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists document_signatures_document_idx on public.document_signatures(document_id,signed_at desc);

-- -----------------------------------------------------------------------------
-- Plan / drawing viewer annotations
-- -----------------------------------------------------------------------------
create table if not exists public.technical_drawing_annotations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  version_id uuid references public.document_versions(id) on delete set null,
  page_no integer not null default 1,
  annotation_type text not null default 'pin',
  x_norm numeric(8,6), y_norm numeric(8,6), w_norm numeric(8,6), h_norm numeric(8,6),
  label text not null,
  description text,
  linked_type text,
  linked_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists technical_drawing_annotations_doc_idx on public.technical_drawing_annotations(project_id,document_id,page_no);

-- -----------------------------------------------------------------------------
-- Persistent OCR / full text index
-- -----------------------------------------------------------------------------
create table if not exists public.document_text_chunks (
  id bigserial primary key,
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  version_id uuid references public.document_versions(id) on delete cascade,
  chunk_index integer not null,
  page_ref text,
  section_ref text,
  content text not null,
  content_sha256 text not null,
  extraction_method text not null default 'local',
  confidence numeric(5,2),
  created_at timestamptz not null default now(),
  unique(document_id,version_id,chunk_index)
);
create index if not exists document_text_chunks_project_idx on public.document_text_chunks(company_id,project_id,document_id,chunk_index);
create index if not exists document_text_chunks_search_idx on public.document_text_chunks using gin(to_tsvector('simple',content));

-- -----------------------------------------------------------------------------
-- Proactive technical alerts
-- -----------------------------------------------------------------------------
create table if not exists public.technical_alert_rules (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  rule_type text not null,
  name text not null,
  days_before integer not null default 2,
  severity text not null default 'warning',
  enabled boolean not null default true,
  notify_in_app boolean not null default true,
  notify_email boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.technical_alerts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  rule_id uuid references public.technical_alert_rules(id) on delete set null,
  alert_type text not null,
  severity text not null default 'warning',
  title text not null,
  message text not null,
  source_type text,
  source_id uuid,
  fingerprint text not null,
  status text not null default 'open',
  due_at timestamptz,
  acknowledged_by uuid references auth.users(id) on delete set null,
  acknowledged_at timestamptz,
  resolved_at timestamptz,
  notified_at timestamptz,
  email_notified_at timestamptz,
  created_at timestamptz not null default now(),
  unique(company_id,fingerprint)
);
create index if not exists technical_alerts_company_idx on public.technical_alerts(company_id,status,severity,due_at);
alter table public.technical_alerts add column if not exists notified_at timestamptz;
alter table public.technical_alerts add column if not exists email_notified_at timestamptz;

-- -----------------------------------------------------------------------------
-- Project mailbox routing
-- -----------------------------------------------------------------------------
create table if not exists public.project_mailboxes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  alias text not null,
  provider text not null default 'webhook',
  inbound_address text,
  classification_enabled boolean not null default true,
  auto_create_evidence boolean not null default true,
  auto_link_attachments boolean not null default true,
  status text not null default 'active',
  provider_metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id,alias),
  unique(project_id)
);

-- -----------------------------------------------------------------------------
-- Technical document templates + generated instances
-- -----------------------------------------------------------------------------
create table if not exists public.technical_document_templates (
  id text primary key,
  name text not null,
  category text not null,
  description text,
  default_title text not null,
  fields jsonb not null default '[]'::jsonb,
  sections jsonb not null default '[]'::jsonb,
  system_template boolean not null default true,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);
create table if not exists public.technical_generated_documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  template_id text not null references public.technical_document_templates(id),
  document_id uuid references public.documents(id) on delete set null,
  source_type text,
  source_id uuid,
  data jsonb not null default '{}'::jsonb,
  generated_by uuid references auth.users(id) on delete set null,
  generated_at timestamptz not null default now()
);

insert into public.technical_document_templates(id,name,category,description,default_title,fields,sections) values
('hidden-works','PV lucrări ascunse','Execuție','Proces-verbal pentru lucrări care urmează să fie acoperite.','PV lucrări ascunse','["location","work_description","drawing_reference","inspection_result","participants"]','["Identificare","Lucrări verificate","Documente de referință","Constatări","Participanți și semnături"]'),
('pressure-test','PV probă / test','Testare','Proces-verbal pentru probă tehnică și rezultat.','PV probă tehnică','["system","circuit","test_method","test_value","duration","result","instrument"]','["Identificare","Condiții de test","Rezultat","Instrumente","Observații","Semnături"]'),
('pif','Proces-verbal PIF','Commissioning','Punere în funcțiune echipament/sistem.','Proces-verbal punere în funcțiune','["asset","manufacturer","model","serial","checks","result","training"]','["Echipament","Verificări","Rezultate","Documente","Instruire","Semnături"]'),
('inspection','Raport inspecție','QA/QC','Raport tehnic de inspecție.','Raport inspecție','["scope","location","criteria","observations","result"]','["Domeniu","Criterii","Observații","Rezultat","Acțiuni"]'),
('ncr','Raport NCR','QA/QC','Raport de neconformitate.','Raport neconformitate','["finding","requirement","observed","corrective_action","due_date"]','["Neconformitate","Cerință","Dovadă","Acțiune corectivă","Verificare închidere"]'),
('rfi','RFI tehnic','Comunicare','Cerere de informații/clarificare.','RFI','["question","reference","impact","required_by"]','["Subiect","Context","Întrebare","Impact","Răspuns"]'),
('transmittal','Transmittal','Document Control','Borderou transmitere documente.','Transmittal','["recipient","purpose","documents"]','["Transmitere","Destinatar","Documente","Confirmare"]'),
('commissioning','Fișă commissioning','Commissioning','Fișă commissioning sistem/asset.','Fișă commissioning','["asset","prechecks","measurements","functional_tests","result"]','["Identificare","Pre-checks","Măsurători","Teste funcționale","Rezultat"]'),
('material-approval','Fișă aprobare material','Materiale','Fișă aprobare material/echipament.','Aprobare material','["material","manufacturer","model","documents","design_reference","decision"]','["Material","Documente","Cerință proiect","Verificare","Decizie"]'),
('asset-handover','Fișă predare asset','Handover','Pașaport de predare pentru asset.','Fișă predare echipament','["asset","serial","location","commissioning","warranty","documents"]','["Asset","Instalare","Commissioning","Documentație","Garanție","Predare"]'),
('technical-book-index','Index Carte Tehnică','Handover','Centralizator asistat pentru documentația de predare.','Index Carte Tehnică','["chapters","missing_items"]','["Fișa sintetică","Capitol A","Capitol B","Capitol C","Capitol D","Lipsuri și verificări"]')
on conflict(id) do update set name=excluded.name,category=excluded.category,description=excluded.description,default_title=excluded.default_title,fields=excluded.fields,sections=excluded.sections,active=true,updated_at=now();

-- -----------------------------------------------------------------------------
-- IFC entity register + BCF collaboration
-- -----------------------------------------------------------------------------
alter table public.project_assets add column if not exists ifc_global_id text;
create index if not exists project_assets_ifc_global_idx on public.project_assets(project_id,ifc_global_id) where ifc_global_id is not null;
create table if not exists public.technical_ifc_entities (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  version_id uuid references public.document_versions(id) on delete set null,
  step_id bigint,
  ifc_type text not null,
  global_id text,
  name text,
  description text,
  tag text,
  object_type text,
  asset_id uuid references public.project_assets(id) on delete set null,
  raw_attributes jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create unique index if not exists technical_ifc_entities_global_uidx on public.technical_ifc_entities(project_id,document_id,global_id) where global_id is not null;
create index if not exists technical_ifc_entities_type_idx on public.technical_ifc_entities(project_id,ifc_type,name);
alter table public.technical_ifc_entities add column if not exists asset_id uuid references public.project_assets(id) on delete set null;

create table if not exists public.bcf_topics (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  guid uuid not null default gen_random_uuid(),
  title text not null,
  description text,
  topic_type text not null default 'Issue',
  priority text not null default 'Normal',
  status text not null default 'Open',
  stage text,
  assigned_to uuid references auth.users(id) on delete set null,
  due_date date,
  labels text[] not null default '{}',
  linked_type text,
  linked_id uuid,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(project_id,guid)
);
create table if not exists public.bcf_comments (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.bcf_topics(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  comment text not null,
  created_at timestamptz not null default now()
);
create table if not exists public.bcf_viewpoints (
  id uuid primary key default gen_random_uuid(),
  topic_id uuid not null references public.bcf_topics(id) on delete cascade,
  viewpoint_guid uuid not null default gen_random_uuid(),
  camera jsonb not null default '{}'::jsonb,
  components jsonb not null default '{}'::jsonb,
  snapshot_storage_path text,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- WASCO AI Agent: conversations, memory, actions, tool audit
-- -----------------------------------------------------------------------------
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  title text not null default 'Conversație WASCO AI',
  status text not null default 'active',
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null,
  content text not null,
  citations jsonb not null default '[]'::jsonb,
  tool_summary jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create table if not exists public.ai_project_memory (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  memory_type text not null default 'fact',
  title text not null,
  content text not null,
  source_type text,
  source_id uuid,
  confidence numeric(5,2),
  status text not null default 'active',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.ai_action_proposals (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  conversation_id uuid references public.ai_conversations(id) on delete set null,
  response_message_id uuid references public.ai_messages(id) on delete set null,
  action_type text not null,
  title text not null,
  rationale text,
  payload jsonb not null default '{}'::jsonb,
  risk_level text not null default 'medium',
  requires_confirmation boolean not null default true,
  status text not null default 'proposed',
  created_by uuid not null references auth.users(id) on delete cascade,
  confirmed_by uuid references auth.users(id) on delete set null,
  confirmed_at timestamptz,
  executed_at timestamptz,
  result jsonb,
  error_message text,
  created_at timestamptz not null default now()
);
create index if not exists ai_action_proposals_company_idx on public.ai_action_proposals(company_id,status,created_at desc);
alter table public.ai_action_proposals add column if not exists response_message_id uuid references public.ai_messages(id) on delete set null;
create table if not exists public.ai_tool_runs (
  id bigserial primary key,
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  conversation_id uuid references public.ai_conversations(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  tool_name text not null,
  input jsonb not null default '{}'::jsonb,
  output jsonb not null default '{}'::jsonb,
  status text not null default 'success',
  duration_ms integer,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Enterprise SSO metadata + database-backed rate limiter
-- -----------------------------------------------------------------------------
create table if not exists public.company_sso_settings (
  company_id uuid primary key references public.companies(id) on delete cascade,
  enabled boolean not null default false,
  domain text,
  provider_label text,
  enforced boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create table if not exists public.api_rate_limit_windows (
  key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key(key,window_start)
);
create or replace function public.consume_api_rate_limit(p_key text,p_limit integer,p_window_seconds integer)
returns boolean language plpgsql security definer set search_path=public as $$
declare w timestamptz; c integer; begin
  w:=to_timestamp(floor(extract(epoch from now())/greatest(p_window_seconds,1))*greatest(p_window_seconds,1));
  insert into public.api_rate_limit_windows(key,window_start,count) values(p_key,w,1)
  on conflict(key,window_start) do update set count=public.api_rate_limit_windows.count+1 returning count into c;
  if c is null then c:=1; end if;
  return c<=p_limit;
end $$;

-- -----------------------------------------------------------------------------
-- RLS / grants
-- -----------------------------------------------------------------------------
alter table public.wasco_compliance_pack_catalog enable row level security;
drop policy if exists wasco_compliance_pack_read on public.wasco_compliance_pack_catalog;
create policy wasco_compliance_pack_read on public.wasco_compliance_pack_catalog for select to authenticated using(true);
revoke insert,update,delete on public.wasco_compliance_pack_catalog from authenticated,anon;
grant select on public.wasco_compliance_pack_catalog to authenticated;
grant execute on function public.install_wasco_compliance_pack(uuid) to authenticated;
grant execute on function public.consume_api_rate_limit(text,integer,integer) to authenticated;

-- Company scoped tables: normal members can read; writes use project/company permission.
do $$ declare t text; begin
  foreach t in array array['document_signatures','technical_drawing_annotations','document_text_chunks','technical_alert_rules','technical_alerts','project_mailboxes','technical_generated_documents','technical_ifc_entities','bcf_topics','ai_conversations','ai_project_memory','ai_action_proposals','company_sso_settings'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('drop policy if exists %I on public.%I',t||'_member_select',t);
    if t='company_sso_settings' then
      execute format('create policy %I on public.%I for select to authenticated using(public.is_company_member(company_id))',t||'_member_select',t);
      execute format('drop policy if exists %I on public.%I',t||'_admin_write',t);
      execute format('create policy %I on public.%I for all to authenticated using(exists(select 1 from public.company_members cm where cm.company_id=%I.company_id and cm.user_id=auth.uid() and cm.is_active=true and cm.role in (''owner'',''admin''))) with check(exists(select 1 from public.company_members cm where cm.company_id=%I.company_id and cm.user_id=auth.uid() and cm.is_active=true and cm.role in (''owner'',''admin'')))',t||'_admin_write',t,t,t);
    else
      execute format('create policy %I on public.%I for select to authenticated using(public.is_company_member(company_id))',t||'_member_select',t);
      execute format('drop policy if exists %I on public.%I',t||'_member_write',t);
      execute format('create policy %I on public.%I for all to authenticated using(public.is_company_member(company_id)) with check(public.is_company_member(company_id))',t||'_member_write',t);
    end if;
  end loop;
end $$;

alter table public.bcf_comments enable row level security;
drop policy if exists bcf_comments_member_select on public.bcf_comments;
create policy bcf_comments_member_select on public.bcf_comments for select to authenticated using(exists(select 1 from public.bcf_topics t where t.id=topic_id and public.is_company_member(t.company_id)));
drop policy if exists bcf_comments_member_write on public.bcf_comments;
create policy bcf_comments_member_write on public.bcf_comments for all to authenticated using(exists(select 1 from public.bcf_topics t where t.id=topic_id and public.is_company_member(t.company_id))) with check(exists(select 1 from public.bcf_topics t where t.id=topic_id and public.is_company_member(t.company_id)));
alter table public.bcf_viewpoints enable row level security;
drop policy if exists bcf_viewpoints_member_select on public.bcf_viewpoints;
create policy bcf_viewpoints_member_select on public.bcf_viewpoints for select to authenticated using(exists(select 1 from public.bcf_topics t where t.id=topic_id and public.is_company_member(t.company_id)));
drop policy if exists bcf_viewpoints_member_write on public.bcf_viewpoints;
create policy bcf_viewpoints_member_write on public.bcf_viewpoints for all to authenticated using(exists(select 1 from public.bcf_topics t where t.id=topic_id and public.is_company_member(t.company_id))) with check(exists(select 1 from public.bcf_topics t where t.id=topic_id and public.is_company_member(t.company_id)));


-- AI privacy hardening: conversations and action proposals are private to their creator.
drop policy if exists ai_conversations_member_select on public.ai_conversations;
drop policy if exists ai_conversations_member_write on public.ai_conversations;
drop policy if exists ai_conversations_owner_select on public.ai_conversations;
create policy ai_conversations_owner_select on public.ai_conversations for select to authenticated using(created_by=auth.uid() and public.is_company_member(company_id));
drop policy if exists ai_conversations_owner_write on public.ai_conversations;
create policy ai_conversations_owner_write on public.ai_conversations for all to authenticated using(created_by=auth.uid() and public.is_company_member(company_id)) with check(created_by=auth.uid() and public.is_company_member(company_id));

drop policy if exists ai_action_proposals_member_select on public.ai_action_proposals;
drop policy if exists ai_action_proposals_member_write on public.ai_action_proposals;
drop policy if exists ai_action_proposals_owner_select on public.ai_action_proposals;
create policy ai_action_proposals_owner_select on public.ai_action_proposals for select to authenticated using(created_by=auth.uid() and public.is_company_member(company_id));
drop policy if exists ai_action_proposals_owner_write on public.ai_action_proposals;
create policy ai_action_proposals_owner_write on public.ai_action_proposals for insert to authenticated with check(created_by=auth.uid() and public.is_company_member(company_id));
drop policy if exists ai_action_proposals_owner_update on public.ai_action_proposals;
create policy ai_action_proposals_owner_update on public.ai_action_proposals for update to authenticated using(created_by=auth.uid() and public.is_company_member(company_id)) with check(created_by=auth.uid() and public.is_company_member(company_id));
revoke delete on public.ai_action_proposals from authenticated,anon;

alter table public.ai_messages enable row level security;
drop policy if exists ai_messages_owner_select on public.ai_messages;
create policy ai_messages_owner_select on public.ai_messages for select to authenticated using(exists(select 1 from public.ai_conversations c where c.id=conversation_id and c.created_by=auth.uid()));
drop policy if exists ai_messages_owner_write on public.ai_messages;
create policy ai_messages_owner_write on public.ai_messages for all to authenticated using(exists(select 1 from public.ai_conversations c where c.id=conversation_id and c.created_by=auth.uid())) with check(exists(select 1 from public.ai_conversations c where c.id=conversation_id and c.created_by=auth.uid()));

alter table public.ai_tool_runs enable row level security;
drop policy if exists ai_tool_runs_member_select on public.ai_tool_runs;
create policy ai_tool_runs_member_select on public.ai_tool_runs for select to authenticated using(user_id=auth.uid() or exists(select 1 from public.company_members cm where cm.company_id=ai_tool_runs.company_id and cm.user_id=auth.uid() and cm.is_active=true and cm.role in ('owner','admin')));
drop policy if exists ai_tool_runs_own_insert on public.ai_tool_runs;
create policy ai_tool_runs_own_insert on public.ai_tool_runs for insert to authenticated with check(public.is_company_member(company_id) and (user_id is null or user_id=auth.uid()));
revoke update,delete on public.ai_tool_runs from authenticated,anon;

alter table public.technical_document_templates enable row level security;
drop policy if exists technical_document_templates_read on public.technical_document_templates;
create policy technical_document_templates_read on public.technical_document_templates for select to authenticated using(active=true);
revoke insert,update,delete on public.technical_document_templates from authenticated,anon;

revoke all on public.api_rate_limit_windows from authenticated,anon;

grant select,insert,update,delete on public.document_signatures,public.technical_drawing_annotations,public.document_text_chunks,public.technical_alert_rules,public.technical_alerts,public.project_mailboxes,public.technical_generated_documents,public.technical_ifc_entities,public.bcf_topics,public.bcf_comments,public.bcf_viewpoints,public.ai_conversations,public.ai_messages,public.ai_project_memory,public.ai_action_proposals,public.company_sso_settings to authenticated;
grant select,insert on public.ai_tool_runs to authenticated;
grant select on public.technical_document_templates to authenticated;
grant usage,select on sequence public.document_text_chunks_id_seq,public.ai_tool_runs_id_seq to authenticated;

-- Signatures and tool-runs are append-only evidence.
revoke update,delete on public.document_signatures from authenticated,anon;

-- Audit mutable high-value records.
do $$ declare tbl text; begin
  foreach tbl in array array['technical_drawing_annotations','technical_alert_rules','technical_alerts','project_mailboxes','technical_generated_documents','bcf_topics','ai_project_memory','ai_action_proposals','company_sso_settings'] loop
    execute format('drop trigger if exists audit_%I on public.%I',tbl,tbl);
    execute format('create trigger audit_%I after insert or update or delete on public.%I for each row execute procedure public.audit_row_change()',tbl,tbl);
  end loop;
end $$;

-- updated_at triggers where relevant.
do $$ declare tbl text; begin
  foreach tbl in array array['technical_drawing_annotations','technical_alert_rules','project_mailboxes','bcf_topics','ai_conversations','ai_project_memory'] loop
    execute format('drop trigger if exists %I on public.%I',tbl||'_set_updated_at',tbl);
    execute format('create trigger %I before update on public.%I for each row execute procedure public.set_updated_at()',tbl||'_set_updated_at',tbl);
  end loop;
end $$;
