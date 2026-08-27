import type { CadPoint } from "@v-cad/geometry-engine";
import type { ComponentShape } from "./shape.js";
import type { GeometryFeatures } from "./geometry-features.js";
import type { GeometryTopology } from "./geometry-topology.js";
export interface ComponentBounds {
    minX: number;
    minY: number;
    minZ: number;
    maxX: number;
    maxY: number;
    maxZ: number;
    width: number;
    height: number;
    depth: number;
}
export interface ComponentGeometry {
    shape: ComponentShape;
    bounds: ComponentBounds;
    center: CadPoint;
    width: number;
    height: number;
    rotation: number;
    features?: GeometryFeatures;
    topology?: GeometryTopology;
}
//# sourceMappingURL=component-geometry.d.ts.map