import { NextResponse } from "next/server";
import { buildLearningSignature, loadCompanyPatterns, predictFromPatterns } from "@/lib/vcad/learning";
import { getVcadRequestContext } from "@/lib/vcad/server";

type OpenAIResponse = { output?: Array<{ content?: Array<{ type?: string; text?: string }> }> };

function outputText(data: OpenAIResponse) {
  return (data.output ?? [])
    .flatMap((item) => item.content ?? [])
    .filter((part) => part.type === "output_text" && typeof part.text === "string")
    .map((part) => part.text)
    .join("\n")
    .trim();
}

function cleanJson(text: string) {
  return text.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
}

function boundedConfidence(value: unknown) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(0.99, n > 1 ? n / 100 : n));
}

export async function POST(request: Request) {
  const { supabase, user, companyId } = await getVcadRequestContext(request);
  if (!user) return NextResponse.json({ error: "Neautorizat." }, { status: 401 });
  if (!companyId) return NextResponse.json({ error: "Compania activă nu a fost găsită." }, { status: 403 });
  const body = (await request.json().catch(() => ({}))) as { reviewId?: string };
  if (!body.reviewId) return NextResponse.json({ error: "Lipsește elementul de verificat." }, { status: 400 });

  const { data: item, error: itemError } = await supabase
    .from("cad_review_items")
    .select("*")
    .eq("id", body.reviewId)
    .eq("company_id", companyId)
    .maybeSingle();
  if (itemError) return NextResponse.json({ error: itemError.message }, { status: 400 });
  if (!item) return NextResponse.json({ error: "Elementul de verificat nu există." }, { status: 404 });

  let patterns = [] as Awaited<ReturnType<typeof loadCompanyPatterns>>;
  try { patterns = await loadCompanyPatterns(supabase, companyId, 800); } catch { patterns = []; }
  const deterministic = predictFromPatterns(item, patterns);
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({
      mode: "learning-memory",
      suggestion: deterministic,
      warning: deterministic ? "OPENAI_API_KEY nu este configurată; am folosit memoria V-CAD deterministă." : "Nu există încă suficiente confirmări pentru o sugestie din memorie și OPENAI_API_KEY nu este configurată.",
    });
  }

  const signature = buildLearningSignature(item);
  const candidates = patterns
    .map((pattern) => ({ pattern, prediction: predictFromPatterns(item, [pattern], 0.25) }))
    .filter((entry) => entry.prediction)
    .sort((a, b) => (b.prediction?.confidence ?? 0) - (a.prediction?.confidence ?? 0))
    .slice(0, 12)
    .map((entry) => ({
      code: entry.pattern.target_code,
      label: entry.pattern.target_label,
      discipline: entry.pattern.target_discipline,
      category: entry.pattern.target_category,
      positiveConfirmations: entry.pattern.positive_confirmations,
      negativeConfirmations: entry.pattern.negative_confirmations,
      memoryConfidence: entry.prediction?.confidence ?? 0,
    }));

  const model = process.env.OPENAI_MODEL || "gpt-5.6";
  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        store: false,
        instructions: "Ești clasificatorul semantic V-CAD pentru planuri de instalații. Primești DOAR caracteristici extrase din desen și exemple confirmate de utilizator. Nu inventa standarde, dimensiuni, coduri de produs sau proprietăți care nu apar în date. Exemplele confirmate de utilizator au prioritate. Dacă informația este insuficientă, confidence trebuie să fie mic. Returnează strict JSON valid: {code:string,label:string,discipline:string,category:string,confidence:number,reason:string}. confidence este între 0 și 1.",
        input: `Element curent:\n${JSON.stringify({
          proposed: { code: item.code, label: item.label, discipline: item.discipline, category: item.category, confidence: item.confidence },
          signature,
          evidence: Array.isArray(item.evidence) ? item.evidence.slice(0, 30) : [],
          parameters: item.parameters ?? {},
        })}\n\nMemorie confirmată WASCO (cele mai similare):\n${JSON.stringify(candidates)}\n\nSugestia deterministă existentă:\n${JSON.stringify(deterministic)}`,
      }),
    });
    if (!response.ok) {
      return NextResponse.json({ mode: "learning-memory", suggestion: deterministic, warning: `AI semantic indisponibil (HTTP ${response.status}); am păstrat sugestia din memoria locală.` });
    }
    const raw = outputText(await response.json() as OpenAIResponse);
    const parsed = JSON.parse(cleanJson(raw)) as Record<string, unknown>;
    const suggestion = {
      code: String(parsed.code ?? deterministic?.code ?? item.code ?? "UNKNOWN").trim(),
      label: String(parsed.label ?? deterministic?.label ?? item.label ?? "Element V-CAD").trim(),
      discipline: String(parsed.discipline ?? deterministic?.discipline ?? item.discipline ?? "").trim(),
      category: String(parsed.category ?? deterministic?.category ?? item.category ?? "").trim(),
      confidence: boundedConfidence(parsed.confidence),
      reason: String(parsed.reason ?? "Clasificare semantică pe baza caracteristicilor CAD și a memoriei confirmate.").slice(0, 700),
      source: "openai-semantic",
    };
    const { data: saved } = await supabase.from("cad_learning_ai_suggestions").insert({
      company_id: companyId,
      review_item_id: item.id,
      model,
      suggestion,
      deterministic_context: { deterministic, candidates },
      created_by: user.id,
    }).select("id").single();
    return NextResponse.json({ mode: "openai-semantic", suggestion, suggestionId: saved?.id ?? null, deterministic });
  } catch (error) {
    return NextResponse.json({ mode: "learning-memory", suggestion: deterministic, warning: error instanceof Error ? `AI semantic nu a putut răspunde: ${error.message}` : "AI semantic nu a putut răspunde." });
  }
}
