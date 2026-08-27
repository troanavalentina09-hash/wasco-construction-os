"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { register } from "@/lib/services/auth.service";

export default function RegisterForm({ nextPath = "/onboarding" }: { nextPath?: string }) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");
    if (password.length < 8) { setError("Parola trebuie să aibă minimum 8 caractere."); setLoading(false); return; }
    if (!accepted) { setError("Trebuie să accepți Termenii și Politica de confidențialitate."); setLoading(false); return; }
    const { data, error: signUpError } = await register({ fullName, email, password, acceptedLegal: true });
    setLoading(false);
    if (signUpError) { setError(signUpError.message); return; }
    if (data.session) {
      router.replace(nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/onboarding");
      router.refresh();
      return;
    }
    setMessage("Cont creat. Confirmă adresa din email, apoi autentifică-te.");
  }

  return <form onSubmit={handleSubmit} className="space-y-5">
    <label className="block"><span className="mb-2 block text-sm font-semibold">Nume complet</span><input value={fullName} onChange={(event) => setFullName(event.target.value)} className="h-12 w-full rounded-xl border border-slate-200 px-4 outline-none focus:border-cyan-500" autoComplete="name" required /></label>
    <label className="block"><span className="mb-2 block text-sm font-semibold">Email</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="h-12 w-full rounded-xl border border-slate-200 px-4 outline-none focus:border-cyan-500" autoComplete="email" required /></label>
    <label className="block"><span className="mb-2 block text-sm font-semibold">Parolă</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={8} className="h-12 w-full rounded-xl border border-slate-200 px-4 outline-none focus:border-cyan-500" autoComplete="new-password" required /></label>
    <label className="flex items-start gap-3 text-sm text-slate-600"><input type="checkbox" checked={accepted} onChange={(event)=>setAccepted(event.target.checked)} className="mt-1" required/><span>Accept <Link href="/legal/terms" target="_blank" className="font-bold text-cyan-700">Termenii</Link> și <Link href="/legal/privacy" target="_blank" className="font-bold text-cyan-700">Politica de confidențialitate</Link>.</span></label>
    <button disabled={loading} className="h-12 w-full rounded-xl bg-slate-950 font-bold text-white disabled:opacity-60">{loading ? "Se creează..." : "Creează cont"}</button>
    {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-center text-sm font-semibold text-red-700">{error}</p>}
    {message && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-center text-sm font-semibold text-emerald-700">{message}</p>}
  </form>;
}
