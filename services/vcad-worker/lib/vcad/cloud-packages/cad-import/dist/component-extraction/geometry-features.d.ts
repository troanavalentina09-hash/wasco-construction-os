import type { CadPoint } from "@v-cad/geometry-engine";
export interface GeometryFace {
    id: "top" | "right" | "bottom" | "left";
    center: CadPoint;
    length: number;
}
export interface GeometryFeatures {
    faces: GeometryFace[];
    majorAxis: "horizontal" | "vertical";
    minorAxis: "horizontal" | "vertical";
}
//# sourceMappingURL=geometry-features.d.ts.map