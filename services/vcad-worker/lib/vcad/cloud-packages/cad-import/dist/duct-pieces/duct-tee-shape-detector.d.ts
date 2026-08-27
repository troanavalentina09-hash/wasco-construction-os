import type { CadPoint } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
export type DuctTeeShapeMode = "continuous-main" | "split-main";
export type DuctTeePortRole = "main-first" | "main-second" | "branch";
export interface DuctTeeShapePort {
    role: DuctTeePortRole;
    centerlineId: string;
    contactKind: "start" | "end" | "interior";
    contactPosition: CadPoint;
    traceDirectionDeg: number;
    geometryWidthMm: number;
    sourceEntityIds: string[];
}
export interface DuctTeeShapeCandidate {
    id: string;
    systemId: string;
    mode: DuctTeeShapeMode;
    position: CadPoint;
    ports: [
        DuctTeeShapePort,
        DuctTeeShapePort,
        DuctTeeShapePort
    ];
    sourceEntityIds: string[];
    confidence: number;
    evidence: string[];
}
export interface DuctTeeShapeDetectionResult {
    candidates: DuctTeeShapeCandidate[];
    continuousMainChecks: number;
    splitMainChecks: number;
    rawCandidates: number;
    deduplicatedCandidates: number;
}
export declare class DuctTeeShapeDetector {
    detect(centerlines: DuctCenterlineSegment[]): DuctTeeShapeDetectionResult;
    private detectContinuousMainTee;
    private detectSplitMainTee;
    private createCandidate;
    private createEndpointPort;
    private createInteriorPort;
    private centerlineSourceEntityIds;
    private groupBySystem;
    private createEndpoints;
    private endpointPointsToward;
    private allowedReach;
    private projectPointToSegment;
    private deduplicate;
    private unitDirection;
    private directionDeg;
    private angleFromPointToPoint;
    private normalizeAngle;
    private angleBetween;
    private distance;
}
//# sourceMappingURL=duct-tee-shape-detector.d.ts.map