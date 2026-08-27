import type { CadEntity } from "@v-cad/geometry-engine";
import type { BoundsQuery } from "./spatial-query.js";
export declare class SpatialIndex {
    private readonly cellSize;
    private readonly cells;
    constructor(cellSize?: number);
    build(entities: CadEntity[]): void;
    queryBounds(query: BoundsQuery): CadEntity[];
}
//# sourceMappingURL=spatial-index.d.ts.map