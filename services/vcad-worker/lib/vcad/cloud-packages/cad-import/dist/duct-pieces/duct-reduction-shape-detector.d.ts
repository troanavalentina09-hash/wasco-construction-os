import type { CadEntity, CadPoint } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
export interface DuctReductionShapeCandidate {
    id: string;
    systemId: string;
    firstCenterlineId: string;
    secondCenterlineId: string;
    firstGeometryWidthMm: number;
    secondGeometryWidthMm: number;
    firstSectionCenter: CadPoint;
    secondSectionCenter: CadPoint;
    position: CadPoint;
    geometryLengthMm: number;
    axisOffsetMm: number;
    firstBoundaryPathEntityIds: string[];
    secondBoundaryPathEntityIds: string[];
    sourceEntityIds: string[];
    confidence: number;
    evidence: string[];
}
export interface DuctReductionShapeDetectionResult {
    candidates: DuctReductionShapeCandidate[];
    centerlinePairsChecked: number;
    nearbyParallelPairs: number;
    boundaryEndpointPairs: number;
    pathMatchedPairs: number;
    rejectedByBranchJunction: number;
    deduplicatedCandidates: number;
}
export declare class DuctReductionShapeDetector {
    detect(centerlines: DuctCenterlineSegment[], entities: CadEntity[]): DuctReductionShapeDetectionResult;
    private isBranchJunctionCandidate;
    private findBoundaryPath;
    private findNearbyGraphNodes;
    private buildGraph;
    private addGraphEdge;
    private extractGeometrySegments;
    private selectLocalPortCandidates;
    private centerlinePortKey;
    private deduplicate;
    private samePath;
    private pathPairError;
    private closestEndpointPair;
    private offsetPoint;
    private segmentAngleDeg;
    private parallelAngleDifference;
    private unitDirection;
    private pointKey;
    private pointFromKey;
    private midpoint;
    private distance;
}
//# sourceMappingURL=duct-reduction-shape-detector.d.ts.map