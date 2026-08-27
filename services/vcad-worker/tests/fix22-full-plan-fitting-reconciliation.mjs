import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { DuctTopologyPieceDetector } from "../lib/vcad/cloud-packages/cad-import/dist/duct-pieces/duct-topology-piece-detector.js";
import { DuctVerticalOffsetAnnotationDetector } from "../lib/vcad/cloud-packages/cad-import/dist/duct-pieces/duct-vertical-offset-annotation-detector.js";

const p = (x, y, z = 0) => ({ x, y, z });
const centerline = (id, start, end, widthMm, systemId = "SYS") => ({
  id,
  systemId,
  start,
  end,
  lengthMm: Math.hypot(end.x - start.x, end.y - start.y),
  widthMm,
  sourceEntityIds: [`${id}-SRC`],
  boundaryEntityIds: { first: [`${id}-SRC`], second: [`${id}-SRC`] },
});
const assignment = (centerlineId, widthMm, heightMm, confidence = 0.96) => ({
  centerlineId,
  systemId: "SYS",
  annotationId: `DIM-${centerlineId}`,
  annotationLayer: "TEXT",
  widthMm,
  heightMm,
  distanceMm: 0,
  geometryWidthMm: widthMm,
  geometryDifferenceMm: 0,
  confidence,
});
const arm = (centerlineId, widthMm, directionDeg, extensionMm = 100) => ({
  centerlineId,
  widthMm,
  directionDeg,
  endpoint: "end",
  endpointPosition: p(0, 0),
  extensionMm,
});

// A) 4 raw arms, but only 3 physical directions: duplicate CAD arm must collapse to a tee.
const teeCenterlines = [
  centerline("T-A", p(-1000, 0), p(0, 0), 600),
  centerline("T-C", p(0, 0), p(1000, 0), 600),
  centerline("T-D", p(0, 0), p(0, 700), 400),
  centerline("T-D-DUP", p(0, 0), p(0, 680), 402),
];
const fourArmTee = {
  id: "J-TEE-4RAW",
  systemId: "SYS",
  position: p(0, 0),
  arms: [
    arm("T-A", 600, 180),
    arm("T-C", 600, 0),
    arm("T-D", 400, 90),
    arm("T-D-DUP", 402, 92, 130),
  ],
  anglesDeg: [180, 90, 88, 90, 92, 2],
  confidence: 0.93,
};
const teePieces = new DuctTopologyPieceDetector().detect(
  [fourArmTee],
  teeCenterlines,
  [assignment("T-A", 600, 300), assignment("T-C", 600, 300), assignment("T-D", 400, 300)],
);
assert.equal(teePieces.length, 1, "Un al patrulea braț CAD suprapus nu trebuie să elimine teul fizic");
assert.equal(teePieces[0].code, "RTR");
assert.ok(teePieces[0].evidence.includes("canonicalized-arms:4->3"));

// B) Two-arm topology RR on long runs: strong A×B on both ports must survive.
const rrCenterlines = [
  centerline("RR-A", p(-5000, 0), p(0, 0), 500),
  centerline("RR-C", p(0, 0), p(6000, 0), 400),
];
const rrJunction = {
  id: "J-RR-LONG",
  systemId: "SYS",
  position: p(0, 0),
  arms: [arm("RR-A", 500, 180, 5000), arm("RR-C", 400, 0, 6000)],
  anglesDeg: [180],
  confidence: 0.92,
};
const rrPieces = new DuctTopologyPieceDetector().detect(
  [rrJunction],
  rrCenterlines,
  [assignment("RR-A", 500, 300), assignment("RR-C", 400, 300)],
);
assert.equal(rrPieces.length, 1, "RR dintre două tronsoane lungi dimensionate nu trebuie respins de extensionMm");
assert.equal(rrPieces[0].code, "RR");
assert.equal(rrPieces[0].parameters.B, 300);
assert.equal(rrPieces[0].parameters.D, 300);

// C) Two-arm topology RC gets full B and is available to the production pipeline.
const rcCenterlines = [
  centerline("RC-A", p(-500, 0), p(0, 0), 400),
  centerline("RC-B", p(0, 0), p(0, 500), 400),
];
const rcJunction = {
  id: "J-RC",
  systemId: "SYS",
  position: p(0, 0),
  arms: [arm("RC-A", 400, 180, 100), arm("RC-B", 400, 90, 100)],
  anglesDeg: [90],
  confidence: 0.91,
};
const rcPieces = new DuctTopologyPieceDetector().detect(
  [rcJunction],
  rcCenterlines,
  [assignment("RC-A", 400, 300), assignment("RC-B", 400, 300)],
);
assert.equal(rcPieces.length, 1);
assert.equal(rcPieces[0].code, "RC");
assert.equal(rcPieces[0].parameters.B, 300);

// D) Cloud-style text-only offset: no explicit MLEADER, but local A×B + same block is sufficient.
const offsetEntities = [
  { id: "OFF-TXT", type: "text", kind: "annotation", layer: "text", points: [p(100, 100)], metadata: { text: "coborare sub grinda", contents: "coborare sub grinda", parentBlockId: "BLOCK-OFF" } },
  { id: "DUCT-SRC", type: "line", layer: "HVAC", points: [p(0, 1000), p(3000, 1000)], metadata: { parentBlockId: "BLOCK-OFF" } },
  // Long horizontal underline on TEXT must NOT be treated as a leader.
  { id: "UNDERLINE", type: "line", layer: "text", points: [p(50, 150), p(2550, 150)], metadata: { parentBlockId: "BLOCK-OFF" } },
];
const offsetCl = {
  ...centerline("OFF-CL", p(0, 1000), p(3000, 1000), 400),
  sourceEntityIds: ["DUCT-SRC"],
};
const dimensionAnnotations = [{
  id: "DIM-OFF-TEXT",
  layer: "TEXT",
  text: "400x300",
  x: 500,
  y: 950,
  z: 0,
  widthMm: 400,
  heightMm: 300,
  confidence: 0.92,
}];
const textOnlyOffsets = new DuctVerticalOffsetAnnotationDetector().detect(
  offsetEntities,
  [offsetCl],
  [],
  dimensionAnnotations,
);
assert.equal(textOnlyOffsets.length, 1, "Textul cloud fără MLEADER trebuie recuperat numai prin A×B local + same-parent-block");
assert.equal(textOnlyOffsets[0].quantity, 4);

// E) Full-plan quantity partition regression. Counts exist ONLY in the test fixture.
// 17 confirmed offset assemblies = 68 RC; 8 genuine planar RC must remain planar.
const verticalDetector = new DuctVerticalOffsetAnnotationDetector();
const expectedOffsetAssemblies = 17;
const expectedUnderBeamElbows = 68;
const expectedNormalElbows = 8;
const verticalOffsets = [];
const planarElbows = [];
for (let i = 0; i < expectedOffsetAssemblies; i++) {
  const x = i * 10000;
  verticalOffsets.push({
    id: `OFFSET-${i}`,
    type: "rectangular-elbow",
    code: "RC",
    label: "Ansamblu coborâre sub grindă - 4 × cot rectangular 90°",
    parameters: { A1: 400, A2: 400, B: 300, angle: 90 },
    unit: "buc",
    quantity: 4,
    sourceEntityIds: [`OFF-SRC-${i}`],
    sourceSystemId: "SYS",
    position: p(x, 0),
    confidence: 0.82,
    evidence: ["assembly-type:under-beam-drop"],
  });
  const offsets = [[-500, -400], [500, -400], [-500, 400], [500, 400]];
  for (let j = 0; j < 4; j++) {
    planarElbows.push({
      id: `MISCLASS-${i}-${j}`,
      type: "rectangular-elbow",
      code: "RC",
      label: "Cot rectangular",
      parameters: { A1: 400, A2: 400, B: 300, angle: 90 },
      unit: "buc",
      quantity: 1,
      sourceEntityIds: [`RC-SRC-${i}-${j}`],
      sourceSystemId: "SYS",
      position: p(x + offsets[j][0], offsets[j][1]),
      confidence: 0.78,
      evidence: ["shape:synthetic"],
    });
  }
}
for (let i = 0; i < expectedNormalElbows; i++) {
  planarElbows.push({
    id: `NORMAL-${i}`,
    type: "rectangular-elbow",
    code: "RC",
    label: "Cot rectangular",
    parameters: { A1: 700, A2: 700, B: 400, angle: 90 },
    unit: "buc",
    quantity: 1,
    sourceEntityIds: [`NORMAL-SRC-${i}`],
    sourceSystemId: "SYS",
    position: p(i * 10000, 20000),
    confidence: 0.84,
    evidence: ["shape:normal"],
  });
}
const reconciled = verticalDetector.reconcilePlanarElbows(verticalOffsets, planarElbows);
assert.equal(reconciled.verticalOffsetPieces.length, expectedOffsetAssemblies);
assert.equal(reconciled.consumedElbows, expectedUnderBeamElbows);
assert.equal(reconciled.planarElbowPieces.length, expectedNormalElbows);
assert.ok(reconciled.verticalOffsetPieces.every((piece) => piece.evidence.includes("planar-elbows-reclassified:4")));

// F) Production service must actually consume topology RR/RC and reconciliation.
const here = dirname(fileURLToPath(import.meta.url));
const servicePath = resolve(here, "../lib/vcad/cloud-packages/cad-import/dist/application/vcad-analysis-service.js");
const serviceSource = fs.readFileSync(servicePath, "utf8");
assert.match(serviceSource, /topologyReductionPieces/);
assert.match(serviceSource, /topologyElbowPieces/);
assert.match(serviceSource, /reconcilePlanarElbows\(verticalOffsetPieces, planarElbowPieces\)/);

// Ground-truth counts must remain test-only, never runtime constants.
const runtimeFiles = [
  servicePath,
  resolve(here, "../lib/vcad/cloud-packages/cad-import/dist/duct-pieces/duct-topology-piece-detector.js"),
  resolve(here, "../lib/vcad/cloud-packages/cad-import/dist/duct-pieces/duct-vertical-offset-annotation-detector.js"),
];
const runtimeSource = runtimeFiles.map((file) => fs.readFileSync(file, "utf8")).join("\n");
assert.doesNotMatch(runtimeSource, /expectedOffsetAssemblies|expectedUnderBeamElbows|expectedNormalElbows/);
assert.doesNotMatch(runtimeSource, /tees\s*=\s*16|reductions\s*=\s*25|underBeamElbows\s*=\s*68|normalElbows\s*=\s*8/i);

console.log("fix22-full-plan-fitting-reconciliation: OK", {
  fourArmTeeCanonicalized: true,
  topologyReductionPublished: true,
  topologyElbowPublished: true,
  cloudTextOnlyOffsetRecovery: true,
  fullPlanPartition: {
    underBeamAssemblies: expectedOffsetAssemblies,
    underBeamElbows: reconciled.consumedElbows,
    normalElbows: reconciled.planarElbowPieces.length,
  },
  runtimeCountsHardcoded: false,
});
