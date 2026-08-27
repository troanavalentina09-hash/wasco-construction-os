-- WASCO ERP - schema completă (fără V-CAD Engine)
-- Poate fi rulată în Supabase SQL Editor. Este concepută să fie reluabilă.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Core -----------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text,
  last_name text,
  phone text,
  job_title text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles add column if not exists first_name text;
alter table public.profiles add column if not exists last_name text;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists job_title text;
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  legal_name text,
  cui text,
  registration_number text,
  email text,
  phone text,
  address text,
  city text,
  county text,
  country text not null default 'România',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.companies add column if not exists legal_name text;
alter table public.companies add column if not exists cui text;
alter table public.companies add column if not exists registration_number text;
alter table public.companies add column if not exists email text;
alter table public.companies add column if not exists phone text;
alter table public.companies add column if not exists address text;
alter table public.companies add column if not exists city text;
alter table public.companies add column if not exists county text;
alter table public.companies add column if not exists country text not null default 'România';
alter table public.companies add column if not exists created_at timestamptz not null default now();
alter table public.companies add column if not exists updated_at timestamptz not null default now();

create table if not exists public.company_members (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique(company_id, user_id)
);
alter table public.company_members add column if not exists role text not null default 'member';
alter table public.company_members add column if not exists is_active boolean not null default true;
alter table public.company_members add column if not exists created_at timestamptz not null default now();
create index if not exists company_members_user_idx on public.company_members(user_id, is_active);

create or replace function public.is_company_member(requested_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.company_members cm
    where cm.company_id = requested_company_id
      and cm.user_id = auth.uid()
      and cm.is_active = true
  );
$$;

create or replace function public.is_company_admin(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.company_members cm
    where cm.company_id = p_company_id
      and cm.user_id = auth.uid()
      and cm.is_active = true
      and cm.role in ('owner','admin')
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles(id, first_name, last_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'first_name',''),
    coalesce(new.raw_user_meta_data->>'last_name',''),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

update public.profiles p
set email = u.email
from auth.users u
where p.id = u.id and p.email is distinct from u.email;

create or replace function public.create_company_for_current_user(company_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_company_id uuid;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if length(trim(company_name)) < 2 then raise exception 'Company name is too short'; end if;

  insert into public.profiles(id)
  values (auth.uid())
  on conflict (id) do nothing;

  update public.company_members set is_active = false where user_id = auth.uid();

  insert into public.companies(name)
  values (trim(company_name))
  returning id into new_company_id;

  insert into public.company_members(company_id, user_id, role, is_active)
  values (new_company_id, auth.uid(), 'owner', true)
  on conflict (company_id, user_id)
  do update set role = 'owner', is_active = true;

  return new_company_id;
end;
$$;
grant execute on function public.create_company_for_current_user(text) to authenticated;

create table if not exists public.company_invitations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  email text not null,
  role text not null default 'member' check (role in ('member','admin')),
  token uuid not null default gen_random_uuid() unique,
  expires_at timestamptz not null default (now() + interval '7 days'),
  accepted_at timestamptz,
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists company_invitations_company_idx on public.company_invitations(company_id, accepted_at, expires_at);
create index if not exists company_invitations_email_idx on public.company_invitations(lower(email));

create or replace function public.get_company_invitation(p_token uuid)
returns table (
  invitation_id uuid,
  invitation_email text,
  invitation_role text,
  invitation_expires_at timestamptz,
  invitation_accepted_at timestamptz,
  invitation_company_name text
)
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_email text;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  select email into v_email from auth.users where id = auth.uid();
  return query
    select ci.id, ci.email, ci.role, ci.expires_at, ci.accepted_at, c.name
    from public.company_invitations ci
    join public.companies c on c.id = ci.company_id
    where ci.token = p_token
      and lower(ci.email) = lower(coalesce(v_email,''));
end;
$$;
grant execute on function public.get_company_invitation(uuid) to authenticated;

create or replace function public.accept_company_invitation(p_token uuid)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_inv public.company_invitations%rowtype;
  v_email text;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  select email into v_email from auth.users where id = auth.uid();
  select * into v_inv from public.company_invitations where token = p_token for update;
  if v_inv.id is null then raise exception 'Invitation not found'; end if;
  if v_inv.accepted_at is not null then raise exception 'Invitation already accepted'; end if;
  if v_inv.expires_at <= now() then raise exception 'Invitation expired'; end if;
  if lower(coalesce(v_inv.email,'')) <> lower(coalesce(v_email,'')) then raise exception 'Invitation belongs to another email address'; end if;

  update public.company_members set is_active = false where user_id = auth.uid();
  insert into public.company_members(company_id, user_id, role, is_active)
  values (v_inv.company_id, auth.uid(), v_inv.role, true)
  on conflict (company_id, user_id)
  do update set role = excluded.role, is_active = true;
  update public.company_invitations set accepted_at = now() where id = v_inv.id;
  return v_inv.company_id;
end;
$$;
grant execute on function public.accept_company_invitation(uuid) to authenticated;

create or replace function public.manage_company_member(
  p_member_id uuid,
  p_role text default null,
  p_is_active boolean default null,
  p_delete boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_id uuid;
  v_target_role text;
begin
  select company_id, role into v_company_id, v_target_role
  from public.company_members where id = p_member_id for update;
  if v_company_id is null then raise exception 'Member not found'; end if;
  if not public.is_company_admin(v_company_id) then raise exception 'Access denied'; end if;
  if v_target_role = 'owner' then raise exception 'Owner role is protected'; end if;
  if p_role is not null and p_role not in ('member','admin') then raise exception 'Invalid role'; end if;
  if p_delete then
    delete from public.company_members where id = p_member_id;
  else
    update public.company_members
    set role = coalesce(p_role, role), is_active = coalesce(p_is_active, is_active)
    where id = p_member_id;
  end if;
end;
$$;
grant execute on function public.manage_company_member(uuid,text,boolean,boolean) to authenticated;

-- CRM & Projects --------------------------------------------------------------
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,
  legal_name text,
  cui text,
  registration_number text,
  contact_name text,
  email text,
  phone text,
  address text,
  city text,
  county text,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.clients add column if not exists legal_name text;
alter table public.clients add column if not exists cui text;
alter table public.clients add column if not exists registration_number text;
alter table public.clients add column if not exists contact_name text;
alter table public.clients add column if not exists email text;
alter table public.clients add column if not exists phone text;
alter table public.clients add column if not exists address text;
alter table public.clients add column if not exists city text;
alter table public.clients add column if not exists county text;
alter table public.clients add column if not exists notes text;
alter table public.clients add column if not exists created_by uuid references auth.users(id);
alter table public.clients add column if not exists created_at timestamptz not null default now();
alter table public.clients add column if not exists updated_at timestamptz not null default now();
create index if not exists clients_company_idx on public.clients(company_id);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  code text not null,
  name text not null,
  description text,
  status text not null default 'draft',
  priority text not null default 'medium',
  category text,
  project_manager_id uuid references auth.users(id) on delete set null,
  address text,
  city text,
  county text,
  country text not null default 'România',
  start_date date,
  deadline date,
  completion_date date,
  contract_value numeric(16,2) not null default 0,
  estimated_cost numeric(16,2) not null default 0,
  currency text not null default 'RON',
  progress numeric(5,2) not null default 0,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id, code)
);
alter table public.projects add column if not exists client_id uuid references public.clients(id) on delete set null;
alter table public.projects add column if not exists description text;
alter table public.projects add column if not exists status text not null default 'draft';
alter table public.projects add column if not exists priority text not null default 'medium';
alter table public.projects add column if not exists category text;
alter table public.projects add column if not exists project_manager_id uuid references auth.users(id) on delete set null;
alter table public.projects add column if not exists address text;
alter table public.projects add column if not exists city text;
alter table public.projects add column if not exists county text;
alter table public.projects add column if not exists country text not null default 'România';
alter table public.projects add column if not exists start_date date;
alter table public.projects add column if not exists deadline date;
alter table public.projects add column if not exists completion_date date;
alter table public.projects add column if not exists contract_value numeric(16,2) not null default 0;
alter table public.projects add column if not exists estimated_cost numeric(16,2) not null default 0;
alter table public.projects add column if not exists currency text not null default 'RON';
alter table public.projects add column if not exists progress numeric(5,2) not null default 0;
alter table public.projects add column if not exists created_by uuid references auth.users(id);
alter table public.projects add column if not exists created_at timestamptz not null default now();
alter table public.projects add column if not exists updated_at timestamptz not null default now();
alter table public.projects add column if not exists status text not null default 'draft';
create unique index if not exists projects_company_code_uidx on public.projects(company_id, code);
create index if not exists projects_company_status_idx on public.projects(company_id, status);

-- Offers / estimates ----------------------------------------------------------
create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  client_id uuid references public.clients(id) on delete set null,
  code text not null,
  title text not null,
  status text not null default 'draft',
  valid_until date,
  currency text not null default 'RON',
  vat_percent numeric(6,2) not null default 21,
  discount_percent numeric(6,2) not null default 0,
  subtotal numeric(16,2) not null default 0,
  total_cost numeric(16,2) not null default 0,
  total_value numeric(16,2) not null default 0,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id, code)
);
alter table public.offers add column if not exists status text not null default 'draft';
create index if not exists offers_company_idx on public.offers(company_id, status);

create table if not exists public.offer_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  offer_id uuid not null references public.offers(id) on delete cascade,
  sort_order integer not null default 1,
  category text,
  description text not null,
  unit text not null default 'buc',
  quantity numeric(16,3) not null default 1,
  unit_cost numeric(16,4) not null default 0,
  unit_price numeric(16,4) not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists offer_items_offer_idx on public.offer_items(offer_id, sort_order);

-- Materials & Procurement -----------------------------------------------------
create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  sku text not null,
  name text not null,
  category text,
  unit text not null default 'buc',
  stock_qty numeric(16,3) not null default 0,
  min_stock numeric(16,3) not null default 0,
  unit_cost numeric(16,4) not null default 0,
  sale_price numeric(16,4) not null default 0,
  supplier text,
  location text,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id, sku)
);
create index if not exists materials_company_idx on public.materials(company_id);

create table if not exists public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  code text not null,
  supplier text not null,
  status text not null default 'draft',
  order_date date,
  expected_date date,
  currency text not null default 'RON',
  total_value numeric(16,2) not null default 0,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id, code)
);
alter table public.purchase_orders add column if not exists status text not null default 'draft';
create index if not exists purchase_orders_company_idx on public.purchase_orders(company_id, status);

create table if not exists public.purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  purchase_order_id uuid not null references public.purchase_orders(id) on delete cascade,
  material_id uuid references public.materials(id) on delete set null,
  sort_order integer not null default 1,
  description text not null,
  unit text not null default 'buc',
  quantity numeric(16,3) not null default 1,
  unit_price numeric(16,4) not null default 0,
  received_qty numeric(16,3) not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists purchase_items_order_idx on public.purchase_order_items(purchase_order_id, sort_order);

create or replace function public.receive_purchase_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_company_id uuid;
  r record;
  delta numeric;
begin
  select company_id into v_company_id from public.purchase_orders where id = p_order_id for update;
  if v_company_id is null then raise exception 'Order not found'; end if;
  if not public.is_company_member(v_company_id) then raise exception 'Access denied'; end if;

  for r in
    select id, material_id, quantity, received_qty
    from public.purchase_order_items
    where purchase_order_id = p_order_id
    for update
  loop
    delta := greatest(0, coalesce(r.quantity,0) - coalesce(r.received_qty,0));
    if r.material_id is not null and delta > 0 then
      update public.materials
      set stock_qty = stock_qty + delta, updated_at = now()
      where id = r.material_id and company_id = v_company_id;
    end if;
    update public.purchase_order_items set received_qty = quantity where id = r.id;
  end loop;

  update public.purchase_orders set status = 'received', updated_at = now() where id = p_order_id;
end;
$$;
grant execute on function public.receive_purchase_order(uuid) to authenticated;

-- Teams / planning / execution -----------------------------------------------
create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null,
  specialty text,
  lead_name text,
  phone text,
  member_count integer not null default 1,
  status text not null default 'active',
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.teams add column if not exists status text not null default 'active';
create index if not exists teams_company_idx on public.teams(company_id, status);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  team_id uuid references public.teams(id) on delete set null,
  title text not null,
  description text,
  assignee_name text,
  status text not null default 'todo',
  priority text not null default 'medium',
  start_date date,
  due_date date,
  progress numeric(5,2) not null default 0,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.tasks add column if not exists status text not null default 'todo';
create index if not exists tasks_company_due_idx on public.tasks(company_id, due_date, status);
create index if not exists tasks_project_idx on public.tasks(project_id);

create table if not exists public.site_reports (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  report_date date not null default current_date,
  weather text,
  workers_count integer not null default 0,
  progress_percent numeric(5,2),
  summary text,
  works_performed text,
  blockers text,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists site_reports_project_date_idx on public.site_reports(project_id, report_date desc);

-- Documents ------------------------------------------------------------------
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  category text not null default 'Altele',
  title text not null,
  number text,
  doc_date date,
  status text not null default 'active',
  storage_path text,
  file_name text,
  file_size bigint,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists documents_company_project_idx on public.documents(company_id, project_id, created_at desc);

-- Backward compatible project_files table used by earlier WASCO builds.
create table if not exists public.project_files (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  file_name text,
  file_type text,
  file_size bigint,
  storage_path text not null,
  uploaded_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- Invoicing ------------------------------------------------------------------
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  client_id uuid not null references public.clients(id) on delete restrict,
  number text not null,
  issue_date date not null default current_date,
  due_date date,
  status text not null default 'draft',
  subtotal numeric(16,2) not null default 0,
  vat_rate numeric(6,2) not null default 21,
  total numeric(16,2) not null default 0,
  paid_amount numeric(16,2) not null default 0,
  currency text not null default 'RON',
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(company_id, number)
);
alter table public.invoices add column if not exists status text not null default 'draft';
create index if not exists invoices_company_due_idx on public.invoices(company_id, due_date, status);

create or replace function public.calculate_invoice_total()
returns trigger language plpgsql as $$
begin
  new.total := round(coalesce(new.subtotal,0) * (1 + coalesce(new.vat_rate,0) / 100.0), 2);
  if new.paid_amount > new.total then new.paid_amount := new.total; end if;
  return new;
end;
$$;
drop trigger if exists invoices_calculate_total on public.invoices;
create trigger invoices_calculate_total before insert or update of subtotal, vat_rate, paid_amount on public.invoices for each row execute procedure public.calculate_invoice_total();

-- updated_at triggers ---------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['profiles','companies','clients','projects','offers','materials','purchase_orders','teams','tasks','site_reports','documents','invoices']
  loop
    execute format('drop trigger if exists %I on public.%I', t || '_set_updated_at', t);
    execute format('create trigger %I before update on public.%I for each row execute procedure public.set_updated_at()', t || '_set_updated_at', t);
  end loop;
end $$;

-- RLS ------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.companies enable row level security;
alter table public.company_members enable row level security;
alter table public.company_invitations enable row level security;
alter table public.clients enable row level security;
alter table public.projects enable row level security;
alter table public.offers enable row level security;
alter table public.offer_items enable row level security;
alter table public.materials enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.purchase_order_items enable row level security;
alter table public.teams enable row level security;
alter table public.tasks enable row level security;
alter table public.site_reports enable row level security;
alter table public.documents enable row level security;
alter table public.project_files enable row level security;
alter table public.invoices enable row level security;

drop policy if exists profiles_own_select on public.profiles;
create policy profiles_own_select on public.profiles for select to authenticated using (id = auth.uid());
drop policy if exists profiles_company_peer_select on public.profiles;
create policy profiles_company_peer_select on public.profiles for select to authenticated
using (exists (select 1 from public.company_members cm where cm.user_id = profiles.id and public.is_company_member(cm.company_id)));
drop policy if exists profiles_own_update on public.profiles;
create policy profiles_own_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists companies_member_select on public.companies;
create policy companies_member_select on public.companies for select to authenticated using (public.is_company_member(id));
drop policy if exists companies_admin_update on public.companies;
create policy companies_admin_update on public.companies for update to authenticated using (public.is_company_admin(id)) with check (public.is_company_admin(id));

drop policy if exists company_members_member_select on public.company_members;
create policy company_members_member_select on public.company_members for select to authenticated using (public.is_company_member(company_id));
drop policy if exists company_members_admin_insert on public.company_members;
drop policy if exists company_members_admin_update on public.company_members;
drop policy if exists company_members_admin_delete on public.company_members;

drop policy if exists company_invitations_admin_select on public.company_invitations;
create policy company_invitations_admin_select on public.company_invitations for select to authenticated using (public.is_company_admin(company_id));
drop policy if exists company_invitations_admin_insert on public.company_invitations;
create policy company_invitations_admin_insert on public.company_invitations for insert to authenticated with check (public.is_company_admin(company_id) and invited_by = auth.uid());
drop policy if exists company_invitations_admin_update on public.company_invitations;
create policy company_invitations_admin_update on public.company_invitations for update to authenticated using (public.is_company_admin(company_id)) with check (public.is_company_admin(company_id));
drop policy if exists company_invitations_admin_delete on public.company_invitations;
create policy company_invitations_admin_delete on public.company_invitations for delete to authenticated using (public.is_company_admin(company_id));

-- Same tenant policy for all business tables.
do $$
declare t text;
begin
  foreach t in array array['clients','projects','offers','offer_items','materials','purchase_orders','purchase_order_items','teams','tasks','site_reports','documents','project_files','invoices']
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

-- Storage --------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do update set public = false;

insert into storage.buckets (id, name, public)
values ('project-files', 'project-files', false)
on conflict (id) do update set public = false;

drop policy if exists documents_storage_select on storage.objects;
create policy documents_storage_select on storage.objects for select to authenticated
using (bucket_id = 'documents' and public.is_company_member(nullif((storage.foldername(name))[1], '')::uuid));
drop policy if exists documents_storage_insert on storage.objects;
create policy documents_storage_insert on storage.objects for insert to authenticated
with check (bucket_id = 'documents' and public.is_company_member(nullif((storage.foldername(name))[1], '')::uuid));
drop policy if exists documents_storage_delete on storage.objects;
create policy documents_storage_delete on storage.objects for delete to authenticated
using (bucket_id = 'documents' and public.is_company_member(nullif((storage.foldername(name))[1], '')::uuid));

drop policy if exists project_files_storage_select on storage.objects;
create policy project_files_storage_select on storage.objects for select to authenticated
using (bucket_id = 'project-files' and public.is_company_member(nullif((storage.foldername(name))[1], '')::uuid));
drop policy if exists project_files_storage_insert on storage.objects;
create policy project_files_storage_insert on storage.objects for insert to authenticated
with check (bucket_id = 'project-files' and public.is_company_member(nullif((storage.foldername(name))[1], '')::uuid));
drop policy if exists project_files_storage_delete on storage.objects;
create policy project_files_storage_delete on storage.objects for delete to authenticated
using (bucket_id = 'project-files' and public.is_company_member(nullif((storage.foldername(name))[1], '')::uuid));

-- Grants ---------------------------------------------------------------------
grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, update on public.companies to authenticated;
grant select on public.company_members to authenticated;
grant select, insert, update, delete on public.company_invitations to authenticated;
grant select, insert, update, delete on public.clients, public.projects, public.offers, public.offer_items, public.materials, public.purchase_orders, public.purchase_order_items, public.teams, public.tasks, public.site_reports, public.documents, public.project_files, public.invoices to authenticated;

-- Billing integrations ---------------------------------------------------------
-- Added by WASCO billing connector layer. Safe to re-run.
create table if not exists public.billing_integrations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null unique references public.companies(id) on delete cascade,
  provider text not null default 'manual' check (provider in ('manual','smartbill','oblio','fgo')),
  is_enabled boolean not null default false,
  environment text not null default 'production' check (environment in ('test','production')),
  company_vat_code text,
  series_name text,
  provider_settings jsonb not null default '{}'::jsonb,
  credentials_ciphertext text,
  credentials_updated_at timestamptz,
  last_test_at timestamptz,
  last_test_success boolean,
  last_test_message text,
  last_sync_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.billing_integrations enable row level security;
-- Deliberately no direct SELECT policy: credentials_ciphertext is never exposed by PostgREST.
-- Access is through the safe/security-definer functions below.

create or replace function public.get_billing_integration_safe(p_company_id uuid)
returns table (
  id uuid,
  provider text,
  is_enabled boolean,
  environment text,
  company_vat_code text,
  series_name text,
  provider_settings jsonb,
  has_credentials boolean,
  last_test_at timestamptz,
  last_test_success boolean,
  last_test_message text,
  last_sync_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_company_member(p_company_id) then
    raise exception 'Not authorized';
  end if;
  return query
  select bi.id, bi.provider, bi.is_enabled, bi.environment, bi.company_vat_code, bi.series_name,
         bi.provider_settings, (bi.credentials_ciphertext is not null and length(bi.credentials_ciphertext) > 0),
         bi.last_test_at, bi.last_test_success, bi.last_test_message, bi.last_sync_at
  from public.billing_integrations bi
  where bi.company_id = p_company_id;
end;
$$;

grant execute on function public.get_billing_integration_safe(uuid) to authenticated;

create or replace function public.get_billing_integration_ciphertext(p_company_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare v_ciphertext text;
begin
  if not public.is_company_member(p_company_id) then
    raise exception 'Not authorized';
  end if;
  select credentials_ciphertext into v_ciphertext
  from public.billing_integrations where company_id = p_company_id;
  return v_ciphertext;
end;
$$;
grant execute on function public.get_billing_integration_ciphertext(uuid) to authenticated;

create or replace function public.upsert_billing_integration(
  p_company_id uuid,
  p_provider text,
  p_is_enabled boolean,
  p_environment text,
  p_company_vat_code text,
  p_series_name text,
  p_provider_settings jsonb,
  p_credentials_ciphertext text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare v_id uuid;
begin
  if not public.is_company_admin(p_company_id) then
    raise exception 'Only company owners/admins can configure billing integrations';
  end if;
  if p_provider not in ('manual','smartbill','oblio','fgo') then raise exception 'Invalid provider'; end if;
  if p_environment not in ('test','production') then raise exception 'Invalid environment'; end if;

  insert into public.billing_integrations(
    company_id, provider, is_enabled, environment, company_vat_code, series_name,
    provider_settings, credentials_ciphertext, credentials_updated_at, created_by
  ) values (
    p_company_id, p_provider, p_is_enabled, p_environment, nullif(trim(p_company_vat_code),''), nullif(trim(p_series_name),''),
    coalesce(p_provider_settings,'{}'::jsonb), p_credentials_ciphertext,
    case when p_credentials_ciphertext is null then null else now() end, auth.uid()
  )
  on conflict (company_id) do update set
    provider = excluded.provider,
    is_enabled = excluded.is_enabled,
    environment = excluded.environment,
    company_vat_code = excluded.company_vat_code,
    series_name = excluded.series_name,
    provider_settings = excluded.provider_settings,
    credentials_ciphertext = case when p_credentials_ciphertext is null then public.billing_integrations.credentials_ciphertext else p_credentials_ciphertext end,
    credentials_updated_at = case when p_credentials_ciphertext is null then public.billing_integrations.credentials_updated_at else now() end,
    updated_at = now()
  returning id into v_id;
  return v_id;
end;
$$;
grant execute on function public.upsert_billing_integration(uuid,text,boolean,text,text,text,jsonb,text) to authenticated;

create or replace function public.update_billing_integration_health(
  p_company_id uuid,
  p_success boolean,
  p_message text,
  p_mark_sync boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_company_member(p_company_id) then raise exception 'Not authorized'; end if;
  update public.billing_integrations
  set last_test_at = case when p_mark_sync then last_test_at else now() end,
      last_test_success = case when p_mark_sync then last_test_success else p_success end,
      last_test_message = case when p_mark_sync then last_test_message else left(coalesce(p_message,''),1000) end,
      last_sync_at = case when p_mark_sync and p_success then now() else last_sync_at end,
      updated_at = now()
  where company_id = p_company_id;
end;
$$;
grant execute on function public.update_billing_integration_health(uuid,boolean,text,boolean) to authenticated;

-- Invoice line items and payments ---------------------------------------------
create table if not exists public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  position integer not null default 1,
  name text not null,
  code text,
  description text,
  quantity numeric(16,3) not null default 1 check (quantity <> 0),
  unit text not null default 'buc',
  unit_price numeric(16,4) not null default 0,
  vat_rate numeric(6,2) not null default 21,
  vat_name text,
  created_at timestamptz not null default now()
);
create index if not exists invoice_items_invoice_idx on public.invoice_items(invoice_id, position);
alter table public.invoice_items enable row level security;

drop policy if exists invoice_items_company_all on public.invoice_items;
create policy invoice_items_company_all on public.invoice_items
for all to authenticated
using (public.is_company_member(company_id))
with check (public.is_company_member(company_id));

grant select, insert, update, delete on public.invoice_items to authenticated;

create table if not exists public.invoice_payments (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  amount numeric(16,2) not null check (amount > 0),
  currency text not null default 'RON',
  paid_at date not null default current_date,
  method text not null default 'Ordin de plata',
  document_number text,
  external_id text,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists invoice_payments_invoice_idx on public.invoice_payments(invoice_id, paid_at desc);
alter table public.invoice_payments enable row level security;

drop policy if exists invoice_payments_company_all on public.invoice_payments;
create policy invoice_payments_company_all on public.invoice_payments
for all to authenticated
using (public.is_company_member(company_id))
with check (public.is_company_member(company_id));

grant select, insert, update, delete on public.invoice_payments to authenticated;

-- External invoice metadata. Kept on invoices to make dashboards/reporting cheap.
alter table public.invoices add column if not exists vat_total numeric(16,2);
alter table public.invoices add column if not exists external_provider text;
alter table public.invoices add column if not exists external_id text;
alter table public.invoices add column if not exists external_series text;
alter table public.invoices add column if not exists external_number text;
alter table public.invoices add column if not exists external_status text;
alter table public.invoices add column if not exists efactura_status text;
alter table public.invoices add column if not exists pdf_url text;
alter table public.invoices add column if not exists xml_url text;
alter table public.invoices add column if not exists issued_externally_at timestamptz;
alter table public.invoices add column if not exists last_synced_at timestamptz;
alter table public.invoices add column if not exists provider_error text;
alter table public.invoices add column if not exists external_payload jsonb not null default '{}'::jsonb;
create index if not exists invoices_external_idx on public.invoices(company_id, external_provider, external_series, external_number);

-- Old WASCO builds computed a single VAT rate. Preserve that behavior for direct
-- invoice edits, but allow line items to supply an explicit VAT total (mixed VAT).
create or replace function public.calculate_invoice_total()
returns trigger language plpgsql as $$
begin
  if new.vat_total is null then
    new.vat_total := round(coalesce(new.subtotal,0) * coalesce(new.vat_rate,0) / 100.0, 2);
  end if;
  new.total := round(coalesce(new.subtotal,0) + coalesce(new.vat_total,0), 2);
  if new.paid_amount > new.total then new.paid_amount := new.total; end if;
  return new;
end;
$$;
drop trigger if exists invoices_calculate_total on public.invoices;
create trigger invoices_calculate_total
before insert or update of subtotal, vat_rate, vat_total, paid_amount on public.invoices
for each row execute procedure public.calculate_invoice_total();

create or replace function public.recalculate_invoice_from_items()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invoice uuid;
  v_subtotal numeric(16,2);
  v_vat numeric(16,2);
  v_min_rate numeric(6,2);
  v_max_rate numeric(6,2);
begin
  if TG_OP = 'DELETE' then v_invoice := old.invoice_id; else v_invoice := new.invoice_id; end if;
  select
    coalesce(round(sum(quantity * unit_price),2),0),
    coalesce(round(sum(quantity * unit_price * vat_rate / 100.0),2),0),
    coalesce(min(vat_rate),0), coalesce(max(vat_rate),0)
  into v_subtotal, v_vat, v_min_rate, v_max_rate
  from public.invoice_items where invoice_id = v_invoice;

  update public.invoices
  set subtotal = v_subtotal,
      vat_total = v_vat,
      vat_rate = case when v_min_rate = v_max_rate then v_min_rate else 0 end,
      updated_at = now()
  where id = v_invoice;
  if TG_OP = 'DELETE' then return old; else return new; end if;
end;
$$;

drop trigger if exists invoice_items_recalculate on public.invoice_items;
create trigger invoice_items_recalculate
after insert or update or delete on public.invoice_items
for each row execute procedure public.recalculate_invoice_from_items();

create or replace function public.recalculate_invoice_payments()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare v_invoice uuid; v_paid numeric(16,2);
begin
  if TG_OP = 'DELETE' then v_invoice := old.invoice_id; else v_invoice := new.invoice_id; end if;
  select coalesce(round(sum(amount),2),0) into v_paid from public.invoice_payments where invoice_id = v_invoice;
  update public.invoices
  set paid_amount = least(v_paid,total),
      status = case when total > 0 and v_paid >= total then 'paid' when status = 'paid' then 'issued' else status end,
      updated_at = now()
  where id = v_invoice;
  if TG_OP = 'DELETE' then return old; else return new; end if;
end;
$$;

drop trigger if exists invoice_payments_recalculate on public.invoice_payments;
create trigger invoice_payments_recalculate
after insert or update or delete on public.invoice_payments
for each row execute procedure public.recalculate_invoice_payments();

-- Keep billing integration timestamps current.
drop trigger if exists billing_integrations_set_updated_at on public.billing_integrations;
create trigger billing_integrations_set_updated_at before update on public.billing_integrations
for each row execute procedure public.set_updated_at();

-- WASCO AUTO PROJECT TASKS ----------------------------------------------------
-- WASCO ERP — generare automată taskuri pe specialități
-- Safe to re-run. Does not delete existing manual tasks.

-- Project specialties ---------------------------------------------------------
alter table public.projects add column if not exists specialties text[] not null default '{}'::text[];

-- Backfill projects created by older WASCO versions.
update public.projects
set specialties = case
  when category = 'Multidisciplinar' then array['HVAC','Sanitare','Termice','Electrice','PSI']::text[]
  when category in ('HVAC','Sanitare','Termice','Electrice','PSI','Construcții','BMS / Automatizări') then array[category]::text[]
  else specialties
end
where coalesce(cardinality(specialties),0) = 0
  and category is not null;

-- Make the standalone upgrade safe for older WASCO task schemas as well.
alter table public.tasks add column if not exists team_id uuid references public.teams(id) on delete set null;
alter table public.tasks add column if not exists assignee_name text;
alter table public.tasks add column if not exists status text not null default 'todo';
alter table public.tasks add column if not exists priority text not null default 'medium';
alter table public.tasks add column if not exists start_date date;
alter table public.tasks add column if not exists due_date date;
alter table public.tasks add column if not exists progress numeric(5,2) not null default 0;
alter table public.tasks add column if not exists created_by uuid references auth.users(id);

-- Extra task metadata used by the automatic plan.
alter table public.tasks add column if not exists specialty text;
alter table public.tasks add column if not exists phase text;
alter table public.tasks add column if not exists sort_order integer not null default 1000;
alter table public.tasks add column if not exists auto_generated boolean not null default false;
alter table public.tasks add column if not exists template_key text;
create unique index if not exists tasks_project_template_uidx on public.tasks(project_id, template_key);
create index if not exists tasks_project_specialty_idx on public.tasks(project_id, specialty, sort_order);

-- Global task-template catalog. It is intentionally read-only for normal users;
-- later it can be extended with company-specific editable templates.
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

insert into public.project_task_templates
  (specialty, template_key, phase, title, description, sort_order, start_percent, due_percent, priority)
values
  ('GENERAL', 'GEN-010', 'Inițiere', 'Kick-off proiect și stabilirea responsabilităților', 'Confirmă echipa de proiect, responsabilitățile, canalele de comunicare și regulile de escaladare.', 10, 0, 3, 'high'),
  ('GENERAL', 'GEN-020', 'Inițiere', 'Analiză contract, ofertă și documentație de bază', 'Verifică scope-ul contractual, excluderile, livrabilele, termenele, condițiile comerciale și documentele primite.', 20, 0, 5, 'high'),
  ('GENERAL', 'GEN-030', 'Pregătire', 'Vizită în șantier, releveu și verificarea condițiilor existente', 'Confirmă accesul, traseele, golurile, cotele, interferențele și condițiile reale din șantier.', 30, 2, 8, 'high'),
  ('GENERAL', 'GEN-040', 'Planificare', 'Plan de execuție și grafic de bază', 'Stabilește succesiunea lucrărilor, milestone-urile, resursele și corelarea cu celelalte specialități.', 40, 4, 10, 'high'),
  ('GENERAL', 'GEN-050', 'Pregătire', 'Plan de achiziții și submittal-uri', 'Centralizează materialele, echipamentele cu termen lung, necesarul de aprobări și datele de livrare.', 50, 5, 12, 'high'),
  ('GENERAL', 'GEN-060', 'Calitate', 'Plan de calitate și registru de documente', 'Stabilește ITP/PCC, procesele-verbale, declarațiile de performanță, certificatele și documentele ce intră în cartea construcției.', 60, 5, 12, 'medium'),
  ('GENERAL', 'GEN-070', 'SSM / Șantier', 'Organizare de șantier, acces și cerințe SSM', 'Confirmă accesul, zonele de depozitare, utilitățile temporare, EIP și regulile beneficiarului/antreprenorului general.', 70, 5, 12, 'high'),
  ('GENERAL', 'GEN-080', 'Coordonare', 'Coordonare interdisciplinară și validarea traseelor principale', 'Verifică interferențele între instalații, structură, arhitectură și echipamente înainte de montaj.', 80, 8, 18, 'high'),
  ('GENERAL', 'GEN-090', 'Execuție', 'Urmărire progres, blocaje și actualizare plan', 'Actualizează periodic progresul, blocajele, necesarul de decizii și acțiunile restante.', 90, 15, 90, 'medium'),
  ('GENERAL', 'GEN-100', 'Calitate', 'Inspecție internă înainte de recepție și punch-list', 'Execută verificarea internă completă, înregistrează neconformitățile și închide punctele din punch-list.', 100, 86, 94, 'high'),
  ('GENERAL', 'GEN-110', 'Închidere', 'Documentație finală, as-built și dosar de calitate', 'Centralizează planurile as-built, PV-urile, probele, certificatele, manualele și documentele de punere în funcțiune.', 110, 88, 98, 'high'),
  ('GENERAL', 'GEN-120', 'Recepție', 'Recepție, predare și închiderea proiectului', 'Pregătește recepția, predarea către beneficiar, lista finală de documente și închiderea comercială/tehnică.', 120, 96, 100, 'high'),
  ('HVAC', 'HVAC-010', 'Proiectare / Coordonare', 'Verificare soluție HVAC și liste de echipamente', 'Verifică debite, puteri, capacități, trasee, cote, acces de mentenanță și concordanța cu scope-ul.', 210, 5, 12, 'high'),
  ('HVAC', 'HVAC-020', 'Proiectare / Coordonare', 'Shop drawings HVAC și coordonare trasee', 'Pregătește/validează planurile de execuție pentru tubulaturi, conducte, echipamente și goluri.', 220, 8, 18, 'high'),
  ('HVAC', 'HVAC-030', 'Aprobări / Achiziții', 'Submittal-uri și aprobări materiale/echipamente HVAC', 'Transmite fișele tehnice și obține aprobările înainte de comandă și montaj.', 230, 8, 20, 'high'),
  ('HVAC', 'HVAC-040', 'Achiziții', 'Comandă echipamente și materiale HVAC', 'Lansează comenzile pentru echipamente cu termen lung, tubulatură, țeavă, armături, izolație și accesorii.', 240, 12, 30, 'high'),
  ('HVAC', 'HVAC-050', 'Execuție', 'Trasare, goluri și suporți HVAC', 'Execută trasarea, coordonează golurile și montează suporții conform planurilor aprobate.', 250, 20, 35, 'medium'),
  ('HVAC', 'HVAC-060', 'Execuție', 'Montaj tubulatură de ventilație', 'Montează tronsoanele, fitingurile, clapetele, racordurile flexibile și accesoriile de ventilație.', 260, 28, 55, 'medium'),
  ('HVAC', 'HVAC-070', 'Execuție', 'Montaj conducte HVAC / frigorifice', 'Montează rețelele hidraulice sau frigorifice, armăturile și accesoriile prevăzute în proiect.', 270, 30, 60, 'medium'),
  ('HVAC', 'HVAC-080', 'Execuție', 'Montaj echipamente HVAC', 'Montează CTA, VRV/VRF, chiller, ventiloconvectoare, pompe, ventilatoare și celelalte echipamente din scope.', 280, 38, 68, 'high'),
  ('HVAC', 'HVAC-090', 'Execuție', 'Montaj drenaj condens și racorduri auxiliare', 'Realizează scurgerile de condens, sifoanele, racordurile și verifică pantele.', 290, 42, 68, 'medium'),
  ('HVAC', 'HVAC-100', 'Execuție', 'Izolații și protecții HVAC', 'Execută izolația termică/anticondens și protecțiile mecanice după finalizarea probelor necesare.', 300, 58, 75, 'medium'),
  ('HVAC', 'HVAC-110', 'Interfețe', 'Alimentări electrice, automatizare și interfețe BMS HVAC', 'Verifică alimentările, contactele, senzorii, comenzile și interlock-urile cu celelalte sisteme.', 310, 62, 78, 'high'),
  ('HVAC', 'HVAC-120', 'Probe', 'Probe de presiune / etanșeitate / vacuum HVAC', 'Execută probele aplicabile rețelelor hidraulice, frigorifice și tubulaturilor; înregistrează rezultatele.', 320, 62, 78, 'high'),
  ('HVAC', 'HVAC-130', 'Probe', 'Spălare, curățare și pregătire pentru PIF HVAC', 'Curăță rețelele, filtrele și componentele și pregătește sistemele pentru reglaje și punere în funcțiune.', 330, 72, 84, 'medium'),
  ('HVAC', 'HVAC-140', 'PIF / Reglaje', 'Echilibrare debite și reglaje HVAC', 'Măsoară și reglează debitele de aer/apă, presiunile și parametrii de funcționare.', 340, 80, 91, 'high'),
  ('HVAC', 'HVAC-150', 'PIF / Reglaje', 'Punere în funcțiune și probe funcționale HVAC', 'Verifică toate regimurile, alarmele, protecțiile, secvențele și performanțele sistemului.', 350, 85, 94, 'high'),
  ('HVAC', 'HVAC-160', 'Documentație', 'PV-uri, fișe de probe și as-built HVAC', 'Închide documentele de calitate, PIF, probele și planurile as-built pentru specialitatea HVAC.', 360, 90, 98, 'high'),
  ('Sanitare', 'SAN-010', 'Proiectare / Coordonare', 'Verificare soluție instalații sanitare', 'Verifică debite, diametre, pante, presiuni, echipamente, obiecte sanitare și condițiile de racordare.', 410, 5, 12, 'high'),
  ('Sanitare', 'SAN-020', 'Proiectare / Coordonare', 'Shop drawings sanitare și coordonare trasee', 'Validează traseele de apă, canalizare, pluvial, golurile și cotele de racord.', 420, 8, 18, 'high'),
  ('Sanitare', 'SAN-030', 'Aprobări / Achiziții', 'Submittal-uri și aprobări materiale sanitare', 'Obține aprobarea pentru țevi, fitinguri, armături, obiecte sanitare, pompe și accesorii.', 430, 8, 20, 'high'),
  ('Sanitare', 'SAN-040', 'Achiziții', 'Comandă materiale și echipamente sanitare', 'Lansează comenzile corelat cu graficul de montaj și termenele de livrare.', 440, 12, 30, 'high'),
  ('Sanitare', 'SAN-050', 'Execuție', 'Trasare, goluri și suporți instalații sanitare', 'Execută trasarea, golurile și sistemele de susținere conform coordonării aprobate.', 450, 20, 35, 'medium'),
  ('Sanitare', 'SAN-060', 'Execuție', 'Montaj rețele de canalizare și pluvial', 'Montează conductele, piesele de curățire, aerisirile și verifică pantele și cotele.', 460, 28, 55, 'medium'),
  ('Sanitare', 'SAN-070', 'Execuție', 'Montaj rețele apă rece / apă caldă / recirculare', 'Montează conductele, armăturile și accesoriile pentru alimentarea cu apă.', 470, 30, 60, 'medium'),
  ('Sanitare', 'SAN-080', 'Execuție', 'Montaj echipamente și grupuri de pompare sanitare', 'Montează pompele, boilerele, vasele, separatoarele și echipamentele prevăzute.', 480, 40, 70, 'high'),
  ('Sanitare', 'SAN-090', 'Execuție', 'Montaj obiecte sanitare și baterii', 'Montează obiectele sanitare după finalizarea lucrărilor suport și a finisajelor necesare.', 490, 68, 84, 'medium'),
  ('Sanitare', 'SAN-100', 'Execuție', 'Izolații conducte sanitare', 'Execută izolațiile termice/anticondens după probele de presiune aplicabile.', 500, 60, 76, 'medium'),
  ('Sanitare', 'SAN-110', 'Probe', 'Probe de presiune și etanșeitate rețele apă', 'Execută și documentează probele de presiune pentru rețelele sub presiune.', 510, 62, 78, 'high'),
  ('Sanitare', 'SAN-120', 'Probe', 'Probe de etanșeitate și curgere canalizare/pluvial', 'Verifică îmbinările, pantele, scurgerea și etanșeitatea rețelelor gravitaționale.', 520, 62, 80, 'high'),
  ('Sanitare', 'SAN-130', 'Probe', 'Spălare și dezinfecție rețele de apă', 'Execută spălarea/dezinfecția unde este necesar și păstrează dovezile/procesele-verbale.', 530, 78, 88, 'medium'),
  ('Sanitare', 'SAN-140', 'PIF / Reglaje', 'Punere în funcțiune și probe funcționale sanitare', 'Testează echipamentele, pompele, armăturile, presiunile și funcționarea la punctele de consum.', 540, 84, 94, 'high'),
  ('Sanitare', 'SAN-150', 'Documentație', 'PV-uri, fișe de probe și as-built sanitare', 'Închide documentele de calitate, probele, PIF și planurile as-built sanitare.', 550, 90, 98, 'high'),
  ('Termice', 'TER-010', 'Proiectare / Coordonare', 'Verificare soluție instalații termice', 'Verifică sarcinile, temperaturile, debitele, diametrele, echipamentele și schemele hidraulice.', 610, 5, 12, 'high'),
  ('Termice', 'TER-020', 'Proiectare / Coordonare', 'Shop drawings termice și coordonare trasee', 'Validează traseele, cotele, golurile, distribuitoarele și amplasarea echipamentelor.', 620, 8, 18, 'high'),
  ('Termice', 'TER-030', 'Aprobări / Achiziții', 'Submittal-uri și aprobări materiale termice', 'Obține aprobările pentru țevi, armături, pompe, schimbătoare, distribuitoare și terminale.', 630, 8, 20, 'high'),
  ('Termice', 'TER-040', 'Achiziții', 'Comandă materiale și echipamente termice', 'Lansează comenzile și urmărește livrările în corelare cu graficul.', 640, 12, 30, 'high'),
  ('Termice', 'TER-050', 'Execuție', 'Trasare și suporți instalații termice', 'Execută trasarea, golurile și suporții pentru rețele și echipamente.', 650, 20, 35, 'medium'),
  ('Termice', 'TER-060', 'Execuție', 'Montaj conducte și armături termice', 'Montează conductele, vanele, filtrele, compensatoarele și accesoriile hidraulice.', 660, 30, 60, 'medium'),
  ('Termice', 'TER-070', 'Execuție', 'Montaj echipamente și terminale termice', 'Montează pompe, schimbătoare, distribuitoare, radiatoare/panouri/terminale prevăzute în scope.', 670, 40, 70, 'high'),
  ('Termice', 'TER-080', 'Probe', 'Probe de presiune instalații termice', 'Execută probele hidraulice și documentează rezultatele înainte de izolare.', 680, 62, 77, 'high'),
  ('Termice', 'TER-090', 'Execuție', 'Izolații instalații termice', 'Execută izolația termică și protecțiile după acceptarea probelor.', 690, 68, 80, 'medium'),
  ('Termice', 'TER-100', 'Probe', 'Spălare, umplere și aerisire instalații termice', 'Curăță, umple și aerisește circuitele conform cerințelor echipamentelor.', 700, 76, 86, 'medium'),
  ('Termice', 'TER-110', 'PIF / Reglaje', 'Echilibrare hidraulică și reglaje instalații termice', 'Reglează debitele, presiunile diferențiale, vanele și setările de control.', 710, 82, 91, 'high'),
  ('Termice', 'TER-120', 'PIF / Reglaje', 'Punere în funcțiune instalații termice', 'Verifică funcționarea echipamentelor, protecțiile, temperaturile și regimurile de lucru.', 720, 86, 95, 'high'),
  ('Termice', 'TER-130', 'Documentație', 'PV-uri, fișe de probe și as-built termice', 'Închide documentația de calitate, probele, PIF și planurile as-built.', 730, 90, 98, 'high'),
  ('Electrice', 'EL-010', 'Proiectare / Coordonare', 'Verificare soluție electrică și bilanț de puteri', 'Verifică schemele, puterile, protecțiile, selectivitatea, traseele și consumatorii.', 810, 5, 12, 'high'),
  ('Electrice', 'EL-020', 'Proiectare / Coordonare', 'Shop drawings electrice și coordonare trasee', 'Validează traseele de cabluri, tablourile, prizele, corpurile, golurile și interfețele.', 820, 8, 18, 'high'),
  ('Electrice', 'EL-030', 'Aprobări / Achiziții', 'Submittal-uri și aprobări materiale electrice', 'Obține aprobările pentru tablouri, cabluri, jgheaburi, aparataj, corpuri și protecții.', 830, 8, 20, 'high'),
  ('Electrice', 'EL-040', 'Achiziții', 'Comandă tablouri, cabluri și aparataj', 'Lansează comenzile și urmărește echipamentele cu termen lung.', 840, 12, 32, 'high'),
  ('Electrice', 'EL-050', 'Execuție', 'Trasare și montaj paturi de cablu / suporturi', 'Execută trasarea și montează sistemele de susținere și traseele principale.', 850, 22, 45, 'medium'),
  ('Electrice', 'EL-060', 'Execuție', 'Montaj tubulatură și doze electrice', 'Montează tuburile, dozele și traseele îngropate/aparente înainte de închideri.', 860, 24, 50, 'medium'),
  ('Electrice', 'EL-070', 'Execuție', 'Montaj tablouri electrice', 'Montează și pregătește tablourile, etichetarea și conexiunile de intrare/ieșire.', 870, 38, 65, 'high'),
  ('Electrice', 'EL-080', 'Execuție', 'Pozare și etichetare cabluri', 'Pozează cablurile de forță/comandă, respectă separările și etichetează circuitele.', 880, 42, 72, 'medium'),
  ('Electrice', 'EL-090', 'Execuție', 'Montaj aparataj, prize și iluminat', 'Montează aparatajul, prizele, corpurile de iluminat și accesoriile prevăzute.', 890, 62, 82, 'medium'),
  ('Electrice', 'EL-100', 'Execuție', 'Priză de pământ și legături echipotențiale', 'Execută/completează legările la pământ și echipotențializarea echipamentelor și traseelor.', 900, 35, 75, 'high'),
  ('Electrice', 'EL-110', 'Interfețe', 'Racorduri electrice pentru echipamentele celorlalte specialități', 'Finalizează alimentările și semnalele pentru HVAC, pompe, PSI, BMS și alte echipamente.', 910, 65, 84, 'high'),
  ('Electrice', 'EL-120', 'Probe', 'Măsurători continuitate, izolație și priză de pământ', 'Execută măsurătorile electrice obligatorii și păstrează buletinele de măsurători.', 920, 78, 90, 'high'),
  ('Electrice', 'EL-130', 'Probe', 'Verificare protecții, RCD și secvențe de fază', 'Testează protecțiile și funcțiile de siguranță înainte de energizare finală.', 930, 82, 92, 'high'),
  ('Electrice', 'EL-140', 'PIF / Reglaje', 'Energizare și probe funcționale instalații electrice', 'Verifică funcționarea circuitelor, iluminatului, tablourilor și consumatorilor.', 940, 86, 95, 'high'),
  ('Electrice', 'EL-150', 'Documentație', 'Scheme finale, etichetare, buletine și as-built electrice', 'Închide schemele, rapoartele de probe, etichetarea și planurile as-built.', 950, 90, 98, 'high'),
  ('PSI', 'PSI-010', 'Proiectare / Coordonare', 'Verificare cerințe și soluție PSI', 'Verifică scenariul/cerințele, zonele protejate, debitele, presiunile, sursele și interfețele.', 1010, 5, 13, 'high'),
  ('PSI', 'PSI-020', 'Proiectare / Coordonare', 'Shop drawings PSI și coordonare trasee', 'Validează traseele, amplasarea capetelor/echipamentelor, golurile și coordonarea cu arhitectura și HVAC.', 1020, 8, 18, 'high'),
  ('PSI', 'PSI-030', 'Aprobări / Calitate', 'Verificare avize, certificate și conformitatea produselor PSI', 'Centralizează aprobările, certificatele și documentele de conformitate necesare.', 1030, 8, 22, 'high'),
  ('PSI', 'PSI-040', 'Achiziții', 'Comandă materiale și echipamente PSI', 'Lansează comenzile pentru țevi, armături, sprinklere/hidranți, pompe, vane și echipamente specifice scope-ului.', 1040, 12, 32, 'high'),
  ('PSI', 'PSI-050', 'Execuție', 'Trasare și suporți instalații PSI', 'Execută trasarea și sistemele de susținere respectând distanțele și coordonarea aprobate.', 1050, 22, 40, 'medium'),
  ('PSI', 'PSI-060', 'Execuție', 'Montaj rețele de stingere și armături', 'Montează conductele, vane, drenaje, manometre și accesoriile sistemelor de stingere din scope.', 1060, 32, 65, 'medium'),
  ('PSI', 'PSI-070', 'Execuție', 'Montaj sprinklere / hidranți / dispozitive terminale PSI', 'Montează și poziționează dispozitivele terminale conform planurilor și condițiilor reale.', 1070, 48, 72, 'high'),
  ('PSI', 'PSI-080', 'Execuție', 'Montaj grup pompare și echipamente PSI', 'Montează grupurile de pompare, rezervoarele/echipamentele și racordurile, dacă sunt în scope.', 1080, 40, 72, 'high'),
  ('PSI', 'PSI-090', 'Interfețe', 'Interfețe PSI cu electric, BMS, HVAC și desfumare', 'Verifică semnalele, comenzile, interlock-urile și scenariile de funcționare aplicabile.', 1090, 68, 84, 'high'),
  ('PSI', 'PSI-100', 'Probe', 'Probe de presiune și etanșeitate instalații PSI', 'Execută probele hidraulice și documentează rezultatele înainte de recepție.', 1100, 72, 86, 'high'),
  ('PSI', 'PSI-110', 'Probe', 'Spălare și verificare curgere/debit PSI', 'Execută spălarea și verificările de debit/presiune conform sistemului instalat.', 1110, 78, 88, 'high'),
  ('PSI', 'PSI-120', 'PIF / Reglaje', 'Probe funcționale și scenarii de alarmare/comandă PSI', 'Testează funcționarea în regim normal și de incendiu, inclusiv interfețele relevante.', 1120, 84, 94, 'high'),
  ('PSI', 'PSI-130', 'PIF / Reglaje', 'Punere în funcțiune instalații PSI', 'Finalizează PIF cu personalul/entitățile necesare și înregistrează parametrii finali.', 1130, 88, 96, 'high'),
  ('PSI', 'PSI-140', 'Documentație', 'PV-uri, probe, certificate și as-built PSI', 'Centralizează documentele de calitate, probele, certificatele și planurile as-built pentru recepție.', 1140, 90, 99, 'high'),
  ('BMS / Automatizări', 'BMS-010', 'Proiectare / Coordonare', 'Definire listă puncte BMS și matrice de funcționare', 'Confirmă I/O list, alarme, setpoint-uri, interlock-uri, protocoale și secvențe de control.', 1210, 8, 18, 'high'),
  ('BMS / Automatizări', 'BMS-020', 'Proiectare / Coordonare', 'Scheme BMS, tablouri și coordonare interfețe', 'Validează schemele de automatizare, panourile, senzorii, actuatoarele și interfețele cu echipamentele.', 1220, 10, 22, 'high'),
  ('BMS / Automatizări', 'BMS-030', 'Aprobări / Achiziții', 'Submittal-uri și achiziții BMS', 'Obține aprobările și comandă controllere, senzori, actuatoare, panouri și accesorii.', 1230, 12, 32, 'high'),
  ('BMS / Automatizări', 'BMS-040', 'Execuție', 'Montaj tablouri, senzori și actuatoare BMS', 'Montează componentele de câmp și tablourile conform schemelor aprobate.', 1240, 45, 72, 'medium'),
  ('BMS / Automatizări', 'BMS-050', 'Execuție', 'Cablare și etichetare BMS', 'Execută cablarea de comunicație/comandă și etichetarea completă a punctelor.', 1250, 48, 76, 'medium'),
  ('BMS / Automatizări', 'BMS-060', 'Programare', 'Programare controllere și secvențe BMS', 'Configurează logica de control, alarmele, temporizările și setpoint-urile.', 1260, 62, 82, 'high'),
  ('BMS / Automatizări', 'BMS-070', 'Integrare', 'Integrare echipamente și protocoale BMS', 'Integrează echipamentele prin BACnet/Modbus sau protocoalele prevăzute și verifică mapping-ul.', 1270, 68, 86, 'high'),
  ('BMS / Automatizări', 'BMS-080', 'Probe', 'Point-to-point test BMS', 'Verifică fiecare intrare/ieșire de la dispozitivul de câmp până în interfața software.', 1280, 78, 90, 'high'),
  ('BMS / Automatizări', 'BMS-090', 'PIF / Reglaje', 'Teste funcționale și interlock-uri BMS', 'Testează secvențele, comenzile, alarmele și scenariile împreună cu HVAC/electric/PSI.', 1290, 84, 94, 'high'),
  ('BMS / Automatizări', 'BMS-100', 'PIF / Reglaje', 'Punere în funcțiune și optimizare BMS', 'Finalizează graficele, trendurile, setpoint-urile și funcționarea stabilă a sistemului.', 1300, 88, 96, 'high'),
  ('BMS / Automatizări', 'BMS-110', 'Documentație', 'Backup software, liste I/O și as-built BMS', 'Predă backup-ul, parolele conform procedurii, listele de puncte, schemele și documentația as-built.', 1310, 92, 99, 'high'),
  ('Construcții', 'CON-010', 'Proiectare / Coordonare', 'Verificare planuri arhitectură/structură și detalii de execuție', 'Clarifică detaliile, cotele, materialele, interfețele cu instalațiile și zonele de lucru.', 1410, 5, 14, 'high'),
  ('Construcții', 'CON-020', 'Aprobări / Achiziții', 'Mostre, fișe tehnice și aprobări materiale de construcții', 'Obține aprobările pentru materiale, finisaje, sisteme de compartimentare și soluții speciale.', 1420, 8, 22, 'high'),
  ('Construcții', 'CON-030', 'Planificare', 'Plan de fazare și protejarea zonelor existente', 'Stabilește ordinea lucrărilor, delimitările, protecțiile și accesul în zonele de lucru.', 1430, 10, 20, 'high'),
  ('Construcții', 'CON-040', 'Execuție', 'Trasare și verificare cote', 'Execută trasarea pereților, golurilor, tavanelor și cotelor înainte de montaj.', 1440, 18, 30, 'high'),
  ('Construcții', 'CON-050', 'Execuție', 'Compartimentări și închideri', 'Execută pereții, structurile, placările și închiderile conform detaliilor aprobate.', 1450, 25, 58, 'medium'),
  ('Construcții', 'CON-060', 'Execuție', 'Goluri, etanșări și protecții la foc', 'Coordonează golurile pentru instalații și execută etanșările/protecțiile la foc unde sunt necesare.', 1460, 30, 72, 'high'),
  ('Construcții', 'CON-070', 'Execuție', 'Tavane și elemente suspendate', 'Execută structurile și finisajele de tavan după coordonarea instalațiilor de deasupra.', 1470, 55, 78, 'medium'),
  ('Construcții', 'CON-080', 'Execuție', 'Hidroizolații și lucrări în zone umede', 'Execută pregătirea suportului, hidroizolațiile și verificările înainte de placări.', 1480, 48, 70, 'high'),
  ('Construcții', 'CON-090', 'Execuție', 'Finisaje pereți și pardoseli', 'Execută gleturi, vopsitorii, placări, pardoseli și remedierile aferente.', 1490, 62, 86, 'medium'),
  ('Construcții', 'CON-100', 'Execuție', 'Uși, feronerie și elemente finale', 'Montează ușile, feroneria, profilele și elementele de finisaj prevăzute.', 1500, 72, 90, 'medium'),
  ('Construcții', 'CON-110', 'Calitate', 'Inspecții calitate pe faze și lucrări ascunse', 'Efectuează verificările înainte de închidere și întocmește procesele-verbale necesare.', 1510, 30, 88, 'high'),
  ('Construcții', 'CON-120', 'Închidere', 'Retușuri, curățenie și punch-list construcții', 'Închide defectele vizibile, protecțiile temporare și lucrările rămase înainte de recepție.', 1520, 86, 96, 'medium'),
  ('Construcții', 'CON-130', 'Documentație', 'PV-uri, certificate și as-built construcții', 'Centralizează documentele de calitate și planurile finale pentru lucrările de construcții.', 1530, 90, 99, 'high')
on conflict (template_key) do update set
  specialty = excluded.specialty,
  phase = excluded.phase,
  title = excluded.title,
  description = excluded.description,
  sort_order = excluded.sort_order,
  start_percent = excluded.start_percent,
  due_percent = excluded.due_percent,
  priority = excluded.priority,
  is_active = true,
  updated_at = now();

-- Generate/synchronize all missing automatic tasks for one project.
create or replace function public.generate_project_tasks(target_project_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  project_row public.projects%rowtype;
  selected_specialties text[];
  base_start date;
  base_deadline date;
  duration_days integer;
  affected_count integer := 0;
begin
  select * into project_row from public.projects where id = target_project_id;
  if not found then
    raise exception 'Project not found';
  end if;

  -- Direct RPC calls are restricted to members. SQL editor/service operations have no auth.uid().
  if auth.uid() is not null and not public.is_company_member(project_row.company_id) then
    raise exception 'Not authorized';
  end if;

  selected_specialties := coalesce(project_row.specialties, '{}'::text[]);
  if cardinality(selected_specialties) = 0 and project_row.category is not null then
    selected_specialties := case
      when project_row.category = 'Multidisciplinar' then array['HVAC','Sanitare','Termice','Electrice','PSI']::text[]
      else array[project_row.category]::text[]
    end;
  end if;

  base_start := coalesce(project_row.start_date, current_date);
  base_deadline := coalesce(project_row.deadline, base_start + 90);
  if base_deadline < base_start then base_deadline := base_start; end if;
  duration_days := greatest(1, base_deadline - base_start);

  -- If a specialty is deselected, remove only untouched automatic tasks from that specialty.
  -- Tasks already started/assigned are preserved to avoid accidental loss of operational history.
  delete from public.tasks
  where project_id = project_row.id
    and auto_generated = true
    and specialty <> 'General'
    and not (specialty = any(selected_specialties))
    and status = 'todo'
    and coalesce(progress,0) = 0
    and team_id is null
    and nullif(trim(coalesce(assignee_name,'')),'') is null;

  insert into public.tasks (
    company_id, project_id, title, description, status, priority, start_date, due_date, progress,
    specialty, phase, sort_order, auto_generated, template_key, created_by
  )
  select
    project_row.company_id,
    project_row.id,
    tpl.title,
    tpl.description,
    'todo',
    case when project_row.priority = 'urgent' and tpl.priority <> 'high' then 'high' else tpl.priority end,
    base_start + floor(duration_days * tpl.start_percent / 100.0)::integer,
    base_start + greatest(
      floor(duration_days * tpl.start_percent / 100.0)::integer,
      floor(duration_days * tpl.due_percent / 100.0)::integer
    ),
    0,
    case when tpl.specialty = 'GENERAL' then 'General' else tpl.specialty end,
    tpl.phase,
    tpl.sort_order,
    true,
    tpl.template_key,
    project_row.created_by
  from public.project_task_templates tpl
  where tpl.is_active = true
    and (tpl.specialty = 'GENERAL' or tpl.specialty = any(selected_specialties))
  on conflict (project_id, template_key) do update set
    title = excluded.title,
    description = excluded.description,
    priority = case
      when public.tasks.status = 'todo' and coalesce(public.tasks.progress,0) = 0 then excluded.priority
      else public.tasks.priority
    end,
    start_date = case
      when public.tasks.status = 'todo' and coalesce(public.tasks.progress,0) = 0 then excluded.start_date
      else public.tasks.start_date
    end,
    due_date = case
      when public.tasks.status = 'todo' and coalesce(public.tasks.progress,0) = 0 then excluded.due_date
      else public.tasks.due_date
    end,
    specialty = excluded.specialty,
    phase = excluded.phase,
    sort_order = excluded.sort_order,
    auto_generated = true;

  get diagnostics affected_count = row_count;

  -- Preserve legacy category for older screens/integrations.
  update public.projects
  set category = case
      when cardinality(selected_specialties) > 1 then 'Multidisciplinar'
      when cardinality(selected_specialties) = 1 then selected_specialties[1]
      else category
    end
  where id = project_row.id
    and category is distinct from case
      when cardinality(selected_specialties) > 1 then 'Multidisciplinar'
      when cardinality(selected_specialties) = 1 then selected_specialties[1]
      else category
    end;

  return affected_count;
end;
$$;

grant execute on function public.generate_project_tasks(uuid) to authenticated;

create or replace function public.sync_project_tasks_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.generate_project_tasks(new.id);
  return new;
end;
$$;

drop trigger if exists projects_auto_generate_tasks on public.projects;
create trigger projects_auto_generate_tasks
after insert or update of specialties, start_date, deadline, priority on public.projects
for each row execute procedure public.sync_project_tasks_trigger();

-- Read access to the catalog; writes remain reserved for migrations/admin tooling.
alter table public.project_task_templates enable row level security;
drop policy if exists project_task_templates_read on public.project_task_templates;
create policy project_task_templates_read on public.project_task_templates
for select to authenticated using (true);
grant select on public.project_task_templates to authenticated;

-- Generate the plan for projects that already existed before this migration.
do $$
declare rec record;
begin
  for rec in select id from public.projects loop
    perform public.generate_project_tasks(rec.id);
  end loop;
end $$;
