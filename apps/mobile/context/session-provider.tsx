import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import type { AppContext } from "@/lib/types";
import { unregisterCurrentPushToken } from "@/lib/notifications";

type SessionValue = {
  session: Session | null;
  context: AppContext | null;
  loading: boolean;
  refreshContext: () => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

function companyNameOf(value: unknown) {
  if (Array.isArray(value)) return String((value[0] as { name?: string } | undefined)?.name ?? "Companie");
  return String((value as { name?: string } | null)?.name ?? "Companie");
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [context, setContext] = useState<AppContext | null>(null);
  const [loading, setLoading] = useState(true);

  const loadContext = useCallback(async (next: Session | null) => {
    if (!next?.user) { setContext(null); return; }
    const user = next.user;
    const [{ data: profile }, { data: membership }] = await Promise.all([
      supabase.from("profiles").select("first_name,last_name,job_title").eq("id", user.id).maybeSingle(),
      supabase.from("company_members").select("company_id,role,companies(name)").eq("user_id", user.id).eq("is_active", true).limit(1).maybeSingle(),
    ]);
    if (!membership) { setContext(null); return; }
    setContext({
      userId: user.id,
      email: user.email ?? "",
      companyId: membership.company_id,
      companyName: companyNameOf(membership.companies),
      role: membership.role ?? "member",
      firstName: profile?.first_name ?? "",
      lastName: profile?.last_name ?? "",
      jobTitle: profile?.job_title ?? "",
    });
  }, []);

  const refreshContext = useCallback(async () => { await loadContext(session); }, [loadContext, session]);

  useEffect(() => {
    let mounted = true;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      await loadContext(data.session);
      if (mounted) setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setLoading(true);
      void loadContext(next).finally(() => setLoading(false));
    });
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, [loadContext]);

  const signOut = useCallback(async () => {
    if (session?.user.id) await unregisterCurrentPushToken(session.user.id);
    await supabase.auth.signOut();
  }, [session]);
  const value = useMemo(() => ({ session, context, loading, refreshContext, signOut }), [session, context, loading, refreshContext, signOut]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession trebuie folosit în SessionProvider");
  return value;
}
