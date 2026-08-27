import assert from "node:assert/strict";
import { filterReductionsOverlappingTopology } from "../lib/vcad/cloud-packages/cad-import/dist/application/reduction-topology-consensus.js";

const falseReduction = {
  id: "RR-FALSE",
  type: "reduction",
  sourceSystemId: "SUPPLY",
  sourceEntityIds: ["A", "B", "C", "D", "E"],
  position: { x: 1000, y: 1000 },
};
const genuineReduction = {
  id: "RR-REAL",
  type: "reduction",
  sourceSystemId: "SUPPLY",
  sourceEntityIds: ["R1", "R2", "R3", "R4"],
  position: { x: 2500, y: 1000 },
};
const adjacentReductionSharingPort = {
  id: "RR-ADJACENT",
  type: "reduction",
  sourceSystemId: "SUPPLY",
  sourceEntityIds: ["A", "B", "R5", "R6"],
  position: { x: 1240, y: 1000 },
};
const reducedTee = {
  id: "RTR-1",
  type: "reduced-tee",
  sourceSystemId: "SUPPLY",
  sourceEntityIds: ["A", "B", "C"],
  position: { x: 1000, y: 1000 },
};
const adjacentTee = {
  id: "RTE-2",
  type: "tee",
  sourceSystemId: "SUPPLY",
  sourceEntityIds: ["R4", "T2", "T3"],
  position: { x: 2800, y: 1000 },
};

const result = filterReductionsOverlappingTopology([falseReduction, genuineReduction, adjacentReductionSharingPort], [reducedTee, adjacentTee]);
assert.deepEqual(result.accepted.map((item) => item.id), ["RR-REAL", "RR-ADJACENT"]);
assert.equal(result.rejected, 1);
console.log("fix16-reduction-topology-consensus: OK", { accepted: result.accepted.length, rejected: result.rejected, adjacentPreserved: true });
