import assert from "node:assert/strict";
import { splitLibreDwgStreamsInPlace } from "../lib/vcad/cloud-stream-separator.mjs";
import { VcadAnalysisService } from "../lib/vcad/cloud-packages/cad-import/dist/application/vcad-analysis-service.js";

const p = (X, Y, Z = 0) => ({ X, Y, Z });
const line = (Id, a, b) => ({
  Id,
  Type: "LINE",
  Layer: "MISC",
  Points: [p(...a), p(...b)],
  Properties: {
    source: "libredwg-cloud",
    lineType: "CONTINUOUS",
    lineTypeName: "CONTINUOUS",
    rawLayerName: "MISC",
    resolvedLayerName: "MISC",
    effectiveLayerName: "MISC",
    space: "model",
  },
});
const text = (Id, value, x, y) => ({
  Id,
  Type: "MTEXT",
  Layer: "TEXT",
  Points: [p(x, y)],
  Properties: {
    source: "libredwg-cloud",
    text: value,
    contents: value,
    height: 200,
    space: "model",
  },
});

// Two neutral-layer rectangular duct runs meeting at 90°. Without the full
// under-budget HVAC geometry policy, broad-v2 keeps only MTEXT and all duct
// pieces disappear even though the complete geometry is present in preview.
const entities = [
  line("H1", [0, 0], [5000, 0]),
  line("H2", [0, 600], [4400, 600]),
  line("V1", [4400, 600], [4400, 5000]),
  line("V2", [5000, 0], [5000, 5000]),
  text("D1", "600x400", 2500, 300),
  text("D2", "600x400", 4700, 2500),
  text("TITLE", "PLAN INSTALATII HVAC VENTILATIE", 1000, 6500),
];

const doc = {
  Name: "ID01_Instalatii_de_desfumare_test.dwg",
  NativeImport: {
    engine: "libredwg-native-0.14",
    parserVersion: "dwgread-0.14-dxf",
    drawingUnitCode: 4,
    drawingUnit: "millimetres",
    unitScaleToMm: 1,
    unitStatus: "known",
    unitSource: "INSUNITS",
  },
  Entities: entities,
  PaperSpaceEntities: [],
  Layouts: [],
};

splitLibreDwgStreamsInPlace(doc, {
  analyticalLimit: 20000,
  previewLimit: 15000,
  hvacFullModelLimit: 15000,
});

assert.equal(doc.NativeImport?.analyticalFilter, "hvac-full-model-under-budget-v3");
assert.equal(doc.NativeImport?.hvacFullModelRetained, true);
assert.equal(doc.Entities.length, entities.length, "Normal-size HVAC plans must keep neutral duct geometry in the analytical stream");
assert.ok(doc.Entities.some((entity) => entity.Id === "H1"), "Neutral CONTINUOUS duct boundary H1 must survive stream separation");
assert.ok(doc.Entities.some((entity) => entity.Id === "V2"), "Neutral CONTINUOUS duct boundary V2 must survive stream separation");

const analysis = new VcadAnalysisService().analyzeJson(JSON.stringify(doc));
assert.ok(Number(analysis.summary?.centerlines ?? 0) >= 2, "HVAC geometry must recover at least two duct centerlines");
assert.ok(Number(analysis.summary?.straightPieces ?? 0) > 0, "Straight duct pieces must not disappear");
assert.ok(Number(analysis.summary?.fittings ?? 0) >= 1, "The 90-degree duct fitting must be detected");

const rc = analysis.bom.find((row) => row.code === "RC" && row.unit === "buc");
assert.ok(rc, "The recovered HVAC elbow must reach BOM as RC");
assert.equal(Number(rc.quantity), 1, "Exactly one synthetic rectangular elbow is expected");

console.log("fix14-hvac-neutral-layer-geometry: OK", {
  analyticalFilter: doc.NativeImport?.analyticalFilter,
  retained: doc.Entities.length,
  centerlines: analysis.summary?.centerlines,
  straightPieces: analysis.summary?.straightPieces,
  fittings: analysis.summary?.fittings,
  rc: Number(rc.quantity),
});
