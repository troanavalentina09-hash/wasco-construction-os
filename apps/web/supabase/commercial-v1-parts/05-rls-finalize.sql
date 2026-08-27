-- WASCO Commercial v1 — Part 05/05: RLS, grants, secure finalize/backfill
-- Requires Parts 01-04.

-- Global catalogs --------------------------------------------------------------
alter table public.project_system_catalog enable row level security;
drop policy if exists project_system_catalog_read on public.project_system_catalog;
create policy project_system_catalog_read on public.project_system_catalog for select to authenticated using (true);
alter table public.risk_templates enable row level security;
drop policy if exists risk_templates_read on public.risk_templates;
create policy risk_templates_read on public.risk_templates for select to authenticated using (true);
alter table public.saas_plan_catalog enable row level security;
drop policy if exists saas_plan_catalog_read on public.saas_plan_catalog;
create policy saas_plan_catalog_read on public.saas_plan_catalog for select to anon,authenticated using (is_active=true);

-- Company/project tables with direct company_id -------------------------------
do $$ declare tbl text; begin
  foreach tbl in array array[
    'project_members','task_dependencies','project_baselines','project_risks','quality_plans','quality_inspections','quality_ncrs',
    'subcontractors','subcontractor_contracts','subcontractor_documents','subcontractor_evaluations','rfis','submittals','approval_actions',
    'change_orders','cost_codes','project_budgets','cost_transactions','document_versions','transmittals','portal_access_tokens','support_access_grants'
  ] loop
    execute format('alter table public.%I enable row level security',tbl);
    execute format('drop policy if exists %I_member_select on public.%I',tbl,tbl);
    execute format('create policy %I_member_select on public.%I for select to authenticated using (public.is_company_member(company_id))',tbl,tbl);
  end loop;
end $$;

-- Project membership management
 drop policy if exists project_members_admin_write on public.project_members;
create policy project_members_admin_write on public.project_members for all to authenticated
using (
  public.is_company_admin(company_id)
  or exists(select 1 from public.projects p where p.id=project_id and p.company_id=company_id and (p.created_by=auth.uid() or p.project_manager_id=auth.uid()))
)
with check (
  public.is_company_admin(company_id)
  or exists(select 1 from public.projects p where p.id=project_id and p.company_id=company_id and (p.created_by=auth.uid() or p.project_manager_id=auth.uid()))
);

-- Scheduling and risks
 drop policy if exists task_dependencies_project_write on public.task_dependencies;
create policy task_dependencies_project_write on public.task_dependencies for all to authenticated using(public.has_project_permission(project_id,'edit')) with check(public.has_project_permission(project_id,'edit'));
 drop policy if exists project_baselines_project_write on public.project_baselines;
create policy project_baselines_project_write on public.project_baselines for all to authenticated using(public.has_project_permission(project_id,'edit')) with check(public.has_project_permission(project_id,'edit'));
 drop policy if exists project_risks_project_write on public.project_risks;
create policy project_risks_project_write on public.project_risks for all to authenticated using(public.has_project_permission(project_id,'edit')) with check(public.has_project_permission(project_id,'edit'));

-- Quality
 drop policy if exists quality_plans_project_write on public.quality_plans;
create policy quality_plans_project_write on public.quality_plans for all to authenticated using(public.has_project_permission(project_id,'quality')) with check(public.has_project_permission(project_id,'quality'));
 drop policy if exists quality_inspections_project_write on public.quality_inspections;
create policy quality_inspections_project_write on public.quality_inspections for all to authenticated using(public.has_project_permission(project_id,'quality')) with check(public.has_project_permission(project_id,'quality'));
 drop policy if exists quality_ncrs_project_write on public.quality_ncrs;
create policy quality_ncrs_project_write on public.quality_ncrs for all to authenticated using(public.has_project_permission(project_id,'quality')) with check(public.has_project_permission(project_id,'quality'));

-- Subcontractors / commercial
 drop policy if exists subcontractors_admin_write on public.subcontractors;
create policy subcontractors_admin_write on public.subcontractors for all to authenticated using(public.is_company_admin(company_id)) with check(public.is_company_admin(company_id));
 drop policy if exists subcontractor_contracts_project_write on public.subcontractor_contracts;
create policy subcontractor_contracts_project_write on public.subcontractor_contracts for all to authenticated using(public.has_project_permission(project_id,'subcontractors')) with check(public.has_project_permission(project_id,'subcontractors'));
 drop policy if exists subcontractor_documents_admin_write on public.subcontractor_documents;
create policy subcontractor_documents_admin_write on public.subcontractor_documents for all to authenticated using(public.is_company_admin(company_id)) with check(public.is_company_admin(company_id));
 drop policy if exists subcontractor_evaluations_project_write on public.subcontractor_evaluations;
create policy subcontractor_evaluations_project_write on public.subcontractor_evaluations for all to authenticated using(public.has_project_permission(project_id,'subcontractors')) with check(public.has_project_permission(project_id,'subcontractors'));

-- RFI / submittals / approval
 drop policy if exists rfis_project_write on public.rfis;
create policy rfis_project_write on public.rfis for all to authenticated using(public.has_project_permission(project_id,'edit')) with check(public.has_project_permission(project_id,'edit'));
 drop policy if exists submittals_project_write on public.submittals;
create policy submittals_project_write on public.submittals for all to authenticated using(public.has_project_permission(project_id,'edit')) with check(public.has_project_permission(project_id,'edit'));
 drop policy if exists approval_actions_project_write on public.approval_actions;
create policy approval_actions_project_write on public.approval_actions for all to authenticated using(public.has_project_permission(project_id,'approve')) with check(public.has_project_permission(project_id,'approve'));

-- Budget / changes
 drop policy if exists change_orders_budget_write on public.change_orders;
create policy change_orders_budget_write on public.change_orders for all to authenticated using(public.has_project_permission(project_id,'budget')) with check(public.has_project_permission(project_id,'budget'));
 drop policy if exists project_budgets_budget_write on public.project_budgets;
create policy project_budgets_budget_write on public.project_budgets for all to authenticated using(public.has_project_permission(project_id,'budget')) with check(public.has_project_permission(project_id,'budget'));
 drop policy if exists cost_transactions_budget_write on public.cost_transactions;
create policy cost_transactions_budget_write on public.cost_transactions for all to authenticated using(public.has_project_permission(project_id,'budget')) with check(public.has_project_permission(project_id,'budget'));
 drop policy if exists cost_codes_admin_write on public.cost_codes;
create policy cost_codes_admin_write on public.cost_codes for all to authenticated using(public.is_company_admin(company_id)) with check(public.is_company_admin(company_id));

-- Documents/transmittals
 drop policy if exists document_versions_project_write on public.document_versions;
create policy document_versions_project_write on public.document_versions for all to authenticated
using(public.is_company_member(company_id)) with check(public.is_company_member(company_id));
 drop policy if exists transmittals_project_write on public.transmittals;
create policy transmittals_project_write on public.transmittals for all to authenticated using(public.has_project_permission(project_id,'edit')) with check(public.has_project_permission(project_id,'edit'));
 drop policy if exists portal_access_admin_write on public.portal_access_tokens;
create policy portal_access_admin_write on public.portal_access_tokens for all to authenticated using(public.has_project_permission(project_id,'approve')) with check(public.has_project_permission(project_id,'approve'));

-- Child tables without company_id ---------------------------------------------
alter table public.project_baseline_tasks enable row level security;
drop policy if exists project_baseline_tasks_member on public.project_baseline_tasks;
create policy project_baseline_tasks_member on public.project_baseline_tasks for select to authenticated using(exists(select 1 from public.project_baselines b where b.id=baseline_id and public.is_company_member(b.company_id)));
drop policy if exists project_baseline_tasks_write on public.project_baseline_tasks;
create policy project_baseline_tasks_write on public.project_baseline_tasks for all to authenticated using(exists(select 1 from public.project_baselines b where b.id=baseline_id and public.has_project_permission(b.project_id,'edit'))) with check(exists(select 1 from public.project_baselines b where b.id=baseline_id and public.has_project_permission(b.project_id,'edit')));

alter table public.quality_checklist_items enable row level security;
drop policy if exists quality_checklist_items_member on public.quality_checklist_items;
create policy quality_checklist_items_member on public.quality_checklist_items for select to authenticated using(exists(select 1 from public.quality_inspections i where i.id=inspection_id and public.is_company_member(i.company_id)));
drop policy if exists quality_checklist_items_write on public.quality_checklist_items;
create policy quality_checklist_items_write on public.quality_checklist_items for all to authenticated using(exists(select 1 from public.quality_inspections i where i.id=inspection_id and public.has_project_permission(i.project_id,'quality'))) with check(exists(select 1 from public.quality_inspections i where i.id=inspection_id and public.has_project_permission(i.project_id,'quality')));

alter table public.change_order_items enable row level security;
drop policy if exists change_order_items_member on public.change_order_items;
create policy change_order_items_member on public.change_order_items for select to authenticated using(exists(select 1 from public.change_orders c where c.id=change_order_id and public.is_company_member(c.company_id)));
drop policy if exists change_order_items_write on public.change_order_items;
create policy change_order_items_write on public.change_order_items for all to authenticated using(exists(select 1 from public.change_orders c where c.id=change_order_id and public.has_project_permission(c.project_id,'budget'))) with check(exists(select 1 from public.change_orders c where c.id=change_order_id and public.has_project_permission(c.project_id,'budget')));

alter table public.transmittal_documents enable row level security;
drop policy if exists transmittal_documents_member on public.transmittal_documents;
create policy transmittal_documents_member on public.transmittal_documents for select to authenticated using(exists(select 1 from public.transmittals t where t.id=transmittal_id and public.is_company_member(t.company_id)));
drop policy if exists transmittal_documents_write on public.transmittal_documents;
create policy transmittal_documents_write on public.transmittal_documents for all to authenticated using(exists(select 1 from public.transmittals t where t.id=transmittal_id and public.has_project_permission(t.project_id,'edit'))) with check(exists(select 1 from public.transmittals t where t.id=transmittal_id and public.has_project_permission(t.project_id,'edit')));

-- Audit is immutable to normal users ------------------------------------------
alter table public.audit_logs enable row level security;
drop policy if exists audit_logs_member_select on public.audit_logs;
create policy audit_logs_member_select on public.audit_logs for select to authenticated using(public.is_company_member(company_id));
revoke insert,update,delete on public.audit_logs from authenticated,anon;

alter table public.app_events enable row level security;
drop policy if exists app_events_member_select on public.app_events;
create policy app_events_member_select on public.app_events for select to authenticated using(public.is_company_member(company_id));
revoke insert,update,delete on public.app_events from authenticated,anon;

-- SaaS metadata ---------------------------------------------------------------
alter table public.company_subscriptions enable row level security;
drop policy if exists company_subscriptions_member_select on public.company_subscriptions;
create policy company_subscriptions_member_select on public.company_subscriptions for select to authenticated using(public.is_company_member(company_id));
revoke insert,update,delete on public.company_subscriptions from authenticated,anon;
alter table public.usage_counters enable row level security;
drop policy if exists usage_counters_member_select on public.usage_counters;
create policy usage_counters_member_select on public.usage_counters for select to authenticated using(public.is_company_member(company_id));
revoke insert,update,delete on public.usage_counters from authenticated,anon;
alter table public.ai_usage_log enable row level security;
drop policy if exists ai_usage_log_member_select on public.ai_usage_log;
create policy ai_usage_log_member_select on public.ai_usage_log for select to authenticated using(public.is_company_member(company_id));
revoke insert,update,delete on public.ai_usage_log from authenticated,anon;

-- GDPR requests: user can create/read own, cannot silently complete them --------
alter table public.data_requests enable row level security;
drop policy if exists data_requests_own_select on public.data_requests;
create policy data_requests_own_select on public.data_requests for select to authenticated using(user_id=auth.uid());
drop policy if exists data_requests_own_insert on public.data_requests;
create policy data_requests_own_insert on public.data_requests for insert to authenticated with check(user_id=auth.uid());
revoke update,delete on public.data_requests from authenticated,anon;

-- Views use caller permissions where supported ---------------------------------
do $$ begin
  begin execute 'alter view public.project_cost_summary set (security_invoker=true)'; exception when others then null; end;
end $$;
grant select on public.project_cost_summary to authenticated;
revoke all on public.company_subscription_summary from anon,authenticated;

alter table public.api_rate_windows enable row level security;
drop policy if exists api_rate_windows_no_direct_access on public.api_rate_windows;
-- No direct authenticated table policy: callers can only use consume_rate_limit().
revoke all on public.api_rate_windows from anon,authenticated;

-- Table grants ----------------------------------------------------------------
grant select on public.project_system_catalog,public.risk_templates,public.saas_plan_catalog to authenticated;
grant select,insert,update,delete on public.project_members,public.task_dependencies,public.project_baselines,public.project_baseline_tasks,public.project_risks,public.quality_plans,public.quality_inspections,public.quality_checklist_items,public.quality_ncrs,public.subcontractors,public.subcontractor_contracts,public.subcontractor_documents,public.subcontractor_evaluations,public.rfis,public.submittals,public.approval_actions,public.change_orders,public.change_order_items,public.cost_codes,public.project_budgets,public.cost_transactions,public.document_versions,public.transmittals,public.transmittal_documents,public.portal_access_tokens to authenticated;
grant select on public.support_access_grants to authenticated;
grant select on public.audit_logs,public.app_events,public.company_subscriptions,public.usage_counters,public.ai_usage_log to authenticated;
grant select,insert on public.data_requests to authenticated;

-- Existing project settings remain backward compatible. Rebuild the operational
-- graph now that system filters, risks and QA are available.
do $$ declare r record; begin
  for r in select id from public.projects loop
    perform public.generate_project_tasks(r.id);
  end loop;
end $$;

-- Validation markers used by the smoke test.
do $$ declare n integer; begin
  select count(*) into n from public.project_system_catalog where is_active=true;
  if n<350 then raise exception 'System catalog incomplete: %',n; end if;
  select count(*) into n from public.risk_templates where is_active=true;
  if n<15 then raise exception 'Risk catalog incomplete: %',n; end if;
end $$;
