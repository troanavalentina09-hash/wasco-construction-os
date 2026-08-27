"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

export default function OnboardingForm() {
  const router = useRouter();

  const [companyName, setCompanyName] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setErrorMessage("");

    const supabase = createClient();

    const { error } = await supabase.rpc(
      "create_company_for_current_user",
      {
        company_name: companyName,
      },
    );

    if (error) {
      setErrorMessage(error.message);
      setLoading(false);
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label
          htmlFor="companyName"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Denumirea companiei
        </label>

        <input
          id="companyName"
          value={companyName}
          onChange={(event) => setCompanyName(event.target.value)}
          placeholder="Exemplu: Compania Mea SRL"
          minLength={2}
          required
          className="h-12 w-full rounded-xl border border-slate-200 px-4 outline-none focus:border-cyan-500"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="h-12 w-full rounded-xl bg-slate-950 font-semibold text-white disabled:opacity-60"
      >
        {loading ? "Se creează..." : "Creează compania"}
      </button>

      {errorMessage && (
        <p className="text-sm font-medium text-red-600">
          {errorMessage}
        </p>
      )}
    </form>
  );
}