-- WASCO Mobile / Field Operations
-- Safe, additive migration. Run once after the comprehensive task catalog migration.

alter table public.tasks add column if not exists assignee_user_id uuid references auth.users(id) on delete set null;
create index if not exists tasks_assignee_due_idx on public.tasks(company_id, assignee_user_id, due_date, status);

alter table public.site_reports add column if not exists submitted_from text not null default 'web';
alter table public.site_reports add column if not exists signature_name text;
alter table public.site_reports add column if not exists signature_storage_path text;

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
create index if not exists field_photos_project_idx on public.field_photos(project_id, taken_at desc);
create index if not exists field_photos_task_idx on public.field_photos(task_id, taken_at desc);

create table if not exists public.task_activity (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  action text not null default 'note',
  note text,
  from_status text,
  to_status text,
  created_at timestamptz not null default now()
);
create index if not exists task_activity_task_idx on public.task_activity(task_id, created_at desc);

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
  unique(company_id, qr_code)
);
create index if not exists project_assets_project_idx on public.project_assets(project_id, status);

create table if not exists public.attendance_entries (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('check_in','check_out')),
  occurred_at timestamptz not null default now(),
  latitude numeric(10,7),
  longitude numeric(10,7),
  notes text,
  created_at timestamptz not null default now()
);
create index if not exists attendance_user_idx on public.attendance_entries(company_id, user_id, occurred_at desc);
create index if not exists attendance_project_idx on public.attendance_entries(project_id, occurred_at desc);

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  token text not null,
  platform text,
  device_name text,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, token)
);
create index if not exists push_tokens_company_user_idx on public.push_tokens(company_id, user_id, enabled);
-- A physical device token may belong to only one signed-in WASCO account at a time.
delete from public.push_tokens a
using public.push_tokens b
where a.token = b.token and a.id <> b.id and a.created_at < b.created_at;
create unique index if not exists push_tokens_token_uidx on public.push_tokens(token);

alter table public.field_photos enable row level security;
alter table public.task_activity enable row level security;
alter table public.project_assets enable row level security;
alter table public.attendance_entries enable row level security;
alter table public.push_tokens enable row level security;

do $$
declare t text;
begin
  foreach t in array array['field_photos','task_activity','project_assets','attendance_entries']
  loop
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

-- Push tokens are private to their owner. Notification delivery retrieves them only
-- through the checked SECURITY DEFINER function below.
drop policy if exists tenant_select on public.push_tokens;
drop policy if exists tenant_insert on public.push_tokens;
drop policy if exists tenant_update on public.push_tokens;
drop policy if exists tenant_delete on public.push_tokens;
drop policy if exists push_tokens_own_select on public.push_tokens;
drop policy if exists push_tokens_own_insert on public.push_tokens;
drop policy if exists push_tokens_own_update on public.push_tokens;
drop policy if exists push_tokens_own_delete on public.push_tokens;
create policy push_tokens_own_select on public.push_tokens for select to authenticated
using (user_id = auth.uid() and public.is_company_member(company_id));
create policy push_tokens_own_insert on public.push_tokens for insert to authenticated
with check (user_id = auth.uid() and public.is_company_member(company_id));
create policy push_tokens_own_update on public.push_tokens for update to authenticated
using (user_id = auth.uid() and public.is_company_member(company_id))
with check (user_id = auth.uid() and public.is_company_member(company_id));
create policy push_tokens_own_delete on public.push_tokens for delete to authenticated
using (user_id = auth.uid() and public.is_company_member(company_id));

insert into storage.buckets (id, name, public)
values ('wasco-field-media', 'wasco-field-media', false)
on conflict (id) do update set public = false;

drop policy if exists field_media_select on storage.objects;
create policy field_media_select on storage.objects for select to authenticated
using (bucket_id = 'wasco-field-media' and public.is_company_member(nullif((storage.foldername(name))[1], '')::uuid));

drop policy if exists field_media_insert on storage.objects;
create policy field_media_insert on storage.objects for insert to authenticated
with check (bucket_id = 'wasco-field-media' and public.is_company_member(nullif((storage.foldername(name))[1], '')::uuid));

drop policy if exists field_media_update on storage.objects;
create policy field_media_update on storage.objects for update to authenticated
using (bucket_id = 'wasco-field-media' and public.is_company_member(nullif((storage.foldername(name))[1], '')::uuid))
with check (bucket_id = 'wasco-field-media' and public.is_company_member(nullif((storage.foldername(name))[1], '')::uuid));

drop policy if exists field_media_delete on storage.objects;
create policy field_media_delete on storage.objects for delete to authenticated
using (bucket_id = 'wasco-field-media' and public.is_company_member(nullif((storage.foldername(name))[1], '')::uuid));

grant select, insert, update, delete on public.field_photos, public.task_activity, public.project_assets, public.attendance_entries, public.push_tokens to authenticated;

-- Push token lifecycle. SECURITY DEFINER lets a device token be safely reassigned
-- to the currently authenticated account after a sign-out/sign-in on the same phone.
create or replace function public.claim_push_token(
  p_company_id uuid,
  p_token text,
  p_platform text default null,
  p_device_name text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then raise exception 'Authentication required'; end if;
  if not public.is_company_member(p_company_id) then raise exception 'Access denied'; end if;
  if nullif(trim(p_token), '') is null then raise exception 'Token required'; end if;

  delete from public.push_tokens where token = p_token;
  insert into public.push_tokens (company_id, user_id, token, platform, device_name, enabled, updated_at)
  values (p_company_id, v_user_id, p_token, p_platform, p_device_name, true, now());
end;
$$;

grant execute on function public.claim_push_token(uuid, text, text, text) to authenticated;

create or replace function public.release_push_token(p_token text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then return; end if;
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
end;
$$;

grant execute on function public.release_push_token(text) to authenticated;

create or replace function public.get_task_push_tokens(p_task_id uuid)
returns table(token text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_id uuid;
  v_assignee_user_id uuid;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;

  select t.company_id, t.assignee_user_id
  into v_company_id, v_assignee_user_id
  from public.tasks t
  where t.id = p_task_id;

  if v_company_id is null then raise exception 'Task not found'; end if;
  if not public.is_company_member(v_company_id) then raise exception 'Access denied'; end if;
  if v_assignee_user_id is null then return; end if;
  if not exists (
    select 1 from public.company_members cm
    where cm.company_id = v_company_id and cm.user_id = v_assignee_user_id and cm.is_active = true
  ) then return; end if;

  return query
    select pt.token
    from public.push_tokens pt
    where pt.company_id = v_company_id
      and pt.user_id = v_assignee_user_id
      and pt.enabled = true
    order by pt.updated_at desc
    limit 100;
end;
$$;

grant execute on function public.get_task_push_tokens(uuid) to authenticated;
