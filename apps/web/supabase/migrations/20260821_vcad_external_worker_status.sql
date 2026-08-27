create table if not exists public.cad_workers (
  id text primary key,
  worker_kind text not null default 'external',
  status text not null default 'idle',
  vcad_version text,
  current_job_id uuid references public.cad_analysis_jobs(id) on delete set null,
  last_seen_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.cad_workers enable row level security;
drop policy if exists cad_workers_select_authenticated on public.cad_workers;
create policy cad_workers_select_authenticated on public.cad_workers for select to authenticated using (true);
grant select on public.cad_workers to authenticated;
create index if not exists cad_workers_last_seen_idx on public.cad_workers(last_seen_at desc);
