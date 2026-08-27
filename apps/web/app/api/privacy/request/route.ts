import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Neautorizat" }, { status: 401 });
  const body = await request.json().catch(() => ({})) as { type?: string; notes?: string };
  const { data, error } = await supabase.rpc("request_data_action", { p_type: body.type, p_notes: body.notes ?? null });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ requestId: data });
}
