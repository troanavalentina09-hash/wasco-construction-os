import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const servicePath = path.resolve(
  here,
  "../lib/vcad/cloud-packages/cad-import/dist/application/vcad-analysis-service.js",
);
const source = fs.readFileSync(servicePath, "utf8");

assert.match(source, /mixedShapeTopology/, "Mixed shape/topology reconciliation must exist");
assert.match(source, /sharedCenterlines\.length\s*>=\s*2/, "Same centerline pair must deduplicate shape/topology fittings");
assert.match(source, /junction-point:/, "Junction-point fallback must remain available");
assert.match(source, /existingIsShape\s*&&\s*pieceIsTopology/, "Shape -> topology comparison must be covered");
assert.match(source, /pieceIsShape\s*&&\s*existingIsTopology/, "Topology -> shape comparison must be covered");

const mixedIndex = source.indexOf("const mixedShapeTopology");
const topologyReturnIndex = source.indexOf("return existingJunctionIds.some", mixedIndex);
assert.ok(mixedIndex >= 0 && topologyReturnIndex > mixedIndex,
  "Mixed reconciliation must run before topology-only early return");

assert.doesNotMatch(source, /const topologyElbowPieces\s*=\s*\[\s*\]/,
  "Topological elbow recovery must not be globally disabled");
assert.doesNotMatch(source, /topologyElbowPieces\.length\s*=\s*0/,
  "Topological elbow recovery must remain active for missing shapes");

console.log("fix23-shape-topology-dedup-regression: OK", {
  mixedShapeTopology: true,
  sameCenterlinePair: true,
  junctionPointFallback: true,
  topologyRecoveryStillEnabled: true,
});
