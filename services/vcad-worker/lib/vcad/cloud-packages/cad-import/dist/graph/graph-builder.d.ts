import type { NetworkGraph } from "./network-graph.js";
import type { NetworkNode } from "./network-node.js";
import type { NormalizedSegment } from "./normalized-segment.js";
import { EdgeBuilder } from "./edge-builder.js";
import { GraphValidator } from "./graph-validator.js";
export declare class GraphBuilder {
    private readonly edgeBuilder;
    private readonly validator;
    private missingLogCount;
    constructor(edgeBuilder?: EdgeBuilder, validator?: GraphValidator);
    build(nodes: NetworkNode[], segments: NormalizedSegment[]): NetworkGraph;
}
//# sourceMappingURL=graph-builder.d.ts.map