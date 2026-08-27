import type { CadEntity } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
import type { DuctDimensionAnnotation } from "./duct-dimension-annotation-extractor.js";
import type { DuctStraightRun } from "./duct-straight-run-builder.js";
import type { ResolvedDuctStraightRun } from "./duct-straight-run-dimension-resolver.js";
export interface InferredDuctStraightRun extends DuctStraightRun {
    widthMm: number;
    heightMm: number;
    dimensionSource: "neighbor-run" | "nearby-annotation";
    sourceRunId?: string;
    annotationId?: string;
    distanceMm: number;
    confidence: number;
}
export interface DuctStraightRunInferenceResult {
    inferredRuns: InferredDuctStraightRun[];
    stillUnresolvedRuns: DuctStraightRun[];
}
export declare class DuctStraightRunInferenceResolver {
    resolve(runs: DuctStraightRun[], resolvedRuns: ResolvedDuctStraightRun[], centerlines: DuctCenterlineSegment[], annotations: DuctDimensionAnnotation[], entities: CadEntity[]): DuctStraightRunInferenceResult;
    private inferFromResolvedNeighbor;
    private inferFromNearbyAnnotation;
    private neighborConfidence;
    private annotationConfidence;
    private getRunSystemId;
    private findNearestCompatibleCenterline;
    private closestEndpointDistance;
    private getRunLayers;
    private layerSetsCompatible;
    private normalizeLayer;
    private layersCompatible;
    private parallelAngleDifference;
    private distanceBetweenRuns;
    private projectPointToRun;
    private distancePointToSegment;
}
//# sourceMappingURL=duct-straight-run-inference-resolver.d.ts.map