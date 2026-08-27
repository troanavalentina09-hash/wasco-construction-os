-- WASCO ERP comprehensive task catalog — finalize
-- Run only after all template batches.

-- Remove only untouched automatic tasks from retired templates. Manual work and operational history stay intact.
delete from public.tasks t
where t.auto_generated = true
  and t.status = 'todo'
  and coalesce(t.progress,0) = 0
  and t.team_id is null
  and nullif(trim(coalesce(t.assignee_name,'')),'') is null
  and not exists (
    select 1 from public.project_task_templates tpl
    where tpl.template_key = t.template_key and tpl.is_active = true
  );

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
  if not found then raise exception 'Project not found'; end if;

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

  delete from public.tasks
  where project_id = project_row.id
    and auto_generated = true
    and specialty <> 'General'
    and not (specialty = any(selected_specialties))
    and status in ('todo','not_applicable')
    and coalesce(progress,0) = 0
    and team_id is null
    and nullif(trim(coalesce(assignee_name,'')),'') is null;

  insert into public.tasks (
    company_id, project_id, title, description, status, priority, start_date, due_date, progress,
    specialty, phase, sort_order, auto_generated, template_key, created_by,
    work_package, task_class, applicability, source_ref, predecessor_template_key, catalog_version
  )
  select
    project_row.company_id,
    project_row.id,
    tpl.title,
    tpl.description,
    'todo',
    (case when project_row.priority = 'urgent' and tpl.priority <> 'high' then 'high' else tpl.priority end)::public.task_priority,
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
    project_row.created_by,
    tpl.work_package,
    tpl.task_class,
    tpl.applicability,
    tpl.source_ref,
    tpl.predecessor_template_key,
    tpl.catalog_version
  from public.project_task_templates tpl
  where tpl.is_active = true
    and (tpl.specialty = 'GENERAL' or tpl.specialty = any(selected_specialties))
  on conflict (project_id, template_key) do update set
    title = excluded.title,
    description = excluded.description,
    priority = case
      when public.tasks.status in ('todo','not_applicable') and coalesce(public.tasks.progress,0) = 0 then excluded.priority
      else public.tasks.priority
    end,
    start_date = case
      when public.tasks.status in ('todo','not_applicable') and coalesce(public.tasks.progress,0) = 0 then excluded.start_date
      else public.tasks.start_date
    end,
    due_date = case
      when public.tasks.status in ('todo','not_applicable') and coalesce(public.tasks.progress,0) = 0 then excluded.due_date
      else public.tasks.due_date
    end,
    specialty = excluded.specialty,
    phase = excluded.phase,
    sort_order = excluded.sort_order,
    work_package = excluded.work_package,
    task_class = excluded.task_class,
    applicability = excluded.applicability,
    source_ref = excluded.source_ref,
    predecessor_template_key = excluded.predecessor_template_key,
    catalog_version = excluded.catalog_version,
    auto_generated = true;

  get diagnostics affected_count = row_count;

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

alter table public.project_task_templates enable row level security;
drop policy if exists project_task_templates_read on public.project_task_templates;
create policy project_task_templates_read on public.project_task_templates
for select to authenticated using (true);
grant select on public.project_task_templates to authenticated;

-- Rebuild automatic plans for all current projects using the comprehensive catalog.
do $$
declare rec record;
begin
  for rec in select id from public.projects loop
    perform public.generate_project_tasks(rec.id);
  end loop;
end $$;
