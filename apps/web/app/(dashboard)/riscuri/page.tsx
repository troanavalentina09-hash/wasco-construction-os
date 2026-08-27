/* eslint-disable @typescript-eslint/no-explicit-any */
import PageHeader from "@/components/shared/page-header";
import EntityWorkspace, { type ColumnConfig, type FieldConfig, type FilterConfig } from "@/components/crud/entity-workspace";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

export default async function RisksPage() {
  const context = await getAppContext();
  const supabase = await createClient();
  const [risksRes, projectsRes, tasksRes, membersRes] = await Promise.all([
    supabase.from("project_risks").select("*,projects(name),tasks(title)").eq("company_id", context.companyId).order("created_at", { ascending: false }),
    supabase.from("projects").select("id,name").eq("company_id", context.companyId).neq("status", "archived").order("name"),
    supabase.from("tasks").select("id,title,project_id").eq("company_id", context.companyId).neq("status", "not_applicable").order("title").limit(3000),
    supabase.from("company_members").select("user_id").eq("company_id", context.companyId).eq("is_active", true),
  ]);
  const memberIds = (membersRes.data ?? []).map((m) => m.user_id);
  const profiles = memberIds.length ? (await supabase.from("profiles").select("id,first_name,last_name,email").in("id", memberIds)).data ?? [] : [];
  const memberOptions = profiles.map((p) => ({ value: p.id, label: `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim() || p.email || "Utilizator" }));
  const projects = projectsRes.data ?? [];
  const tasks = tasksRes.data ?? [];
  const rows = (risksRes.data ?? []).map((risk) => {
    const pr = Array.isArray(risk.projects) ? risk.projects[0] : risk.projects;
    const tr = Array.isArray(risk.tasks) ? risk.tasks[0] : risk.tasks;
    return { ...risk, project_name: pr?.name ?? "—", task_name: tr?.title ?? "—", score: Number(risk.probability ?? 0) * Number(risk.impact ?? 0) };
  });
  const projectOptions = projects.map((p) => ({ value: p.id, label: p.name }));
  const fields: FieldConfig[] = [
    { key: "project_id", label: "Proiect", type: "select", required: true, options: projectOptions },
    { key: "task_id", label: "Task asociat", type: "select", options: tasks.map((t) => ({ value: t.id, label: t.title })) },
    { key: "category", label: "Categorie", required: true, defaultValue: "Tehnic" },
    { key: "title", label: "Risc", required: true, colSpan: 2 },
    { key: "cause", label: "Cauză", type: "textarea", colSpan: 2 },
    { key: "consequence", label: "Consecință", type: "textarea", colSpan: 2 },
    { key: "preventive_action", label: "Măsuri preventive", type: "textarea", colSpan: 2 },
    { key: "contingency_action", label: "Plan de răspuns", type: "textarea", colSpan: 2 },
    { key: "evidence_required", label: "Dovadă / document necesar", type: "textarea", colSpan: 2 },
    { key: "probability", label: "Probabilitate 1–5", type: "number", required: true, defaultValue: 2, min: 1, max: 5 },
    { key: "impact", label: "Impact 1–5", type: "number", required: true, defaultValue: 3, min: 1, max: 5 },
    { key: "owner_user_id", label: "Responsabil", type: "select", options: memberOptions },
    { key: "due_date", label: "Termen", type: "date" },
    { key: "status", label: "Status", type: "select", required: true, defaultValue: "open", options: ["open","mitigating","accepted","closed"].map((value) => ({ value, label: value })) },
  ];
  const columns: ColumnConfig[] = [
    { key: "title", label: "Risc" }, { key: "project_name", label: "Proiect" }, { key: "category", label: "Categorie" }, { key: "score", label: "Scor", kind: "number" }, { key: "status", label: "Status", kind: "status" }, { key: "due_date", label: "Termen", kind: "date" }, { key: "task_name", label: "Task" },
  ];
  const filters: FilterConfig[] = [{ key: "project_id", label: "Proiect", options: projectOptions }, { key: "status", label: "Status", options: ["open","mitigating","accepted","closed"].map((value) => ({ value, label: value })) }];
  return <main className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8"><PageHeader eyebrow="Risk Engine" title="Registru de riscuri" description="Riscuri generate automat din taskuri și sisteme, plus riscuri introduse manual. Scor = probabilitate × impact."/><EntityWorkspace table="project_risks" rows={rows as any} fields={fields} columns={columns} filters={filters} pageSize={100} insertValues={{ company_id: context.companyId, created_by: context.userId, auto_generated: false }} updateValues={{ updated_at: new Date().toISOString() }} searchKeys={["title","project_name","category","cause","consequence","preventive_action","task_name"]} addLabel="Risc nou"/></main>;
}
