export type JsonObject = Record<string, unknown>;
export type VcadReviewLearningInput = {
  id?: string; company_id?: string; project_id?: string; drawing_id?: string; result_id?: string;
  category?: string | null; discipline?: string | null; source_id?: string | null; sourceId?: string | null;
  code?: string | null; label?: string | null; system_id?: string | null; confidence?: number | string | null;
  parameters?: JsonObject | null; evidence?: unknown; source_ids?: unknown;
};
export type LearningSignature = { version:1; discipline:string; category:string; elementKind:string; sourceCode:string; layers:string[]; evidenceTags:string[]; contextTokens:string[]; parameterTokens:string[]; inferenceSource:string; branchAngle:string; connectedBranches:string; };
export type LearningPattern = { id:string; fingerprint_key:string; target_code:string; target_label:string; target_discipline:string; target_category:string; feature_signature:LearningSignature|JsonObject; positive_confirmations:number; negative_confirmations:number; confidence:number|string; status:string; updated_at?:string|null; };
export type LearningPrediction = { patternId:string; code:string; label:string; discipline:string; category:string; similarity:number; confidence:number; support:number; negative:number; status:string; autoEligible:boolean; source:"wasco-learning-v1"; };
export function buildLearningSignature(item: VcadReviewLearningInput): LearningSignature;
export function fingerprintSignature(signature: LearningSignature): string;
export function signatureSimilarity(a: LearningSignature, b: LearningSignature | JsonObject): number;
export function patternReliability(pattern: LearningPattern): number;
export function predictFromPatterns(item: VcadReviewLearningInput, patterns: LearningPattern[], minimumSimilarity?: number): LearningPrediction | null;
