import type { CadPoint } from "@v-cad/geometry-engine";
import type { NetworkNode } from "./network-node.js";
export declare class NodeSpatialIndex {
    private readonly cellSize;
    private readonly cells;
    constructor(cellSize?: number);
    build(nodes: NetworkNode[]): void;
    find(point: CadPoint, tolerance?: number): NetworkNode | undefined;
    private cellKey;
}
//# sourceMappingURL=node-spatial-index.d.ts.map