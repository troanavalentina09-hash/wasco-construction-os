import assert from "node:assert/strict";
import { DuctTopologyPieceDetector } from "../lib/vcad/cloud-packages/cad-import/dist/duct-pieces/duct-topology-piece-detector.js";
import { VcadAnalysisService } from "../lib/vcad/cloud-packages/cad-import/dist/application/vcad-analysis-service.js";

const p = (x, y, z = 0) => ({ x, y, z });
const centerline = (id, start, end, widthMm, sourceEntityIds) => ({
  id,
  systemId: "SYS",
  start,
  end,
  lengthMm: Math.hypot(end.x - start.x, end.y - start.y),
  widthMm,
  sourceEntityIds,
  boundaryEntityIds: { first: sourceEntityIds.slice(0, 1), second: sourceEntityIds.slice(1) },
});

const main = centerline("CL-MAIN", p(0, 1000), p(8000, 1000), 400, ["SHARED-A", "SHARED-B"]);
const branch1 = centerline("CL-B1", p(1000, 1000), p(1000, 700), 400, ["B1-A", "B1-B"]);
const branch2 = centerline("CL-B2", p(7000, 1000), p(7000, 700), 400, ["B2-A", "B2-B"]);

const junction = (id, x, branchId) => ({
  id,
  systemId: "SYS",
  position: p(x, 1000),
  arms: [
    { centerlineId: "CL-MAIN", widthMm: 400, directionDeg: 0, endpoint: "start", endpointPosition: p(x, 1000), extensionMm: 0 },
    { centerlineId: "CL-MAIN", widthMm: 400, directionDeg: 180, endpoint: "end", endpointPosition: p(x, 1000), extensionMm: 0 },
    { centerlineId: branchId, widthMm: 400, directionDeg: 90, endpoint: "end", endpointPosition: p(x, 700), extensionMm: 300 },
  ],
  anglesDeg: [180, 90, 90],
  confidence: 0.95,
});

const assignments = ["CL-MAIN", "CL-B1", "CL-B2"].map((centerlineId) => ({
  centerlineId,
  systemId: "SYS",
  annotationId: `DIM-${centerlineId}`,
  annotationLayer: "TEXT",
  widthMm: 400,
  heightMm: 300,
  distanceMm: 0,
  geometryWidthMm: 400,
  geometryDifferenceMm: 0,
  confidence: 0.99,
}));

const detector = new DuctTopologyPieceDetector();
const tees = detector.detect(
  [junction("JUNC-A", 1000, "CL-B1"), junction("JUNC-B", 7000, "CL-B2")],
  [main, branch1, branch2],
  assignments,
);
assert.equal(tees.length, 2, "Cele două teuri fizic distincte trebuie detectate separat");

for (const tee of tees) {
  const jp = tee.evidence.find((e) => e.startsWith("junction-point:"));
  const [jx, jy] = jp.slice("junction-point:".length).split(",").map(Number);
  for (const name of ["A", "C"]) {
    const marker = tee.evidence.find((e) => e.startsWith(`port-${name}:`));
    assert.ok(marker, `Lipsește port-${name}`);
    const [px, py] = marker.slice(`port-${name}:`.length).split(",").map(Number);
    assert.ok(Math.hypot(px - jx, py - jy) >= 190, `port-${name} nu mai poate colapsa în nod`);
    assert.ok(tee.evidence.includes(`port-source-${name}:synthetic-local-boundary`));
  }
}

// Reproduce exact regression seen on the real plan: two tees several metres apart
// share the same long main centerline/source geometry. They must NOT be merged.
const service = new VcadAnalysisService();
const deduped = service.deduplicateDuctPieces(tees);
assert.equal(deduped.length, 2, "Source overlap pe un canal lung nu poate deduplica două teuri îndepărtate");
assert.ok(deduped.every((piece) => piece.evidence.filter((e) => e.startsWith("junction:")).length === 1),
  "Fiecare teu trebuie să păstreze un singur junction fizic");

// Same physical junction duplicated by another detector may still collapse.
const duplicateSameNode = { ...tees[0], id: "DUP-SAME", confidence: tees[0].confidence - 0.01 };
const sameNodeDeduped = service.deduplicateDuctPieces([tees[0], duplicateSameNode]);
assert.equal(sameNodeDeduped.length, 1, "Același junction poate fi deduplicat");

console.log("fix20-tee-local-boundary-dedup: OK", {
  detectedTees: tees.length,
  dedupedTees: deduped.length,
  separationMm: 6000,
  mainPortsSynthetic: true,
  sameNodeStillDeduplicates: true,
});
