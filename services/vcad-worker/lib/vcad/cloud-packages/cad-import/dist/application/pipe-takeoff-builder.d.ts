import type { CadEntity } from "@v-cad/geometry-engine";
import type { VcadPipeItem, VcadUnresolvedItem } from "./vcad-analysis.js";
export interface PipeTakeoffResult {
    items: VcadPipeItem[];
    unresolved: VcadUnresolvedItem[];
}
export declare class PipeTakeoffBuilder {
    build(entities: CadEntity[]): PipeTakeoffResult;
    private circuit;
    private diameter;
    private endpointGroups;
    private uniqueEndpoints;
    private isStraight;
    private fitting;
    private gridKey;
    private distance;
}
//# sourceMappingURL=pipe-takeoff-builder.d.ts.map