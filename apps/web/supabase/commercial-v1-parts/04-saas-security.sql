-- WASCO Commercial v1 — Part 04/05: SaaS plans, quotas, GDPR operations, usage monitoring
-- Requires Parts 01-03.

alter table public.company_members add column if not exists license_type text not null default 'office';
alter table public.company_invitations add column if not exists license_type text not null default 'office';
alter table public.company_invitations drop constraint if exists company_invitations_role_check;
alter table public.company_invitations drop constraint if exists company_invitations_license_type_check;
alter table public.company_invitations add constraint company_invitations_license_type_check check (license_type in ('office','field'));
alter table public.company_members drop constraint if exists company_members_license_type_check;
alter table public.company_members add constraint company_members_license_type_check check (license_type in ('office','field'));

-- Commercial roles keep company administration separate from project permissions.
-- owner/admin can administer the tenant; operational roles are narrowed further by project_members.
create or replace function public.manage_company_member_v2(
  p_member_id uuid,
  p_role text default null,
  p_license_type text default null,
  p_is_active boolean default null,
  p_delete boolean default false
) returns void language plpgsql security definer set search_path=public as $$
declare v_company_id uuid; v_target_role text;
begin
  select company_id,role into v_company_id,v_target_role from public.company_members where id=p_member_id for update;
  if v_company_id is null then raise exception 'Member not found'; end if;
  if not public.is_company_admin(v_company_id) then raise exception 'Access denied'; end if;
  if v_target_role='owner' then raise exception 'Owner role is protected'; end if;
  if p_role is not null and p_role not in ('admin','project_manager','site_manager','qa_qc','hse','procurement','accounting','worker','subcontractor','client','member') then raise exception 'Invalid role'; end if;
  if p_license_type is not null and p_license_type not in ('office','field') then raise exception 'Invalid license type'; end if;
  if p_delete then delete from public.company_members where id=p_member_id;
  else update public.company_members set role=coalesce(p_role,role),license_type=coalesce(p_license_type,license_type),is_active=coalesce(p_is_active,is_active) where id=p_member_id;
  end if;
end $$;
grant execute on function public.manage_company_member_v2(uuid,text,text,boolean,boolean) to authenticated;

-- Preserve the existing invite URL/RPC contract while extending invitations with
-- operational roles and office/field licensing.
create or replace function public.accept_company_invitation(p_token uuid)
returns uuid language plpgsql security definer set search_path=public,auth as $$
declare v_inv public.company_invitations%rowtype; v_email text;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  select email into v_email from auth.users where id=auth.uid();
  select * into v_inv from public.company_invitations where token=p_token for update;
  if v_inv.id is null then raise exception 'Invitation not found'; end if;
  if v_inv.accepted_at is not null then raise exception 'Invitation already accepted'; end if;
  if v_inv.expires_at<=now() then raise exception 'Invitation expired'; end if;
  if lower(coalesce(v_inv.email,''))<>lower(coalesce(v_email,'')) then raise exception 'Invitation belongs to another email address'; end if;
  update public.company_members set is_active=false where user_id=auth.uid();
  insert into public.company_members(company_id,user_id,role,license_type,is_active)
  values(v_inv.company_id,auth.uid(),v_inv.role,coalesce(v_inv.license_type,'office'),true)
  on conflict(company_id,user_id) do update set role=excluded.role,license_type=excluded.license_type,is_active=true;
  update public.company_invitations set accepted_at=now() where id=v_inv.id;
  return v_inv.company_id;
end $$;
grant execute on function public.accept_company_invitation(uuid) to authenticated;

create table if not exists public.saas_plan_catalog (
  code text primary key,
  name text not null,
  monthly_price_eur numeric(10,2),
  annual_price_eur numeric(10,2),
  office_users_limit integer not null default -1,
  field_users_limit integer not null default -1,
  active_projects_limit integer not null default -1,
  ai_actions_limit integer not null default -1,
  features jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  sort_order integer not null default 0
);

insert into public.saas_plan_catalog(code,name,monthly_price_eur,annual_price_eur,office_users_limit,field_users_limit,active_projects_limit,ai_actions_limit,features,sort_order) values
('starter','Starter',49,490,2,5,5,50,'{"generator":true,"risks":true,"mobile":true,"documents":true,"planning":true,"quality":"basic","procurement":false,"billing":false,"cost_control":false,"subcontractors":false,"api":false,"custom_workflows":false}'::jsonb,10),
('professional','Professional',149,1490,5,-1,-1,500,'{"generator":true,"risks":true,"mobile":true,"documents":true,"planning":true,"quality":"full","procurement":true,"billing":true,"cost_control":true,"subcontractors":true,"rfi":true,"submittals":true,"change_management":true,"portal":true,"api":false,"custom_workflows":false}'::jsonb,20),
('enterprise','Enterprise',449,null,15,-1,-1,-1,'{"generator":true,"risks":true,"mobile":true,"documents":true,"planning":true,"quality":"full","procurement":true,"billing":true,"cost_control":true,"subcontractors":true,"rfi":true,"submittals":true,"change_management":true,"portal":true,"api":true,"custom_workflows":true,"sso":true}'::jsonb,30)
on conflict(code) do update set name=excluded.name,monthly_price_eur=excluded.monthly_price_eur,annual_price_eur=excluded.annual_price_eur,office_users_limit=excluded.office_users_limit,field_users_limit=excluded.field_users_limit,active_projects_limit=excluded.active_projects_limit,ai_actions_limit=excluded.ai_actions_limit,features=excluded.features,is_active=true,sort_order=excluded.sort_order;

create table if not exists public.company_subscriptions (
  company_id uuid primary key references public.companies(id) on delete cascade,
  plan_code text not null references public.saas_plan_catalog(code) default 'professional',
  status text not null default 'trialing',
  trial_ends_at timestamptz,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  stripe_price_id text,
  founding_customer boolean not null default false,
  manual_price_eur numeric(10,2),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into public.company_subscriptions(company_id,plan_code,status,trial_ends_at)
select id,'professional','trialing',now()+interval '30 days' from public.companies
on conflict(company_id) do nothing;

create or replace function public.ensure_company_trial_subscription() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  insert into public.company_subscriptions(company_id,plan_code,status,trial_ends_at)
  values(new.id,'professional','trialing',now()+interval '30 days')
  on conflict(company_id) do nothing;
  return new;
end; $$;
drop trigger if exists companies_create_trial_subscription on public.companies;
create trigger companies_create_trial_subscription after insert on public.companies
for each row execute procedure public.ensure_company_trial_subscription();

create table if not exists public.usage_counters (
  company_id uuid not null references public.companies(id) on delete cascade,
  period_start date not null,
  ai_actions integer not null default 0,
  file_bytes bigint not null default 0,
  mobile_uploads integer not null default 0,
  api_calls integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key(company_id,period_start)
);
create table if not exists public.ai_usage_log (
  id bigserial primary key,
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  mode text not null,
  model text,
  action_type text not null default 'assistant',
  success boolean not null default true,
  latency_ms integer,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_log_company_created_idx on public.ai_usage_log(company_id,created_at desc);

create or replace function public.get_company_entitlements(p_company_id uuid)
returns jsonb language sql stable security definer set search_path=public as $$
  select jsonb_build_object(
    'plan_code',pc.code,'plan_name',pc.name,'subscription_status',cs.status,'trial_ends_at',cs.trial_ends_at,
    'office_users_limit',pc.office_users_limit,'field_users_limit',pc.field_users_limit,'active_projects_limit',pc.active_projects_limit,'ai_actions_limit',pc.ai_actions_limit,'features',pc.features,
    'ai_actions_used',coalesce(uc.ai_actions,0),
    'active',case when cs.status in ('active','trialing') and (cs.status<>'trialing' or cs.trial_ends_at is null or cs.trial_ends_at>now()) then true else false end
  )
  from public.company_subscriptions cs join public.saas_plan_catalog pc on pc.code=cs.plan_code
  left join public.usage_counters uc on uc.company_id=cs.company_id and uc.period_start=date_trunc('month',current_date)::date
  where cs.company_id=p_company_id;
$$;
grant execute on function public.get_company_entitlements(uuid) to authenticated;

create or replace function public.consume_ai_action(p_company_id uuid,p_mode text default 'local',p_model text default null)
returns boolean language plpgsql security definer set search_path=public as $$
declare ent jsonb; lim integer; used integer; start_month date:=date_trunc('month',current_date)::date;
begin
  if auth.uid() is not null and not public.is_company_member(p_company_id) then return false; end if;
  ent:=public.get_company_entitlements(p_company_id);
  if ent is null or coalesce((ent->>'active')::boolean,false)=false then return false; end if;
  lim:=coalesce((ent->>'ai_actions_limit')::integer,-1);
  insert into public.usage_counters(company_id,period_start,ai_actions) values(p_company_id,start_month,1)
  on conflict(company_id,period_start) do update set ai_actions=public.usage_counters.ai_actions+1,updated_at=now()
  returning ai_actions into used;
  if lim>=0 and used>lim then
    update public.usage_counters set ai_actions=greatest(0,ai_actions-1),updated_at=now() where company_id=p_company_id and period_start=start_month;
    return false;
  end if;
  insert into public.ai_usage_log(company_id,user_id,mode,model,action_type,success) values(p_company_id,auth.uid(),coalesce(p_mode,'local'),p_model,'assistant',true);
  return true;
end; $$;
grant execute on function public.consume_ai_action(uuid,text,text) to authenticated;

create or replace function public.plan_feature_enabled(p_company_id uuid,p_feature text)
returns boolean language sql stable security definer set search_path=public as $$
  select case lower(coalesce(public.get_company_entitlements(p_company_id)->'features'->>p_feature,''))
    when 'true' then true
    when '1' then true
    when 'enabled' then true
    when 'basic' then true
    when 'full' then true
    when 'unlimited' then true
    else false
  end;
$$;
grant execute on function public.plan_feature_enabled(uuid,text) to authenticated;

-- Simple transactional API rate limiter. It is intentionally stored in
-- Supabase so it also works when Vercel scales to multiple instances.
create table if not exists public.api_rate_windows(
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  window_start timestamptz not null,
  hit_count integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key(company_id,user_id,action,window_start)
);

create or replace function public.consume_rate_limit(p_company_id uuid,p_action text,p_max_hits integer default 20,p_window_seconds integer default 60)
returns boolean language plpgsql security definer set search_path=public as $$
declare w timestamptz; hits integer;
begin
  if auth.uid() is null or not public.is_company_member(p_company_id) then return false; end if;
  if p_max_hits<1 or p_window_seconds<1 then return false; end if;
  w:=to_timestamp(floor(extract(epoch from now())/p_window_seconds)*p_window_seconds);
  insert into public.api_rate_windows(company_id,user_id,action,window_start,hit_count)
  values(p_company_id,auth.uid(),left(coalesce(p_action,'generic'),80),w,1)
  on conflict(company_id,user_id,action,window_start) do update
    set hit_count=public.api_rate_windows.hit_count+1,updated_at=now()
  returning hit_count into hits;
  delete from public.api_rate_windows where window_start < now()-interval '2 days';
  return hits<=p_max_hits;
end; $$;
grant execute on function public.consume_rate_limit(uuid,text,integer,integer) to authenticated;

-- Hard feature enforcement at the database layer. This prevents a client from
-- bypassing plan restrictions by calling Supabase directly instead of using UI.
create or replace function public.enforce_plan_feature_write() returns trigger
language plpgsql security definer set search_path=public as $$
declare cid uuid; feature text:=tg_argv[0];
begin
  if auth.uid() is null then
    if tg_op='DELETE' then return old; else return new; end if;
  end if;
  if tg_op='DELETE' then cid:=old.company_id; else cid:=new.company_id; end if;
  if not public.is_company_member(cid) then raise exception 'Acces interzis.'; end if;
  if not public.plan_feature_enabled(cid,feature) then
    raise exception 'Funcția % nu este inclusă în planul WASCO curent.',feature;
  end if;
  if tg_op='DELETE' then return old; else return new; end if;
end; $$;

-- Install hard gates only on company-scoped root entities. Child rows inherit
-- the gate through their parent operation/RLS and avoid duplicate checks.
do $$ declare r record; begin
  for r in select * from (values
    ('purchase_orders','procurement'),
    ('billing_integrations','billing'),
    ('subcontractors','subcontractors'),
    ('subcontractor_contracts','subcontractors'),
    ('rfis','rfi'),
    ('submittals','submittals'),
    ('change_orders','change_management'),
    ('project_budgets','cost_control'),
    ('cost_transactions','cost_control')
  ) as x(tbl,feature)
  loop
    if to_regclass('public.'||r.tbl) is not null then
      execute format('drop trigger if exists %I_plan_feature on public.%I',r.tbl,r.tbl);
      execute format('create trigger %I_plan_feature before insert or update or delete on public.%I for each row execute procedure public.enforce_plan_feature_write(%L)',r.tbl,r.tbl,r.feature);
    end if;
  end loop;
end $$;

-- Enforce hard limits for projects and office/field seats. Service-role operations are exempt.
create or replace function public.enforce_project_plan_limit() returns trigger language plpgsql security definer set search_path=public as $$
declare ent jsonb; lim integer; cnt integer;
begin
  if auth.uid() is null then return new; end if;
  ent:=public.get_company_entitlements(new.company_id);
  if ent is null or coalesce((ent->>'active')::boolean,false)=false then raise exception 'Abonamentul WASCO nu este activ.'; end if;
  lim:=coalesce((ent->>'active_projects_limit')::integer,-1);
  if lim>=0 and new.status not in ('completed','cancelled','archived') then
    select count(*) into cnt from public.projects where company_id=new.company_id and status not in ('completed','cancelled','archived') and (tg_op='INSERT' or id<>new.id);
    if cnt>=lim then raise exception 'Limita de proiecte active pentru planul curent a fost atinsă.'; end if;
  end if;
  return new;
end; $$;
drop trigger if exists projects_plan_limit on public.projects;
create trigger projects_plan_limit before insert or update of status on public.projects for each row execute procedure public.enforce_project_plan_limit();

create or replace function public.enforce_member_plan_limit() returns trigger language plpgsql security definer set search_path=public as $$
declare ent jsonb; lim integer; cnt integer; key text;
begin
  if auth.uid() is null or new.is_active=false then return new; end if;
  ent:=public.get_company_entitlements(new.company_id);
  if ent is null then return new; end if;
  key:=case when new.license_type='field' then 'field_users_limit' else 'office_users_limit' end;
  lim:=coalesce((ent->>key)::integer,-1);
  if lim>=0 then
    select count(*) into cnt from public.company_members where company_id=new.company_id and is_active=true and license_type=new.license_type and (tg_op='INSERT' or id<>new.id);
    if cnt>=lim then raise exception 'Limita de utilizatori pentru planul WASCO curent a fost atinsă.'; end if;
  end if;
  return new;
end; $$;
drop trigger if exists company_members_plan_limit on public.company_members;
create trigger company_members_plan_limit before insert or update of is_active,license_type on public.company_members for each row execute procedure public.enforce_member_plan_limit();

create or replace function public.record_app_event(p_level text,p_event_type text,p_message text default null,p_route text default null,p_metadata jsonb default '{}'::jsonb)
returns bigint language plpgsql security definer set search_path=public as $$
declare c uuid; eid bigint;
begin
  select company_id into c from public.company_members where user_id=auth.uid() and is_active=true limit 1;
  insert into public.app_events(company_id,user_id,level,event_type,message,route,metadata) values(c,auth.uid(),coalesce(p_level,'info'),p_event_type,p_message,p_route,coalesce(p_metadata,'{}'::jsonb)) returning id into eid;
  return eid;
end; $$;
grant execute on function public.record_app_event(text,text,text,text,jsonb) to authenticated;


-- Controlled WASCO support access --------------------------------------------
create or replace function public.grant_wasco_support(p_hours integer default 24,p_reason text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare cid uuid; gid uuid;
begin
  if p_hours<1 or p_hours>168 then raise exception 'Support access must be between 1 and 168 hours'; end if;
  select company_id into cid from public.company_members where user_id=auth.uid() and is_active=true and role in ('owner','admin') limit 1;
  if cid is null then raise exception 'Only owner/admin can grant support access'; end if;
  update public.support_access_grants set revoked_at=now() where company_id=cid and revoked_at is null and expires_at>now();
  insert into public.support_access_grants(company_id,granted_by,reason,expires_at) values(cid,auth.uid(),p_reason,now()+make_interval(hours=>p_hours)) returning id into gid;
  return gid;
end; $$;
grant execute on function public.grant_wasco_support(integer,text) to authenticated;

create or replace function public.revoke_wasco_support()
returns void language plpgsql security definer set search_path=public as $$
declare cid uuid;
begin
  select company_id into cid from public.company_members where user_id=auth.uid() and is_active=true and role in ('owner','admin') limit 1;
  if cid is null then raise exception 'Only owner/admin can revoke support access'; end if;
  update public.support_access_grants set revoked_at=now() where company_id=cid and revoked_at is null and expires_at>now();
end; $$;
grant execute on function public.revoke_wasco_support() to authenticated;

-- GDPR request helper ----------------------------------------------------------
create or replace function public.request_data_action(p_type text,p_notes text default null)
returns uuid language plpgsql security definer set search_path=public as $$
declare c uuid; rid uuid;
begin
  if p_type not in ('export','delete_account','delete_company','rectification') then raise exception 'Invalid request type'; end if;
  select company_id into c from public.company_members where user_id=auth.uid() and is_active=true limit 1;
  insert into public.data_requests(company_id,user_id,request_type,notes) values(c,auth.uid(),p_type,p_notes) returning id into rid;
  return rid;
end; $$;
grant execute on function public.request_data_action(text,text) to authenticated;

-- Simple plan status view used by admin/BI ------------------------------------
create or replace view public.company_subscription_summary as
select c.id company_id,c.name company_name,cs.plan_code,cs.status,cs.trial_ends_at,cs.current_period_end,cs.founding_customer,
  case when cs.status='active' then coalesce(cs.manual_price_eur,pc.monthly_price_eur,0) else 0 end mrr_eur,
  (select count(*) from public.company_members cm where cm.company_id=c.id and cm.is_active=true) active_users,
  (select count(*) from public.projects p where p.company_id=c.id and p.status not in ('completed','cancelled','archived')) active_projects,
  coalesce((select uc.ai_actions from public.usage_counters uc where uc.company_id=c.id and uc.period_start=date_trunc('month',current_date)::date),0) ai_actions_this_month
from public.companies c
left join public.company_subscriptions cs on cs.company_id=c.id
left join public.saas_plan_catalog pc on pc.code=cs.plan_code;
