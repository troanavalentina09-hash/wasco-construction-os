import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

function safeNext(value: unknown) {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//")
    ? value
    : "/dashboard";
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: unknown;
      password?: unknown;
      next?: unknown;
    };

    const email = typeof body.email === "string" ? body.email.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const next = safeNext(body.next);

    if (!email || !password) {
      return NextResponse.json(
        { ok: false, error: "Completează emailul și parola." },
        { status: 400 },
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user || !data.session) {
      return NextResponse.json(
        {
          ok: false,
          error: error?.message ?? "Autentificarea nu a putut inițializa sesiunea.",
        },
        { status: 401 },
      );
    }

    const [{ data: aal }, { data: factors }] = await Promise.all([
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
      supabase.auth.mfa.listFactors(),
    ]);

    const verifiedFactor = factors?.totp?.find((factor) => factor.status === "verified");
    const requiresMfa =
      aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2" && Boolean(verifiedFactor);

    return NextResponse.json(
      {
        ok: true,
        next,
        requiresMfa,
        factorId: requiresMfa ? verifiedFactor?.id ?? null : null,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    console.error("[auth/login]", error);
    return NextResponse.json(
      { ok: false, error: "Autentificarea nu a putut fi procesată." },
      { status: 500 },
    );
  }
}
