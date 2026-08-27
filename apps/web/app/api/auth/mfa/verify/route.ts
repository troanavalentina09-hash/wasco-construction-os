import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      factorId?: unknown;
      code?: unknown;
    };

    const factorId = typeof body.factorId === "string" ? body.factorId : "";
    const code = typeof body.code === "string" ? body.code.trim() : "";

    if (!factorId || !/^\d{6,8}$/.test(code)) {
      return NextResponse.json(
        { ok: false, error: "Codul MFA nu este valid." },
        { status: 400 },
      );
    }

    const supabase = await createClient();
    const { data: userData, error: userError } = await supabase.auth.getUser();

    if (userError || !userData.user) {
      return NextResponse.json(
        { ok: false, error: "Sesiunea de autentificare a expirat. Autentifică-te din nou." },
        { status: 401 },
      );
    }

    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });

    if (error) {
      return NextResponse.json(
        { ok: false, error: error.message },
        { status: 401 },
      );
    }

    return NextResponse.json(
      { ok: true },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (error) {
    console.error("[auth/mfa/verify]", error);
    return NextResponse.json(
      { ok: false, error: "Verificarea MFA nu a putut fi procesată." },
      { status: 500 },
    );
  }
}
