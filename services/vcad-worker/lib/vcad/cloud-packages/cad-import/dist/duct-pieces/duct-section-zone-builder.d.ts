import type { CadPoint } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
import type { DuctReductionShapeCandidate } from "./duct-reduction-shape-detector.js";
export interface DuctSectionZone {
    id: string;
    systemId: string;
    sourceShapeId: string;
    port: "first" | "second";
    centerlineIds: string[];
    start: CadPoint;
    end: CadPoint;
    axis: {
        x: number;
        y: number;
    };
    lengthMm: number;
    geometryWidthMm: number;
    stoppedBy: "end" | "branch" | "turn" | "reduction" | "max-length";
}
export interface DuctReductionSectionZones {
    first: DuctSectionZone;
    second: DuctSectionZone;
}
export interface DuctSectionZoneBuilderOptions {
    endpointSnapMm?: number;
    maxAngleDifferenceDeg?: number;
    maxZoneLengthMm?: number;
    reductionStopDistanceMm?: number;
}
export declare class DuctSectionZoneBuilder {
    private readonly endpointSnapMm;
    private readonly maxAngleDifferenceDeg;
    private readonly maxZoneLengthMm;
    private readonly reductionStopDistanceMm;
    constructor(options?: DuctSectionZoneBuilderOptions);
    build(shape: DuctReductionShapeCandidate, centerlines: DuctCenterlineSegment[], reductionShapes: DuctReductionShapeCandidate[]): DuctReductionSectionZones;
    private buildZone;
    private findConnectedCandidates;
    private selectBestContinuation;
    private hasTrueBranch;
    private isAtTopologicallyRelatedReduction;
    private outwardDirection;
    private selectOutwardEndpoint;
    private orientAxisOutward;
    private directionAwayFromPoint;
    private endpointAwayFromPoint;
    private angleDifferenceDeg;
    private unitDirection;
    private distance;
}
//# sourceMappingURL=duct-section-zone-builder.d.ts.map