"use client";

import { FormEvent, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault(); setLoading(true); setError(""); setMessage("");
    const supabase = createClient();
    const redirectTo = `${window.location.origin}/reset-password`;
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    setLoading(false);
    if (resetError) { setError(resetError.message); return; }
    setMessage("Dacă adresa există în sistem, linkul de resetare a fost trimis.");
  }

  return <form onSubmit={submit} className="space-y-4"><input type="email" value={email} onChange={(event)=>setEmail(event.target.value)} placeholder="email@companie.ro" autoComplete="email" required className="h-12 w-full rounded-xl border border-slate-200 px-4 outline-none focus:border-cyan-500"/><button disabled={loading} className="h-12 w-full rounded-xl bg-slate-950 font-bold text-white disabled:opacity-60">{loading?"Se trimite...":"Trimite linkul"}</button>{error&&<p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}{message&&<p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">{message}</p>}</form>;
}
