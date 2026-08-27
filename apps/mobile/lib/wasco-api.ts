import { wascoApiJson } from "@wasco/api-client";
import { supabase } from "@/lib/supabase";

export const WASCO_API_URL = (process.env.EXPO_PUBLIC_WASCO_API_URL || "").replace(/\/+$/, "");

export async function apiJson<T = any>(path: string, init?: RequestInit): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Sesiunea WASCO a expirat.");
  return wascoApiJson<T>(WASCO_API_URL, token, path, init);
}
