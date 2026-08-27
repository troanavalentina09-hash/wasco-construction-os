import assert from "node:assert/strict";
import { splitLibreDwgStreamsInPlace } from "../lib/vcad/cloud-stream-separator.mjs";
import { inferDrawingUnitFromGeometry } from "../lib/vcad/cloud-vendor/cad-native-importer.js";

const p = (X, Y, Z = 0) => ({ X, Y, Z });
const line = (Id, layer, x1, y1, x2, y2, extra = {}) => ({
  Id,
  Type: "LINE",
  Layer: "0",
  Points: [p(x1, y1), p(x2, y2)],
  Properties: {
    source: "libredwg-cloud",
    resolvedLayerName: layer,
    lineType: "BYLAYER",
    lineTypeName: "BYLAYER",
    lineTypePatternText: "",
    colorIndex: 256,
    space: "model",
    ...extra,
  },
});

const layers = [
  ["CM", "d52-cm", 10],
  ["CB", "d52-cmbuc", 14],
  ["VM", "d52-cv", 18],
  ["CT", "d52_pluvial_balc", 22],
];
const entities = [];
let id = 0;

// 222 authoritative route lines distributed across a ~55 m building plan.
for (let i = 0; i < 222; i += 1) {
  const [code, layer, y] = layers[i % layers.length];
  const col = i % 55;
  const x = 2 + col;
  entities.push(line(`BASE-${id++}`, layer, x, y, x + 0.35 + (i % 5) * 0.08, y, {
    lineTypePatternText: `52${code}1510 ${code}`,
  }));
}

// 497 tiny child fragments, matching LibreDWG complex-linetype expansion.
// They dominate the median but must not hide the metre-authored base geometry.
for (let i = 0; i < 497; i += 1) {
  const [code, layer, y] = layers[i % layers.length];
  const x = 2 + (i % 55) + ((i % 7) * 0.001);
  entities.push(line(`GLYPH-${id++}`, layer, x, y + 0.001, x + 0.0008, y + 0.001, {
    lineTypePatternText: `52${code}1510 ${code}`,
  }));
}

assert.equal(entities.length, 719);

const doc = {
  Name: "unitless-fragment-heavy-sanitary.dwg",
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
const inferred = inferDrawingUnitFromGeometry(doc);

assert.equal(inferred?.unit, "m", "Complex-linetype child fragments must not prevent metre inference");
assert.ok(Number(inferred?.confidence) >= 0.99);
assert.equal(Number(inferred?.diagnostics?.routeEvidence), 719);
assert.ok(Number(inferred?.diagnostics?.medianRouteSegmentLength) < 0.005, "Fixture must reproduce a tiny fragment-dominated median");
assert.ok(Number(inferred?.diagnostics?.p90RouteSegmentLength) > 0.005, "Upper quantile must preserve real route geometry");
assert.ok(Number(inferred?.diagnostics?.robustRouteExtent) >= 40 && Number(inferred?.diagnostics?.robustRouteExtent) <= 70);

console.log("fix12-unit-fragment-rescue: OK", {
  inferred: inferred.unit,
  confidence: inferred.confidence,
  routeEvidence: inferred.diagnostics.routeEvidence,
  median: inferred.diagnostics.medianRouteSegmentLength,
  p90: inferred.diagnostics.p90RouteSegmentLength,
  robustRouteExtent: inferred.diagnostics.robustRouteExtent,
  fragmentRescue: inferred.diagnostics.fragmentRescue,
});
