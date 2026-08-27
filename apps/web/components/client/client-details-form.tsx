"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type ClientDetailsFormProps = {
  client: {
    id: string;
    name: string;
    legal_name: string | null;
    cui: string | null;
    registration_number: string | null;
    contact_name: string | null;
    email: string | null;
    phone: string | null;
    address: string | null;
    city: string | null;
    county: string | null;
    notes: string | null;
  };
  companyId: string;
};

export default function ClientDetailsForm({
  client,
  companyId,
}: ClientDetailsFormProps) {
  const router = useRouter();

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [form, setForm] = useState({
    name: client.name,
    legalName: client.legal_name ?? "",
    cui: client.cui ?? "",
    registrationNumber: client.registration_number ?? "",
    contactName: client.contact_name ?? "",
    email: client.email ?? "",
    phone: client.phone ?? "",
    address: client.address ?? "",
    city: client.city ?? "",
    county: client.county ?? "",
    notes: client.notes ?? "",
  });

  function resetForm() {
    setForm({
      name: client.name,
      legalName: client.legal_name ?? "",
      cui: client.cui ?? "",
      registrationNumber: client.registration_number ?? "",
      contactName: client.contact_name ?? "",
      email: client.email ?? "",
      phone: client.phone ?? "",
      address: client.address ?? "",
      city: client.city ?? "",
      county: client.county ?? "",
      notes: client.notes ?? "",
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!form.name.trim()) {
      setErrorMessage("Denumirea clientului este obligatorie.");
      return;
    }

    setIsSaving(true);
    setErrorMessage("");
    setSuccessMessage("");

    const supabase = createClient();

    const { error } = await supabase
      .from("clients")
      .update({
        name: form.name.trim(),
        legal_name: form.legalName.trim() || null,
        cui: form.cui.trim() || null,
        registration_number:
          form.registrationNumber.trim() || null,
        contact_name: form.contactName.trim() || null,
        email: form.email.trim() || null,
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
        city: form.city.trim() || null,
        county: form.county.trim() || null,
        notes: form.notes.trim() || null,
      })
      .eq("id", client.id)
      .eq("company_id", companyId);

    if (error) {
      setErrorMessage(error.message);
      setIsSaving(false);
      return;
    }

    setSuccessMessage("Clientul a fost actualizat.");
    setIsEditing(false);
    setIsSaving(false);
    router.refresh();
  }

  if (!isEditing) {
    return (
      <div className="space-y-6">
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Denumire
            </p>
            <p className="mt-1 font-semibold text-slate-800">
              {form.name}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Denumire juridică
            </p>
            <p className="mt-1 font-semibold text-slate-800">
              {form.legalName || "Nespecificată"}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              CUI
            </p>
            <p className="mt-1 font-semibold text-slate-800">
              {form.cui || "Nespecificat"}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Registrul Comerțului
            </p>
            <p className="mt-1 font-semibold text-slate-800">
              {form.registrationNumber || "Nespecificat"}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Persoană de contact
            </p>
            <p className="mt-1 font-semibold text-slate-800">
              {form.contactName || "Nespecificată"}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Telefon
            </p>
            <p className="mt-1 font-semibold text-slate-800">
              {form.phone || "Nespecificat"}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Email
            </p>
            <p className="mt-1 font-semibold text-slate-800">
              {form.email || "Nespecificat"}
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Adresă
            </p>
            <p className="mt-1 text-slate-700">
              {[form.address, form.city, form.county]
                .filter(Boolean)
                .join(", ") || "Nespecificată"}
            </p>
          </div>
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
          className="h-11 rounded-xl bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          Editează clientul
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid gap-5 md:grid-cols-2">
        <input
          value={form.name}
          onChange={(event) =>
            setForm({ ...form, name: event.target.value })
          }
          placeholder="Denumire client"
          className="h-11 rounded-xl border border-slate-200 px-4"
        />

        <input
          value={form.legalName}
          onChange={(event) =>
            setForm({ ...form, legalName: event.target.value })
          }
          placeholder="Denumire juridică"
          className="h-11 rounded-xl border border-slate-200 px-4"
        />

        <input
          value={form.cui}
          onChange={(event) =>
            setForm({ ...form, cui: event.target.value })
          }
          placeholder="CUI"
          className="h-11 rounded-xl border border-slate-200 px-4"
        />

        <input
          value={form.registrationNumber}
          onChange={(event) =>
            setForm({
              ...form,
              registrationNumber: event.target.value,
            })
          }
          placeholder="Nr. Registrul Comerțului"
          className="h-11 rounded-xl border border-slate-200 px-4"
        />

        <input
          value={form.contactName}
          onChange={(event) =>
            setForm({
              ...form,
              contactName: event.target.value,
            })
          }
          placeholder="Persoană de contact"
          className="h-11 rounded-xl border border-slate-200 px-4"
        />

        <input
          type="email"
          value={form.email}
          onChange={(event) =>
            setForm({ ...form, email: event.target.value })
          }
          placeholder="Email"
          className="h-11 rounded-xl border border-slate-200 px-4"
        />

        <input
          type="tel"
          value={form.phone}
          onChange={(event) =>
            setForm({ ...form, phone: event.target.value })
          }
          placeholder="Telefon"
          className="h-11 rounded-xl border border-slate-200 px-4"
        />

        <input
          value={form.city}
          onChange={(event) =>
            setForm({ ...form, city: event.target.value })
          }
          placeholder="Localitate"
          className="h-11 rounded-xl border border-slate-200 px-4"
        />

        <input
          value={form.county}
          onChange={(event) =>
            setForm({ ...form, county: event.target.value })
          }
          placeholder="Județ"
          className="h-11 rounded-xl border border-slate-200 px-4"
        />

        <input
          value={form.address}
          onChange={(event) =>
            setForm({ ...form, address: event.target.value })
          }
          placeholder="Adresă"
          className="h-11 rounded-xl border border-slate-200 px-4 md:col-span-2"
        />

        <textarea
          rows={4}
          value={form.notes}
          onChange={(event) =>
            setForm({ ...form, notes: event.target.value })
          }
          placeholder="Observații"
          className="rounded-xl border border-slate-200 px-4 py-3 md:col-span-2"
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
          className="h-11 rounded-xl bg-slate-950 px-5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {isSaving ? "Se salvează..." : "Salvează"}
        </button>

        <button
          type="button"
          disabled={isSaving}
          onClick={() => {
            resetForm();
            setErrorMessage("");
            setIsEditing(false);
          }}
          className="h-11 rounded-xl border border-slate-300 px-5 text-sm font-semibold text-slate-700"
        >
          Renunță
        </button>
      </div>
    </form>
  );
}