-- WASCO ERP — catalog extins de taskuri pentru proiecte de construcții și instalații
-- Catalog version: 2026.08.16-comprehensive
-- Safe to re-run. Existing manual/started tasks are preserved.

-- Foundation: this migration can be applied directly over the billing-ready WASCO schema.
alter table public.projects add column if not exists specialties text[] not null default '{}'::text[];

update public.projects
set specialties = case
  when category = 'Multidisciplinar' then array['HVAC','Sanitare','Termice','Electrice','PSI']::text[]
  when category is not null and category <> '' then array[category]::text[]
  else specialties
end
where coalesce(cardinality(specialties),0) = 0
  and category is not null;

alter table public.tasks add column if not exists team_id uuid references public.teams(id) on delete set null;
alter table public.tasks add column if not exists assignee_name text;
alter table public.tasks add column if not exists status text not null default 'todo';
alter table public.tasks add column if not exists priority text not null default 'medium';
alter table public.tasks add column if not exists start_date date;
alter table public.tasks add column if not exists due_date date;
alter table public.tasks add column if not exists progress numeric(5,2) not null default 0;
alter table public.tasks add column if not exists created_by uuid references auth.users(id);
alter table public.tasks add column if not exists specialty text;
alter table public.tasks add column if not exists phase text;
alter table public.tasks add column if not exists sort_order integer not null default 1000;
alter table public.tasks add column if not exists auto_generated boolean not null default false;
alter table public.tasks add column if not exists template_key text;

create unique index if not exists tasks_project_template_uidx on public.tasks(project_id, template_key);
create index if not exists tasks_project_specialty_idx on public.tasks(project_id, specialty, sort_order);

create table if not exists public.project_task_templates (
  id bigserial primary key,
  template_key text not null unique,
  specialty text not null,
  phase text not null,
  title text not null,
  description text,
  sort_order integer not null,
  start_percent numeric(5,2) not null default 0 check (start_percent between 0 and 100),
  due_percent numeric(5,2) not null default 100 check (due_percent between 0 and 100),
  priority text not null default 'medium',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.project_task_templates add column if not exists work_package text;
alter table public.project_task_templates add column if not exists task_class text not null default 'core';
alter table public.project_task_templates add column if not exists applicability text;
alter table public.project_task_templates add column if not exists source_ref text;
alter table public.project_task_templates add column if not exists predecessor_template_key text;
alter table public.project_task_templates add column if not exists catalog_version text;

alter table public.tasks add column if not exists work_package text;
alter table public.tasks add column if not exists task_class text not null default 'core';
alter table public.tasks add column if not exists applicability text;
alter table public.tasks add column if not exists source_ref text;
alter table public.tasks add column if not exists predecessor_template_key text;
alter table public.tasks add column if not exists catalog_version text;

create index if not exists tasks_project_class_idx on public.tasks(project_id, task_class, status);
create index if not exists tasks_project_work_package_idx on public.tasks(project_id, work_package);
create index if not exists templates_specialty_package_idx on public.project_task_templates(specialty, work_package, sort_order);

-- Retire older generated catalog rows. History is preserved on tasks already started/assigned.
update public.project_task_templates
set is_active = false, updated_at = now()
where is_active = true;


-- NEXT: run 02-templates-01.sql
