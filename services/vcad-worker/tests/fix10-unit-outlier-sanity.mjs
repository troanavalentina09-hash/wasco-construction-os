import assert from "node:assert/strict";
import { splitLibreDwgStreamsInPlace } from "../lib/vcad/cloud-stream-separator.mjs";
import { inferDrawingUnitFromGeometry } from "../lib/vcad/cloud-vendor/cad-native-importer.js";

const p = (X, Y) => ({ X, Y, Z: 0 });
const layers = { CM: "d52-cm", CB: "d52-cmbuc", VM: "d52-cv", CT: "d52_pluvial_balc" };
const entities = [];
for (const [row, [code, layer]] of Object.entries(Object.entries(layers))) {
  const y = Number(row) * 2;
  for (let index = 0; index < 15; index += 1) {
    const x = index * 1.5;
    entities.push({
      Id: `${code}-${index}`,
      Type: "LINE",
      Layer: "0",
      Points: [p(x, y), p(x + 1, y)],
      Properties: {
        source: "libredwg-cloud",
        resolvedLayerName: layer,
        lineTypeName: "BYLAYER",
        colorIndex: 256,
        space: "model",
      },
    });
  }
}
// Remote architectural/XREF geometry must affect raw extent, not MEP unit inference.
entities.push({
  Id: "REMOTE-XREF",
  Type: "LINE",
  Layer: "A-GRID",
  Points: [p(0, 0), p(99995.127, 0)],
  Properties: { lineTypeName: "CONTINUOUS", colorIndex: 256, space: "model" },
});

const doc = { Name: "unit-outlier.dwg", NativeImport: { unitStatus: "unknown" }, Entities: entities };
splitLibreDwgStreamsInPlace(doc, { analyticalLimit: 20000, previewLimit: 15000 });
// Keep the remote point available to the inference function while making it non-route geometry.
doc.Entities.push(entities.at(-1));
const inferred = inferDrawingUnitFromGeometry(doc);
assert.equal(inferred?.unit, "m");
assert.equal(Number(inferred?.confidence), 0.999);
assert.ok(Number(inferred?.diagnostics?.extent) >= 99995);
assert.ok(Number(inferred?.diagnostics?.robustRouteExtent) < 30);

const totalsM = { CM: 0, CB: 0, VM: 0, CT: 0 };
for (const entity of doc.Entities) {
  const code = entity.Properties?.routeCodeHint;
  if (!(code in totalsM)) continue;
  const [a, b] = entity.Points;
  totalsM[code] += Math.hypot(b.X - a.X, b.Y - a.Y);
}
assert.deepEqual(totalsM, { CM: 15, CB: 15, VM: 15, CT: 15 });

console.log("fix10-unit-outlier-sanity: OK", {
  inferred: inferred.unit,
  confidence: inferred.confidence,
  rawExtent: inferred.diagnostics.extent,
  robustRouteExtent: inferred.diagnostics.robustRouteExtent,
  totalsM,
});
