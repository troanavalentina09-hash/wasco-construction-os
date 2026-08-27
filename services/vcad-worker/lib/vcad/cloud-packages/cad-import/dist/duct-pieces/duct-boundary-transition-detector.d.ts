import type { CadEntity } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
import type { DuctDimensionAnnotation } from "./duct-dimension-annotation-extractor.js";
import type { DuctPiece } from "./duct-piece.js";
import type { ResolvedDuctStraightRun } from "./duct-straight-run-dimension-resolver.js";
import type { InferredDuctStraightRun } from "./duct-straight-run-inference-resolver.js";
type ResolvedRun = ResolvedDuctStraightRun | InferredDuctStraightRun;
export interface DuctBoundaryTransitionDetectionResult {
    pieces: DuctPiece[];
    centerlinePairsChecked: number;
    sameSystemPairs: number;
    nearbyPairs: number;
    dimensionResolvedPairs: number;
    acceptedPieces: number;
    rejectedByLength: number;
    rejectedByOffset: number;
    rejectedByDimensions: number;
}
export declare class DuctBoundaryTransitionDetector {
    detect(centerlines: DuctCenterlineSegment[], resolvedRuns: ResolvedRun[], annotations: DuctDimensionAnnotation[], entities: CadEntity[]): DuctBoundaryTransitionDetectionResult;
    private buildRunIndex;
    private resolveSection;
    private createPiece;
    private getCenterlineLayers;
    private annotationLayerCompatible;
    private normalizeLayer;
    private closestEndpointPair;
    private axisOffset;
    private segmentAngleDeg;
    private parallelAngleDifference;
    private unitDirection;
    private distancePointToLine;
    private distancePointToSegment;
    private transitionKey;
    private isTrustedRun;
    private distance;
}
export {};
//# sourceMappingURL=duct-boundary-transition-detector.d.ts.map