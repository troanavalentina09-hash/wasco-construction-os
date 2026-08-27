import assert from "node:assert/strict";
import { splitLibreDwgStreamsInPlace } from "../lib/vcad/cloud-stream-separator.mjs";
import { applyDrawingUnitOverride } from "../lib/vcad/cloud-vendor/cad-native-importer.js";
import { VcadAnalysisService } from "../lib/vcad/cloud-packages/cad-import/dist/application/vcad-analysis-service.js";

const p = (X, Y, Z = 0) => ({ X, Y, Z });
const baseRoute = (Id, x1, x2) => ({
  Id,
  Type: "LINE",
  Layer: "d52-cmbuc",
  Points: [p(x1, 12), p(x2, 12)],
  Properties: {
    source: "libredwg-cloud",
    resolvedLayerName: "d52-cmbuc",
    rawLayerName: "d52-cmbuc",
    effectiveLayerName: "d52-cmbuc",
    lineType: "52CB1510",
    lineTypeName: "52CB1510",
    lineTypePatternText: "CB",
    space: "model",
  },
});
const inheritedFixtureStroke = (Id, index) => ({
  Id,
  Type: "LINE",
  Layer: "d52-cmbuc",
  Points: [p(5 + (index % 8) * 1.1, 12.05), p(5.45 + (index % 8) * 1.1, 12.05)],
  Properties: {
    source: "libredwg-cloud",
    parentBlockId: `WC-INSERT-${index}:0:0`,
    parentBlockName: "WC1",
    blockPath: ["WC1"],
    blockPathIds: [`WC-INSERT-${index}:0:0`],
    resolvedLayerName: "0",
    rawLayerName: "0",
    effectiveLayerName: "d52-cmbuc",
    layerInheritedFromInsert: true,
    lineType: "52CB1510",
    lineTypeName: "52CB1510",
    lineTypePatternText: "CB",
    space: "model",
  },
});

const entities = [];
for (let i = 0; i < 8; i += 1) entities.push(baseRoute(`CB-PIPE-${i}`, 5 + i * 1.1, 6 + i * 1.1));
for (let i = 0; i < 12; i += 1) entities.push(inheritedFixtureStroke(`WC-INSERT-${i}:0:0/CHILD-${i}`, i));
entities.push({
  Id: "TITLE",
  Type: "MTEXT",
  Layer: "d52_text",
  Points: [p(5, 14)],
  Properties: { source: "libredwg-cloud", text: "INSTALATII SANITARE CANALIZARE", contents: "INSTALATII SANITARE CANALIZARE", height: 0.075, space: "model" },
});
entities.push({
  Id: "SPEC",
  Type: "MTEXT",
  Layer: "d52-cmbuc_t005",
  Points: [p(6, 12)],
  Properties: { source: "libredwg-cloud", text: "PP50", contents: "PP50", height: 0.075, space: "model" },
});

const doc = {
  Name: "pipe-vs-fixture-block.dwg",
  NativeImport: {
    engine: "libredwg-native-0.14",
    parserVersion: "dwgread-0.14-dxf",
    drawingUnitCode: 0,
    drawingUnit: "unspecified",
    unitScaleToMm: 1,
    unitStatus: "unknown",
    unitSource: "INSUNITS=0",
  },
  Entities: entities,
  PaperSpaceEntities: [],
  Layouts: [],
};

splitLibreDwgStreamsInPlace(doc, { analyticalLimit: 20000, previewLimit: 15000 });
const excluded = doc.Entities.filter((entity) => entity.Properties?.excludeFromRouteTakeoff === "ordinary-block-inherited-layer");
assert.equal(excluded.length, 12, "Fixture/block child strokes inheriting D52-CMBUC must be excluded from route takeoff");
assert.ok(excluded.every((entity) => !entity.Properties?.routeCodeHint), "Fixture strokes must not receive CB route hints");
assert.equal(doc.Entities.filter((entity) => entity.Properties?.routeCodeHint === "CB").length, 8, "Only the eight top-level pipe centerlines may be CB routes");

applyDrawingUnitOverride(doc, "m");
const analysis = new VcadAnalysisService().analyzeJson(JSON.stringify(doc));
const cbMetres = Number(analysis.bom
  .filter((row) => row.code === "SAN-CB" && row.unit === "m")
  .reduce((sum, row) => sum + Number(row.quantity ?? 0), 0)
  .toFixed(3));
assert.equal(cbMetres, 8, "SAN-CB must count only top-level pipe centerlines, not exploded fixture/block strokes");

console.log("fix13-pipe-vs-block-geometry: OK", {
  authoritativePipes: 8,
  excludedBlockChildren: excluded.length,
  cbMetres,
});
