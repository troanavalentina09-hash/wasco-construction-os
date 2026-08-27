import { calculateBounds, } from "./bounds.js";
import { calculateCenter, } from "./center.js";
import { ComponentAnalyzer, } from "./component-analyzer.js";
import { GeometryAnalyzer, } from "./geometry-analyzer.js";
import { TopologyAnalyzer, } from "./topology-analyzer.js";
export class GeometryBuilder {
    analyzer;
    geometryAnalyzer;
    topologyAnalyzer;
    constructor(analyzer = new ComponentAnalyzer(), geometryAnalyzer = new GeometryAnalyzer(), topologyAnalyzer = new TopologyAnalyzer()) {
        this.analyzer = analyzer;
        this.geometryAnalyzer = geometryAnalyzer;
        this.topologyAnalyzer = topologyAnalyzer;
    }
    build(entities, networkEntities = []) {
        const bounds = calculateBounds(entities);
        const center = calculateCenter(bounds);
        const width = bounds.maxX -
            bounds.minX;
        const height = bounds.maxY -
            bounds.minY;
        const geometry = this.analyzer.analyze({
            bounds: {
                minX: bounds.minX,
                minY: bounds.minY,
                minZ: bounds.minZ,
                maxX: bounds.maxX,
                maxY: bounds.maxY,
                maxZ: bounds.maxZ,
                width,
                height,
                depth: bounds.maxZ -
                    bounds.minZ,
            },
            center,
            width,
            height,
        }, entities);
        const analyzedGeometry = {
            ...geometry,
            features: this.geometryAnalyzer.analyze(geometry),
        };
        return {
            ...analyzedGeometry,
            topology: this.topologyAnalyzer.analyze(analyzedGeometry, networkEntities),
        };
    }
}
//# sourceMappingURL=geometry-builder.js.map