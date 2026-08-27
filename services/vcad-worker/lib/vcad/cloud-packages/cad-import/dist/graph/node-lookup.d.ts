import type { CadPoint } from "@v-cad/geometry-engine";
import type { NetworkNode } from "./network-node.js";
export declare class NodeLookup {
    private readonly nodes;
    constructor(nodes: NetworkNode[]);
    find(point: CadPoint, tolerance?: number): NetworkNode | undefined;
}
//# sourceMappingURL=node-lookup.d.ts.map