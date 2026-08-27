import type { CadPoint } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
export interface DuctRectangularElbowShapeCandidate {
    id: string;
    systemId: string;
    firstCenterlineId: string;
    secondCenterlineId: string;
    junction: CadPoint;
    firstPort: "start" | "end";
    secondPort: "start" | "end";
    firstPortPoint: CadPoint;
    secondPortPoint: CadPoint;
    firstGeometryWidthMm: number;
    secondGeometryWidthMm: number;
    angleDeg: number;
    firstExtensionMm: number;
    secondExtensionMm: number;
    portGapMm: number;
    sourceEntityIds: string[];
    confidence: number;
    evidence: string[];
}
export interface DuctRectangularElbowShapeDetectionResult {
    centerlinePairsChecked: number;
    sameSystemPairs: number;
    nonParallelPairs: number;
    intersectionMatchedPairs: number;
    rejectedInteriorIntersection: number;
    rejectedByExtension: number;
    rejectedBranchJunctions: number;
    candidates: DuctRectangularElbowShapeCandidate[];
}
export declare class DuctRectangularElbowShapeDetector {
    detect(centerlines: DuctCenterlineSegment[]): DuctRectangularElbowShapeDetectionResult;
    private rejectBranchJunctions;
    private resolvePort;
    private lineIntersection;
    private undirectedAngleDeg;
    private direction;
    private cross;
    private distance;
}
//# sourceMappingURL=duct-rectangular-elbow-shape-detector.d.ts.map