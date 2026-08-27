import type { CadEntity } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
import type { DuctPiece } from "./duct-piece.js";
import type { ResolvedDuctStraightRun } from "./duct-straight-run-dimension-resolver.js";
import type { InferredDuctStraightRun } from "./duct-straight-run-inference-resolver.js";
type ResolvedRun = ResolvedDuctStraightRun | InferredDuctStraightRun;
export interface DuctReductionDetectionResult {
    pieces: DuctPiece[];
    candidatePairs: number;
    acceptedPairs: number;
    rejectedPairs: number;
    rejectedByLength: number;
    rejectedByOffset: number;
}
export declare class DuctReductionDetector {
    detect(runs: ResolvedRun[], centerlines: DuctCenterlineSegment[], entities: CadEntity[]): DuctReductionDetectionResult;
    private isTrustedRun;
    private sameSection;
    private sectionArea;
    private findClosestEndpointPair;
    private axisOffset;
    private calculateConfidence;
    private sameLayerFamily;
    private getRunLayers;
    private normalizeLayer;
    private layersCompatible;
    private parallelAngleDifference;
    private unitDirection;
    private distancePointToLine;
    private distance;
}
export {};
//# sourceMappingURL=duct-reduction-detector.d.ts.map