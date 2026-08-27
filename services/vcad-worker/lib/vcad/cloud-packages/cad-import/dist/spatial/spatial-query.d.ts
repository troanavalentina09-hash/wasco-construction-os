import type { CadPoint } from "@v-cad/geometry-engine";
export interface RadiusQuery {
    center: CadPoint;
    radius: number;
}
export interface BoundsQuery {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
}
//# sourceMappingURL=spatial-query.d.ts.map