import type { SupabaseClient } from "@supabase/supabase-js";

import {
  getProjectById,
  getProjectsByCompany,
} from "@/repositories/projects/project.repository";

export async function listCompanyProjects(
  supabase: SupabaseClient,
  companyId: string,
) {
  return getProjectsByCompany(supabase, companyId);
}

export async function findCompanyProject(
  supabase: SupabaseClient,
  companyId: string,
  projectId: string,
) {
  return getProjectById(supabase, companyId, projectId);
}