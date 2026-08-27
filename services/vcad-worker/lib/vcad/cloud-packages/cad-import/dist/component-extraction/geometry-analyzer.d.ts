import type { ComponentGeometry } from "./component-geometry.js";
import { RectangleAnalyzer } from "./rectangle-analyzer.js";
import type { GeometryFeatures } from "./geometry-features.js";
export declare class GeometryAnalyzer {
    private readonly rectangleAnalyzer;
    constructor(rectangleAnalyzer?: RectangleAnalyzer);
    analyze(geometry: ComponentGeometry): GeometryFeatures;
}
//# sourceMappingURL=geometry-analyzer.d.ts.map