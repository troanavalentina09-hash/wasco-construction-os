import type { NetworkEdge } from "./network-edge.js";
import type { NetworkNode } from "./network-node.js";
import type { NormalizedSegment } from "./normalized-segment.js";
export declare class EdgeBuilder {
    build(segment: NormalizedSegment, fromNode: NetworkNode, toNode: NetworkNode): NetworkEdge;
    private calculateLength;
}
//# sourceMappingURL=edge-builder.d.ts.map