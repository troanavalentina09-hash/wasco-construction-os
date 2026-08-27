import type { CadEntity } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
import type { DuctPiece } from "./duct-piece.js";
export interface DuctBoundaryReductionDetectionResult {
    pieces: DuctPiece[];
    centerlinePairsChecked: number;
    nearbyParallelPairs: number;
    dimensionResolvedPairs: number;
    boundaryResolvedPairs: number;
    connectorMatchedPairs: number;
    rejectedSameSection: number;
    rejectedByDimensions: number;
    rejectedByBoundary: number;
    rejectedByConnector: number;
    rejectedByLength: number;
    acceptedPieces: number;
}
export declare class DuctBoundaryReductionDetector {
    detect(centerlines: DuctCenterlineSegment[], _assignments?: unknown[], _resolvedRuns?: unknown[], _entities?: CadEntity[]): DuctBoundaryReductionDetectionResult;
}
//# sourceMappingURL=duct-boundary-reduction-detector.d.ts.map