import assert from "node:assert/strict";
import { splitLibreDwgStreamsInPlace } from "../lib/vcad/cloud-stream-separator.mjs";

const p = (X, Y) => ({ X, Y, Z: 0 });
const entities = [];
for (let index = 0; index < 15000; index += 1) {
  const mep = index < 2510;
  entities.push({
    Id: `E-${index}`,
    Type: "LINE",
    Layer: mep ? "D52-CM" : "A-WALL",
    Points: [p(index, 0), p(index + 1, 0)],
    Properties: { space: "model", lineTypeName: "CONTINUOUS", colorIndex: 256 },
  });
}

const doc = { Name: "cloud-preservation-fixture.dwg", Entities: entities, NativeImport: {} };
splitLibreDwgStreamsInPlace(doc, { analyticalLimit: 20000, previewLimit: 15000 });

assert.equal(doc.Entities.length, 2510, "MEP analytical stream must remain exact");
assert.equal(doc.PreviewEntities.length, 15000, "full preview budget must remain available");
assert.equal(doc.NativeImport.rawModelEntityCount, 15000);

console.log("fix8-cloud-fixture-preservation: OK", {
  analytical: doc.Entities.length,
  preview: doc.PreviewEntities.length,
});
