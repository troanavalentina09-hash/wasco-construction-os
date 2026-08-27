"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function AcceptInvitationButton({ token }: { token: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function accept() {
    setLoading(true);
    setError("");
    const supabase = createClient();
    const { error: rpcError } = await supabase.rpc("accept_company_invitation", { p_token: token });
    setLoading(false);
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  return <div className="space-y-3"><button onClick={accept} disabled={loading} className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 font-bold text-white disabled:opacity-60"><CheckCircle2 size={19}/>{loading ? "Se acceptă..." : "Acceptă invitația"}</button>{error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}</div>;
}
