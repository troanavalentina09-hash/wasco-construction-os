import type { CadEntity } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
import type { DuctDimensionAnnotation } from "./duct-dimension-annotation-extractor.js";
import type { DuctStraightRun } from "./duct-straight-run-builder.js";
export interface ResolvedDuctStraightRun extends DuctStraightRun {
    widthMm: number;
    heightMm: number;
    annotationId: string;
    dimensionSource: "annotation";
    distanceMm: number;
    confidence: number;
}
export declare class DuctStraightRunDimensionResolver {
    resolve(runs: DuctStraightRun[], centerlines: DuctCenterlineSegment[], annotations: DuctDimensionAnnotation[], entities: CadEntity[]): ResolvedDuctStraightRun[];
    private getRunLayers;
    private getRunParentBlockIds;
    private normalizeLayer;
    private layersCompatible;
    private normalizeText;
    private calculateConfidence;
    private distancePointToSegment;
}
//# sourceMappingURL=duct-straight-run-dimension-resolver.d.ts.map