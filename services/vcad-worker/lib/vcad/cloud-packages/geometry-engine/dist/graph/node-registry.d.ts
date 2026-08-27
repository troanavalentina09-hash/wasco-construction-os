import type { GraphNode } from "./graph.js";
import type { CadPoint } from "../types/cad-entity.js";
export declare class NodeRegistry {
    private readonly tolerance;
    private readonly useZ;
    private readonly nodes;
    constructor(tolerance?: number, useZ?: boolean);
    getOrCreate(point: CadPoint): GraphNode;
    getAll(): GraphNode[];
}
//# sourceMappingURL=node-registry.d.ts.map