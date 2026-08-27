-- WASCO Commercial v1 — Part 01/05: core schema, permissions, operational modules
-- Safe to re-run. Does not drop existing business data.

create extension if not exists pgcrypto;

-- Compatibility with older WASCO databases ----------------------------------
-- Older installations may already use enum types for task/project priorities,
-- while clean installations originally used text columns. Standardise tasks on
-- the enum types used by the current production database so later migrations
-- behave identically in both cases. Part 01 and Part 02 are intentionally run
-- as separate SQL Editor queries, which also safely commits newly-added enum
-- values before they are used by the task generator.
do $$
begin
  if not exists (
    select 1 from pg_type t join pg_namespace n on n.oid=t.typnamespace
    where n.nspname='public' and t.typname='task_priority'
  ) then
    create type public.task_priority as enum ('low','medium','high','urgent');
  end if;
  if not exists (
    select 1 from pg_type t join pg_namespace n on n.oid=t.typnamespace
    where n.nspname='public' and t.typname='task_status'
  ) then
    create type public.task_status as enum ('todo','in_progress','blocked','done','not_applicable');
  end if;
end $$;

alter type public.task_priority add value if not exists 'urgent';
alter type public.task_status add value if not exists 'not_applicable';

do $$
declare priority_type text; status_type text;
begin
  select c.udt_name into priority_type
  from information_schema.columns c
  where c.table_schema='public' and c.table_name='tasks' and c.column_name='priority';
  if priority_type is not null and priority_type <> 'task_priority' then
    alter table public.tasks alter column priority drop default;
    alter table public.tasks alter column priority type public.task_priority
      using coalesce(nullif(priority::text,''),'medium')::public.task_priority;
    alter table public.tasks alter column priority set default 'medium'::public.task_priority;
  end if;

  select c.udt_name into status_type
  from information_schema.columns c
  where c.table_schema='public' and c.table_name='tasks' and c.column_name='status';
  if status_type is not null and status_type <> 'task_status' then
    alter table public.tasks alter column status drop default;
    alter table public.tasks alter column status type public.task_status
      using coalesce(nullif(status::text,''),'todo')::public.task_status;
    alter table public.tasks alter column status set default 'todo'::public.task_status;
  end if;

  if exists (
    select 1 from pg_type t join pg_namespace n on n.oid=t.typnamespace
    where n.nspname='public' and t.typname='project_priority'
  ) then
    execute 'alter type public.project_priority add value if not exists ''urgent''';
  end if;
end $$;

-- Technical configuration -----------------------------------------------------
alter table public.projects add column if not exists systems text[] not null default '{}'::text[];
alter table public.projects add column if not exists project_type text;
alter table public.projects add column if not exists baseline_date date;
alter table public.projects add column if not exists risk_profile text not null default 'standard';

create table if not exists public.project_system_catalog (
  id bigserial primary key,
  system_key text not null unique,
  specialty text not null,
  name text not null,
  group_name text,
  is_fire boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.project_members (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  project_role text not null default 'member',
  can_edit boolean not null default true,
  can_manage_budget boolean not null default false,
  can_approve boolean not null default false,
  can_manage_quality boolean not null default false,
  can_manage_subcontractors boolean not null default false,
  created_at timestamptz not null default now(),
  unique(project_id,user_id)
);

create or replace function public.has_project_permission(p_project_id uuid, p_permission text default 'view')
returns boolean language sql stable security definer set search_path=public as $$
  select exists(
    select 1
    from public.projects p
    join public.company_members cm on cm.company_id=p.company_id and cm.user_id=auth.uid() and cm.is_active=true
    left join public.project_members pm on pm.project_id=p.id and pm.user_id=auth.uid()
    where p.id=p_project_id
      and (
        cm.role in ('owner','admin')
        or p.created_by=auth.uid()
        or p.project_manager_id=auth.uid()
        or (p_permission='view' and pm.id is not null)
        or (p_permission='edit' and coalesce(pm.can_edit,false))
        or (p_permission='budget' and coalesce(pm.can_manage_budget,false))
        or (p_permission='approve' and coalesce(pm.can_approve,false))
        or (p_permission='quality' and coalesce(pm.can_manage_quality,false))
        or (p_permission='subcontractors' and coalesce(pm.can_manage_subcontractors,false))
      )
  );
$$;
grant execute on function public.has_project_permission(uuid,text) to authenticated;

-- Scheduling -----------------------------------------------------------------
create table if not exists public.task_dependencies (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  predecessor_task_id uuid not null references public.tasks(id) on delete cascade,
  relation_type text not null default 'FS' check (relation_type in ('FS','SS','FF','SF')),
  lag_days integer not null default 0,
  auto_generated boolean not null default false,
  created_at timestamptz not null default now(),
  unique(task_id,predecessor_task_id,relation_type)
);
create index if not exists task_dependencies_project_idx on public.task_dependencies(project_id,task_id);

create table if not exists public.project_baselines (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  baseline_date date not null default current_date,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists public.project_baseline_tasks (
  id uuid primary key default gen_random_uuid(),
  baseline_id uuid not null references public.project_baselines(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  start_date date,
  due_date date,
  progress numeric(5,2) not null default 0,
  unique(baseline_id,task_id)
);

-- Risk management -------------------------------------------------------------
create table if not exists public.risk_templates (
  id bigserial primary key,
  template_key text not null unique,
  specialty text,
  phase_pattern text,
  work_package_pattern text,
  task_class text,
  category text not null,
  title text not null,
  cause text,
  consequence text,
  preventive_action text,
  evidence_required text,
  probability integer not null default 2 check(probability between 1 and 5),
  impact integer not null default 3 check(impact between 1 and 5),
  is_active boolean not null default true
);
create table if not exists public.project_risks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete cascade,
  template_key text,
  category text not null default 'Tehnic',
  title text not null,
  cause text,
  consequence text,
  preventive_action text,
  contingency_action text,
  evidence_required text,
  owner_user_id uuid references auth.users(id) on delete set null,
  probability integer not null default 2 check(probability between 1 and 5),
  impact integer not null default 3 check(impact between 1 and 5),
  residual_probability integer check(residual_probability between 1 and 5),
  residual_impact integer check(residual_impact between 1 and 5),
  status text not null default 'open',
  due_date date,
  auto_generated boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists project_risks_task_template_uidx on public.project_risks(task_id,template_key) where task_id is not null and template_key is not null;
create index if not exists project_risks_project_idx on public.project_risks(project_id,status,probability,impact);

-- Quality management ----------------------------------------------------------
create table if not exists public.quality_plans (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  code text not null,
  title text not null,
  specialty text,
  work_package text,
  status text not null default 'draft',
  revision text not null default '0',
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique(company_id,project_id,code)
);
create table if not exists public.quality_inspections (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  task_id uuid references public.tasks(id) on delete set null,
  quality_plan_id uuid references public.quality_plans(id) on delete set null,
  code text not null,
  inspection_type text not null default 'IR',
  specialty text,
  work_package text,
  hold_point boolean not null default false,
  witness_point boolean not null default false,
  scheduled_date date,
  inspected_at timestamptz,
  inspector_user_id uuid references auth.users(id) on delete set null,
  result text not null default 'pending',
  observations text,
  evidence_required text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id,project_id,code)
);
create table if not exists public.quality_checklist_items (
  id uuid primary key default gen_random_uuid(),
  inspection_id uuid not null references public.quality_inspections(id) on delete cascade,
  item_order integer not null default 0,
  requirement text not null,
  acceptance_criteria text,
  result text not null default 'pending',
  observation text,
  checked_by uuid references auth.users(id) on delete set null,
  checked_at timestamptz
);
create table if not exists public.quality_ncrs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  inspection_id uuid references public.quality_inspections(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  code text not null,
  title text not null,
  description text not null,
  severity text not null default 'minor',
  root_cause text,
  corrective_action text,
  responsible_user_id uuid references auth.users(id) on delete set null,
  due_date date,
  status text not null default 'open',
  closed_at timestamptz,
  verified_by uuid references auth.users(id) on delete set null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique(company_id,project_id,code)
);

-- Subcontractors ---------------------------------------------------------------
create table if not exists public.subcontractors (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,
  cui text,
  registration_number text,
  contact_name text,
  email text,
  phone text,
  specialties text[] not null default '{}'::text[],
  status text not null default 'active',
  rating numeric(3,2),
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.subcontractor_contracts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  subcontractor_id uuid not null references public.subcontractors(id) on delete cascade,
  code text not null,
  scope text not null,
  contract_value numeric(16,2) not null default 0,
  currency text not null default 'RON',
  start_date date,
  end_date date,
  retention_percent numeric(6,2) not null default 0,
  status text not null default 'active',
  progress numeric(5,2) not null default 0,
  certified_value numeric(16,2) not null default 0,
  paid_value numeric(16,2) not null default 0,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id,project_id,code)
);
create table if not exists public.subcontractor_documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  subcontractor_id uuid not null references public.subcontractors(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  document_type text not null,
  title text not null,
  reference text,
  issued_at date,
  expires_at date,
  status text not null default 'valid',
  storage_path text,
  notes text,
  created_at timestamptz not null default now()
);
create table if not exists public.subcontractor_evaluations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  subcontractor_id uuid not null references public.subcontractors(id) on delete cascade,
  quality_score integer check(quality_score between 1 and 5),
  schedule_score integer check(schedule_score between 1 and 5),
  safety_score integer check(safety_score between 1 and 5),
  commercial_score integer check(commercial_score between 1 and 5),
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- RFI / submittals / approvals -------------------------------------------------
create table if not exists public.rfis (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  code text not null,
  subject text not null,
  question text not null,
  discipline text,
  raised_by uuid references auth.users(id),
  assigned_to uuid references auth.users(id) on delete set null,
  due_date date,
  status text not null default 'open',
  answer text,
  answered_at timestamptz,
  cost_impact numeric(16,2),
  time_impact_days integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id,project_id,code)
);
create table if not exists public.submittals (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  code text not null,
  title text not null,
  submittal_type text not null default 'material',
  specialty text,
  work_package text,
  revision text not null default '0',
  status text not null default 'draft',
  submitted_at timestamptz,
  required_by date,
  reviewer_user_id uuid references auth.users(id) on delete set null,
  response text,
  responded_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id,project_id,code,revision)
);
create table if not exists public.approval_actions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  entity_type text not null,
  entity_id uuid not null,
  action text not null,
  comment text,
  actor_user_id uuid references auth.users(id) on delete set null,
  acted_at timestamptz not null default now()
);

-- Change management / cost control --------------------------------------------
create table if not exists public.change_orders (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  code text not null,
  title text not null,
  description text,
  origin text not null default 'client',
  status text not null default 'draft',
  requested_at date not null default current_date,
  approved_at date,
  cost_impact numeric(16,2) not null default 0,
  price_impact numeric(16,2) not null default 0,
  time_impact_days integer not null default 0,
  currency text not null default 'RON',
  created_by uuid references auth.users(id),
  approved_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id,project_id,code)
);
create table if not exists public.change_order_items (
  id uuid primary key default gen_random_uuid(),
  change_order_id uuid not null references public.change_orders(id) on delete cascade,
  description text not null,
  quantity numeric(14,3) not null default 1,
  unit text not null default 'buc',
  unit_cost numeric(16,2) not null default 0,
  unit_price numeric(16,2) not null default 0
);
create table if not exists public.cost_codes (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  code text not null,
  name text not null,
  specialty text,
  parent_id uuid references public.cost_codes(id) on delete set null,
  is_active boolean not null default true,
  unique(company_id,code)
);
create table if not exists public.project_budgets (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  cost_code_id uuid references public.cost_codes(id) on delete set null,
  category text not null,
  description text,
  budget_amount numeric(16,2) not null default 0,
  committed_amount numeric(16,2) not null default 0,
  actual_amount numeric(16,2) not null default 0,
  forecast_remaining numeric(16,2) not null default 0,
  forecast_override numeric(16,2),
  currency text not null default 'RON',
  updated_at timestamptz not null default now()
);
alter table public.project_budgets add column if not exists forecast_override numeric(16,2);
create table if not exists public.cost_transactions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  cost_code_id uuid references public.cost_codes(id) on delete set null,
  transaction_type text not null,
  reference_type text,
  reference_id uuid,
  description text,
  amount numeric(16,2) not null,
  currency text not null default 'RON',
  transaction_date date not null default current_date,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create unique index if not exists cost_transactions_source_uidx on public.cost_transactions(company_id,reference_type,reference_id,transaction_type) where reference_id is not null and reference_type is not null;
create index if not exists cost_transactions_project_idx on public.cost_transactions(project_id,transaction_date,transaction_type);

-- Document control -------------------------------------------------------------
alter table public.documents add column if not exists revision text not null default '0';
alter table public.documents add column if not exists document_status text not null default 'draft';
alter table public.documents add column if not exists discipline text;
alter table public.documents add column if not exists current_version integer not null default 1;
alter table public.documents add column if not exists approved_by uuid references auth.users(id) on delete set null;
alter table public.documents add column if not exists approved_at timestamptz;
create table if not exists public.document_versions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  version_no integer not null,
  revision text not null,
  storage_path text,
  file_name text,
  file_size bigint,
  change_note text,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique(document_id,version_no)
);
create table if not exists public.transmittals (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  code text not null,
  subject text not null,
  recipient text not null,
  purpose text not null default 'information',
  sent_at timestamptz,
  status text not null default 'draft',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  unique(company_id,project_id,code)
);
create table if not exists public.transmittal_documents (
  transmittal_id uuid not null references public.transmittals(id) on delete cascade,
  document_id uuid not null references public.documents(id) on delete cascade,
  primary key(transmittal_id,document_id)
);

-- Client / external portal -----------------------------------------------------
create table if not exists public.portal_access_tokens (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  label text not null,
  token_hash text not null unique,
  access_level text not null default 'client',
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- Audit / operational observability -------------------------------------------
create table if not exists public.audit_logs (
  id bigserial primary key,
  company_id uuid references public.companies(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  action text not null,
  table_name text not null,
  record_id text,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_company_created_idx on public.audit_logs(company_id,created_at desc);
create table if not exists public.app_events (
  id bigserial primary key,
  company_id uuid references public.companies(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  level text not null default 'info',
  event_type text not null,
  message text,
  route text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists app_events_level_created_idx on public.app_events(level,created_at desc);

-- GDPR operational requests ---------------------------------------------------
create table if not exists public.support_access_grants (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  granted_by uuid not null references auth.users(id) on delete cascade,
  reason text,
  granted_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists support_access_grants_company_idx on public.support_access_grants(company_id,expires_at desc);

create table if not exists public.data_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  request_type text not null check(request_type in ('export','delete_account','delete_company','rectification')),
  status text not null default 'open',
  notes text,
  requested_at timestamptz not null default now(),
  completed_at timestamptz
);

-- Common indexes ---------------------------------------------------------------
create index if not exists quality_inspections_project_idx on public.quality_inspections(project_id,result,scheduled_date);
create index if not exists quality_ncrs_project_idx on public.quality_ncrs(project_id,status,due_date);
create index if not exists subcontractor_contracts_project_idx on public.subcontractor_contracts(project_id,status);
create index if not exists rfis_project_idx on public.rfis(project_id,status,due_date);
create index if not exists submittals_project_idx on public.submittals(project_id,status,required_by);
create index if not exists change_orders_project_idx on public.change_orders(project_id,status);
create index if not exists project_budgets_project_idx on public.project_budgets(project_id);
create index if not exists cost_transactions_project_idx on public.cost_transactions(project_id,transaction_date desc);
