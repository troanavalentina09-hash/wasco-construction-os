import assert from "node:assert/strict";
import fs from "node:fs";
import { DuctTopologyPieceDetector } from "../lib/vcad/cloud-packages/cad-import/dist/duct-pieces/duct-topology-piece-detector.js";
import { DuctVerticalOffsetAnnotationDetector } from "../lib/vcad/cloud-packages/cad-import/dist/duct-pieces/duct-vertical-offset-annotation-detector.js";

const p = (x, y, z = 0) => ({ x, y, z });
const centerline = (id, start, end, widthMm, systemId = "V57-AHU1-F-EXP") => ({
  id, systemId, start, end,
  lengthMm: Math.hypot(end.x - start.x, end.y - start.y),
  widthMm,
  sourceEntityIds: [`${id}-A`, `${id}-B`],
  boundaryEntityIds: { first: [`${id}-A`], second: [`${id}-B`] },
});
const assignment = (line, widthMm, heightMm, confidence = 0.96) => ({
  centerlineId: line.id,
  systemId: line.systemId,
  annotationId: `DIM-${line.id}`,
  annotationLayer: "TEXT",
  widthMm, heightMm,
  distanceMm: 0,
  geometryWidthMm: line.widthMm,
  geometryDifferenceMm: Math.abs(line.widthMm - widthMm),
  confidence,
});

// 1) A long branch is still a physical tee. extensionMm describes the run,
// not the fitting body. This was the full-plan tee loss in 3.6.14.
const main = centerline("MAIN", p(-5000, 0), p(5000, 0), 900);
const branch = centerline("BRANCH", p(0, 0), p(0, 4200), 450);
const teeJunction = {
  id: "J-TEE",
  systemId: main.systemId,
  position: p(0, 0),
  arms: [
    { centerlineId: main.id, widthMm: 900, directionDeg: 0, endpoint: "start", endpointPosition: p(0, 0), extensionMm: 5000 },
    { centerlineId: main.id, widthMm: 900, directionDeg: 180, endpoint: "end", endpointPosition: p(0, 0), extensionMm: 5000 },
    { centerlineId: branch.id, widthMm: 450, directionDeg: 90, endpoint: "start", endpointPosition: p(0, 0), extensionMm: 4200 },
  ],
  anglesDeg: [180, 90, 90],
  confidence: 0.95,
};
const tees = new DuctTopologyPieceDetector().detect(
  [teeJunction],
  [main, branch],
  [assignment(main, 900, 450), assignment(branch, 450, 300)],
);
assert.equal(tees.length, 1, "Long duct continuation must not suppress a valid 3-arm tee");
assert.ok(["RTE", "RTR"].includes(tees[0].code));

// 2) Cloud text-only recovery is not generic proximity. It is allowed only
// for a dimensioned EXP run in real beam-crossing context.
const text = {
  id: "TXT-OFFSET", type: "text", layer: "TEXT", points: [p(0, 300)],
  metadata: { text: "COBORARE SUB GRINDA", contents: "COBORARE SUB GRINDA" },
};
const beamL = { id: "BEAM-L", type: "line", layer: "GRINZI", points: [p(-350, -1200), p(-350, 1200)], metadata: {} };
const beamR = { id: "BEAM-R", type: "line", layer: "GRINZI", points: [p(350, -1200), p(350, 1200)], metadata: {} };
const exp = centerline("EXP", p(-3000, 0), p(3000, 0), 400, "V57-AHU1-F-EXP");
const textOnly = new DuctVerticalOffsetAnnotationDetector().detect(
  [text, beamL, beamR],
  [exp],
  [assignment(exp, 400, 300)],
  [],
);
assert.equal(textOnly.length, 1, "LibreDWG text-only recovery must work when beam geometry confirms the offset");
assert.equal(textOnly[0].quantity, 4);

const generic = centerline("GEN", p(-3000, 0), p(3000, 0), 400, "SYS-HVAC");
const genericTextOnly = new DuctVerticalOffsetAnnotationDetector().detect(
  [text, beamL, beamR],
  [generic],
  [assignment(generic, 400, 300)],
  [],
);
assert.equal(genericTextOnly.length, 0, "Generic text proximity must not fabricate an under-beam offset");

// 3) Runtime must remain data-driven: acceptance totals may exist in tests,
// but not as quantity-forcing constants in the production implementation.
const runtimeFiles = [
  "../lib/vcad/cloud-packages/cad-import/dist/application/vcad-analysis-service.js",
  "../lib/vcad/cloud-packages/cad-import/dist/duct-pieces/duct-topology-piece-detector.js",
  "../lib/vcad/cloud-packages/cad-import/dist/duct-pieces/duct-reduction-shape-dimension-resolver.js",
  "../lib/vcad/cloud-packages/cad-import/dist/duct-pieces/duct-vertical-offset-annotation-detector.js",
].map((relative) => new URL(relative, import.meta.url));
const runtime = runtimeFiles.map((url) => fs.readFileSync(url, "utf8")).join("\n");
for (const forbidden of [
  /EXPECTED_TEES\s*=\s*16/,
  /EXPECTED_REDUCTIONS\s*=\s*25/,
  /EXPECTED_NORMAL_ELBOWS\s*=\s*8/,
  /EXPECTED_UNDER_BEAM\s*=\s*68/,
  /underBeamAssemblies\s*[:=]\s*17/,
]) {
  assert.ok(!forbidden.test(runtime), `Runtime contains a forbidden acceptance-count override: ${forbidden}`);
}

console.log("fix24-real-plan-analysis-rules: OK", {
  longBranchTee: tees[0].code,
  expTextOnlyWithBeam: textOnly.length,
  genericTextOnlyRejected: genericTextOnly.length === 0,
  runtimeCountsHardcoded: false,
});
