create table if not exists public.cad_learning_examples (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  drawing_id uuid references public.cad_drawings(id) on delete set null,
  review_item_id uuid references public.cad_review_items(id) on delete set null,
  fingerprint_key text not null,
  feature_signature jsonb not null default '{}'::jsonb,
  source_code text not null,
  source_label text not null,
  target_code text not null,
  target_label text not null,
  target_discipline text not null default '',
  target_category text not null default '',
  decision text not null check (decision in ('approved','rejected','modified')),
  positive boolean not null default false,
  model_confidence numeric(7,5),
  origin text not null default 'human-review',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists cad_learning_examples_company_idx on public.cad_learning_examples(company_id, created_at desc);
create index if not exists cad_learning_examples_fingerprint_idx on public.cad_learning_examples(company_id, fingerprint_key, created_at desc);

create table if not exists public.cad_learning_patterns (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  fingerprint_key text not null,
  target_code text not null,
  target_label text not null,
  target_discipline text not null default '',
  target_category text not null default '',
  feature_signature jsonb not null default '{}'::jsonb,
  positive_confirmations integer not null default 0 check (positive_confirmations >= 0),
  negative_confirmations integer not null default 0 check (negative_confirmations >= 0),
  confidence numeric(7,5) not null default 0 check (confidence >= 0 and confidence <= 1),
  status text not null default 'learning' check (status in ('learning','trusted','blocked')),
  last_confirmed_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id, fingerprint_key, target_code, target_discipline)
);
create index if not exists cad_learning_patterns_company_idx on public.cad_learning_patterns(company_id, status, confidence desc, updated_at desc);
create index if not exists cad_learning_patterns_fingerprint_idx on public.cad_learning_patterns(company_id, fingerprint_key);

create table if not exists public.cad_learning_ai_suggestions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  review_item_id uuid not null references public.cad_review_items(id) on delete cascade,
  model text not null,
  suggestion jsonb not null,
  deterministic_context jsonb not null default '{}'::jsonb,
  accepted boolean,
  accepted_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists cad_learning_ai_suggestions_item_idx on public.cad_learning_ai_suggestions(company_id, review_item_id, created_at desc);

alter table public.cad_learning_examples enable row level security;
alter table public.cad_learning_patterns enable row level security;
alter table public.cad_learning_ai_suggestions enable row level security;

do $$
declare t text;
begin
  foreach t in array array['cad_learning_examples','cad_learning_patterns','cad_learning_ai_suggestions'] loop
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

grant select, insert, update, delete on public.cad_learning_examples to authenticated;
grant select, insert, update, delete on public.cad_learning_patterns to authenticated;
grant select, insert, update, delete on public.cad_learning_ai_suggestions to authenticated;
