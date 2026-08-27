import type { CadEntity } from "@v-cad/geometry-engine";
export interface ProximityGroup {
    entities: CadEntity[];
}
export declare class ProximityGrouper {
    group(entities: CadEntity[], distance: number): ProximityGroup[];
    private calculateBounds;
    private distance;
}
//# sourceMappingURL=proximity-grouper.d.ts.map