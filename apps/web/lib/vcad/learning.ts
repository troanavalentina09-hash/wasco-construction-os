import {
  buildLearningSignature,
  fingerprintSignature,
  patternReliability,
  predictFromPatterns,
  signatureSimilarity,
} from "@wasco/vcad-learning";
import type {
  LearningPattern,
  LearningPrediction,
  LearningSignature,
  VcadReviewLearningInput,
} from "@wasco/vcad-learning";

export { buildLearningSignature, fingerprintSignature, patternReliability, predictFromPatterns, signatureSimilarity };
export type { LearningPattern, LearningPrediction, LearningSignature, VcadReviewLearningInput };

function text(value: unknown) { return String(value ?? "").trim(); }

function patternStatus(positive: number, negative: number) {
  const total = positive + negative;
  const rate = total > 0 ? positive / total : 0;
  if (negative >= 3 && rate < 0.35) return "blocked";
  if (positive >= 3 && rate >= 0.8) return "trusted";
  return "learning";
}

function patternConfidence(positive: number, negative: number) {
  const total = positive + negative;
  if (!total || positive <= 0) return 0;
  const rate = positive / total;
  const support = Math.min(1, positive / 5);
  return Math.max(0, Math.min(0.999, rate * (0.7 + 0.3 * support)));
}

async function upsertPattern(supabase: any, args: {
  companyId: string;
  signature: LearningSignature;
  targetCode: string;
  targetLabel: string;
  targetDiscipline: string;
  targetCategory: string;
  positiveDelta: number;
  negativeDelta: number;
  userId?: string | null;
}) {
  const fingerprintKey = fingerprintSignature(args.signature);
  const { data: existing, error: existingError } = await supabase
    .from("cad_learning_patterns")
    .select("*")
    .eq("company_id", args.companyId)
    .eq("fingerprint_key", fingerprintKey)
    .eq("target_code", args.targetCode)
    .eq("target_discipline", args.targetDiscipline)
    .maybeSingle();
  if (existingError) throw existingError;

  const positive = Math.max(0, Number(existing?.positive_confirmations ?? 0) + args.positiveDelta);
  const negative = Math.max(0, Number(existing?.negative_confirmations ?? 0) + args.negativeDelta);
  const now = new Date().toISOString();
  const values = {
    company_id: args.companyId,
    fingerprint_key: fingerprintKey,
    target_code: args.targetCode,
    target_label: args.targetLabel,
    target_discipline: args.targetDiscipline,
    target_category: args.targetCategory,
    feature_signature: args.signature,
    positive_confirmations: positive,
    negative_confirmations: negative,
    confidence: patternConfidence(positive, negative),
    status: patternStatus(positive, negative),
    last_confirmed_at: args.positiveDelta > 0 ? now : existing?.last_confirmed_at ?? null,
    created_by: existing?.created_by ?? args.userId ?? null,
    updated_at: now,
  };

  if (existing?.id) {
    const { error } = await supabase.from("cad_learning_patterns").update(values).eq("id", existing.id).eq("company_id", args.companyId);
    if (error) throw error;
    return existing.id as string;
  }
  const { data, error } = await supabase.from("cad_learning_patterns").insert(values).select("id").single();
  if (error) throw error;
  return data.id as string;
}

export async function recordReviewFeedback(supabase: any, args: {
  companyId: string;
  userId: string;
  item: VcadReviewLearningInput;
  decision: "approved" | "rejected" | "modified";
  correctedCode?: string | null;
  correctedLabel?: string | null;
  correctedDiscipline?: string | null;
  correctedCategory?: string | null;
  origin?: string;
}) {
  const signature = buildLearningSignature(args.item);
  const fingerprintKey = fingerprintSignature(signature);
  const sourceCode = text(args.item.code) || "UNKNOWN";
  const sourceLabel = text(args.item.label) || sourceCode;
  const sourceDiscipline = text(args.item.discipline);
  const sourceCategory = text(args.item.category);
  const targetCode = text(args.correctedCode) || sourceCode;
  const targetLabel = text(args.correctedLabel) || sourceLabel;
  const targetDiscipline = text(args.correctedDiscipline) || sourceDiscipline;
  const targetCategory = text(args.correctedCategory) || sourceCategory;
  const corrected = targetCode !== sourceCode || targetLabel !== sourceLabel || targetDiscipline !== sourceDiscipline || targetCategory !== sourceCategory;
  const classChanged = targetCode !== sourceCode || targetDiscipline !== sourceDiscipline || targetCategory !== sourceCategory;
  const positive = args.decision === "approved" || args.decision === "modified";
  const now = new Date().toISOString();

  const example = {
    company_id: args.companyId,
    project_id: args.item.project_id ?? null,
    drawing_id: args.item.drawing_id ?? null,
    review_item_id: args.item.id ?? null,
    fingerprint_key: fingerprintKey,
    feature_signature: signature,
    source_code: sourceCode,
    source_label: sourceLabel,
    target_code: targetCode,
    target_label: targetLabel,
    target_discipline: targetDiscipline,
    target_category: targetCategory,
    decision: args.decision,
    positive,
    model_confidence: Number.isFinite(Number(args.item.confidence)) ? Number(args.item.confidence) : null,
    origin: args.origin ?? "human-review",
    created_by: args.userId,
    created_at: now,
  };
  const { error: exampleError } = await supabase.from("cad_learning_examples").insert(example);
  if (exampleError) throw exampleError;

  if (positive && classChanged) {
    await upsertPattern(supabase, {
      companyId: args.companyId,
      signature,
      targetCode: sourceCode,
      targetLabel: sourceLabel,
      targetDiscipline: sourceDiscipline,
      targetCategory: sourceCategory,
      positiveDelta: 0,
      negativeDelta: 1,
      userId: args.userId,
    });
  }

  const patternId = await upsertPattern(supabase, {
    companyId: args.companyId,
    signature,
    targetCode: positive ? targetCode : sourceCode,
    targetLabel: positive ? targetLabel : sourceLabel,
    targetDiscipline: positive ? targetDiscipline : sourceDiscipline,
    targetCategory: positive ? targetCategory : sourceCategory,
    positiveDelta: positive ? 1 : 0,
    negativeDelta: positive ? 0 : 1,
    userId: args.userId,
  });

  return { patternId, fingerprintKey, positive, corrected, targetCode, targetLabel, targetDiscipline, targetCategory };
}

export async function loadCompanyPatterns(supabase: any, companyId: string, limit = 1500): Promise<LearningPattern[]> {
  const { data, error } = await supabase
    .from("cad_learning_patterns")
    .select("id,fingerprint_key,target_code,target_label,target_discipline,target_category,feature_signature,positive_confirmations,negative_confirmations,confidence,status,updated_at")
    .eq("company_id", companyId)
    .neq("status", "blocked")
    .order("confidence", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as LearningPattern[];
}
