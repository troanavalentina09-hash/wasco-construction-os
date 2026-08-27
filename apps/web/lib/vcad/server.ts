import { createClient as createBrowserStyleClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export const VCAD_STORAGE_BUCKET = "project-files";
export const VCAD_VERSION = "2.3.8.5";

/*
 * Endpointul TUS (resumable upload) al Supabase Storage. `createSignedUploadUrl`
 * întoarce doar un token de semnătură, nu și adresa completă a endpointului
 * resumabil - clientul (`lib/vcad/resumable-upload.ts`) are nevoie de amândouă
 * ca să pornească upload-ul. Fără acest câmp, ticketul de upload e incomplet
 * și clientul respinge upload-ul cu "Ticketul de upload V-CAD nu conține
 * endpointul TUS sau semnătura."
 */
export function vcadResumableUploadEndpoint(): string {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) throw new Error("Lipsește NEXT_PUBLIC_SUPABASE_URL.");
  return `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/upload/resumable`;
}

export function safeCadFileName(name: string) {
  return name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_+/g, "_").slice(-180) || "drawing.dwg";
}
export function cadFormat(name: string): "dwg" | "dxf" | "zip" | null {
  const ext = name.toLowerCase().split(".").pop();
  return ext === "dwg" || ext === "dxf" || ext === "zip" ? ext : null;
}

async function requestSupabase(request?: Request) {
  const authorization = request?.headers.get("authorization")?.trim() ?? "";
  const token = authorization.toLowerCase().startsWith("bearer ") ? authorization.slice(7).trim() : "";
  if (!token) return { supabase: await createClient(), token: null as string | null };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Lipsesc variabilele Supabase publice.");
  const supabase = createBrowserStyleClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  return { supabase, token };
}

export async function getVcadRequestContext(request?: Request) {
  const { supabase, token } = await requestSupabase(request);
  const { data: authData } = token ? await supabase.auth.getUser(token) : await supabase.auth.getUser();
  const user = authData.user;
  if (!user) return { supabase, user: null, companyId: null } as const;
  const { data: membership } = await supabase.from("company_members").select("company_id").eq("user_id", user.id).eq("is_active", true).maybeSingle();
  return { supabase, user, companyId: membership?.company_id ?? null } as const;
}

export async function projectBelongsToCompany(supabase: any, projectId: string, companyId: string) {
  const { data, error } = await supabase.from("projects").select("id").eq("id", projectId).eq("company_id", companyId).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}
