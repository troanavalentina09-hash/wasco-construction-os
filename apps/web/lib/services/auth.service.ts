import { createClient } from "@/lib/supabase/client";

export type RegisterData = {
  fullName: string;
  email: string;
  password: string;
  acceptedLegal?: boolean;
};

export type LoginData = {
  email: string;
  password: string;
};

export async function register(data: RegisterData) {
  const supabase = createClient();
  const parts = data.fullName.trim().split(/\s+/).filter(Boolean);
  const firstName = parts.shift() ?? "";
  const lastName = parts.join(" " );

  return supabase.auth.signUp({
    email: data.email.trim(),
    password: data.password,
    options: {
      data: {
        full_name: data.fullName.trim(),
        first_name: firstName,
        last_name: lastName,
        legal_terms_accepted_at: data.acceptedLegal ? new Date().toISOString() : null,
        legal_version: data.acceptedLegal ? "2026-08-commercial-v1" : null,
      },
    },
  });
}

export async function login(data: LoginData) {
  const supabase = createClient();

  return supabase.auth.signInWithPassword({
    email: data.email,
    password: data.password,
  });
}

export async function logout() {
  const supabase = createClient();

  return supabase.auth.signOut();
}