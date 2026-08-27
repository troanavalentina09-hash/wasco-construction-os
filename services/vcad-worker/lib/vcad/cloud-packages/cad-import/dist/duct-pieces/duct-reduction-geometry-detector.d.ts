import type { CadEntity } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
import type { DuctPiece } from "./duct-piece.js";
import type { ResolvedDuctStraightRun } from "./duct-straight-run-dimension-resolver.js";
import type { InferredDuctStraightRun } from "./duct-straight-run-inference-resolver.js";
type ResolvedRun = ResolvedDuctStraightRun | InferredDuctStraightRun;
export interface DuctReductionGeometryDetectionResult {
    pieces: DuctPiece[];
    runPairsChecked: number;
    nearbyRunPairs: number;
    geometricCandidates: number;
    acceptedPieces: number;
}
export declare class DuctReductionGeometryDetector {
    detect(runs: ResolvedRun[], centerlines: DuctCenterlineSegment[], entities: CadEntity[]): DuctReductionGeometryDetectionResult;
    private findTransitionGeometry;
    private connectsEndpointZones;
    private lineNearEitherPoint;
    private extractLines;
    private collectSourceEntityIds;
    private closestRunEndpoints;
    private isTrustedRun;
    private sameSection;
    private sectionArea;
    private parallelAngleDifference;
    private calculateConfidence;
    private median;
    private distance;
}
export {};
//# sourceMappingURL=duct-reduction-geometry-detector.d.ts.map