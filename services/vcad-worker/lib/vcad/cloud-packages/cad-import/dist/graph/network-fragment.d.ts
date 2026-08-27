import type { NetworkGraph } from "./network-graph.js";
import type { NetworkNode } from "./network-node.js";
export interface NetworkFragment {
    id: string;
    nodes: NetworkNode[];
    edges: NetworkGraph["edges"];
    entityIds: string[];
}
//# sourceMappingURL=network-fragment.d.ts.map