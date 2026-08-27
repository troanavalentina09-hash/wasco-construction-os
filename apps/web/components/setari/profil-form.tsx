"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type ProfileFormProps = {
  userId: string;
  firstName: string;
  lastName: string;
  phone: string;
  jobTitle: string;
};

export default function ProfileForm({
  userId,
  firstName,
  lastName,
  phone,
  jobTitle,
}: ProfileFormProps) {
  const router = useRouter();

  const [form, setForm] = useState({
    firstName,
    lastName,
    phone,
    jobTitle,
  });

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setIsSaving(true);
    setSuccessMessage("");
    setErrorMessage("");

    const supabase = createClient();

    const { error } = await supabase
      .from("profiles")
      .update({
        first_name: form.firstName.trim(),
        last_name: form.lastName.trim(),
        phone: form.phone.trim() || null,
        job_title: form.jobTitle.trim() || null,
      })
      .eq("id", userId);

    if (error) {
      setErrorMessage(error.message);
      setIsSaving(false);
      return;
    }

    setSuccessMessage("Profilul a fost actualizat.");
    setIsEditing(false);
    setIsSaving(false);
    router.refresh();
  }

  function cancelEditing() {
    setForm({
      firstName,
      lastName,
      phone,
      jobTitle,
    });

    setErrorMessage("");
    setSuccessMessage("");
    setIsEditing(false);
  }

  if (!isEditing) {
    return (
      <div className="space-y-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Nume
          </p>

          <p className="mt-1 font-semibold">
            {[form.firstName, form.lastName].filter(Boolean).join(" ") ||
              "Nespecificat"}
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Funcție
          </p>

          <p className="mt-1">
            {form.jobTitle || "Nespecificată"}
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Telefon
          </p>

          <p className="mt-1">
            {form.phone || "Nespecificat"}
          </p>
        </div>

        {successMessage && (
          <p className="text-sm font-medium text-emerald-700">
            {successMessage}
          </p>
        )}

        <button
          type="button"
          onClick={() => {
            setSuccessMessage("");
            setErrorMessage("");
            setIsEditing(true);
          }}
          className="h-11 w-full rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          Editează profilul
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label
          htmlFor="firstName"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Prenume
        </label>

        <input
          id="firstName"
          value={form.firstName}
          onChange={(event) =>
            setForm((currentForm) => ({
              ...currentForm,
              firstName: event.target.value,
            }))
          }
          required
          className="h-11 w-full rounded-xl border border-slate-200 px-4 outline-none transition focus:border-cyan-500"
        />
      </div>

      <div>
        <label
          htmlFor="lastName"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Nume
        </label>

        <input
          id="lastName"
          value={form.lastName}
          onChange={(event) =>
            setForm((currentForm) => ({
              ...currentForm,
              lastName: event.target.value,
            }))
          }
          required
          className="h-11 w-full rounded-xl border border-slate-200 px-4 outline-none transition focus:border-cyan-500"
        />
      </div>

      <div>
        <label
          htmlFor="jobTitle"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Funcție
        </label>

        <input
          id="jobTitle"
          value={form.jobTitle}
          onChange={(event) =>
            setForm((currentForm) => ({
              ...currentForm,
              jobTitle: event.target.value,
            }))
          }
          placeholder="Exemplu: Project Manager"
          className="h-11 w-full rounded-xl border border-slate-200 px-4 outline-none transition focus:border-cyan-500"
        />
      </div>

      <div>
        <label
          htmlFor="phone"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Telefon
        </label>

        <input
          id="phone"
          type="tel"
          value={form.phone}
          onChange={(event) =>
            setForm((currentForm) => ({
              ...currentForm,
              phone: event.target.value,
            }))
          }
          placeholder="07..."
          className="h-11 w-full rounded-xl border border-slate-200 px-4 outline-none transition focus:border-cyan-500"
        />
      </div>

      {errorMessage && (
        <p className="text-sm font-medium text-red-600">
          {errorMessage}
        </p>
      )}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={isSaving}
          className="h-11 flex-1 rounded-xl bg-slate-950 px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving ? "Se salvează..." : "Salvează"}
        </button>

        <button
          type="button"
          onClick={cancelEditing}
          disabled={isSaving}
          className="h-11 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          Renunță
        </button>
      </div>
    </form>
  );
}