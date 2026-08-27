import type { CadEntity } from "@v-cad/geometry-engine";
import type { ComponentGeometry } from "./component-geometry.js";
import { ShapeDetector } from "./shape-detector.js";
export declare class ComponentAnalyzer {
    private readonly shapeDetector;
    constructor(shapeDetector?: ShapeDetector);
    analyze(geometry: Omit<ComponentGeometry, "shape" | "rotation">, entities: CadEntity[]): ComponentGeometry;
    private detectRotation;
}
//# sourceMappingURL=component-analyzer.d.ts.map