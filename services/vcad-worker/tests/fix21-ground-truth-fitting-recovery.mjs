import assert from "node:assert/strict";
import { DuctTopologyPieceDetector } from "../lib/vcad/cloud-packages/cad-import/dist/duct-pieces/duct-topology-piece-detector.js";
import { DuctBoundaryTransitionDetector } from "../lib/vcad/cloud-packages/cad-import/dist/duct-pieces/duct-boundary-transition-detector.js";
import { DuctRectangularElbowDimensionResolver } from "../lib/vcad/cloud-packages/cad-import/dist/duct-pieces/duct-rectangular-elbow-dimension-resolver.js";
import { DuctVerticalOffsetAnnotationDetector } from "../lib/vcad/cloud-packages/cad-import/dist/duct-pieces/duct-vertical-offset-annotation-detector.js";
import { VcadAnalysisService } from "../lib/vcad/cloud-packages/cad-import/dist/application/vcad-analysis-service.js";

const p = (x, y, z = 0) => ({ x, y, z });
const centerline = (id, start, end, widthMm, systemId = "SYS") => ({
  id,
  systemId,
  start,
  end,
  lengthMm: Math.hypot(end.x - start.x, end.y - start.y),
  widthMm,
  sourceEntityIds: [`${id}-A`, `${id}-B`],
  boundaryEntityIds: { first: [`${id}-A`], second: [`${id}-B`] },
});

// 1) TEE: A/C are a continuous main centerline with one A×B assignment;
// branch has no text, but its physical width is measurable and B is common.
const teeMain = centerline("TEE-MAIN", p(0, 1000), p(3000, 1000), 600);
const teeBranch = centerline("TEE-BRANCH", p(1500, 1000), p(1500, 750), 400);
const teeJunction = {
  id: "J-TEE-REC",
  systemId: "SYS",
  position: p(1500, 1000),
  arms: [
    { centerlineId: "TEE-MAIN", widthMm: 600, directionDeg: 0, endpoint: "start", endpointPosition: p(1500, 1000), extensionMm: 0 },
    { centerlineId: "TEE-MAIN", widthMm: 600, directionDeg: 180, endpoint: "end", endpointPosition: p(1500, 1000), extensionMm: 0 },
    { centerlineId: "TEE-BRANCH", widthMm: 400, directionDeg: 90, endpoint: "end", endpointPosition: p(1500, 750), extensionMm: 250 },
  ],
  anglesDeg: [180, 90, 90],
  confidence: 0.91,
};
const teeAssignments = [{
  centerlineId: "TEE-MAIN",
  systemId: "SYS",
  annotationId: "DIM-TEE-MAIN",
  annotationLayer: "TEXT",
  widthMm: 600,
  heightMm: 300,
  distanceMm: 0,
  geometryWidthMm: 600,
  geometryDifferenceMm: 0,
  confidence: 0.96,
}];
const [recoveredTee] = new DuctTopologyPieceDetector().detect(
  [teeJunction],
  [teeMain, teeBranch],
  teeAssignments,
);
assert.ok(recoveredTee, "Teul cu ramură fără text trebuie recuperat din topologie + B comun");
assert.equal(recoveredTee.code, "RTR");
assert.equal(recoveredTee.parameters.B, 300);
assert.equal(recoveredTee.parameters.D, 400);
assert.ok(recoveredTee.evidence.includes("section-source-D:topology-width+common-height"));

// 2) RR: two trusted, collinear duct runs with different A×B and a local gap.
const rr1 = centerline("RR-1", p(0, 0), p(1000, 0), 500);
const rr2 = centerline("RR-2", p(1400, 0), p(2600, 0), 400);
const rrRuns = [
  { id: "RUN-RR-1", centerlineIds: ["RR-1"], widthMm: 500, heightMm: 300, geometryWidthMm: 500, confidence: 0.96, dimensionSource: "annotation" },
  { id: "RUN-RR-2", centerlineIds: ["RR-2"], widthMm: 400, heightMm: 300, geometryWidthMm: 400, confidence: 0.96, dimensionSource: "annotation" },
];
const rrDetection = new DuctBoundaryTransitionDetector().detect([rr1, rr2], rrRuns, [], []);
assert.equal(rrDetection.pieces.length, 1, "Schimbarea locală 500x300 -> 400x300 trebuie văzută ca RR boundary candidate");
const rrRecovered = new VcadAnalysisService().filterRecoveredBoundaryTransitions(rrDetection.pieces, [], []);
assert.equal(rrRecovered.length, 1, "RR boundary validat nu trebuie aruncat din pipeline");
assert.equal(rrRecovered[0].parameters.A, 500);
assert.equal(rrRecovered[0].parameters.C, 400);
assert.deepEqual(rrRecovered[0].position, p(1200, 0));

// Same transition exactly on a 3-way branch node must NOT be auto-published.
const blockingJunction = {
  id: "J-RR-BLOCK",
  systemId: "SYS",
  position: p(1200, 0),
  arms: [
    { widthMm: 500 }, { widthMm: 400 }, { widthMm: 300 },
  ],
};
assert.equal(
  new VcadAnalysisService().filterRecoveredBoundaryTransitions(rrDetection.pieces, [blockingJunction], []).length,
  0,
  "O schimbare de secțiune chiar în nodul de ramificație nu poate deveni RR automat",
);

// 3) RC: one port has A×B, the other has only matching geometric width.
const elbowShape = {
  id: "RC-REC",
  systemId: "SYS",
  firstCenterlineId: "RC-1",
  secondCenterlineId: "RC-2",
  junction: p(5000, 5000),
  firstPortPoint: p(4600, 5000),
  secondPortPoint: p(5000, 5400),
  firstGeometryWidthMm: 400,
  secondGeometryWidthMm: 400,
  angleDeg: 90,
  portGapMm: 566,
  sourceEntityIds: ["RC-E1", "RC-E2"],
  confidence: 0.92,
};
const elbowAssignments = [{
  centerlineId: "RC-2", systemId: "SYS", annotationId: "DIM-RC-2", annotationLayer: "TEXT",
  widthMm: 400, heightMm: 300, distanceMm: 0, geometryWidthMm: 400, geometryDifferenceMm: 0, confidence: 0.95,
}];
const elbowResult = new DuctRectangularElbowDimensionResolver().resolve(
  [elbowShape],
  [centerline("RC-1", p(4200, 5000), p(5000, 5000), 400), centerline("RC-2", p(5000, 5000), p(5000, 5800), 400)],
  elbowAssignments,
  [],
);
assert.equal(elbowResult.pieces.length, 1, "Cotul cu un singur port dimensionat trebuie recuperat conservator");
assert.ok(elbowResult.pieces[0].evidence.some((row) => row.includes("elbow-opposite-port")));

// 4) Under-beam: abbreviated text + explicit MLEADER whose exported first vertex
// is not attached directly to the text, but belongs to the same nested block.
const offsetEntities = [
  { id: "TXT-OFF", type: "text", kind: "annotation", layer: "TEXT", points: [p(0, 0)], metadata: { text: "COBORARE SUB GR.", contents: "COBORARE SUB GR.", parentBlockId: "BLOCK-1" } },
  { id: "LEAD-OFF", type: "polyline", layer: "TEXT", points: [p(500, 0), p(500, 1000)], metadata: { leaderGeometry: true, originalType: "MLEADER", parentBlockId: "BLOCK-1" } },
];
const offsetCenterline = centerline("CL-OFF", p(-1000, 1000), p(2000, 1000), 400);
const offsetAssignments = [{
  centerlineId: "CL-OFF", systemId: "SYS", annotationId: "DIM-OFF", annotationLayer: "TEXT",
  widthMm: 400, heightMm: 300, distanceMm: 0, geometryWidthMm: 400, geometryDifferenceMm: 0, confidence: 0.97,
}];
const offsetPieces = new DuctVerticalOffsetAnnotationDetector().detect(offsetEntities, [offsetCenterline], offsetAssignments, []);
assert.equal(offsetPieces.length, 1, "MLEADER nested cu landing-gap trebuie recuperat fără fallback text-only");
assert.equal(offsetPieces[0].quantity, 4);
assert.ok(offsetPieces[0].evidence.includes("leader-target:exact"));

console.log("fix21-ground-truth-fitting-recovery: OK", {
  teeRecovery: recoveredTee.code,
  boundaryReduction: `${rrRecovered[0].parameters.A}x${rrRecovered[0].parameters.B}->${rrRecovered[0].parameters.C}x${rrRecovered[0].parameters.D}`,
  elbowOnePortRecovery: true,
  nestedLeaderRecovery: true,
  runtimeCountsHardcoded: false,
});
