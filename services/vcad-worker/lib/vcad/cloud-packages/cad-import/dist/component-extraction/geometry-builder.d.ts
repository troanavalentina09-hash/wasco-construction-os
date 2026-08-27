import type { CadEntity } from "@v-cad/geometry-engine";
import type { ComponentGeometry } from "./component-geometry.js";
import { ComponentAnalyzer } from "./component-analyzer.js";
import { GeometryAnalyzer } from "./geometry-analyzer.js";
import { TopologyAnalyzer } from "./topology-analyzer.js";
export declare class GeometryBuilder {
    private readonly analyzer;
    private readonly geometryAnalyzer;
    private readonly topologyAnalyzer;
    constructor(analyzer?: ComponentAnalyzer, geometryAnalyzer?: GeometryAnalyzer, topologyAnalyzer?: TopologyAnalyzer);
    build(entities: CadEntity[], networkEntities?: CadEntity[]): ComponentGeometry;
}
//# sourceMappingURL=geometry-builder.d.ts.map