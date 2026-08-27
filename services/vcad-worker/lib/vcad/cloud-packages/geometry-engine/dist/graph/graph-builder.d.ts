import type { CadEntity } from "../types/cad-entity.js";
import type { ConstructionGraph } from "./graph.js";
export declare class GraphBuilder {
    private readonly nodeTolerance;
    private readonly useZ;
    constructor(nodeTolerance?: number, useZ?: boolean);
    build(entities: CadEntity[]): ConstructionGraph;
}
//# sourceMappingURL=graph-builder.d.ts.map