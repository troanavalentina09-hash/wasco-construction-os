-- WASCO Commercial v1 — Part 06/06: Technical Truth, Evidence, Compliance & Handover
-- Idempotent upgrade. Keeps WASCO as the single source of truth for projects, tasks,
-- assets, QA/QC, procurement, changes and users, while adding evidence/provenance.


-- Ensure mobile field-evidence primitives exist even when this migration is applied
-- to a WASCO database that has not yet received mobile-field-ops.sql.
create table if not exists public.field_photos (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete set null,
  site_report_id uuid references public.site_reports(id) on delete set null,
  storage_path text not null,
  file_name text,
  caption text,
  latitude numeric(10,7),
  longitude numeric(10,7),
  taken_at timestamptz not null default now(),
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.project_assets (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  qr_code text not null,
  asset_type text not null default 'equipment',
  name text not null,
  manufacturer text,
  model text,
  serial_number text,
  location text,
  status text not null default 'active',
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id,qr_code)
);
create index if not exists field_photos_project_idx on public.field_photos(project_id,taken_at desc);
create index if not exists project_assets_project_idx on public.project_assets(project_id,status);

-- Compatibility with WASCO installations upgraded from older task catalogs.
-- Native Technical Truth actions reuse the existing tasks table and therefore
-- make the required descriptive columns explicit here as an idempotent safeguard.
alter table public.tasks add column if not exists specialty text;
alter table public.tasks add column if not exists phase text;
alter table public.tasks add column if not exists work_package text;
alter table public.tasks add column if not exists auto_generated boolean not null default false;

-- -----------------------------------------------------------------------------
-- Technical location hierarchy: Building -> Floor -> Zone -> Room -> System
-- -----------------------------------------------------------------------------
create table if not exists public.technical_locations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  parent_id uuid references public.technical_locations(id) on delete cascade,
  location_type text not null default 'zone',
  code text,
  name text not null,
  sort_order integer not null default 0,
  external_ref text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists technical_locations_project_code_uidx on public.technical_locations(project_id,code) where code is not null;
create index if not exists technical_locations_project_parent_idx on public.technical_locations(project_id,parent_id,sort_order);
create unique index if not exists technical_locations_project_external_uidx on public.technical_locations(project_id,external_ref) where external_ref is not null;

-- Existing WASCO project_assets remains the one and only asset register.
alter table public.project_assets add column if not exists location_id uuid references public.technical_locations(id) on delete set null;
alter table public.project_assets add column if not exists external_ref text;
alter table public.project_assets add column if not exists design_reference text;
alter table public.project_assets add column if not exists technical_status text not null default 'unverified';
alter table public.project_assets add column if not exists commissioning_status text not null default 'not_started';
alter table public.project_assets add column if not exists handover_status text not null default 'not_ready';
alter table public.project_assets add column if not exists installed_at timestamptz;
alter table public.project_assets add column if not exists warranty_expires_at date;
alter table public.project_assets add column if not exists passport_metadata jsonb not null default '{}'::jsonb;
create index if not exists project_assets_location_idx on public.project_assets(project_id,location_id);
create index if not exists project_assets_external_ref_idx on public.project_assets(project_id,external_ref) where external_ref is not null;
create unique index if not exists project_assets_project_external_uidx on public.project_assets(project_id,external_ref) where external_ref is not null;

-- -----------------------------------------------------------------------------
-- Reusable compliance library. A library item is a curated source-backed rule;
-- applying it to a project creates a project requirement that still needs human
-- validation. WASCO never treats model output as a legal source.
-- -----------------------------------------------------------------------------
create table if not exists public.technical_compliance_library (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  jurisdiction text not null default 'RO',
  specialty text,
  system text,
  source_title text not null,
  source_reference text not null,
  source_clause text,
  source_document_id uuid references public.documents(id) on delete set null,
  requirement_title text not null,
  requirement_text text not null,
  acceptance_criteria text,
  required_evidence text,
  required_stage text not null default 'execution',
  blocking_before_close boolean not null default false,
  effective_from date,
  effective_to date,
  status text not null default 'active',
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists technical_compliance_library_company_idx on public.technical_compliance_library(company_id,status,jurisdiction,specialty);

-- -----------------------------------------------------------------------------
-- Requirements + exact provenance
-- -----------------------------------------------------------------------------
create table if not exists public.technical_requirements (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  source_document_id uuid references public.documents(id) on delete set null,
  source_version_id uuid references public.document_versions(id) on delete set null,
  asset_id uuid references public.project_assets(id) on delete set null,
  location_id uuid references public.technical_locations(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  code text,
  title text not null,
  requirement_type text not null default 'technical',
  specialty text,
  system text,
  work_package text,
  requirement_text text not null,
  acceptance_criteria text,
  required_evidence text,
  required_stage text not null default 'execution',
  blocking_before_close boolean not null default false,
  source_reference text,
  source_page text,
  source_section text,
  source_excerpt text,
  extraction_method text not null default 'manual',
  ai_confidence numeric(5,2) check(ai_confidence is null or (ai_confidence between 0 and 100)),
  human_validation_status text not null default 'pending',
  status text not null default 'active',
  due_date date,
  created_by uuid references auth.users(id) on delete set null,
  validated_by uuid references auth.users(id) on delete set null,
  validated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists technical_requirements_project_code_uidx on public.technical_requirements(project_id,code) where code is not null;
create index if not exists technical_requirements_project_status_idx on public.technical_requirements(project_id,status,required_stage);
create index if not exists technical_requirements_asset_idx on public.technical_requirements(asset_id,status);
create index if not exists technical_requirements_source_idx on public.technical_requirements(source_document_id,source_version_id);

-- -----------------------------------------------------------------------------
-- Evidence items and links. Evidence points to existing WASCO records instead of
-- duplicating photos/documents/inspections/tasks/assets.
-- -----------------------------------------------------------------------------
create table if not exists public.technical_evidence (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  evidence_type text not null default 'document',
  title text not null,
  description text,
  document_id uuid references public.documents(id) on delete set null,
  field_photo_id uuid references public.field_photos(id) on delete set null,
  inspection_id uuid references public.quality_inspections(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  asset_id uuid references public.project_assets(id) on delete set null,
  location_id uuid references public.technical_locations(id) on delete set null,
  purchase_order_id uuid references public.purchase_orders(id) on delete set null,
  purchase_order_item_id uuid references public.purchase_order_items(id) on delete set null,
  material_id uuid references public.materials(id) on delete set null,
  source_sha256 text,
  original_file_name text,
  captured_at timestamptz,
  verification_status text not null default 'pending',
  ai_confidence numeric(5,2) check(ai_confidence is null or (ai_confidence between 0 and 100)),
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists technical_evidence_project_idx on public.technical_evidence(project_id,verification_status,created_at desc);
create index if not exists technical_evidence_asset_idx on public.technical_evidence(asset_id,created_at desc);
create index if not exists technical_evidence_hash_idx on public.technical_evidence(source_sha256) where source_sha256 is not null;

create table if not exists public.technical_requirement_evidence (
  id uuid primary key default gen_random_uuid(),
  requirement_id uuid not null references public.technical_requirements(id) on delete cascade,
  evidence_id uuid not null references public.technical_evidence(id) on delete cascade,
  relation_type text not null default 'supports',
  accepted boolean not null default false,
  comment text,
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique(requirement_id,evidence_id)
);
create index if not exists technical_requirement_evidence_evidence_idx on public.technical_requirement_evidence(evidence_id,accepted);

-- Generic graph edges let WASCO represent design -> asset -> material -> install -> test -> handover.
create table if not exists public.technical_graph_edges (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  from_type text not null,
  from_id uuid not null,
  relation_type text not null,
  to_type text not null,
  to_id uuid not null,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(project_id,from_type,from_id,relation_type,to_type,to_id)
);
create index if not exists technical_graph_edges_from_idx on public.technical_graph_edges(project_id,from_type,from_id);
create index if not exists technical_graph_edges_to_idx on public.technical_graph_edges(project_id,to_type,to_id);

-- -----------------------------------------------------------------------------
-- Material lots and installation genealogy
-- -----------------------------------------------------------------------------
create table if not exists public.technical_material_lots (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  purchase_order_id uuid references public.purchase_orders(id) on delete set null,
  purchase_order_item_id uuid references public.purchase_order_items(id) on delete set null,
  material_id uuid references public.materials(id) on delete set null,
  lot_number text,
  batch_number text,
  manufacturer text,
  model text,
  received_qty numeric(16,3) not null default 0,
  unit text not null default 'buc',
  delivery_note text,
  received_at date,
  dop_document_id uuid references public.documents(id) on delete set null,
  certificate_document_id uuid references public.documents(id) on delete set null,
  technical_sheet_document_id uuid references public.documents(id) on delete set null,
  status text not null default 'received',
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists technical_material_lots_project_idx on public.technical_material_lots(project_id,material_id,received_at desc);
create index if not exists technical_material_lots_po_idx on public.technical_material_lots(purchase_order_item_id);

create table if not exists public.technical_installations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  asset_id uuid references public.project_assets(id) on delete set null,
  material_lot_id uuid references public.technical_material_lots(id) on delete set null,
  location_id uuid references public.technical_locations(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  subcontractor_id uuid references public.subcontractors(id) on delete set null,
  quantity numeric(16,3) not null default 1,
  unit text not null default 'buc',
  installed_at timestamptz,
  status text not null default 'installed',
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists technical_installations_project_idx on public.technical_installations(project_id,location_id,installed_at desc);
create index if not exists technical_installations_asset_idx on public.technical_installations(asset_id,installed_at desc);
create index if not exists technical_installations_lot_idx on public.technical_installations(material_lot_id);

-- -----------------------------------------------------------------------------
-- AI/human findings, geometric revision intelligence and technical correspondence
-- -----------------------------------------------------------------------------
create table if not exists public.technical_findings (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  finding_type text not null default 'potential_nonconformity',
  severity text not null default 'medium',
  title text not null,
  description text,
  requirement_id uuid references public.technical_requirements(id) on delete set null,
  evidence_id uuid references public.technical_evidence(id) on delete set null,
  asset_id uuid references public.project_assets(id) on delete set null,
  location_id uuid references public.technical_locations(id) on delete set null,
  expected_value text,
  observed_value text,
  ai_confidence numeric(5,2) check(ai_confidence is null or (ai_confidence between 0 and 100)),
  human_status text not null default 'needs_review',
  reviewer_comment text,
  wasco_action_type text,
  wasco_action_table text,
  wasco_action_id uuid,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists technical_findings_project_idx on public.technical_findings(project_id,human_status,severity,created_at desc);

create table if not exists public.technical_revision_changes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  from_document_id uuid references public.documents(id) on delete set null,
  from_version_id uuid references public.document_versions(id) on delete set null,
  to_document_id uuid references public.documents(id) on delete set null,
  to_version_id uuid references public.document_versions(id) on delete set null,
  change_type text not null default 'modified',
  element_type text,
  element_ref text,
  asset_id uuid references public.project_assets(id) on delete set null,
  location_id uuid references public.technical_locations(id) on delete set null,
  before_value text,
  after_value text,
  execution_impact text not null default 'unknown',
  ai_confidence numeric(5,2) check(ai_confidence is null or (ai_confidence between 0 and 100)),
  status text not null default 'needs_review',
  source text not null default 'manual',
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists technical_revision_changes_project_idx on public.technical_revision_changes(project_id,status,created_at desc);

create table if not exists public.project_correspondence (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  direction text not null default 'inbound',
  channel text not null default 'email',
  external_message_id text,
  sender text,
  recipients text,
  subject text not null,
  body_text text,
  classification text not null default 'general',
  received_at timestamptz,
  document_id uuid references public.documents(id) on delete set null,
  evidence_id uuid references public.technical_evidence(id) on delete set null,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists project_correspondence_external_uidx on public.project_correspondence(company_id,external_message_id) where external_message_id is not null;
create index if not exists project_correspondence_project_idx on public.project_correspondence(project_id,received_at desc);

-- Provider-neutral service/event bus used by V-CAD and future integrations.
create table if not exists public.integration_events (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  source text not null,
  event_type text not null,
  external_id text,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'received',
  error_message text,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists integration_events_source_external_uidx on public.integration_events(source,external_id) where external_id is not null;
create index if not exists integration_events_project_idx on public.integration_events(project_id,created_at desc);

-- -----------------------------------------------------------------------------
-- Technical invariants, validation stamps and graph synchronization
-- -----------------------------------------------------------------------------
create or replace function public.technical_require_same_project(
  p_table regclass,
  p_id uuid,
  p_company_id uuid,
  p_project_id uuid,
  p_allow_null_project boolean default false
) returns void
language plpgsql
security definer
set search_path=public
as $$
declare v_company uuid; v_project uuid;
begin
  if p_id is null then return; end if;
  execute format('select company_id, project_id from %s where id=$1',p_table) into v_company,v_project using p_id;
  if v_company is null then raise exception 'Referenced technical entity not found'; end if;
  if v_company<>p_company_id then raise exception 'Cross-company technical reference is not allowed'; end if;
  if v_project is distinct from p_project_id and not (p_allow_null_project and v_project is null) then
    raise exception 'Cross-project technical reference is not allowed';
  end if;
end;
$$;

create or replace function public.technical_validate_location() returns trigger
language plpgsql set search_path=public as $$
begin
  if not exists(select 1 from public.projects p where p.id=new.project_id and p.company_id=new.company_id) then raise exception 'Invalid project/company for technical location'; end if;
  if new.parent_id is not null then perform public.technical_require_same_project('public.technical_locations'::regclass,new.parent_id,new.company_id,new.project_id,false); end if;
  new.updated_at=now();
  return new;
end;
$$;
drop trigger if exists technical_locations_validate on public.technical_locations;
create trigger technical_locations_validate before insert or update on public.technical_locations for each row execute procedure public.technical_validate_location();

create or replace function public.technical_validate_asset_location() returns trigger
language plpgsql set search_path=public as $$
begin
  if not exists(select 1 from public.projects p where p.id=new.project_id and p.company_id=new.company_id) then raise exception 'Invalid project/company for asset'; end if;
  if new.location_id is not null then perform public.technical_require_same_project('public.technical_locations'::regclass,new.location_id,new.company_id,new.project_id,false); end if;
  new.updated_at=now();
  return new;
end;
$$;
create or replace function public.technical_validate_field_photo_project() returns trigger
language plpgsql set search_path=public as $$
begin
  if not exists(select 1 from public.projects p where p.id=new.project_id and p.company_id=new.company_id) then raise exception 'Invalid project/company for field photo'; end if;
  if new.task_id is not null then perform public.technical_require_same_project('public.tasks'::regclass,new.task_id,new.company_id,new.project_id,false); end if;
  return new;
end;
$$;
drop trigger if exists field_photos_technical_validate on public.field_photos;
create trigger field_photos_technical_validate before insert or update of company_id,project_id,task_id on public.field_photos for each row execute procedure public.technical_validate_field_photo_project();

drop trigger if exists project_assets_technical_validate on public.project_assets;
create trigger project_assets_technical_validate before insert or update of location_id,company_id,project_id on public.project_assets for each row execute procedure public.technical_validate_asset_location();

create or replace function public.technical_validate_requirement() returns trigger
language plpgsql set search_path=public as $$
declare v_doc_company uuid; v_doc_project uuid; v_version_doc uuid;
begin
  if new.source_document_id is not null then
    select company_id,project_id into v_doc_company,v_doc_project from public.documents where id=new.source_document_id;
    if v_doc_company is null or v_doc_company<>new.company_id or (v_doc_project is not null and v_doc_project<>new.project_id) then raise exception 'Invalid source document for requirement'; end if;
  end if;
  if new.source_version_id is not null then
    select document_id into v_version_doc from public.document_versions where id=new.source_version_id and company_id=new.company_id;
    if v_version_doc is null or (new.source_document_id is not null and v_version_doc<>new.source_document_id) then raise exception 'Invalid source version for requirement'; end if;
  end if;
  if new.asset_id is not null then perform public.technical_require_same_project('public.project_assets'::regclass,new.asset_id,new.company_id,new.project_id,false); end if;
  if new.location_id is not null then perform public.technical_require_same_project('public.technical_locations'::regclass,new.location_id,new.company_id,new.project_id,false); end if;
  if new.task_id is not null then perform public.technical_require_same_project('public.tasks'::regclass,new.task_id,new.company_id,new.project_id,false); end if;
  if new.human_validation_status='validated' then
    if tg_op='INSERT' then
      new.validated_by=coalesce(new.validated_by,auth.uid()); new.validated_at=coalesce(new.validated_at,now());
    elsif old.human_validation_status is distinct from 'validated' then
      new.validated_by=coalesce(new.validated_by,auth.uid()); new.validated_at=coalesce(new.validated_at,now());
    end if;
  else
    new.validated_by=null; new.validated_at=null;
  end if;
  new.updated_at=now(); return new;
end;
$$;
drop trigger if exists technical_requirements_validate on public.technical_requirements;
create trigger technical_requirements_validate before insert or update on public.technical_requirements for each row execute procedure public.technical_validate_requirement();

create or replace function public.technical_validate_evidence() returns trigger
language plpgsql set search_path=public as $$
declare v_company uuid; v_project uuid; v_po_project uuid; v_po_company uuid; v_item_company uuid; v_item_order uuid; v_item_project uuid;
begin
  if new.document_id is not null then select company_id,project_id into v_company,v_project from public.documents where id=new.document_id; if v_company is null or v_company<>new.company_id or (v_project is not null and v_project<>new.project_id) then raise exception 'Invalid document evidence'; end if; end if;
  if new.field_photo_id is not null then perform public.technical_require_same_project('public.field_photos'::regclass,new.field_photo_id,new.company_id,new.project_id,false); end if;
  if new.inspection_id is not null then perform public.technical_require_same_project('public.quality_inspections'::regclass,new.inspection_id,new.company_id,new.project_id,false); end if;
  if new.task_id is not null then perform public.technical_require_same_project('public.tasks'::regclass,new.task_id,new.company_id,new.project_id,false); end if;
  if new.asset_id is not null then perform public.technical_require_same_project('public.project_assets'::regclass,new.asset_id,new.company_id,new.project_id,false); end if;
  if new.location_id is not null then perform public.technical_require_same_project('public.technical_locations'::regclass,new.location_id,new.company_id,new.project_id,false); end if;
  if new.purchase_order_id is not null then select company_id,project_id into v_po_company,v_po_project from public.purchase_orders where id=new.purchase_order_id; if v_po_company is null or v_po_company<>new.company_id or (v_po_project is not null and v_po_project<>new.project_id) then raise exception 'Invalid purchase order evidence'; end if; end if;
  if new.purchase_order_item_id is not null then
    select i.company_id,i.purchase_order_id,o.project_id into v_item_company,v_item_order,v_item_project from public.purchase_order_items i join public.purchase_orders o on o.id=i.purchase_order_id where i.id=new.purchase_order_item_id;
    if v_item_company is null or v_item_company<>new.company_id or (v_item_project is not null and v_item_project<>new.project_id) then raise exception 'Invalid purchase order item evidence'; end if;
    if new.purchase_order_id is not null and v_item_order<>new.purchase_order_id then raise exception 'PO item does not belong to selected PO'; end if;
  end if;
  if new.material_id is not null then select company_id into v_company from public.materials where id=new.material_id; if v_company is null or v_company<>new.company_id then raise exception 'Invalid material evidence'; end if; end if;
  if new.verification_status='verified' then
    if tg_op='INSERT' then
      new.verified_by=coalesce(new.verified_by,auth.uid()); new.verified_at=coalesce(new.verified_at,now());
    elsif old.verification_status is distinct from 'verified' then
      new.verified_by=coalesce(new.verified_by,auth.uid()); new.verified_at=coalesce(new.verified_at,now());
    end if;
  else
    new.verified_by=null; new.verified_at=null;
  end if;
  new.updated_at=now(); return new;
end;
$$;
drop trigger if exists technical_evidence_validate on public.technical_evidence;
create trigger technical_evidence_validate before insert or update on public.technical_evidence for each row execute procedure public.technical_validate_evidence();

create or replace function public.technical_validate_requirement_evidence() returns trigger
language plpgsql set search_path=public as $$
declare r_company uuid; r_project uuid; e_company uuid; e_project uuid;
begin
  select company_id,project_id into r_company,r_project from public.technical_requirements where id=new.requirement_id;
  select company_id,project_id into e_company,e_project from public.technical_evidence where id=new.evidence_id;
  if r_company is null or e_company is null or r_company<>e_company or r_project<>e_project then raise exception 'Requirement and evidence must belong to the same project'; end if;
  if new.accepted then
    if tg_op='INSERT' then
      new.verified_by=coalesce(new.verified_by,auth.uid()); new.verified_at=coalesce(new.verified_at,now());
    elsif old.accepted is distinct from true then
      new.verified_by=coalesce(new.verified_by,auth.uid()); new.verified_at=coalesce(new.verified_at,now());
    end if;
  else
    new.verified_by=null; new.verified_at=null;
  end if;
  return new;
end;
$$;
drop trigger if exists technical_requirement_evidence_validate on public.technical_requirement_evidence;
create trigger technical_requirement_evidence_validate before insert or update on public.technical_requirement_evidence for each row execute procedure public.technical_validate_requirement_evidence();

create or replace function public.technical_validate_material_lot() returns trigger
language plpgsql set search_path=public as $$
declare v_company uuid; v_project uuid; v_order uuid; v_doc uuid;
begin
  if new.purchase_order_id is not null then select company_id,project_id into v_company,v_project from public.purchase_orders where id=new.purchase_order_id; if v_company is null or v_company<>new.company_id or (v_project is not null and v_project<>new.project_id) then raise exception 'Invalid purchase order for material lot'; end if; end if;
  if new.purchase_order_item_id is not null then select i.company_id,i.purchase_order_id,o.project_id into v_company,v_order,v_project from public.purchase_order_items i join public.purchase_orders o on o.id=i.purchase_order_id where i.id=new.purchase_order_item_id; if v_company is null or v_company<>new.company_id or (v_project is not null and v_project<>new.project_id) then raise exception 'Invalid PO item for material lot'; end if; if new.purchase_order_id is not null and v_order<>new.purchase_order_id then raise exception 'PO item does not belong to selected PO'; end if; end if;
  if new.material_id is not null then select company_id into v_company from public.materials where id=new.material_id; if v_company is null or v_company<>new.company_id then raise exception 'Invalid material for lot'; end if; end if;
  if new.dop_document_id is not null then
    select company_id,project_id into v_company,v_project from public.documents where id=new.dop_document_id;
    if v_company is null or v_company<>new.company_id or (v_project is not null and v_project<>new.project_id) then raise exception 'Invalid DoP document for material lot'; end if;
  end if;
  if new.certificate_document_id is not null then
    select company_id,project_id into v_company,v_project from public.documents where id=new.certificate_document_id;
    if v_company is null or v_company<>new.company_id or (v_project is not null and v_project<>new.project_id) then raise exception 'Invalid certificate document for material lot'; end if;
  end if;
  if new.technical_sheet_document_id is not null then
    select company_id,project_id into v_company,v_project from public.documents where id=new.technical_sheet_document_id;
    if v_company is null or v_company<>new.company_id or (v_project is not null and v_project<>new.project_id) then raise exception 'Invalid technical sheet document for material lot'; end if;
  end if;
  new.updated_at=now(); return new;
end;
$$;
drop trigger if exists technical_material_lots_validate on public.technical_material_lots;
create trigger technical_material_lots_validate before insert or update on public.technical_material_lots for each row execute procedure public.technical_validate_material_lot();

create or replace function public.technical_validate_installation() returns trigger
language plpgsql set search_path=public as $$
declare v_company uuid;
begin
  if new.asset_id is not null then perform public.technical_require_same_project('public.project_assets'::regclass,new.asset_id,new.company_id,new.project_id,false); end if;
  if new.material_lot_id is not null then perform public.technical_require_same_project('public.technical_material_lots'::regclass,new.material_lot_id,new.company_id,new.project_id,false); end if;
  if new.location_id is not null then perform public.technical_require_same_project('public.technical_locations'::regclass,new.location_id,new.company_id,new.project_id,false); end if;
  if new.task_id is not null then perform public.technical_require_same_project('public.tasks'::regclass,new.task_id,new.company_id,new.project_id,false); end if;
  if new.subcontractor_id is not null then select company_id into v_company from public.subcontractors where id=new.subcontractor_id; if v_company is null or v_company<>new.company_id then raise exception 'Invalid subcontractor for installation'; end if; end if;
  new.updated_at=now(); return new;
end;
$$;
drop trigger if exists technical_installations_validate on public.technical_installations;
create trigger technical_installations_validate before insert or update on public.technical_installations for each row execute procedure public.technical_validate_installation();

-- Validate compliance sources, findings, revision intelligence and correspondence.
create or replace function public.technical_validate_compliance_library() returns trigger
language plpgsql set search_path=public as $$
declare v_company uuid;
begin
  if new.source_document_id is not null then
    select company_id into v_company from public.documents where id=new.source_document_id;
    if v_company is null or v_company<>new.company_id then raise exception 'Invalid compliance source document'; end if;
  end if;
  new.updated_at=now(); return new;
end;
$$;
drop trigger if exists technical_compliance_library_validate on public.technical_compliance_library;
create trigger technical_compliance_library_validate before insert or update on public.technical_compliance_library for each row execute procedure public.technical_validate_compliance_library();

create or replace function public.technical_validate_finding() returns trigger
language plpgsql set search_path=public as $$
begin
  if new.requirement_id is not null then perform public.technical_require_same_project('public.technical_requirements'::regclass,new.requirement_id,new.company_id,new.project_id,false); end if;
  if new.evidence_id is not null then perform public.technical_require_same_project('public.technical_evidence'::regclass,new.evidence_id,new.company_id,new.project_id,false); end if;
  if new.asset_id is not null then perform public.technical_require_same_project('public.project_assets'::regclass,new.asset_id,new.company_id,new.project_id,false); end if;
  if new.location_id is not null then perform public.technical_require_same_project('public.technical_locations'::regclass,new.location_id,new.company_id,new.project_id,false); end if;
  if new.human_status in ('confirmed','dismissed','resolved') then
    if tg_op='INSERT' then
      new.reviewed_by=coalesce(new.reviewed_by,auth.uid()); new.reviewed_at=coalesce(new.reviewed_at,now());
    elsif old.human_status is distinct from new.human_status then
      new.reviewed_by=coalesce(new.reviewed_by,auth.uid()); new.reviewed_at=coalesce(new.reviewed_at,now());
    end if;
  elsif new.human_status='needs_review' then
    new.reviewed_by=null; new.reviewed_at=null;
  end if;
  new.updated_at=now(); return new;
end;
$$;
drop trigger if exists technical_findings_validate on public.technical_findings;
create trigger technical_findings_validate before insert or update on public.technical_findings for each row execute procedure public.technical_validate_finding();

create or replace function public.technical_validate_revision_change() returns trigger
language plpgsql set search_path=public as $$
declare v_company uuid; v_project uuid; v_doc uuid;
begin
  if new.from_document_id is not null then
    select company_id,project_id into v_company,v_project from public.documents where id=new.from_document_id;
    if v_company is null or v_company<>new.company_id or (v_project is not null and v_project<>new.project_id) then raise exception 'Invalid from document'; end if;
  end if;
  if new.to_document_id is not null then
    select company_id,project_id into v_company,v_project from public.documents where id=new.to_document_id;
    if v_company is null or v_company<>new.company_id or (v_project is not null and v_project<>new.project_id) then raise exception 'Invalid to document'; end if;
  end if;
  if new.from_version_id is not null then
    select document_id into v_doc from public.document_versions where id=new.from_version_id and company_id=new.company_id;
    if v_doc is null or (new.from_document_id is not null and v_doc<>new.from_document_id) then raise exception 'Invalid from document version'; end if;
  end if;
  if new.to_version_id is not null then
    select document_id into v_doc from public.document_versions where id=new.to_version_id and company_id=new.company_id;
    if v_doc is null or (new.to_document_id is not null and v_doc<>new.to_document_id) then raise exception 'Invalid to document version'; end if;
  end if;
  if new.asset_id is not null then perform public.technical_require_same_project('public.project_assets'::regclass,new.asset_id,new.company_id,new.project_id,false); end if;
  if new.location_id is not null then perform public.technical_require_same_project('public.technical_locations'::regclass,new.location_id,new.company_id,new.project_id,false); end if;
  new.updated_at=now(); return new;
end;
$$;
drop trigger if exists technical_revision_changes_validate on public.technical_revision_changes;
create trigger technical_revision_changes_validate before insert or update on public.technical_revision_changes for each row execute procedure public.technical_validate_revision_change();

create or replace function public.technical_validate_correspondence() returns trigger
language plpgsql set search_path=public as $$
declare v_company uuid; v_project uuid;
begin
  if new.document_id is not null then
    select company_id,project_id into v_company,v_project from public.documents where id=new.document_id;
    if v_company is null or v_company<>new.company_id or (v_project is not null and v_project<>new.project_id) then raise exception 'Invalid correspondence document'; end if;
  end if;
  if new.evidence_id is not null then perform public.technical_require_same_project('public.technical_evidence'::regclass,new.evidence_id,new.company_id,new.project_id,false); end if;
  return new;
end;
$$;
drop trigger if exists project_correspondence_validate on public.project_correspondence;
create trigger project_correspondence_validate before insert or update on public.project_correspondence for each row execute procedure public.technical_validate_correspondence();

create or replace function public.technical_sync_requirement_graph() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if tg_op='DELETE' then delete from public.technical_graph_edges where project_id=old.project_id and from_type='requirement' and from_id=old.id and relation_type like 'requirement_%'; return old; end if;
  if tg_op='UPDATE' and old.project_id is distinct from new.project_id then delete from public.technical_graph_edges where project_id=old.project_id and from_type='requirement' and from_id=old.id and relation_type like 'requirement_%'; end if;
  delete from public.technical_graph_edges where project_id=new.project_id and from_type='requirement' and from_id=new.id and relation_type like 'requirement_%';
  if new.source_document_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'requirement',new.id,'requirement_source_document','document',new.source_document_id,new.created_by) on conflict do nothing; end if;
  if new.source_version_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'requirement',new.id,'requirement_source_version','document_version',new.source_version_id,new.created_by) on conflict do nothing; end if;
  if new.asset_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'requirement',new.id,'requirement_asset','asset',new.asset_id,new.created_by) on conflict do nothing; end if;
  if new.location_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'requirement',new.id,'requirement_location','location',new.location_id,new.created_by) on conflict do nothing; end if;
  if new.task_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'requirement',new.id,'requirement_task','task',new.task_id,new.created_by) on conflict do nothing; end if;
  return new;
end;
$$;
drop trigger if exists technical_requirement_graph on public.technical_requirements;
create trigger technical_requirement_graph after insert or update or delete on public.technical_requirements for each row execute procedure public.technical_sync_requirement_graph();

create or replace function public.technical_sync_material_lot_graph() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if tg_op='DELETE' then delete from public.technical_graph_edges where project_id=old.project_id and from_type='material_lot' and from_id=old.id; return old; end if;
  if tg_op='UPDATE' and old.project_id is distinct from new.project_id then delete from public.technical_graph_edges where project_id=old.project_id and from_type='material_lot' and from_id=old.id; end if;
  delete from public.technical_graph_edges where project_id=new.project_id and from_type='material_lot' and from_id=new.id;
  if new.purchase_order_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'material_lot',new.id,'received_under_po','purchase_order',new.purchase_order_id,new.created_by) on conflict do nothing; end if;
  if new.purchase_order_item_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'material_lot',new.id,'received_as_po_item','purchase_order_item',new.purchase_order_item_id,new.created_by) on conflict do nothing; end if;
  if new.material_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'material_lot',new.id,'lot_material','material',new.material_id,new.created_by) on conflict do nothing; end if;
  if new.dop_document_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'material_lot',new.id,'lot_dop','document',new.dop_document_id,new.created_by) on conflict do nothing; end if;
  if new.certificate_document_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'material_lot',new.id,'lot_certificate','document',new.certificate_document_id,new.created_by) on conflict do nothing; end if;
  if new.technical_sheet_document_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'material_lot',new.id,'lot_technical_sheet','document',new.technical_sheet_document_id,new.created_by) on conflict do nothing; end if;
  return new;
end;
$$;
drop trigger if exists technical_material_lot_graph on public.technical_material_lots;
create trigger technical_material_lot_graph after insert or update or delete on public.technical_material_lots for each row execute procedure public.technical_sync_material_lot_graph();

create or replace function public.technical_sync_finding_graph() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if tg_op='DELETE' then delete from public.technical_graph_edges where project_id=old.project_id and from_type='finding' and from_id=old.id; return old; end if;
  if tg_op='UPDATE' and old.project_id is distinct from new.project_id then delete from public.technical_graph_edges where project_id=old.project_id and from_type='finding' and from_id=old.id; end if;
  delete from public.technical_graph_edges where project_id=new.project_id and from_type='finding' and from_id=new.id;
  if new.requirement_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'finding',new.id,'finding_requirement','requirement',new.requirement_id,new.created_by) on conflict do nothing; end if;
  if new.evidence_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'finding',new.id,'finding_evidence','evidence',new.evidence_id,new.created_by) on conflict do nothing; end if;
  if new.asset_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'finding',new.id,'finding_asset','asset',new.asset_id,new.created_by) on conflict do nothing; end if;
  if new.location_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'finding',new.id,'finding_location','location',new.location_id,new.created_by) on conflict do nothing; end if;
  if new.wasco_action_id is not null and new.wasco_action_type is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'finding',new.id,'finding_wasco_action',new.wasco_action_type,new.wasco_action_id,coalesce(new.reviewed_by,new.created_by)) on conflict do nothing; end if;
  return new;
end;
$$;
drop trigger if exists technical_finding_graph on public.technical_findings;
create trigger technical_finding_graph after insert or update or delete on public.technical_findings for each row execute procedure public.technical_sync_finding_graph();

create or replace function public.technical_sync_revision_graph() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if tg_op='DELETE' then delete from public.technical_graph_edges where project_id=old.project_id and from_type='revision_change' and from_id=old.id; return old; end if;
  if tg_op='UPDATE' and old.project_id is distinct from new.project_id then delete from public.technical_graph_edges where project_id=old.project_id and from_type='revision_change' and from_id=old.id; end if;
  delete from public.technical_graph_edges where project_id=new.project_id and from_type='revision_change' and from_id=new.id;
  if new.from_document_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'revision_change',new.id,'revision_from_document','document',new.from_document_id,new.created_by) on conflict do nothing; end if;
  if new.from_version_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'revision_change',new.id,'revision_from_version','document_version',new.from_version_id,new.created_by) on conflict do nothing; end if;
  if new.to_document_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'revision_change',new.id,'revision_to_document','document',new.to_document_id,new.created_by) on conflict do nothing; end if;
  if new.to_version_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'revision_change',new.id,'revision_to_version','document_version',new.to_version_id,new.created_by) on conflict do nothing; end if;
  if new.asset_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'revision_change',new.id,'revision_asset','asset',new.asset_id,new.created_by) on conflict do nothing; end if;
  if new.location_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'revision_change',new.id,'revision_location','location',new.location_id,new.created_by) on conflict do nothing; end if;
  return new;
end;
$$;
drop trigger if exists technical_revision_graph on public.technical_revision_changes;
create trigger technical_revision_graph after insert or update or delete on public.technical_revision_changes for each row execute procedure public.technical_sync_revision_graph();

create or replace function public.technical_sync_requirement_evidence_graph() returns trigger
language plpgsql security definer set search_path=public as $$
declare r public.technical_requirements%rowtype; e public.technical_evidence%rowtype; rid uuid; eid uuid;
begin
  if tg_op='DELETE' then rid=old.requirement_id; eid=old.evidence_id; else rid=new.requirement_id; eid=new.evidence_id; end if;
  if tg_op='UPDATE' and (old.requirement_id is distinct from new.requirement_id or old.evidence_id is distinct from new.evidence_id) then
    delete from public.technical_graph_edges where from_type='requirement' and from_id=old.requirement_id and relation_type='supported_by' and to_type='evidence' and to_id=old.evidence_id;
  end if;
  select * into r from public.technical_requirements where id=rid; select * into e from public.technical_evidence where id=eid;
  delete from public.technical_graph_edges where from_type='requirement' and from_id=rid and relation_type='supported_by' and to_type='evidence' and to_id=eid;
  if tg_op<>'DELETE' and r.id is not null and e.id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,metadata,created_by) values(r.company_id,r.project_id,'requirement',r.id,'supported_by','evidence',e.id,jsonb_build_object('accepted',new.accepted),auth.uid()) on conflict do nothing; end if;
  if tg_op='DELETE' then return old; else return new; end if;
end;
$$;
drop trigger if exists technical_requirement_evidence_graph on public.technical_requirement_evidence;
create trigger technical_requirement_evidence_graph after insert or update or delete on public.technical_requirement_evidence for each row execute procedure public.technical_sync_requirement_evidence_graph();

create or replace function public.technical_sync_evidence_graph() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if tg_op='DELETE' then
    delete from public.technical_graph_edges where project_id=old.project_id and ((from_type='evidence' and from_id=old.id) or (to_type='evidence' and to_id=old.id));
    return old;
  end if;
  if tg_op='UPDATE' and old.project_id is distinct from new.project_id then delete from public.technical_graph_edges where project_id=old.project_id and from_type='evidence' and from_id=old.id; end if;
  delete from public.technical_graph_edges where project_id=new.project_id and from_type='evidence' and from_id=new.id and relation_type like 'evidence_%';
  if new.document_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'evidence',new.id,'evidence_document','document',new.document_id,new.created_by) on conflict do nothing; end if;
  if new.field_photo_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'evidence',new.id,'evidence_photo','field_photo',new.field_photo_id,new.created_by) on conflict do nothing; end if;
  if new.asset_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'evidence',new.id,'evidence_asset','asset',new.asset_id,new.created_by) on conflict do nothing; end if;
  if new.location_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'evidence',new.id,'evidence_location','location',new.location_id,new.created_by) on conflict do nothing; end if;
  if new.inspection_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'evidence',new.id,'evidence_inspection','inspection',new.inspection_id,new.created_by) on conflict do nothing; end if;
  if new.task_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'evidence',new.id,'evidence_task','task',new.task_id,new.created_by) on conflict do nothing; end if;
  if new.material_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'evidence',new.id,'evidence_material','material',new.material_id,new.created_by) on conflict do nothing; end if;
  return new;
end;
$$;
drop trigger if exists technical_evidence_graph on public.technical_evidence;
create trigger technical_evidence_graph after insert or update or delete on public.technical_evidence for each row execute procedure public.technical_sync_evidence_graph();

create or replace function public.technical_sync_installation_graph() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  if tg_op='DELETE' then delete from public.technical_graph_edges where project_id=old.project_id and from_type='installation' and from_id=old.id; return old; end if;
  if tg_op='UPDATE' and old.project_id is distinct from new.project_id then delete from public.technical_graph_edges where project_id=old.project_id and from_type='installation' and from_id=old.id; end if;
  delete from public.technical_graph_edges where project_id=new.project_id and from_type='installation' and from_id=new.id;
  if new.material_lot_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'installation',new.id,'uses_lot','material_lot',new.material_lot_id,new.created_by) on conflict do nothing; end if;
  if new.asset_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'installation',new.id,'installs_asset','asset',new.asset_id,new.created_by) on conflict do nothing; end if;
  if new.location_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'installation',new.id,'installed_at','location',new.location_id,new.created_by) on conflict do nothing; end if;
  if new.task_id is not null then insert into public.technical_graph_edges(company_id,project_id,from_type,from_id,relation_type,to_type,to_id,created_by) values(new.company_id,new.project_id,'installation',new.id,'executed_by_task','task',new.task_id,new.created_by) on conflict do nothing; end if;
  return new;
end;
$$;
drop trigger if exists technical_installation_graph on public.technical_installations;
create trigger technical_installation_graph after insert or update or delete on public.technical_installations for each row execute procedure public.technical_sync_installation_graph();

create or replace function public.apply_technical_compliance_item(p_library_id uuid,p_project_id uuid,p_asset_id uuid default null,p_location_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path=public
as $$
declare l public.technical_compliance_library%rowtype; p_company uuid; new_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into l from public.technical_compliance_library where id=p_library_id and status='active'; if l.id is null then raise exception 'Compliance item not found'; end if;
  select company_id into p_company from public.projects where id=p_project_id; if p_company is null or p_company<>l.company_id or not public.is_company_member(p_company) then raise exception 'Access denied'; end if;
  if p_asset_id is not null then perform public.technical_require_same_project('public.project_assets'::regclass,p_asset_id,p_company,p_project_id,false); end if;
  if p_location_id is not null then perform public.technical_require_same_project('public.technical_locations'::regclass,p_location_id,p_company,p_project_id,false); end if;
  insert into public.technical_requirements(company_id,project_id,source_document_id,asset_id,location_id,title,requirement_type,specialty,system,requirement_text,acceptance_criteria,required_evidence,required_stage,blocking_before_close,source_reference,source_section,extraction_method,human_validation_status,created_by)
  values(p_company,p_project_id,l.source_document_id,p_asset_id,p_location_id,l.requirement_title,'normative',l.specialty,l.system,l.requirement_text,l.acceptance_criteria,l.required_evidence,l.required_stage,l.blocking_before_close,l.source_title||' · '||l.source_reference,l.source_clause,'library','pending',auth.uid()) returning id into new_id;
  return new_id;
end;
$$;
grant execute on function public.apply_technical_compliance_item(uuid,uuid,uuid,uuid) to authenticated;

create or replace function public.create_wasco_task_from_requirement(p_requirement_id uuid)
returns uuid
language plpgsql
security definer
set search_path=public
as $$
declare r public.technical_requirements%rowtype; new_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into r from public.technical_requirements where id=p_requirement_id for update;
  if r.id is null then raise exception 'Requirement not found'; end if;
  if not public.is_company_member(r.company_id) then raise exception 'Access denied'; end if;
  if r.task_id is not null then return r.task_id; end if;
  insert into public.tasks(company_id,project_id,title,description,status,priority,progress,due_date,specialty,phase,work_package,auto_generated,created_by)
  values(r.company_id,r.project_id,'[Evidence] '||r.title,coalesce(r.requirement_text,'')||E'\nEvidence required: '||coalesce(r.required_evidence,'de definit')||E'\nSource: '||coalesce(r.source_reference,'nespecificată'),'todo',case when r.blocking_before_close then 'high' else 'medium' end,0,r.due_date,coalesce(r.specialty,'General'),'QA/QC',r.work_package,true,auth.uid()) returning id into new_id;
  update public.technical_requirements set task_id=new_id,updated_at=now() where id=r.id;
  return new_id;
end;
$$;
grant execute on function public.create_wasco_task_from_requirement(uuid) to authenticated;

drop trigger if exists technical_compliance_library_set_updated_at on public.technical_compliance_library;
create trigger technical_compliance_library_set_updated_at before update on public.technical_compliance_library for each row execute procedure public.set_updated_at();

-- Native Technical Truth event queue. Integrations consume WASCO events through
-- /api/integrations/events; the queue is separate from the transactional tables.
create or replace function public.technical_emit_integration_event() returns trigger
language plpgsql security definer set search_path=public as $$
declare row_json jsonb; v_company uuid; v_project uuid; v_id text;
begin
  if tg_op='DELETE' then row_json=to_jsonb(old); v_company=old.company_id; v_project=old.project_id; v_id=old.id::text;
  else row_json=to_jsonb(new); v_company=new.company_id; v_project=new.project_id; v_id=new.id::text; end if;
  insert into public.integration_events(company_id,project_id,source,event_type,external_id,payload,status)
  values(v_company,v_project,'wasco','technical.'||tg_table_name||'.'||lower(tg_op),v_id||':'||extract(epoch from clock_timestamp())::text,jsonb_build_object('operation',tg_op,'table',tg_table_name,'row',row_json),'pending');
  if tg_op='DELETE' then return old; else return new; end if;
end;
$$;
do $$ declare tbl text; begin
  foreach tbl in array array['technical_requirements','technical_evidence','technical_findings','technical_revision_changes','technical_material_lots','technical_installations'] loop
    execute format('drop trigger if exists %I on public.%I','technical_event_'||tbl,tbl);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute procedure public.technical_emit_integration_event()','technical_event_'||tbl,tbl);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- Readiness / evidence coverage views
-- -----------------------------------------------------------------------------
create or replace view public.technical_project_readiness with (security_invoker=true) as
with req as (
  select r.project_id,
    count(*) filter (where r.status='active')::numeric as active_requirements,
    count(*) filter (where r.status='active' and r.required_stage='handover')::numeric as handover_requirements,
    count(*) filter (where r.status='active' and r.blocking_before_close)::numeric as close_requirements
  from public.technical_requirements r
  group by r.project_id
), covered as (
  select r.project_id,
    count(distinct r.id) filter (where r.status='active' and re.accepted=true)::numeric as covered_requirements,
    count(distinct r.id) filter (where r.status='active' and r.required_stage='handover' and re.accepted=true)::numeric as covered_handover,
    count(distinct r.id) filter (where r.status='active' and r.blocking_before_close and re.accepted=true)::numeric as covered_close
  from public.technical_requirements r
  left join public.technical_requirement_evidence re on re.requirement_id=r.id
  group by r.project_id
), task_readiness as (
  select t.project_id,
    count(*) filter (where t.status::text not in ('done','not_applicable'))::numeric as active_execution_tasks,
    count(*) filter (where t.status::text='blocked')::numeric as blocked_execution_tasks
  from public.tasks t
  where t.project_id is not null
  group by t.project_id
)
select p.id as project_id,p.company_id,
  coalesce(task_readiness.active_execution_tasks,0)::integer as active_execution_tasks,
  coalesce(task_readiness.blocked_execution_tasks,0)::integer as blocked_execution_tasks,
  case when coalesce(task_readiness.active_execution_tasks,0)=0 then 100 else round(100*(coalesce(task_readiness.active_execution_tasks,0)-coalesce(task_readiness.blocked_execution_tasks,0))/task_readiness.active_execution_tasks,1) end as execution_readiness,
  coalesce(req.active_requirements,0)::integer as active_requirements,
  coalesce(covered.covered_requirements,0)::integer as covered_requirements,
  case when coalesce(req.active_requirements,0)=0 then 100 else round(100*coalesce(covered.covered_requirements,0)/req.active_requirements,1) end as evidence_coverage,
  coalesce(req.handover_requirements,0)::integer as handover_requirements,
  coalesce(covered.covered_handover,0)::integer as covered_handover,
  case when coalesce(req.handover_requirements,0)=0 then 100 else round(100*coalesce(covered.covered_handover,0)/req.handover_requirements,1) end as handover_readiness,
  greatest(0,coalesce(req.active_requirements,0)-coalesce(covered.covered_requirements,0))::integer as missing_evidence,
  greatest(0,coalesce(req.handover_requirements,0)-coalesce(covered.covered_handover,0))::integer as missing_handover,
  greatest(0,coalesce(req.close_requirements,0)-coalesce(covered.covered_close,0))::integer as before_close_blockers,
  coalesce((select count(*) from public.technical_findings f where f.project_id=p.id and f.human_status in ('needs_review','confirmed')),0)::integer as open_findings,
  coalesce((select count(*) from public.technical_revision_changes c where c.project_id=p.id and c.status='needs_review'),0)::integer as unreviewed_changes
from public.projects p
left join req on req.project_id=p.id
left join covered on covered.project_id=p.id
left join task_readiness on task_readiness.project_id=p.id;

grant select on public.technical_project_readiness to authenticated;

-- -----------------------------------------------------------------------------
-- Evidence -> native WASCO action. Human confirmation is mandatory: caller must
-- explicitly invoke this RPC; AI findings never auto-create commercial records.
-- -----------------------------------------------------------------------------
create or replace function public.create_wasco_action_from_finding(p_finding_id uuid,p_action_type text)
returns uuid
language plpgsql
security definer
set search_path=public
as $$
declare
  f public.technical_findings%rowtype;
  new_id uuid;
  action_code text;
  action_type text:=lower(trim(p_action_type));
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into f from public.technical_findings where id=p_finding_id for update;
  if f.id is null then raise exception 'Finding not found'; end if;
  if not public.is_company_member(f.company_id) then raise exception 'Access denied'; end if;
  if f.human_status not in ('confirmed','needs_review') then raise exception 'Finding is not actionable'; end if;
  if f.wasco_action_id is not null then return f.wasco_action_id; end if;
  action_code:=upper(substr(replace(f.id::text,'-',''),1,8));

  if action_type='task' then
    insert into public.tasks(company_id,project_id,title,description,status,priority,progress,specialty,phase,auto_generated,created_by)
    values(f.company_id,f.project_id,'[Technical] '||f.title,coalesce(f.description,'')||E'\nExpected: '||coalesce(f.expected_value,'—')||E'\nObserved: '||coalesce(f.observed_value,'—'),'todo',case when f.severity in ('critical','high') then 'high' else 'medium' end,0,'General','QA/QC',true,auth.uid())
    returning id into new_id;
    update public.technical_findings set wasco_action_type='task',wasco_action_table='tasks',wasco_action_id=new_id,human_status='confirmed',reviewed_by=auth.uid(),reviewed_at=now(),updated_at=now() where id=f.id;

  elsif action_type='risk' then
    insert into public.project_risks(company_id,project_id,category,title,cause,consequence,preventive_action,evidence_required,probability,impact,status,auto_generated,created_by)
    values(f.company_id,f.project_id,'Tehnic',f.title,coalesce(f.description,'Constatare tehnică'),coalesce(f.observed_value,'Impact tehnic de verificat'),'Verificare tehnică și închidere pe bază de dovadă',coalesce(f.expected_value,'Evidence required'),case when f.severity in ('critical','high') then 4 else 3 end,case when f.severity='critical' then 5 when f.severity='high' then 4 else 3 end,'open',true,auth.uid())
    returning id into new_id;
    update public.technical_findings set wasco_action_type='risk',wasco_action_table='project_risks',wasco_action_id=new_id,human_status='confirmed',reviewed_by=auth.uid(),reviewed_at=now(),updated_at=now() where id=f.id;

  elsif action_type='ncr' then
    insert into public.quality_ncrs(company_id,project_id,code,title,description,severity,status,created_by)
    values(f.company_id,f.project_id,'NCR-TECH-'||action_code,f.title,coalesce(f.description,'')||E'\nExpected: '||coalesce(f.expected_value,'—')||E'\nObserved: '||coalesce(f.observed_value,'—'),case when f.severity in ('critical','high') then 'major' else 'minor' end,'open',auth.uid())
    returning id into new_id;
    update public.technical_findings set wasco_action_type='ncr',wasco_action_table='quality_ncrs',wasco_action_id=new_id,human_status='confirmed',reviewed_by=auth.uid(),reviewed_at=now(),updated_at=now() where id=f.id;

  elsif action_type='rfi' then
    insert into public.rfis(company_id,project_id,code,subject,question,discipline,raised_by,status)
    values(f.company_id,f.project_id,'RFI-TECH-'||action_code,f.title,coalesce(f.description,'')||E'\nExpected: '||coalesce(f.expected_value,'—')||E'\nObserved: '||coalesce(f.observed_value,'—'),'Technical Truth',auth.uid(),'open')
    returning id into new_id;
    update public.technical_findings set wasco_action_type='rfi',wasco_action_table='rfis',wasco_action_id=new_id,human_status='confirmed',reviewed_by=auth.uid(),reviewed_at=now(),updated_at=now() where id=f.id;

  elsif action_type='change' then
    insert into public.change_orders(company_id,project_id,code,title,description,origin,status,currency,created_by)
    values(f.company_id,f.project_id,'CHG-TECH-'||action_code,f.title,coalesce(f.description,'')||E'\nExpected: '||coalesce(f.expected_value,'—')||E'\nObserved: '||coalesce(f.observed_value,'—'),'design','draft','RON',auth.uid())
    returning id into new_id;
    update public.technical_findings set wasco_action_type='change',wasco_action_table='change_orders',wasco_action_id=new_id,human_status='confirmed',reviewed_by=auth.uid(),reviewed_at=now(),updated_at=now() where id=f.id;
  else
    raise exception 'Unsupported action type: %',p_action_type;
  end if;

  return new_id;
end;
$$;
grant execute on function public.create_wasco_action_from_finding(uuid,text) to authenticated;

-- -----------------------------------------------------------------------------
-- RLS and audit
-- -----------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'field_photos','project_assets','technical_compliance_library','technical_locations','technical_requirements','technical_evidence','technical_graph_edges',
    'technical_material_lots','technical_installations','technical_findings','technical_revision_changes',
    'project_correspondence','integration_events'
  ] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('drop policy if exists tenant_select on public.%I',t);
    execute format('drop policy if exists tenant_insert on public.%I',t);
    execute format('drop policy if exists tenant_update on public.%I',t);
    execute format('drop policy if exists tenant_delete on public.%I',t);
    execute format('create policy tenant_select on public.%I for select to authenticated using (public.is_company_member(company_id))',t);
    execute format('create policy tenant_insert on public.%I for insert to authenticated with check (public.is_company_member(company_id))',t);
    execute format('create policy tenant_update on public.%I for update to authenticated using (public.is_company_member(company_id)) with check (public.is_company_member(company_id))',t);
    execute format('create policy tenant_delete on public.%I for delete to authenticated using (public.is_company_member(company_id))',t);
  end loop;
end $$;

alter table public.technical_requirement_evidence enable row level security;
drop policy if exists technical_requirement_evidence_select on public.technical_requirement_evidence;
drop policy if exists technical_requirement_evidence_insert on public.technical_requirement_evidence;
drop policy if exists technical_requirement_evidence_update on public.technical_requirement_evidence;
drop policy if exists technical_requirement_evidence_delete on public.technical_requirement_evidence;
create policy technical_requirement_evidence_select on public.technical_requirement_evidence for select to authenticated using (
  exists(select 1 from public.technical_requirements r join public.technical_evidence e on e.id=evidence_id where r.id=requirement_id and r.company_id=e.company_id and r.project_id=e.project_id and public.is_company_member(r.company_id))
);
create policy technical_requirement_evidence_insert on public.technical_requirement_evidence for insert to authenticated with check (
  exists(select 1 from public.technical_requirements r join public.technical_evidence e on e.id=evidence_id where r.id=requirement_id and r.company_id=e.company_id and r.project_id=e.project_id and public.is_company_member(r.company_id))
);
create policy technical_requirement_evidence_update on public.technical_requirement_evidence for update to authenticated using (
  exists(select 1 from public.technical_requirements r join public.technical_evidence e on e.id=evidence_id where r.id=requirement_id and r.company_id=e.company_id and r.project_id=e.project_id and public.is_company_member(r.company_id))
) with check (
  exists(select 1 from public.technical_requirements r join public.technical_evidence e on e.id=evidence_id where r.id=requirement_id and r.company_id=e.company_id and r.project_id=e.project_id and public.is_company_member(r.company_id))
);
create policy technical_requirement_evidence_delete on public.technical_requirement_evidence for delete to authenticated using (
  exists(select 1 from public.technical_requirements r join public.technical_evidence e on e.id=evidence_id where r.id=requirement_id and r.company_id=e.company_id and r.project_id=e.project_id and public.is_company_member(r.company_id))
);

grant select,insert,update,delete on public.field_photos,public.project_assets,public.technical_compliance_library,public.technical_locations,public.technical_requirements,public.technical_evidence,public.technical_requirement_evidence,public.technical_graph_edges,public.technical_material_lots,public.technical_installations,public.technical_findings,public.technical_revision_changes,public.project_correspondence,public.integration_events to authenticated;

-- Graph edges and integration events are derived/internal records. Their SECURITY
-- DEFINER trigger functions maintain them; authenticated clients must not mutate
-- these tables directly. Event-bus APIs use the server-only service-role client.
revoke insert,update,delete on public.technical_graph_edges from authenticated;
revoke select,insert,update,delete on public.integration_events from authenticated;
grant select on public.technical_graph_edges to authenticated;

-- Add new tables to the existing audit trail.
do $$
declare tbl text;
begin
  foreach tbl in array array['technical_compliance_library','technical_locations','technical_requirements','technical_evidence','technical_material_lots','technical_installations','technical_findings','technical_revision_changes','project_correspondence'] loop
    execute format('drop trigger if exists audit_%I on public.%I',tbl,tbl);
    execute format('create trigger audit_%I after insert or update or delete on public.%I for each row execute procedure public.audit_row_change()',tbl,tbl);
  end loop;
end $$;
