import { predictFromPatterns } from "@wasco/vcad-learning";

export async function applyLearningToAnalysis({ supabase, companyId, analysis }) {
  if (!analysis || !Array.isArray(analysis.reviewItems) || analysis.reviewItems.length === 0) {
    return { patterns: 0, predictions: 0, autoApplied: 0 };
  }
  const { data, error } = await supabase
    .from("cad_learning_patterns")
    .select("id,fingerprint_key,target_code,target_label,target_discipline,target_category,feature_signature,positive_confirmations,negative_confirmations,confidence,status")
    .eq("company_id", companyId)
    .neq("status", "blocked")
    .order("confidence", { ascending: false })
    .limit(1500);
  if (error) {
    if (String(error.message || "").includes("cad_learning_patterns")) return { patterns: 0, predictions: 0, autoApplied: 0 };
    throw error;
  }
  const patterns = data ?? [];
  let predictions = 0, autoApplied = 0;
  for (const item of analysis.reviewItems) {
    const prediction = predictFromPatterns(item, patterns);
    if (!prediction) continue;
    predictions += 1;
    item.parameters = { ...(item.parameters ?? {}), learningPrediction: prediction };
    if (prediction.autoEligible) {
      item.parameters.learningOriginal = {
        code: item.code ?? null, label: item.label ?? null, discipline: item.discipline ?? null,
        category: item.category ?? null, confidence: item.confidence ?? null,
      };
      item.code = prediction.code || item.code;
      item.label = prediction.label || item.label;
      item.discipline = prediction.discipline || item.discipline;
      item.category = prediction.category || item.category;
      item.confidence = Math.max(Number(item.confidence ?? 0), prediction.confidence);
      item.status = "learned";
      autoApplied += 1;
    }
  }
  analysis.learning = { engine: "wasco-learning-v1", patterns: patterns.length, predictions, autoApplied };
  return { patterns: patterns.length, predictions, autoApplied };
}
