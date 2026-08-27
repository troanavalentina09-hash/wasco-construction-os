import assert from "node:assert/strict";
import { DuctVerticalOffsetAnnotationDetector } from "../lib/vcad/cloud-packages/cad-import/dist/duct-pieces/duct-vertical-offset-annotation-detector.js";

const p = (x, y, z = 0) => ({ x, y, z });
const entity = (id, type, layer, points, metadata = {}) => ({
  id,
  type,
  layer,
  points,
  metadata,
});

const entities = [
  entity("TXT-OFFSET", "text", "TEXT", [p(0, 0)], {
    text: "COBORARE SUB GRINDA",
    contents: "COBORARE SUB GRINDA",
  }),
  // Explicit MLEADER normalized by the LibreDWG bridge. The text is near CL-WRONG,
  // but the leader arrow ends on CL-RIGHT. The arrow endpoint must win.
  entity("LEAD-1", "polyline", "MISC", [p(0, 0), p(4000, 0)], {
    leaderGeometry: true,
    originalType: "MLEADER",
  }),
];

const centerlines = [
  {
    id: "CL-WRONG",
    systemId: "SYS-1",
    start: p(-1200, 500),
    end: p(1200, 500),
    lengthMm: 2400,
    widthMm: 600,
    sourceEntityIds: ["W1", "W2"],
    boundaryEntityIds: { first: ["W1"], second: ["W2"] },
  },
  {
    id: "CL-RIGHT",
    systemId: "SYS-1",
    start: p(4000, -1200),
    end: p(4000, 1200),
    lengthMm: 2400,
    widthMm: 600,
    sourceEntityIds: ["R1", "R2"],
    boundaryEntityIds: { first: ["R1"], second: ["R2"] },
  },
];

const assignments = centerlines.map((line) => ({
  centerlineId: line.id,
  systemId: line.systemId,
  annotationId: `DIM-${line.id}`,
  annotationLayer: "TEXT",
  widthMm: 600,
  heightMm: 400,
  distanceMm: 0,
  geometryWidthMm: 600,
  geometryDifferenceMm: 0,
  confidence: 0.95,
}));

const pieces = new DuctVerticalOffsetAnnotationDetector().detect(
  entities,
  centerlines,
  assignments,
  [],
);

assert.equal(pieces.length, 1, "One explicit vertical-offset annotation must produce one semantic fitting group");
const offset = pieces[0];
assert.ok(offset.evidence.includes("centerline:CL-RIGHT"), "Explicit leader endpoint must select the duct it actually points to");
assert.ok(!offset.evidence.includes("centerline:CL-WRONG"), "Text proximity must not override an explicit leader");
assert.ok(offset.evidence.includes("leader-target:exact"), "Evidence must record exact leader-target association");
assert.ok(offset.sourceEntityIds.includes("LEAD-1"), "Leader geometry must be retained as semantic provenance");
assert.equal(offset.position.x, 4000);
assert.equal(offset.position.y, 0);

console.log("fix15-leader-authoritative-selection: OK", {
  centerline: offset.evidence.find((row) => row.startsWith("centerline:")),
  leader: offset.evidence.find((row) => row.startsWith("leader-target:")),
  position: offset.position,
});

const textOnlyPieces = new DuctVerticalOffsetAnnotationDetector().detect(
  [entities[0]],
  centerlines,
  assignments,
  [],
);
assert.equal(textOnlyPieces.length, 0, "Text without an explicit/graphical leader must not label a nearby elbow as under-beam offset");
