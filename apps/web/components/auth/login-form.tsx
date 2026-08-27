"use client";

import { useState } from "react";
import SsoSignin from "@/components/auth/sso-signin";

type LoginResponse = {
  ok?: boolean;
  error?: string;
  next?: string;
  requiresMfa?: boolean;
  factorId?: string | null;
};

export default function LoginForm({ nextPath = "/dashboard" }: { nextPath?: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [factorId, setFactorId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const target = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/dashboard";

  function finishLogin(destination = target) {
    const safeDestination =
      destination.startsWith("/") && !destination.startsWith("//") ? destination : "/dashboard";
    window.location.replace(safeDestination);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: email.trim(),
          password,
          next: target,
        }),
      });

      const payload = (await response.json()) as LoginResponse;

      if (!response.ok || !payload.ok) {
        setMessage(payload.error ?? "Autentificarea a eșuat.");
        setLoading(false);
        return;
      }

      if (payload.requiresMfa && payload.factorId) {
        setFactorId(payload.factorId);
        setLoading(false);
        return;
      }

      finishLogin(payload.next ?? target);
    } catch (error) {
      console.error("[login-form]", error);
      setMessage("Nu s-a putut contacta serviciul de autentificare. Reîncearcă.");
      setLoading(false);
    }
  }

  async function verifyMfa(event: React.FormEvent) {
    event.preventDefault();
    if (!factorId || code.trim().length < 6) return;

    setLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/auth/mfa/verify", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          factorId,
          code: code.trim(),
        }),
      });

      const payload = (await response.json()) as LoginResponse;

      if (!response.ok || !payload.ok) {
        setMessage(payload.error ?? "Codul MFA nu a putut fi verificat.");
        setLoading(false);
        return;
      }

      finishLogin();
    } catch (error) {
      console.error("[mfa-form]", error);
      setMessage("Verificarea MFA nu a putut fi finalizată. Reîncearcă.");
      setLoading(false);
    }
  }

  if (factorId) {
    return (
      <form onSubmit={verifyMfa} className="space-y-5">
        <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-4 text-sm text-cyan-900">
          <p className="font-black">Verificare în doi pași</p>
          <p className="mt-1 text-xs">Introdu codul de 6 cifre din aplicația ta authenticator.</p>
        </div>
        <label className="block">
          <span className="mb-2 block text-sm font-semibold">Cod MFA</span>
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 8))}
            className="h-12 w-full rounded-xl border border-slate-200 px-4 text-center text-xl font-black tracking-[0.3em] outline-none focus:border-cyan-500"
            required
          />
        </label>
        <button
          disabled={loading}
          className="h-12 w-full rounded-xl bg-slate-950 font-bold text-white disabled:opacity-60"
        >
          {loading ? "Se verifică..." : "Confirmă codul"}
        </button>
        {message && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-center text-sm font-semibold text-red-700">
            {message}
          </p>
        )}
      </form>
    );
  }

  return (
    <div>
      <form onSubmit={handleSubmit} className="space-y-5">
        <label className="block">
          <span className="mb-2 block text-sm font-semibold">Email</span>
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-12 w-full rounded-xl border border-slate-200 px-4 outline-none focus:border-cyan-500"
            autoComplete="email"
            required
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-semibold">Parolă</span>
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-12 w-full rounded-xl border border-slate-200 px-4 outline-none focus:border-cyan-500"
            autoComplete="current-password"
            required
          />
        </label>
        <button
          disabled={loading}
          className="h-12 w-full rounded-xl bg-slate-950 font-bold text-white disabled:opacity-60"
        >
          {loading ? "Se conectează..." : "Autentificare"}
        </button>
        {message && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-center text-sm font-semibold text-red-700">
            {message}
          </p>
        )}
      </form>
      <SsoSignin nextPath={target} />
    </div>
  );
}
