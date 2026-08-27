import assert from "node:assert/strict";
import { VcadAnalysisService } from "../lib/vcad/cloud-packages/cad-import/dist/application/vcad-analysis-service.js";

const service = new VcadAnalysisService();

const run = {
  id: "RUN-1",
  systemId: "SUPPLY",
  lengthMm: 1875,
  geometryWidthMm: 400,
  centerlineIds: ["CL-1"],
  start: { x: 1000, y: 2000 },
  end: { x: 2875, y: 2000 },
};
const resolvedRun = {
  ...run,
  widthMm: 400,
  heightMm: 300,
  dimensionSource: "annotation",
  confidence: 0.95,
};
const [publishedRun] = service.mapRuns([run], [resolvedRun]);
assert.deepEqual(publishedRun.start, run.start);
assert.deepEqual(publishedRun.end, run.end);
assert.deepEqual(publishedRun.centerlineIds, ["CL-1"]);
assert.equal(publishedRun.section, "400x300");

const mapped1250 = service.mapPiece({
  id: "RD-1250",
  code: "RD",
  type: "straight",
  label: "Canal drept rectangular standard L-1250",
  parameters: { A: 400, B: 300, L: 1250 },
  quantity: 1,
  unit: "buc",
  sourceEntityIds: ["CL-1"],
  sourceSystemId: "SUPPLY",
  confidence: 0.95,
  evidence: ["straight-run:RUN-1", "installed-piece-length:1250mm", "stock-piece-length:1250mm", "cut-required:false"],
});
const mapped625 = service.mapPiece({
  id: "RD-625",
  code: "RD",
  type: "straight",
  label: "Canal drept rectangular standard L-625",
  parameters: { A: 400, B: 300, L: 625 },
  quantity: 1,
  unit: "buc",
  sourceEntityIds: ["CL-1"],
  sourceSystemId: "SUPPLY",
  confidence: 0.95,
  evidence: ["straight-run:RUN-1", "installed-piece-length:625mm", "stock-piece-length:625mm", "cut-required:false"],
});
assert.deepEqual([mapped625.parameters.L, mapped1250.parameters.L].sort((a, b) => a - b), [625, 1250]);
assert.deepEqual(mapped1250.sourceIds, ["CL-1"]);

const preview = service.buildPreview(
  [
    { id: "TEE-A", type: "line", layer: "HVAC", points: [{ x: 0, y: 0 }, { x: 500, y: 0 }], metadata: {} },
    { id: "TEE-B", type: "line", layer: "HVAC", points: [{ x: 250, y: -250 }, { x: 250, y: 250 }], metadata: {} },
  ],
  [],
  [],
  [],
  [
    {
      id: "REVIEW-TEE",
      category: "fitting",
      sourceId: "TEE-A",
      code: "RTE",
      label: "Teu rectangular",
      x: 250,
      y: 0,
      status: "resolved",
      sourceIds: ["TEE-A", "TEE-B"],
      evidence: ["junction:JUNC-1"],
    },
  ],
  [],
  "hvac",
);
assert.equal(preview.fittings.length, 1);
assert.equal(preview.fittings[0].geometry.length, 2);
assert.deepEqual(preview.fittings[0].geometry.map((row) => row.id).sort(), ["TEE-A", "TEE-B"]);
assert.ok(preview.background.some((row) => row.id === "TEE-A"));
assert.ok(preview.background.some((row) => row.id === "TEE-B"));

console.log("fix17-single-plan-full-object-selection: OK", {
  section: publishedRun.section,
  stockLengths: [mapped625.parameters.L, mapped1250.parameters.L],
  fittingGeometry: preview.fittings[0].geometry.length,
  selectionModel: "full-object",
});
