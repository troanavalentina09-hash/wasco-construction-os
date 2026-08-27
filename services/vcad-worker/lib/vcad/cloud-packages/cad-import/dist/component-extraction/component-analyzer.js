import { ShapeDetector, } from "./shape-detector.js";
export class ComponentAnalyzer {
    shapeDetector;
    constructor(shapeDetector = new ShapeDetector()) {
        this.shapeDetector = shapeDetector;
    }
    analyze(geometry, entities) {
        const shape = this.shapeDetector.detect(entities);
        const rotation = this.detectRotation(geometry.width, geometry.height);
        return {
            ...geometry,
            shape,
            rotation,
        };
    }
    detectRotation(width, height) {
        if (width >= height) {
            return 0;
        }
        return 90;
    }
}
//# sourceMappingURL=component-analyzer.js.map