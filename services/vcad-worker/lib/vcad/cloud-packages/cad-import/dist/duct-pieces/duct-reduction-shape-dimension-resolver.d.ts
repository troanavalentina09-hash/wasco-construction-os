import type { CadPoint } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
import type { DuctReductionShapeCandidate } from "./duct-reduction-shape-detector.js";
import type { DuctPiece } from "./duct-piece.js";
import type { ResolvedDuctStraightRun } from "./duct-straight-run-dimension-resolver.js";
import type { InferredDuctStraightRun } from "./duct-straight-run-inference-resolver.js";
import type { DuctDimensionAnnotation } from "./duct-dimension-annotation-extractor.js";
type ResolvedRun = ResolvedDuctStraightRun | InferredDuctStraightRun;
export interface DuctDimensionAssignment {
    centerlineId: string;
    systemId: string;
    annotationId: string;
    annotationLayer: string;
    widthMm: number;
    heightMm: number;
    distanceMm: number;
    geometryWidthMm: number;
    geometryDifferenceMm: number;
    confidence: number;
}
type SectionSource = "assignment" | "zone-annotation" | "zone-assignment" | "neighbor-assignment" | "resolved-run";
export interface DuctReductionDebugPort {
    centerlineId: string;
    zoneId: string;
    section?: {
        widthMm: number;
        heightMm: number;
    };
    source?: SectionSource;
    sourceId?: string;
    annotationId?: string;
    annotationText?: string;
    annotationLayer?: string;
    distanceMm?: number;
    confidence?: number;
}
export interface DuctReductionDebugRecord {
    shapeId: string;
    systemId: string;
    position: CadPoint;
    geometryLengthMm: number;
    axisOffsetMm: number;
    geometryWidths: {
        first: number;
        second: number;
    };
    first: DuctReductionDebugPort;
    second: DuctReductionDebugPort;
    status: "accepted" | "unresolved-first" | "unresolved-second" | "unresolved-both" | "same-section";
    confidence: number;
    sourceEntityIds: string[];
}
export interface DuctReductionShapeDimensionResolutionResult {
    pieces: DuctPiece[];
    debugRecords: DuctReductionDebugRecord[];
    shapeCandidates: number;
    fullyResolved: number;
    unresolvedFirst: number;
    unresolvedSecond: number;
    rejectedSameSection: number;
    acceptedPieces: number;
    resolvedFromAssignments: number;
    resolvedFromZoneAnnotations: number;
    resolvedFromNeighborAssignments: number;
    resolvedFromRuns: number;
    annotations: number;
    ownedAnnotations: number;
}
export declare class DuctReductionShapeDimensionResolver {
    resolve(shapes: DuctReductionShapeCandidate[], centerlines: DuctCenterlineSegment[], assignments: DuctDimensionAssignment[], resolvedRuns: ResolvedRun[], annotations: DuctDimensionAnnotation[]): DuctReductionShapeDimensionResolutionResult;
    private resolveSection;
    private findZoneAssignment;
    private findNeighborAssignment;
    private toDebugPort;
    private buildOwnershipIndex;
    private buildAssignmentIndex;
    private buildRunIndex;
    private deduplicate;
    private sameSectionPair;
    private createPiece;
    private closestEndpointDistance;
    private midpoint;
    private segmentAngleDeg;
    private parallelAngleDifference;
    private unitDirection;
    private distancePointToSegment;
    private distance;
}
export {};
//# sourceMappingURL=duct-reduction-shape-dimension-resolver.d.ts.map