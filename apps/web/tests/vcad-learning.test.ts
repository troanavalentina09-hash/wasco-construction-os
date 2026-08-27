import assert from "node:assert/strict";
import { buildLearningSignature, fingerprintSignature, predictFromPatterns } from "../lib/vcad/learning.ts";

const confirmed = {
  category: "discipline",
  discipline: "thermal",
  source_id: "PLAN-002:DISC-FIT-00687",
  code: "TH-TEE",
  label: "Teu conductă termică 90°",
  parameters: { branchAngle: 90, virtualSplit: true, inferenceSource: "network-topology", connectedBranches: 3 },
  evidence: ["discipline:thermal", "layer:MC_IT_ER", "fitting-inference:network-topology", "node-degree:3", "measured-branch-angle:90.0", "associated-text:TERMICE TUR RETUR"],
};
const next = {
  ...confirmed,
  source_id: "PLAN-011:DISC-FIT-00004",
  evidence: ["discipline:thermal", "layer:MC_IT_ER", "fitting-inference:network-topology", "node-degree:3", "measured-branch-angle:90.0", "associated-text:TERMICE TUR RETUR"],
};
const signature = buildLearningSignature(confirmed);
const prediction = predictFromPatterns(next, [{
  id: "pattern-1",
  fingerprint_key: fingerprintSignature(signature),
  target_code: "TH-TEE",
  target_label: "Teu conductă termică 90°",
  target_discipline: "thermal",
  target_category: "discipline",
  feature_signature: signature,
  positive_confirmations: 6,
  negative_confirmations: 0,
  confidence: 1,
  status: "trusted",
}]);
assert.ok(prediction, "expected a learned prediction");
assert.equal(prediction?.code, "TH-TEE");
assert.ok((prediction?.confidence ?? 0) >= 0.96, `confidence=${prediction?.confidence}`);
assert.equal(prediction?.autoEligible, true);

const unrelated = predictFromPatterns({ ...next, discipline: "electrical", category: "equipment", evidence: ["layer:E_LIGHT"] }, [{
  id: "pattern-1",
  fingerprint_key: fingerprintSignature(signature),
  target_code: "TH-TEE",
  target_label: "Teu conductă termică 90°",
  target_discipline: "thermal",
  target_category: "discipline",
  feature_signature: signature,
  positive_confirmations: 6,
  negative_confirmations: 0,
  confidence: 1,
  status: "trusted",
}]);
assert.equal(unrelated, null);
console.log("vcad-learning.test.ts: OK");
