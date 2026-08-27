import EntityWorkspace, { type ColumnConfig, type FieldConfig, type FilterConfig } from "@/components/crud/entity-workspace";
import PageHeader from "@/components/shared/page-header";
import WorkPackageBulkActions from "@/components/tasks/work-package-bulk-actions";
import { getAppContext } from "@/lib/app-context";
import { PROJECT_SPECIALTIES } from "@/lib/project-specialties";
import { createClient } from "@/lib/supabase/server";

const taskStatusOptions = [
  { value: "todo", label: "De făcut" },
  { value: "in_progress", label: "În lucru" },
  { value: "blocked", label: "Blocat" },
  { value: "done", label: "Finalizat" },
  { value: "not_applicable", label: "Nu se aplică" },
];

export default async function PlanningPage() {
  const context = await getAppContext();
  const supabase = await createClient();
  const [tasksRes, projectsRes, teamsRes, membersRes] = await Promise.all([
    supabase
      .from("tasks")
      .select("*,projects(name),teams(name)")
      .eq("company_id", context.companyId)
      .order("due_date", { ascending: true })
      .order("sort_order", { ascending: true }),
    supabase.from("projects").select("id,name").eq("company_id", context.companyId).neq("status", "archived").order("name"),
    supabase.from("teams").select("id,name").eq("company_id", context.companyId).eq("status", "active").order("name"),
    supabase.from("company_members").select("user_id").eq("company_id", context.companyId).eq("is_active", true),
  ]);

  const projectOptions = (projectsRes.data ?? []).map((project) => ({ value: project.id, label: project.name }));
  const teamOptions = (teamsRes.data ?? []).map((team) => ({ value: team.id, label: team.name }));
  const memberIds = (membersRes.data ?? []).map((member) => member.user_id).filter(Boolean);
  const { data: memberProfiles } = memberIds.length
    ? await supabase.from("profiles").select("id,first_name,last_name,email").in("id", memberIds)
    : { data: [] as { id: string; first_name: string | null; last_name: string | null; email: string | null }[] };
  const profileMap = new Map((memberProfiles ?? []).map((profile) => [profile.id, profile]));
  const memberOptions = memberIds.map((userId) => {
    const profile = profileMap.get(userId);
    const name = `${profile?.first_name ?? ""} ${profile?.last_name ?? ""}`.trim() || profile?.email || "Utilizator";
    return { value: userId, label: name };
  });
  const rows = (tasksRes.data ?? []).map((task) => {
    const projectRelation = task.projects as { name?: string } | { name?: string }[] | null;
    const teamRelation = task.teams as { name?: string } | { name?: string }[] | null;
    const assigneeProfile = task.assignee_user_id ? profileMap.get(String(task.assignee_user_id)) : null;
    const assigneeDisplay = assigneeProfile
      ? (`${assigneeProfile.first_name ?? ""} ${assigneeProfile.last_name ?? ""}`.trim() || assigneeProfile.email || "Utilizator")
      : (task.assignee_name ?? "—");
    return {
      ...task,
      project_name: (Array.isArray(projectRelation) ? projectRelation[0] : projectRelation)?.name ?? "—",
      team_name: (Array.isArray(teamRelation) ? teamRelation[0] : teamRelation)?.name ?? "—",
      assignee_display: assigneeDisplay,
    };
  });

  const phaseOptions = [...new Set(rows.map((task) => String(task.phase ?? "")).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "ro"))
    .map((value) => ({ value, label: value }));

  const packageCombinationMap = new Map<string, { projectId: string; projectName: string; specialty: string; workPackage: string }>();
  for (const task of rows) {
    if (task.task_class !== "conditional" || !task.project_id || !task.specialty || !task.work_package) continue;
    const item = { projectId: String(task.project_id), projectName: String(task.project_name), specialty: String(task.specialty), workPackage: String(task.work_package) };
    packageCombinationMap.set(`${item.projectId}|${item.specialty}|${item.workPackage}`, item);
  }
  const packageCombinations = [...packageCombinationMap.values()];

  const fields: FieldConfig[] = [
    { key: "title", label: "Task", required: true, colSpan: 2 },
    { key: "project_id", label: "Proiect", type: "select", options: projectOptions },
    { key: "specialty", label: "Specialitate", type: "select", options: ["General", ...PROJECT_SPECIALTIES].map((value) => ({ value, label: value })) },
    { key: "phase", label: "Fază" },
    { key: "work_package", label: "Pachet de lucrări" },
    { key: "task_class", label: "Tip task", type: "select", defaultValue: "core", options: [
      { value: "core", label: "Obligatoriu / proces de bază" },
      { value: "conditional", label: "Condițional" },
    ] },
    { key: "team_id", label: "Echipă", type: "select", options: teamOptions },
    { key: "assignee_user_id", label: "Responsabil (cont)", type: "select", options: memberOptions },
    { key: "assignee_name", label: "Responsabil extern / text" },
    { key: "status", label: "Status", type: "select", required: true, defaultValue: "todo", options: taskStatusOptions },
    { key: "priority", label: "Prioritate", type: "select", required: true, defaultValue: "medium", options: [
      { value: "low", label: "Scăzută" },
      { value: "medium", label: "Medie" },
      { value: "high", label: "Ridicată" },
      { value: "urgent", label: "Urgentă" },
    ] },
    { key: "start_date", label: "Start", type: "date" },
    { key: "due_date", label: "Termen", type: "date" },
    { key: "progress", label: "Progres %", type: "number", defaultValue: 0, min: 0, max: 100, step: 1 },
    { key: "applicability", label: "Când se aplică", type: "textarea", colSpan: 2 },
    { key: "description", label: "Descriere / criteriu de închidere", type: "textarea", colSpan: 2 },
  ];

  const columns: ColumnConfig[] = [
    { key: "title", label: "Task" },
    { key: "project_name", label: "Proiect" },
    { key: "specialty", label: "Specialitate" },
    { key: "work_package", label: "Pachet" },
    { key: "phase", label: "Fază" },
    { key: "task_class", label: "Tip" },
    { key: "team_name", label: "Echipă" },
    { key: "assignee_display", label: "Responsabil" },
    { key: "status", label: "Status", kind: "status" },
    { key: "progress", label: "Progres", kind: "percent" },
    { key: "due_date", label: "Termen", kind: "date" },
  ];

  const filters: FilterConfig[] = [
    { key: "project_id", label: "Proiect", options: projectOptions },
    { key: "specialty", label: "Specialitate", options: ["General", ...PROJECT_SPECIALTIES].map((value) => ({ value, label: value })) },
    { key: "phase", label: "Fază", options: phaseOptions },
    { key: "task_class", label: "Tip", options: [
      { value: "core", label: "De bază" },
      { value: "conditional", label: "Condițional" },
    ] },
    { key: "status", label: "Status", options: taskStatusOptions },
  ];

  return (
    <main className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">
      <PageHeader
        eyebrow="Planificare"
        title="Taskuri & termene"
        description="WASCO generează automat întregul catalog operațional pentru specialitățile proiectului. Pachetele care nu există în lucrare se păstrează în bibliotecă și se marchează «Nu se aplică»."
      />
      <WorkPackageBulkActions combinations={packageCombinations} />
      <EntityWorkspace
        table="tasks"
        rows={rows as (Record<string, unknown> & { id: string })[]}
        fields={fields}
        columns={columns}
        filters={filters}
        pageSize={100}
        insertValues={{ company_id: context.companyId, created_by: context.userId, auto_generated: false, task_class: "core" }}
        updateValues={{ updated_at: new Date().toISOString() }}
        searchKeys={["title", "project_name", "specialty", "phase", "work_package", "team_name", "assignee_display", "assignee_name", "description", "applicability"]}
        addLabel="Task nou"
        notifyAssigneeOnSave
      />
    </main>
  );
}
