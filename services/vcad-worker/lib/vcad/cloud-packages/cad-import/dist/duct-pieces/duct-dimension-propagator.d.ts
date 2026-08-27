import type { CadEntity } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
import type { DuctCenterlineDimensionAssignment } from "./duct-dimension-associator.js";
export interface DuctResolvedDimension {
    centerlineId: string;
    systemId: string;
    widthMm: number;
    heightMm: number;
    source: "annotation" | "propagated";
    sourceCenterlineId: string;
    confidence: number;
}
export declare class DuctDimensionPropagator {
    propagate(centerlines: DuctCenterlineSegment[], assignments: DuctCenterlineDimensionAssignment[], entities: CadEntity[]): DuctResolvedDimension[];
    private sameStraightRun;
    private segmentGap;
    private sameLayerFamily;
    private layersOf;
    private normalizeLayer;
    private layersCompatible;
    private angle;
    private parallelAngleDifference;
    private unitDirection;
    private distancePointToLine;
    private distance;
}
//# sourceMappingURL=duct-dimension-propagator.d.ts.map