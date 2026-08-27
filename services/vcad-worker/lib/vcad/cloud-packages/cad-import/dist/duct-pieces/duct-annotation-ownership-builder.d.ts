import type { CadPoint } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
import type { DuctSectionZone } from "./duct-section-zone-builder.js";
export interface DuctDimensionAnnotationInput {
    id: string;
    layer: string;
    position: CadPoint;
    widthMm: number;
    heightMm: number;
    confidence: number;
    rawText?: string;
}
export interface DuctAnnotationOwnership {
    annotationId: string;
    ownerZoneId: string;
    ownerCenterlineId: string;
    systemId: string;
    distanceMm: number;
    lateralDistanceMm: number;
    longitudinalDistanceMm: number;
    confidence: number;
}
export interface DuctAnnotationOwnershipResult {
    ownerships: DuctAnnotationOwnership[];
    unassignedAnnotationIds: string[];
    assigned: number;
    unassigned: number;
}
export interface DuctAnnotationOwnershipBuilderOptions {
    maxLateralDistanceMm?: number;
    maxDistanceMm?: number;
    zoneExtensionMm?: number;
    backwardAllowanceMm?: number;
    maxOwnersPerAnnotation?: number;
    maxSecondaryScoreDelta?: number;
    minSecondaryConfidence?: number;
}
export declare class DuctAnnotationOwnershipBuilder {
    private readonly maxLateralDistanceMm;
    private readonly maxDistanceMm;
    private readonly zoneExtensionMm;
    private readonly backwardAllowanceMm;
    private readonly maxOwnersPerAnnotation;
    private readonly maxSecondaryScoreDelta;
    private readonly minSecondaryConfidence;
    constructor(options?: DuctAnnotationOwnershipBuilderOptions);
    build(annotations: DuctDimensionAnnotationInput[], zones: DuctSectionZone[], centerlines: DuctCenterlineSegment[]): DuctAnnotationOwnershipResult;
    private selectOwners;
    private isUsableAnnotation;
    private evaluateCandidate;
    private projectPointToSegment;
    private projectAlongZoneAxis;
    private directionConfidence;
    private scoreSeparationConfidence;
}
//# sourceMappingURL=duct-annotation-ownership-builder.d.ts.map