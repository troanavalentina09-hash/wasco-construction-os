import { RectangleAnalyzer, } from "./rectangle-analyzer.js";
export class GeometryAnalyzer {
    rectangleAnalyzer;
    constructor(rectangleAnalyzer = new RectangleAnalyzer()) {
        this.rectangleAnalyzer = rectangleAnalyzer;
    }
    analyze(geometry) {
        switch (geometry.shape) {
            case "rectangle":
                return this.rectangleAnalyzer.analyze(geometry);
            default:
                return {
                    faces: [],
                    majorAxis: geometry.width >=
                        geometry.height
                        ? "horizontal"
                        : "vertical",
                    minorAxis: geometry.width >=
                        geometry.height
                        ? "vertical"
                        : "horizontal",
                };
        }
    }
}
//# sourceMappingURL=geometry-analyzer.js.map