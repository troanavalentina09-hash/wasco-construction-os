"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

type CompanyFormProps = {
  companyId: string;
  name: string;
  legalName: string;
  cui: string;
  registrationNumber: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  county: string;
};

export default function CompanyForm({
  companyId,
  name,
  legalName,
  cui,
  registrationNumber,
  email,
  phone,
  address,
  city,
  county,
}: CompanyFormProps) {
  const router = useRouter();

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [form, setForm] = useState({
    name,
    legalName,
    cui,
    registrationNumber,
    email,
    phone,
    address,
    city,
    county,
  });

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();

    setIsSaving(true);

    const supabase = createClient();

    const { error } = await supabase
      .from("companies")
      .update({
        name: form.name,
        legal_name: form.legalName,
        cui: form.cui || null,
        registration_number: form.registrationNumber || null,
        email: form.email || null,
        phone: form.phone || null,
        address: form.address || null,
        city: form.city || null,
        county: form.county || null,
      })
      .eq("id", companyId);

    setIsSaving(false);

    if (error) {
      alert(error.message);
      return;
    }

    setIsEditing(false);
    router.refresh();
  }

  if (!isEditing) {
    return (
      <>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Denumire
          </p>
          <p className="mt-1 font-semibold">{form.name}</p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Denumire juridică
          </p>
          <p className="mt-1">{form.legalName || "-"}</p>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            CUI
          </p>
          <p className="mt-1">{form.cui || "-"}</p>
        </div>

        <button
          type="button"
          onClick={() => setIsEditing(true)}
          className="h-11 w-full rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Editează compania
        </button>
      </>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <input
        value={form.name}
        onChange={(e) =>
          setForm({ ...form, name: e.target.value })
        }
        placeholder="Denumire"
        className="h-11 w-full rounded-xl border border-slate-200 px-4"
      />

      <input
        value={form.legalName}
        onChange={(e) =>
          setForm({ ...form, legalName: e.target.value })
        }
        placeholder="Denumire juridică"
        className="h-11 w-full rounded-xl border border-slate-200 px-4"
      />

      <input
        value={form.cui}
        onChange={(e) =>
          setForm({ ...form, cui: e.target.value })
        }
        placeholder="CUI"
        className="h-11 w-full rounded-xl border border-slate-200 px-4"
      />

      <input
        value={form.registrationNumber}
        onChange={(e) =>
          setForm({
            ...form,
            registrationNumber: e.target.value,
          })
        }
        placeholder="Nr. Registrul Comerțului"
        className="h-11 w-full rounded-xl border border-slate-200 px-4"
      />

      <input
        value={form.email}
        onChange={(e) =>
          setForm({ ...form, email: e.target.value })
        }
        placeholder="Email"
        className="h-11 w-full rounded-xl border border-slate-200 px-4"
      />

      <input
        value={form.phone}
        onChange={(e) =>
          setForm({ ...form, phone: e.target.value })
        }
        placeholder="Telefon"
        className="h-11 w-full rounded-xl border border-slate-200 px-4"
      />

      <input
        value={form.address}
        onChange={(e) =>
          setForm({ ...form, address: e.target.value })
        }
        placeholder="Adresă"
        className="h-11 w-full rounded-xl border border-slate-200 px-4"
      />

      <input
        value={form.city}
        onChange={(e) =>
          setForm({ ...form, city: e.target.value })
        }
        placeholder="Oraș"
        className="h-11 w-full rounded-xl border border-slate-200 px-4"
      />

      <input
        value={form.county}
        onChange={(e) =>
          setForm({ ...form, county: e.target.value })
        }
        placeholder="Județ"
        className="h-11 w-full rounded-xl border border-slate-200 px-4"
      />

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={isSaving}
          className="h-11 flex-1 rounded-xl bg-slate-950 text-white"
        >
          {isSaving ? "Se salvează..." : "Salvează"}
        </button>

        <button
          type="button"
          onClick={() => setIsEditing(false)}
          className="h-11 rounded-xl border border-slate-300 px-4"
        >
          Renunță
        </button>
      </div>
    </form>
  );
}