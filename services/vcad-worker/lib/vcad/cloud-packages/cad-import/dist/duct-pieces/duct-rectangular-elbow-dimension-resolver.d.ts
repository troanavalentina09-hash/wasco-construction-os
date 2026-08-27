import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
import type { DuctCenterlineDimensionAssignment } from "./duct-dimension-associator.js";
import type { DuctPiece } from "./duct-piece.js";
import type { DuctReductionShapeCandidate } from "./duct-reduction-shape-detector.js";
import type { ResolvedDuctStraightRun } from "./duct-straight-run-dimension-resolver.js";
import type { InferredDuctStraightRun } from "./duct-straight-run-inference-resolver.js";
import type { DuctRectangularElbowShapeCandidate } from "./duct-rectangular-elbow-shape-detector.js";
type ResolvedRun = ResolvedDuctStraightRun | InferredDuctStraightRun;
type SectionSource = "assignment" | "resolved-run";
export interface DuctRectangularElbowDebugRecord {
    shapeId: string;
    systemId: string;
    x: number;
    y: number;
    angleDeg: number;
    firstCenterlineId: string;
    secondCenterlineId: string;
    firstSection?: {
        widthMm: number;
        heightMm: number;
        source: SectionSource;
        confidence: number;
    };
    secondSection?: {
        widthMm: number;
        heightMm: number;
        source: SectionSource;
        confidence: number;
    };
    status: "accepted" | "unresolved-first" | "unresolved-second" | "unresolved-both" | "height-mismatch";
    confidence: number;
}
export interface DuctRectangularElbowDimensionResolutionResult {
    pieces: DuctPiece[];
    debugRecords: DuctRectangularElbowDebugRecord[];
    candidates: number;
    accepted: number;
    unresolved: number;
    heightMismatch: number;
}
export declare class DuctRectangularElbowDimensionResolver {
    resolve(shapes: DuctRectangularElbowShapeCandidate[], centerlines: DuctCenterlineSegment[], assignments: DuctCenterlineDimensionAssignment[], resolvedRuns: ResolvedRun[], reductionShapes?: DuctReductionShapeCandidate[]): DuctRectangularElbowDimensionResolutionResult;
    private resolveSection;
    private bestAssignments;
    private buildRunIndex;
}
export {};
//# sourceMappingURL=duct-rectangular-elbow-dimension-resolver.d.ts.map