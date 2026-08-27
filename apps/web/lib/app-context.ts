import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AppContext = {
  userId: string;
  email: string;
  companyId: string;
  companyName: string;
  role: string;
  firstName: string;
  lastName: string;
  jobTitle: string;
};

export async function getAppContext(): Promise<AppContext> {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  const user = authData.user;

  if (!user) redirect("/login");

  const [{ data: profile }, { data: membership }] = await Promise.all([
    supabase
      .from("profiles")
      .select("first_name,last_name,job_title")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("company_members")
      .select("company_id,role,companies(name)")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle(),
  ]);

  if (!membership) redirect("/onboarding");

  const companyRelation = membership.companies as
    | { name?: string | null }
    | { name?: string | null }[]
    | null;
  const company = Array.isArray(companyRelation)
    ? companyRelation[0]
    : companyRelation;

  return {
    userId: user.id,
    email: user.email ?? "",
    companyId: membership.company_id,
    companyName: company?.name ?? "Companie",
    role: membership.role ?? "member",
    firstName: profile?.first_name ?? "",
    lastName: profile?.last_name ?? "",
    jobTitle: profile?.job_title ?? "",
  };
}
