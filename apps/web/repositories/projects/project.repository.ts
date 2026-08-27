import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  Project,
  ProjectClient,
  ProjectPriority,
  ProjectStatus,
} from "@/types/projects";

type ProjectRow = {
  id: string;
  company_id: string;
  client_id: string | null;
  code: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  priority: ProjectPriority;
  category: string | null;
  project_manager_id: string | null;
  address: string | null;
  city: string | null;
  county: string | null;
  country: string;
  start_date: string | null;
  deadline: string | null;
  completion_date: string | null;
  contract_value: number | string;
  estimated_cost: number | string;
  currency: string;
  progress: number | string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  clients: ProjectClient | ProjectClient[] | null;
};

function mapProject(row: ProjectRow): Project {
  const client = Array.isArray(row.clients)
    ? row.clients[0] ?? null
    : row.clients;

  return {
    id: row.id,
    companyId: row.company_id,
    clientId: row.client_id,
    code: row.code,
    name: row.name,
    description: row.description,
    status: row.status,
    priority: row.priority,
    category: row.category,
    projectManagerId: row.project_manager_id,
    address: row.address,
    city: row.city,
    county: row.county,
    country: row.country,
    startDate: row.start_date,
    deadline: row.deadline,
    completionDate: row.completion_date,
    contractValue: Number(row.contract_value ?? 0),
    estimatedCost: Number(row.estimated_cost ?? 0),
    currency: row.currency,
    progress: Number(row.progress ?? 0),
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    client,
  };
}

const projectSelect = `
  id,
  company_id,
  client_id,
  code,
  name,
  description,
  status,
  priority,
  category,
  project_manager_id,
  address,
  city,
  county,
  country,
  start_date,
  deadline,
  completion_date,
  contract_value,
  estimated_cost,
  currency,
  progress,
  created_by,
  created_at,
  updated_at,
  clients (
    id,
    name
  )
`;

export async function getProjectsByCompany(
  supabase: SupabaseClient,
  companyId: string,
): Promise<Project[]> {
  const { data, error } = await supabase
    .from("projects")
    .select(projectSelect)
    .eq("company_id", companyId)
    .neq("status", "archived")
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as ProjectRow[]).map(mapProject);
}

export async function getProjectById(
  supabase: SupabaseClient,
  companyId: string,
  projectId: string,
): Promise<Project | null> {
  const { data, error } = await supabase
    .from("projects")
    .select(projectSelect)
    .eq("company_id", companyId)
    .eq("id", projectId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return data ? mapProject(data as ProjectRow) : null;
}