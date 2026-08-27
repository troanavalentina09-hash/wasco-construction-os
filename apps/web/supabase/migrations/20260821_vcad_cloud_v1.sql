-- WASCO + V-CAD Cloud V1
-- Cloud-native CAD intake, analysis queue, BOM/review persistence and catalog mapping.
-- Reuses the existing private `project-files` bucket; no AutoCAD installation is required on clients.

create table if not exists public.cad_drawings (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  source_kind text not null default 'drawing' check (source_kind in ('drawing','bundle')),
  source_format text not null check (source_format in ('dwg','dxf','zip')),
  main_entry text,
  file_size bigint,
  revision text not null default '0',
  status text not null default 'uploaded' check (status in ('uploaded','queued','processing','ready','failed','archived')),
  sha256 text,
  metadata jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id, storage_path)
);
create index if not exists cad_drawings_project_idx on public.cad_drawings(project_id, created_at desc);
create index if not exists cad_drawings_status_idx on public.cad_drawings(company_id, status, created_at desc);

create table if not exists public.cad_analysis_jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  drawing_id uuid not null references public.cad_drawings(id) on delete cascade,
  status text not null default 'queued' check (status in ('queued','processing','completed','failed','cancelled')),
  engine text not null default 'libredwg-cloud',
  engine_version text,
  vcad_version text not null default '2.3.8.5',
  attempt integer not null default 0,
  max_attempts integer not null default 3,
  claimed_by text,
  claimed_at timestamptz,
  heartbeat_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  error_message text,
  options jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cad_analysis_jobs_queue_idx on public.cad_analysis_jobs(status, created_at) where status='queued';
create index if not exists cad_analysis_jobs_project_idx on public.cad_analysis_jobs(project_id, created_at desc);
create unique index if not exists cad_analysis_jobs_one_active_idx on public.cad_analysis_jobs(drawing_id) where status in ('queued','processing');

create table if not exists public.cad_analysis_results (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  drawing_id uuid not null references public.cad_drawings(id) on delete cascade,
  job_id uuid not null unique references public.cad_analysis_jobs(id) on delete cascade,
  engine text not null,
  parser_version text,
  vcad_version text not null,
  summary jsonb not null default '{}'::jsonb,
  title_block jsonb not null default '{}'::jsonb,
  warnings jsonb not null default '[]'::jsonb,
  exact_trace_summary jsonb,
  normalized_storage_path text,
  analysis_storage_path text,
  preview_storage_path text,
  bom_count integer not null default 0,
  review_count integer not null default 0,
  unresolved_count integer not null default 0,
  generated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists cad_analysis_results_project_idx on public.cad_analysis_results(project_id, created_at desc);
create index if not exists cad_analysis_results_drawing_idx on public.cad_analysis_results(drawing_id, created_at desc);

create table if not exists public.cad_bom_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  drawing_id uuid not null references public.cad_drawings(id) on delete cascade,
  result_id uuid not null references public.cad_analysis_results(id) on delete cascade,
  external_id text not null,
  discipline text,
  category text not null,
  code text not null,
  description text not null,
  parameters_text text,
  quantity numeric(18,4) not null default 0,
  unit text not null,
  confidence numeric(8,5),
  resolution_status text,
  source_ids jsonb not null default '[]'::jsonb,
  review_item_ids jsonb not null default '[]'::jsonb,
  decision text not null default 'pending' check (decision in ('pending','approved','rejected','modified')),
  wasco_material_id uuid references public.materials(id) on delete set null,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(result_id, external_id)
);
create index if not exists cad_bom_items_project_idx on public.cad_bom_items(project_id, decision, discipline, category);
create index if not exists cad_bom_items_code_idx on public.cad_bom_items(company_id, code);

create table if not exists public.cad_review_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  drawing_id uuid not null references public.cad_drawings(id) on delete cascade,
  result_id uuid not null references public.cad_analysis_results(id) on delete cascade,
  external_id text not null,
  category text not null,
  discipline text,
  source_id text,
  code text,
  label text not null,
  system_id text,
  x numeric,
  y numeric,
  confidence numeric(8,5),
  resolution_status text,
  default_decision text,
  parameters jsonb not null default '{}'::jsonb,
  evidence jsonb not null default '[]'::jsonb,
  source_ids jsonb not null default '[]'::jsonb,
  decision text not null default 'pending' check (decision in ('pending','approved','rejected','modified')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(result_id, external_id)
);
create index if not exists cad_review_items_project_idx on public.cad_review_items(project_id, decision, created_at desc);

create table if not exists public.cad_unresolved_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  drawing_id uuid not null references public.cad_drawings(id) on delete cascade,
  result_id uuid not null references public.cad_analysis_results(id) on delete cascade,
  external_id text not null,
  category text not null,
  discipline text,
  system_id text,
  description text not null,
  source_ids jsonb not null default '[]'::jsonb,
  status text not null default 'open' check (status in ('open','resolved','ignored')),
  resolved_by uuid references auth.users(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique(result_id, external_id)
);
create index if not exists cad_unresolved_items_project_idx on public.cad_unresolved_items(project_id, status, created_at desc);

create table if not exists public.cad_catalog_mappings (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  vcad_code text not null,
  vcad_discipline text,
  material_id uuid references public.materials(id) on delete cascade,
  default_loss_percent numeric(6,3) not null default 0,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id, vcad_code, vcad_discipline)
);
create index if not exists cad_catalog_mappings_material_idx on public.cad_catalog_mappings(company_id, material_id);

-- Tenant isolation. The helper already exists in WASCO and checks the active company membership.
do $$
declare t text;
begin
  foreach t in array array[
    'cad_drawings','cad_analysis_jobs','cad_analysis_results','cad_bom_items',
    'cad_review_items','cad_unresolved_items','cad_catalog_mappings'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists tenant_select on public.%I', t);
    execute format('drop policy if exists tenant_insert on public.%I', t);
    execute format('drop policy if exists tenant_update on public.%I', t);
    execute format('drop policy if exists tenant_delete on public.%I', t);
    execute format('create policy tenant_select on public.%I for select to authenticated using (public.is_company_member(company_id))', t);
    execute format('create policy tenant_insert on public.%I for insert to authenticated with check (public.is_company_member(company_id))', t);
    execute format('create policy tenant_update on public.%I for update to authenticated using (public.is_company_member(company_id)) with check (public.is_company_member(company_id))', t);
    execute format('create policy tenant_delete on public.%I for delete to authenticated using (public.is_company_member(company_id))', t);
  end loop;
end $$;

-- Supabase 2026 Data API hardening: grants are explicit and RLS remains authoritative.
grant select, insert, update, delete on public.cad_drawings to authenticated;
grant select, insert, update, delete on public.cad_analysis_jobs to authenticated;
grant select, insert, update, delete on public.cad_analysis_results to authenticated;
grant select, insert, update, delete on public.cad_bom_items to authenticated;
grant select, insert, update, delete on public.cad_review_items to authenticated;
grant select, insert, update, delete on public.cad_unresolved_items to authenticated;
grant select, insert, update, delete on public.cad_catalog_mappings to authenticated;
