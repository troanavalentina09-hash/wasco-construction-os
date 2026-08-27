import type { CadEntityType, CadPoint, MepComponentType } from "@v-cad/geometry-engine";
import type { BlockGroup } from "./block-group.js";
export interface Bounds {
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
export interface BlockAnalysis {
    group: BlockGroup;
    bounds: Bounds;
    center: CadPoint;
    entityCount: number;
    semanticCounts: {
        component: number;
        network: number;
        annotation: number;
        architecture: number;
        unknown: number;
    };
    semanticRatios: {
        component: number;
        network: number;
        annotation: number;
        architecture: number;
        unknown: number;
    };
    layerCounts: Map<string, number>;
    entityTypeCounts: Map<CadEntityType, number>;
    componentTypeCounts: Map<MepComponentType, number>;
    blockPathDepth: number;
    parentBlockId: string;
    parentBlockName: string;
}
//# sourceMappingURL=block-analysis.d.ts.map