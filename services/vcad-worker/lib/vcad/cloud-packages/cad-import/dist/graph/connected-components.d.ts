import type { NetworkGraph } from "./network-graph.js";
import { GraphTraversal } from "./graph-traversal.js";
export declare class ConnectedComponents {
    private readonly traversal;
    constructor(traversal?: GraphTraversal);
    find(graph: NetworkGraph): string[][];
}
//# sourceMappingURL=connected-components.d.ts.map