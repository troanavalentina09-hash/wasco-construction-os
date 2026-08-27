import assert from "node:assert/strict";
import { DuctVerticalOffsetAnnotationDetector } from "../lib/vcad/cloud-packages/cad-import/dist/duct-pieces/duct-vertical-offset-annotation-detector.js";

const p = (x, y, z = 0) => ({ x, y, z });
const entity = (id, type, layer, points, metadata = {}) => ({ id, type, layer, points, metadata });

const entities = [
  entity("TXT-OFFSET", "text", "TEXT", [p(0, 1200)], {
    text: "coborare sub grinda",
    contents: "coborare sub grinda",
  }),
  // Reproduce reprezentarea din plan: text + leader care indică o zonă locală
  // pe un canal ce rămâne drept în XY, deoarece schimbarea este pe Z.
  entity("LEAD-OFFSET", "polyline", "TEXT", [p(0, 1200), p(1000, 0)], {
    leaderGeometry: true,
    originalType: "MLEADER",
  }),
  entity("BEAM-L", "line", "GRINZI", [p(650, -1500), p(650, 1500)]),
  entity("BEAM-R", "line", "GRINZI", [p(1350, -1500), p(1350, 1500)]),
];

const centerlines = [{
  id: "CL-DUCT",
  systemId: "SYS-HVAC",
  start: p(-2500, 0),
  end: p(4500, 0),
  lengthMm: 7000,
  widthMm: 400,
  sourceEntityIds: ["DUCT-A", "DUCT-B"],
  boundaryEntityIds: { first: ["DUCT-A"], second: ["DUCT-B"] },
}];

const assignments = [{
  centerlineId: "CL-DUCT",
  systemId: "SYS-HVAC",
  annotationId: "DIM-1",
  annotationLayer: "TEXT",
  widthMm: 400,
  heightMm: 300,
  distanceMm: 0,
  geometryWidthMm: 400,
  geometryDifferenceMm: 0,
  confidence: 0.97,
}];

const pieces = new DuctVerticalOffsetAnnotationDetector().detect(entities, centerlines, assignments, []);
assert.equal(pieces.length, 1, "Leader-ul trebuie să producă un singur ansamblu semantic sub grindă");
const offset = pieces[0];
assert.equal(offset.code, "RC", "BOM-ul rămâne compatibil cu 4 coturi RC90");
assert.equal(offset.quantity, 4, "Ansamblul fizic are 4 coturi RC90: 2 coborâre + 2 revenire");
assert.match(offset.label, /Ansamblu coborâre sub grindă/i, "UI-ul nu trebuie să prezinte ansamblul ca pe un singur cot");
assert.ok(offset.evidence.includes("assembly-type:under-beam-drop"));
assert.ok(offset.evidence.includes("assembly-components:4x-RC90"));
assert.ok(offset.evidence.includes("leader-target:exact"));
assert.ok(offset.evidence.includes("beam-crossing:resolved"));
assert.ok(offset.evidence.includes("beam-width:700mm"));
assert.ok(offset.evidence.includes("centerline:CL-DUCT"));
assert.equal(offset.position.x, 1000);
assert.equal(offset.position.y, 0);

const noLeader = new DuctVerticalOffsetAnnotationDetector().detect([entities[0], entities[2], entities[3]], centerlines, assignments, []);
assert.equal(noLeader.length, 0, "Textul fără leader nu are voie să eticheteze automat un fitting din apropiere");

console.log("fix18-under-beam-assembly-boundary: OK", {
  label: offset.label,
  quantity: offset.quantity,
  target: offset.position,
  beam: offset.evidence.find((row) => row.startsWith("beam-width:")),
});
