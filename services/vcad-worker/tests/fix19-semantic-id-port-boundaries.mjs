import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DuctTopologyPieceDetector } from "../lib/vcad/cloud-packages/cad-import/dist/duct-pieces/duct-topology-piece-detector.js";
import { DuctRectangularElbowDimensionResolver } from "../lib/vcad/cloud-packages/cad-import/dist/duct-pieces/duct-rectangular-elbow-dimension-resolver.js";
import { filterReductionsOverlappingTopology } from "../lib/vcad/cloud-packages/cad-import/dist/application/reduction-topology-consensus.js";

const p = (x, y, z = 0) => ({ x, y, z });
const main = {
  id: "CL-MAIN",
  systemId: "SYS",
  start: p(0, 1000),
  end: p(2000, 1000),
  lengthMm: 2000,
  widthMm: 700,
  sourceEntityIds: ["MAIN-A", "MAIN-B"],
  boundaryEntityIds: { first: ["MAIN-A"], second: ["MAIN-B"] },
};
const branch = {
  id: "CL-BRANCH",
  systemId: "SYS",
  start: p(1000, 0),
  end: p(1000, 650),
  lengthMm: 650,
  widthMm: 700,
  sourceEntityIds: ["BR-A", "BR-B"],
  boundaryEntityIds: { first: ["BR-A"], second: ["BR-B"] },
};
const junction = {
  id: "JUNC-TEE",
  systemId: "SYS",
  position: p(1000, 1000),
  arms: [
    { centerlineId: "CL-MAIN", widthMm: 700, directionDeg: 0, endpoint: "start", endpointPosition: p(1000, 1000), extensionMm: 0 },
    { centerlineId: "CL-MAIN", widthMm: 700, directionDeg: 180, endpoint: "end", endpointPosition: p(1000, 1000), extensionMm: 0 },
    { centerlineId: "CL-BRANCH", widthMm: 700, directionDeg: 90, endpoint: "end", endpointPosition: p(1000, 650), extensionMm: 350 },
  ],
  anglesDeg: [180, 90, 90],
  confidence: 0.92,
};
const assignments = [
  { centerlineId: "CL-MAIN", systemId: "SYS", annotationId: "DIM-M", annotationLayer: "TEXT", widthMm: 700, heightMm: 400, distanceMm: 0, geometryWidthMm: 700, geometryDifferenceMm: 0, confidence: 0.98 },
  { centerlineId: "CL-BRANCH", systemId: "SYS", annotationId: "DIM-B", annotationLayer: "TEXT", widthMm: 700, heightMm: 400, distanceMm: 0, geometryWidthMm: 700, geometryDifferenceMm: 0, confidence: 0.98 },
];
const [tee] = new DuctTopologyPieceDetector().detect([junction], [main, branch], assignments);
assert.ok(tee, "Teul trebuie detectat");
assert.equal(tee.code, "RTE");
assert.deepEqual(tee.position, junction.position, "Piesa topologică trebuie să păstreze ancora fizică");
for (const marker of ["centerline-A:CL-MAIN", "centerline-C:CL-MAIN", "centerline-D:CL-BRANCH", "port-D:1000,650", "junction-point:1000,1000"]) {
  assert.ok(tee.evidence.includes(marker), `Lipsește provenance-ul ${marker}`);
}

const elbowShape = {
  id: "RC-SHAPE-X",
  systemId: "SYS",
  firstCenterlineId: "CL-1",
  secondCenterlineId: "CL-2",
  junction: p(3000, 3000),
  firstPort: "end",
  secondPort: "start",
  firstPortPoint: p(2600, 3000),
  secondPortPoint: p(3000, 3400),
  firstGeometryWidthMm: 400,
  secondGeometryWidthMm: 400,
  angleDeg: 90,
  firstExtensionMm: 400,
  secondExtensionMm: 400,
  portGapMm: 565.685,
  sourceEntityIds: ["E1", "E2"],
  confidence: 0.9,
  evidence: [],
};
const elbowCenterlines = [
  { ...main, id: "CL-1", widthMm: 400, sourceEntityIds: ["E1"] },
  { ...branch, id: "CL-2", widthMm: 400, sourceEntityIds: ["E2"] },
];
const elbowAssignments = [
  { ...assignments[0], centerlineId: "CL-1", annotationId: "D1", widthMm: 400, heightMm: 300 },
  { ...assignments[1], centerlineId: "CL-2", annotationId: "D2", widthMm: 400, heightMm: 300 },
];
const elbowResult = new DuctRectangularElbowDimensionResolver().resolve([elbowShape], elbowCenterlines, elbowAssignments, []);
assert.equal(elbowResult.pieces.length, 1);
const elbow = elbowResult.pieces[0];
assert.ok(elbow.evidence.includes("junction-point:3000,3000"));
assert.ok(elbow.evidence.includes("port-1:2600,3000"));
assert.ok(elbow.evidence.includes("port-2:3000,3400"));

const adjacentReduction = {
  id: "RR-ADJ",
  type: "reduction",
  sourceSystemId: "SYS",
  sourceEntityIds: ["MAIN-A", "MAIN-B", "RR-X"],
  position: p(1450, 1000),
};
const consensus = filterReductionsOverlappingTopology([adjacentReduction], [tee]);
assert.equal(consensus.accepted.length, 1, "RR adiacent teului nu mai poate fi eliminat doar din provenance comun");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serviceSource = fs.readFileSync(path.resolve(__dirname, "../lib/vcad/cloud-packages/cad-import/dist/application/vcad-analysis-service.js"), "utf8");
assert.match(serviceSource, /namespaceEvidence/);
assert.match(serviceSource, /straight-run\|centerline/);

// Web-side namespace/port-boundary assertions intentionally live in
// scripts/verify-vcad-control-center.mjs. The production worker image contains
// only services/vcad-worker + packages/vcad-learning, so worker regression
// tests must not depend on apps/web being copied into the Docker image.

console.log("fix19-semantic-id-port-boundaries: OK", {
  tee: tee.code,
  teePosition: tee.position,
  elbowPorts: ["2600,3000", "3000,3400"],
  adjacentReductionPreserved: true,
  namespaceEvidence: true,
  webBindingContract: "verify-vcad-control-center",
});
