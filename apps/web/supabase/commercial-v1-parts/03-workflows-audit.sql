-- WASCO Commercial v1 — Part 03/05: workflow automation, QA, cost control, audit, portal
-- Requires Parts 01-02.

-- QA controls generated from technical tasks ----------------------------------
create or replace function public.ensure_task_quality_control(p_task_id uuid)
returns uuid language plpgsql security definer set search_path=public as $$
declare t public.tasks%rowtype; qid uuid; code_value text;
begin
  select * into t from public.tasks where id=p_task_id;
  if not found or t.project_id is null or t.status='not_applicable' then return null; end if;
  if coalesce(t.phase,'') not in ('QA/QC','Probe','Integrare','Closeout') then return null; end if;
  code_value:='AUTO-'||upper(substr(replace(t.id::text,'-',''),1,10));
  insert into public.quality_inspections(company_id,project_id,task_id,code,inspection_type,specialty,work_package,scheduled_date,result,evidence_required,created_by)
  values(t.company_id,t.project_id,t.id,code_value,
    case when t.phase='Probe' then 'TEST' when t.phase='Closeout' then 'RECEPTIE' else 'IR' end,
    t.specialty,t.work_package,t.due_date,'pending',coalesce(t.description,t.applicability),t.created_by)
  on conflict(company_id,project_id,code) do update set scheduled_date=excluded.scheduled_date,specialty=excluded.specialty,work_package=excluded.work_package,evidence_required=excluded.evidence_required
  returning id into qid;
  return qid;
end; $$;
grant execute on function public.ensure_task_quality_control(uuid) to authenticated;

create or replace function public.sync_task_quality_trigger() returns trigger language plpgsql security definer set search_path=public as $$
begin perform public.ensure_task_quality_control(new.id); return new; end; $$;
drop trigger if exists tasks_auto_quality on public.tasks;
create trigger tasks_auto_quality after insert or update of phase,due_date,status on public.tasks for each row execute procedure public.sync_task_quality_trigger();

-- NCR helper: rejected inspection can open an NCR -----------------------------
create or replace function public.create_ncr_from_inspection(p_inspection_id uuid,p_title text,p_description text)
returns uuid language plpgsql security definer set search_path=public as $$
declare i public.quality_inspections%rowtype; n uuid; ncode text;
begin
  select * into i from public.quality_inspections where id=p_inspection_id;
  if not found or not public.has_project_permission(i.project_id,'quality') then raise exception 'Not authorized'; end if;
  ncode:='NCR-'||to_char(current_date,'YYMMDD')||'-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,5));
  insert into public.quality_ncrs(company_id,project_id,inspection_id,task_id,code,title,description,severity,status,created_by)
  values(i.company_id,i.project_id,i.id,i.task_id,ncode,p_title,p_description,'minor','open',auth.uid()) returning id into n;
  update public.quality_inspections set result='rejected',updated_at=now() where id=i.id;
  return n;
end; $$;
grant execute on function public.create_ncr_from_inspection(uuid,text,text) to authenticated;

-- Recalculate budget ledger from actual transactions --------------------------
create or replace function public.refresh_project_budget(p_project_id uuid)
returns void language plpgsql security definer set search_path=public as $$
begin
  update public.project_budgets b set
    actual_amount=coalesce((select sum(ct.amount) from public.cost_transactions ct where ct.project_id=b.project_id and ct.cost_code_id is not distinct from b.cost_code_id and ct.currency=b.currency and ct.transaction_type='actual'),0),
    committed_amount=coalesce((select sum(ct.amount) from public.cost_transactions ct where ct.project_id=b.project_id and ct.cost_code_id is not distinct from b.cost_code_id and ct.currency=b.currency and ct.transaction_type='commitment'),0),
    forecast_remaining=coalesce(
      b.forecast_override,
      greatest(
        0,
        greatest(
          b.budget_amount,
          coalesce((select sum(ct.amount) from public.cost_transactions ct where ct.project_id=b.project_id and ct.cost_code_id is not distinct from b.cost_code_id and ct.currency=b.currency and ct.transaction_type='commitment'),0)
        ) - coalesce((select sum(ct.amount) from public.cost_transactions ct where ct.project_id=b.project_id and ct.cost_code_id is not distinct from b.cost_code_id and ct.currency=b.currency and ct.transaction_type='actual'),0)
      )
    ),
    updated_at=now()
  where b.project_id=p_project_id;
end; $$;
grant execute on function public.refresh_project_budget(uuid) to authenticated;

create or replace function public.refresh_budget_after_cost_transaction() returns trigger language plpgsql security definer set search_path=public as $$
declare pid uuid;
begin
  if tg_op='DELETE' then pid:=old.project_id; else pid:=new.project_id; end if;
  perform public.refresh_project_budget(pid);
  if tg_op='DELETE' then return old; else return new; end if;
end $$;
drop trigger if exists cost_transactions_refresh_budget on public.cost_transactions;
create trigger cost_transactions_refresh_budget after insert or update or delete on public.cost_transactions for each row execute procedure public.refresh_budget_after_cost_transaction();

-- Procurement and subcontract commitments feed Project Controls automatically.
create or replace function public.sync_purchase_order_cost() returns trigger language plpgsql security definer set search_path=public as $$
declare ref_status text:=coalesce(new.status,'draft');
begin
  if new.project_id is null then return new; end if;
  if ref_status in ('approved','ordered','partially_received','received','completed') then
    insert into public.cost_transactions(company_id,project_id,transaction_type,reference_type,reference_id,description,amount,currency,transaction_date,created_by)
    values(new.company_id,new.project_id,'commitment','purchase_order',new.id,'Comandă '||coalesce(new.code,new.id::text)||' · '||coalesce(new.supplier,''),coalesce(new.total_value,0),coalesce(new.currency,'RON'),current_date,new.created_by)
    on conflict(company_id,reference_type,reference_id,transaction_type) do update set amount=excluded.amount,currency=excluded.currency,description=excluded.description;
  end if;
  if ref_status in ('received','completed') then
    insert into public.cost_transactions(company_id,project_id,transaction_type,reference_type,reference_id,description,amount,currency,transaction_date,created_by)
    values(new.company_id,new.project_id,'actual','purchase_order',new.id,'Recepție '||coalesce(new.code,new.id::text)||' · '||coalesce(new.supplier,''),coalesce(new.total_value,0),coalesce(new.currency,'RON'),current_date,new.created_by)
    on conflict(company_id,reference_type,reference_id,transaction_type) do update set amount=excluded.amount,currency=excluded.currency,description=excluded.description;
  end if;
  return new;
end $$;
drop trigger if exists purchase_orders_cost_control on public.purchase_orders;
create trigger purchase_orders_cost_control after insert or update of status,total_value,currency,project_id on public.purchase_orders for each row execute procedure public.sync_purchase_order_cost();

create or replace function public.sync_subcontract_cost() returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status in ('active','completed') then
    insert into public.cost_transactions(company_id,project_id,transaction_type,reference_type,reference_id,description,amount,currency,transaction_date,created_by)
    values(new.company_id,new.project_id,'commitment','subcontract',new.id,'Subcontract '||coalesce(new.code,new.id::text),coalesce(new.contract_value,0),coalesce(new.currency,'RON'),coalesce(new.start_date,current_date),new.created_by)
    on conflict(company_id,reference_type,reference_id,transaction_type) do update set amount=excluded.amount,currency=excluded.currency,description=excluded.description;
  end if;
  return new;
end $$;
drop trigger if exists subcontract_contract_cost_control on public.subcontractor_contracts;
create trigger subcontract_contract_cost_control after insert or update of status,contract_value,currency,project_id on public.subcontractor_contracts for each row execute procedure public.sync_subcontract_cost();

create or replace view public.project_cost_summary as
select p.id project_id,p.company_id,p.currency,p.contract_value,
  coalesce((select sum(co.price_impact) from public.change_orders co where co.project_id=p.id and co.status='approved' and co.currency=p.currency),0) approved_changes,
  coalesce((select sum(b.budget_amount) from public.project_budgets b where b.project_id=p.id and b.currency=p.currency),0) budget,
  coalesce((select sum(ct.amount) from public.cost_transactions ct where ct.project_id=p.id and ct.currency=p.currency and ct.transaction_type='commitment'),0) committed,
  coalesce((select sum(ct.amount) from public.cost_transactions ct where ct.project_id=p.id and ct.currency=p.currency and ct.transaction_type='actual'),0) actual,
  coalesce((select sum(b.forecast_remaining) from public.project_budgets b where b.project_id=p.id and b.currency=p.currency),0) forecast_remaining,
  coalesce((select sum(ct.amount) from public.cost_transactions ct where ct.project_id=p.id and ct.currency=p.currency and ct.transaction_type='actual'),0)+coalesce((select sum(b.forecast_remaining) from public.project_budgets b where b.project_id=p.id and b.currency=p.currency),0) eac,
  (p.contract_value+coalesce((select sum(co.price_impact) from public.change_orders co where co.project_id=p.id and co.status='approved' and co.currency=p.currency),0))-
    (coalesce((select sum(ct.amount) from public.cost_transactions ct where ct.project_id=p.id and ct.currency=p.currency and ct.transaction_type='actual'),0)+coalesce((select sum(b.forecast_remaining) from public.project_budgets b where b.project_id=p.id and b.currency=p.currency),0)) forecast_profit
from public.projects p;

-- Approved change orders can create an actual schedule milestone/task ----------
create or replace function public.sync_approved_change_order() returns trigger language plpgsql security definer set search_path=public as $$
declare v_template_key text:='change-order-'||new.id::text;
begin
  if new.status='approved' then
    insert into public.tasks(company_id,project_id,title,description,status,priority,start_date,due_date,progress,specialty,phase,sort_order,auto_generated,template_key,created_by,work_package,task_class)
    values(new.company_id,new.project_id,'Change order '||new.code||' — '||new.title,new.description,'todo','high',current_date,current_date+greatest(1,coalesce(new.time_impact_days,0)),0,'General','Change Management',999000,false,v_template_key,new.created_by,'Variații / Change Orders','core')
    on conflict(project_id,template_key) do update set
      title=excluded.title,description=excluded.description,due_date=excluded.due_date;

    if coalesce(new.cost_impact,0) <> 0 then
      insert into public.cost_transactions(company_id,project_id,transaction_type,reference_type,reference_id,description,amount,currency,transaction_date,created_by)
      values(new.company_id,new.project_id,'commitment','change_order',new.id,'Change order '||new.code||' · cost aprobat',new.cost_impact,new.currency,current_date,new.created_by)
      on conflict(company_id,reference_type,reference_id,transaction_type) do update set amount=excluded.amount,currency=excluded.currency,description=excluded.description;
    end if;
  elsif old.status='approved' and new.status is distinct from old.status then
    delete from public.cost_transactions where company_id=new.company_id and reference_type='change_order' and reference_id=new.id and transaction_type='commitment';
  end if;
  return new;
end; $$;
drop trigger if exists change_orders_approved_task on public.change_orders;
create trigger change_orders_approved_task after update of status on public.change_orders for each row execute procedure public.sync_approved_change_order();

-- Project portal ---------------------------------------------------------------
create or replace function public.create_portal_access(p_project_id uuid,p_label text,p_access_level text default 'client',p_expires_at timestamptz default null)
returns text language plpgsql security definer set search_path=public as $$
declare raw_token text; p_company uuid;
begin
  select company_id into p_company from public.projects where id=p_project_id;
  if p_company is null or not public.has_project_permission(p_project_id,'approve') then raise exception 'Not authorized'; end if;
  raw_token:=encode(gen_random_bytes(32),'hex');
  insert into public.portal_access_tokens(company_id,project_id,label,token_hash,access_level,expires_at,created_by)
  values(p_company,p_project_id,coalesce(nullif(trim(p_label),''),'Portal proiect'),encode(digest(raw_token,'sha256'),'hex'),coalesce(nullif(p_access_level,''),'client'),p_expires_at,auth.uid());
  return raw_token;
end; $$;
grant execute on function public.create_portal_access(uuid,text,text,timestamptz) to authenticated;

create or replace function public.get_portal_snapshot(p_token text)
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare a public.portal_access_tokens%rowtype; result jsonb;
begin
  select * into a from public.portal_access_tokens
  where token_hash=encode(digest(p_token,'sha256'),'hex') and revoked_at is null and (expires_at is null or expires_at>now());
  if not found then return null; end if;
  select jsonb_build_object(
    'project',jsonb_build_object('id',p.id,'code',p.code,'name',p.name,'status',p.status,'progress',p.progress,'deadline',p.deadline,'city',p.city,'county',p.county),
    'tasks',coalesce((select jsonb_agg(jsonb_build_object('title',t.title,'status',t.status,'progress',t.progress,'due_date',t.due_date,'specialty',t.specialty,'phase',t.phase) order by t.due_date nulls last) from public.tasks t where t.project_id=p.id and t.status<>'not_applicable' and (a.access_level<>'client' or t.task_class='core')),'[]'::jsonb),
    'rfis',coalesce((select jsonb_agg(jsonb_build_object('code',r.code,'subject',r.subject,'status',r.status,'due_date',r.due_date)) from public.rfis r where r.project_id=p.id),'[]'::jsonb),
    'submittals',coalesce((select jsonb_agg(jsonb_build_object('code',s.code,'title',s.title,'revision',s.revision,'status',s.status)) from public.submittals s where s.project_id=p.id),'[]'::jsonb),
    'reports',coalesce((select jsonb_agg(jsonb_build_object('report_date',sr.report_date,'progress_percent',sr.progress_percent,'summary',sr.summary) order by sr.report_date desc) from (select * from public.site_reports where project_id=p.id order by report_date desc limit 20) sr),'[]'::jsonb)
  ) into result from public.projects p where p.id=a.project_id;
  return result;
end; $$;
grant execute on function public.get_portal_snapshot(text) to anon,authenticated;

-- Audit log -------------------------------------------------------------------
create or replace function public.audit_row_change() returns trigger
language plpgsql security definer set search_path=public as $$
declare before_json jsonb; after_json jsonb; source_json jsonb; c uuid; p uuid; rid text;
begin
  before_json:=case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) else null end;
  after_json:=case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) else null end;
  source_json:=coalesce(after_json,before_json,'{}'::jsonb);
  begin c:=nullif(source_json->>'company_id','')::uuid; exception when others then c:=null; end;
  begin p:=nullif(source_json->>'project_id','')::uuid; exception when others then p:=null; end;
  rid:=coalesce(source_json->>'id',source_json->>'code','');
  insert into public.audit_logs(company_id,project_id,user_id,action,table_name,record_id,before_data,after_data)
  values(c,p,auth.uid(),lower(tg_op),tg_table_name,rid,before_json,after_json);
  if tg_op='DELETE' then return old; else return new; end if;
end; $$;

do $$ declare tbl text; begin
  foreach tbl in array array['projects','tasks','offers','purchase_orders','invoices','documents','quality_inspections','quality_ncrs','subcontractors','subcontractor_contracts','rfis','submittals','change_orders','project_budgets','cost_transactions'] loop
    execute format('drop trigger if exists audit_%I on public.%I',tbl,tbl);
    execute format('create trigger audit_%I after insert or update or delete on public.%I for each row execute procedure public.audit_row_change()',tbl,tbl);
  end loop;
end $$;

-- Auto-populate quality / risks for current projects ---------------------------
do $$ declare r record; begin
  for r in select id from public.projects loop
    perform public.rebuild_task_dependencies(r.id);
    perform public.generate_project_risks(r.id);
  end loop;
  for r in select id from public.tasks where status<>'not_applicable' loop
    perform public.ensure_task_quality_control(r.id);
  end loop;
end $$;
