import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function outputText(data: unknown) {
  const payload = data as { output?: { content?: { type?: string; text?: string }[] }[] };
  return payload.output?.flatMap((item) => item.content ?? []).find((content) => content.type === "output_text")?.text ?? "";
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { projectId?: string; evidenceId?: string; requirementId?: string | null; expected?: string; observed?: string | null };
  if (!body.projectId || !body.evidenceId || !body.expected?.trim()) return NextResponse.json({ error: "Proiectul, dovada și starea așteptată sunt obligatorii." }, { status: 400 });
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return NextResponse.json({ error: "Neautorizat." }, { status: 401 });
  const { data: membership } = await supabase.from("company_members").select("company_id").eq("user_id", authData.user.id).eq("is_active", true).maybeSingle();
  if (!membership) return NextResponse.json({ error: "Compania activă nu a fost găsită." }, { status: 403 });
  const { data: evidence } = await supabase.from("technical_evidence").select("id,project_id,field_photo_id,asset_id,location_id,title").eq("id", body.evidenceId).eq("project_id", body.projectId).eq("company_id", membership.company_id).maybeSingle();
  if (!evidence) return NextResponse.json({ error: "Dovada nu aparține proiectului activ." }, { status: 403 });

  const expected = body.expected.trim();
  const manualObserved = body.observed?.trim();
  if (manualObserved) {
    const same = manualObserved.toLocaleLowerCase("ro").replace(/\s+/g, " ") === expected.toLocaleLowerCase("ro").replace(/\s+/g, " ");
    return NextResponse.json({ mode: "manual", result: { observed_value: manualObserved, matches: same, severity: same ? "low" : "medium", confidence: 100, rationale: same ? "Valoarea observată introdusă coincide textual cu cea așteptată." : "Valoarea observată introdusă diferă de cea așteptată; este necesară verificare umană." } });
  }

  if (!evidence.field_photo_id) return NextResponse.json({ error: "Pentru analiza vizuală selectează o dovadă asociată unei fotografii sau introdu manual valoarea observată." }, { status: 400 });
  const { data: photo } = await supabase.from("field_photos").select("storage_path,file_name,caption").eq("id", evidence.field_photo_id).eq("company_id", membership.company_id).maybeSingle();
  if (!photo?.storage_path) return NextResponse.json({ error: "Fotografia sursă nu a fost găsită." }, { status: 404 });
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "OPENAI_API_KEY nu este configurată. Poți folosi verificarea manuală fără AI." }, { status: 503 });
  const { data: blob, error: downloadError } = await supabase.storage.from("wasco-field-media").download(photo.storage_path);
  if (downloadError || !blob) return NextResponse.json({ error: downloadError?.message || "Fișierul foto nu poate fi citit." }, { status: 404 });
  if (blob.size > 18 * 1024 * 1024) return NextResponse.json({ error: "Fotografia este prea mare pentru analiza AI (maxim 18 MB)." }, { status: 413 });
  const base64 = Buffer.from(await blob.arrayBuffer()).toString("base64");
  const mime = blob.type || "image/jpeg";

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-5.6",
        store: false,
        instructions: "Ești un instrument de pre-verificare vizuală pentru șantier. Analizează strict ceea ce este vizibil în imagine. Nu afirma conformitatea legală și nu inventa dimensiuni, modele, materiale sau valori care nu sunt lizibile/observabile. Compară cu așteptarea furnizată. Returnează strict JSON: observed_value string, matches boolean|null, severity low|medium|high|critical, confidence 0-100, rationale string. Dacă imaginea nu permite concluzia, matches=null și confidence redus.",
        input: [{ role: "user", content: [
          { type: "input_text", text: `Stare/cerință așteptată: ${expected}\nContext foto: ${photo.caption ?? "—"}\nIdentifică numai diferențe observabile.` },
          { type: "input_image", image_url: `data:${mime};base64,${base64}` },
        ] }],
      }),
    });
    if (!response.ok) return NextResponse.json({ error: "Serviciul AI extern nu a răspuns." }, { status: 502 });
    const raw = outputText(await response.json()).replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
    const result = JSON.parse(raw) as { observed_value?: string; matches?: boolean | null; severity?: string; confidence?: number; rationale?: string };
    return NextResponse.json({ mode: "openai", result: {
      observed_value: String(result.observed_value ?? "Nedeterminabil din imagine"),
      matches: typeof result.matches === "boolean" ? result.matches : null,
      severity: ["low","medium","high","critical"].includes(String(result.severity)) ? result.severity : "medium",
      confidence: Math.max(0, Math.min(100, Number(result.confidence ?? 0))),
      rationale: String(result.rationale ?? "Necesită verificare umană."),
    } });
  } catch {
    return NextResponse.json({ error: "Răspunsul AI nu a putut fi validat. Repetă analiza sau introdu observația manual." }, { status: 502 });
  }
}
