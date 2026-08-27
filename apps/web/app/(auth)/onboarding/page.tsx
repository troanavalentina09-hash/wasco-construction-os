import { redirect } from "next/navigation";

import OnboardingForm from "@/components/auth/onboarding-form";
import { createClient } from "@/lib/supabase/server";

export default async function OnboardingPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: membership } = await supabase
    .from("company_members")
    .select("company_id")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .maybeSingle();

  if (membership) {
    redirect("/dashboard");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm">
        <p className="text-sm font-semibold text-cyan-700">WASCO</p>

        <h1 className="mt-2 text-3xl font-black">
          Creează compania
        </h1>

        <p className="mb-8 mt-2 text-slate-500">
          Vei deveni automat proprietarul companiei.
        </p>

        <OnboardingForm />
      </section>
    </main>
  );
}