import assert from "node:assert/strict";
import { splitLibreDwgStreamsInPlace } from "../lib/vcad/cloud-stream-separator.mjs";
import { inferDrawingUnitFromGeometry } from "../lib/vcad/cloud-vendor/cad-native-importer.js";

const p = (X, Y) => ({ X, Y, Z: 0 });
const layers = { CM: "d52-cm", CB: "d52-cmbuc", VM: "d52-cv", CT: "d52_pluvial_balc" };
const entities = [];
for (const [row, [code, layer]] of Object.entries(Object.entries(layers))) {
  const y = Number(row) * 2;
  for (let index = 0; index < 8; index += 1) {
    entities.push({
      Id: `${code}-${index}`,
      Type: "LINE",
      Layer: "0",
      Points: [p(index, y), p(index + 1, y)],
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

const doc = {
  Name: "sanitary-route-recovery.dwg",
  NativeImport: { engine: "libredwg-native-0.14", unitStatus: "unknown" },
  Entities: entities,
  PaperSpaceEntities: [],
  Layouts: [],
};
splitLibreDwgStreamsInPlace(doc, { analyticalLimit: 20000, previewLimit: 15000 });
const inferred = inferDrawingUnitFromGeometry(doc);
assert.equal(inferred?.unit, "m");
assert.equal(Number(inferred?.confidence), 0.999);

const recovery = { CM: 0, CB: 0, VM: 0, CT: 0 };
const linear = { "SAN-CM": 0, "SAN-CB": 0, "SAN-VM": 0, "SAN-CT": 0 };
for (const entity of doc.Entities) {
  const code = entity.Properties?.routeCodeHint;
  assert.ok(code && code in recovery, `missing route code on ${entity.Id}`);
  recovery[code] += 1;
  const [a, b] = entity.Points;
  linear[`SAN-${code}`] += Math.hypot(b.X - a.X, b.Y - a.Y);
}
assert.deepEqual(recovery, { CM: 8, CB: 8, VM: 8, CT: 8 });
assert.deepEqual(linear, { "SAN-CM": 8, "SAN-CB": 8, "SAN-VM": 8, "SAN-CT": 8 });

console.log("fix9-cloud-sanitary-route-recovery: OK", {
  recovery,
  inferredUnit: inferred.unit,
  centerlines: doc.Entities.length,
  linear,
});
