import { NextResponse } from "next/server";
import { recordReviewFeedback } from "@/lib/vcad/learning";
import { getVcadRequestContext } from "@/lib/vcad/server";

type Patch = {
  decision?: "pending" | "approved" | "rejected" | "modified";
  parameters?: Record<string, unknown>;
  correctedCode?: string | null;
  correctedLabel?: string | null;
  correctedDiscipline?: string | null;
  correctedCategory?: string | null;
  origin?: string;
  aiSuggestionId?: string | null;
};

function clean(value: unknown) {
  const result = String(value ?? "").trim();
  return result || null;
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { supabase, user, companyId } = await getVcadRequestContext(request);
  if (!user) return NextResponse.json({ error: "Neautorizat." }, { status: 401 });
  if (!companyId) return NextResponse.json({ error: "Compania activă nu a fost găsită." }, { status: 403 });
  const { id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as Patch;
  const decision = body.decision || "pending";

  const { data: current, error: currentError } = await supabase
    .from("cad_review_items")
    .select("*")
    .eq("id", id)
    .eq("company_id", companyId)
    .maybeSingle();
  if (currentError) return NextResponse.json({ error: currentError.message }, { status: 400 });
  if (!current) return NextResponse.json({ error: "Elementul de verificare nu există." }, { status: 404 });

  const correctedCode = clean(body.correctedCode);
  const correctedLabel = clean(body.correctedLabel);
  const correctedDiscipline = clean(body.correctedDiscipline);
  const correctedCategory = clean(body.correctedCategory);
  const hasCorrection = Boolean(correctedCode || correctedLabel || correctedDiscipline || correctedCategory);
  const effectiveDecision = hasCorrection && decision === "approved" ? "modified" : decision;
  const now = new Date().toISOString();
  const values: Record<string, unknown> = {
    decision: effectiveDecision,
    reviewed_by: effectiveDecision === "pending" ? null : user.id,
    reviewed_at: effectiveDecision === "pending" ? null : now,
    updated_at: now,
  };
  if (correctedCode) values.code = correctedCode;
  if (correctedLabel) values.label = correctedLabel;
  if (correctedDiscipline) values.discipline = correctedDiscipline;
  if (correctedCategory) values.category = correctedCategory;
  if (body.parameters || hasCorrection) {
    values.parameters = {
      ...(current.parameters && typeof current.parameters === "object" ? current.parameters : {}),
      ...(body.parameters ?? {}),
      ...(hasCorrection ? {
        humanCorrection: {
          sourceCode: current.code,
          sourceLabel: current.label,
          correctedCode: correctedCode ?? current.code,
          correctedLabel: correctedLabel ?? current.label,
          correctedDiscipline: correctedDiscipline ?? current.discipline,
          correctedCategory: correctedCategory ?? current.category,
          at: now,
          by: user.id,
        },
      } : {}),
    };
  }

  const { data, error } = await supabase
    .from("cad_review_items")
    .update(values)
    .eq("id", id)
    .eq("company_id", companyId)
    .select("*")
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  if (!data) return NextResponse.json({ error: "Elementul de verificare nu există." }, { status: 404 });

  let learning: unknown = null;
  const feedbackChanged = effectiveDecision !== "pending" && (
    current.decision !== effectiveDecision || hasCorrection || body.origin === "ai-semantic"
  );
  if (feedbackChanged) {
    try {
      learning = await recordReviewFeedback(supabase, {
        companyId,
        userId: user.id,
        item: current,
        decision: effectiveDecision as "approved" | "rejected" | "modified",
        correctedCode,
        correctedLabel,
        correctedDiscipline,
        correctedCategory,
        origin: body.origin ?? "human-review",
      });
      if (body.aiSuggestionId) {
        await supabase
          .from("cad_learning_ai_suggestions")
          .update({ accepted: true, accepted_at: now })
          .eq("id", body.aiSuggestionId)
          .eq("company_id", companyId)
          .eq("review_item_id", id);
      }
    } catch (learningError) {
      // Review decisions remain authoritative even if learning memory is temporarily unavailable.
      return NextResponse.json({
        item: data,
        learning: null,
        warning: learningError instanceof Error ? `Decizia a fost salvată, dar memoria V-CAD nu a putut fi actualizată: ${learningError.message}` : "Decizia a fost salvată, dar memoria V-CAD nu a putut fi actualizată.",
      });
    }
  }

  return NextResponse.json({ item: data, learning });
}
