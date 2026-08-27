import { createHash } from "node:crypto";

const text = (value) => String(value ?? "").trim();
const normalize = (value) => text(value)
  .normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/[^a-z0-9._:+/-]+/g, " ")
  .replace(/\s+/g, " ")
  .trim();
const normalizedToken = (value) => normalize(value).replace(/\s+/g, "-").slice(0, 160);
const unique = (values) => [...new Set(values.filter(Boolean))].sort();
const evidenceStrings = (value) => Array.isArray(value) ? value.map(text).filter(Boolean) : [];

function sourceKind(sourceId) {
  const source = text(sourceId).toUpperCase();
  const match = source.match(/:(DISC-[A-Z]+|HVAC-[A-Z]+|SAN-[A-Z]+|THERM-[A-Z]+|ELEC-[A-Z]+|FIRE-[A-Z]+|PART-[A-Z]+)-/);
  if (match) return match[1].toLowerCase();
  const generic = source.match(/:([A-Z]+-[A-Z]+)-/);
  return generic?.[1]?.toLowerCase() ?? "";
}

function primitiveParameterTokens(parameters = {}) {
  const skip = new Set(["topologynodekey", "sourceid", "sourceids", "x", "y", "id", "handle"]);
  const tokens = [];
  for (const [rawKey, rawValue] of Object.entries(parameters ?? {})) {
    const key = normalize(rawKey);
    if (!key || skip.has(key.replace(/[^a-z0-9]/g, ""))) continue;
    if (["string", "number", "boolean"].includes(typeof rawValue)) {
      let value = rawValue;
      if (typeof rawValue === "number" && Number.isFinite(rawValue)) value = Math.round(rawValue * 10) / 10;
      tokens.push(`${normalizedToken(key)}=${normalizedToken(value)}`);
    }
  }
  return unique(tokens).slice(0, 40);
}

function contextTokensFromEvidence(evidence) {
  const tokens = [];
  for (const row of evidence) {
    const lower = normalize(row);
    if (!lower) continue;
    if (lower.startsWith("source-segments:") || lower.startsWith("source-segment:") || lower.startsWith("topology-node:")) continue;
    if (lower.startsWith("associated-text:")) {
      const value = lower.slice("associated-text:".length);
      for (const token of value.split(/[^a-z0-9]+/).filter((item) => item.length >= 3)) tokens.push(`text:${token}`);
      continue;
    }
    if (lower.startsWith("sheet:")) {
      tokens.push(lower.split(":").slice(0, 2).join(":"));
      continue;
    }
    if (lower.startsWith("linear-length:")) {
      const match = lower.match(/linear-length:([0-9.]+)/);
      if (match) {
        const length = Number(match[1]);
        if (Number.isFinite(length)) tokens.push(`length-band:${Math.round(length / 250) * 250}`);
      }
    }
  }
  return unique(tokens).slice(0, 50);
}

export function buildLearningSignature(item = {}) {
  const parameters = item.parameters && typeof item.parameters === "object" && !Array.isArray(item.parameters) ? item.parameters : {};
  const evidence = evidenceStrings(item.evidence);
  const layers = unique(evidence.filter((row) => normalize(row).startsWith("layer:"))
    .map((row) => normalizedToken(row.slice(row.indexOf(":") + 1))));
  const evidenceTags = unique(evidence.map(normalize)
    .filter((row) => row && !row.startsWith("source-segments:") && !row.startsWith("source-segment:") && !row.startsWith("associated-text:") && !row.startsWith("layer:") && !row.includes("topologynodekey"))
    .map((row) => row.replace(/:[0-9a-f]{5,}.*/i, "").slice(0, 180))).slice(0, 40);
  return {
    version: 1,
    discipline: normalizedToken(item.discipline),
    category: normalizedToken(item.category),
    elementKind: sourceKind(item.source_id ?? item.sourceId),
    sourceCode: normalizedToken(item.code),
    layers,
    evidenceTags,
    contextTokens: contextTokensFromEvidence(evidence),
    parameterTokens: primitiveParameterTokens(parameters),
    inferenceSource: normalizedToken(parameters.inferenceSource),
    branchAngle: normalizedToken(parameters.branchAngle),
    connectedBranches: normalizedToken(parameters.connectedBranches),
  };
}

export function fingerprintSignature(signature) {
  const stable = JSON.stringify({
    v: signature.version, d: signature.discipline, c: signature.category, k: signature.elementKind,
    l: signature.layers, e: signature.evidenceTags, t: signature.contextTokens, p: signature.parameterTokens,
    i: signature.inferenceSource, a: signature.branchAngle, b: signature.connectedBranches,
  });
  return createHash("sha256").update(stable).digest("hex");
}

function jaccard(a = [], b = []) {
  if (!a.length && !b.length) return 0;
  const aa = new Set(a), bb = new Set(b);
  let intersection = 0;
  for (const value of aa) if (bb.has(value)) intersection += 1;
  const union = new Set([...aa, ...bb]).size;
  return union ? intersection / union : 0;
}
const scalarMatch = (a, b) => a && b && a === b ? 1 : 0;

export function signatureSimilarity(a, b) {
  if (!b || Number(b.version) !== 1) return 0;
  const score =
    0.12 * scalarMatch(a.discipline, b.discipline) +
    0.08 * scalarMatch(a.category, b.category) +
    0.13 * scalarMatch(a.elementKind, b.elementKind) +
    0.20 * jaccard(a.layers, b.layers) +
    0.10 * jaccard(a.evidenceTags, b.evidenceTags) +
    0.12 * jaccard(a.contextTokens, b.contextTokens) +
    0.12 * jaccard(a.parameterTokens, b.parameterTokens) +
    0.07 * scalarMatch(a.inferenceSource, b.inferenceSource) +
    0.03 * scalarMatch(a.branchAngle, b.branchAngle) +
    0.03 * scalarMatch(a.connectedBranches, b.connectedBranches);
  return Math.max(0, Math.min(1, score));
}

export function patternReliability(pattern) {
  const positive = Math.max(0, Number(pattern.positive_confirmations ?? 0));
  const negative = Math.max(0, Number(pattern.negative_confirmations ?? 0));
  const total = positive + negative;
  if (!total || positive <= 0) return 0;
  const positiveRate = positive / total;
  const support = Math.min(1, positive / 5);
  const stored = Math.max(0, Math.min(1, Number(pattern.confidence ?? 0)));
  const learned = positiveRate * (0.70 + 0.30 * support);
  return stored > 0 ? Math.min(1, (stored + learned) / 2) : learned;
}

export function predictFromPatterns(item, patterns, minimumSimilarity = 0.48) {
  const signature = buildLearningSignature(item);
  const fingerprint = fingerprintSignature(signature);
  let best = null;
  for (const pattern of patterns ?? []) {
    if (!pattern || pattern.status === "blocked" || Number(pattern.positive_confirmations ?? 0) <= 0) continue;
    const similarity = pattern.fingerprint_key === fingerprint ? 1 : signatureSimilarity(signature, pattern.feature_signature);
    if (similarity < minimumSimilarity) continue;
    const reliability = patternReliability(pattern);
    const confidence = Math.max(0, Math.min(0.999, similarity * reliability));
    const positive = Number(pattern.positive_confirmations ?? 0);
    const negative = Number(pattern.negative_confirmations ?? 0);
    const autoEligible = pattern.status === "trusted" && positive >= 5 && negative <= Math.max(1, Math.floor(positive * 0.1)) && confidence >= 0.96;
    const prediction = {
      patternId: pattern.id, code: pattern.target_code, label: pattern.target_label,
      discipline: pattern.target_discipline, category: pattern.target_category,
      similarity, confidence, support: positive, negative, status: pattern.status,
      autoEligible, source: "wasco-learning-v1",
    };
    if (!best || prediction.confidence > best.confidence || (prediction.confidence === best.confidence && prediction.support > best.support)) best = prediction;
  }
  return best && best.confidence >= 0.42 ? best : null;
}
