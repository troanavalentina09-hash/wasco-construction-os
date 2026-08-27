import type { CadPoint } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
export interface DuctStraightRun {
    id: string;
    systemId: string;
    centerlineIds: string[];
    start: CadPoint;
    end: CadPoint;
    lengthMm: number;
    angleDeg: number;
    geometryWidthMm: number;
}
export declare class DuctStraightRunBuilder {
    build(centerlines: DuctCenterlineSegment[]): DuctStraightRun[];
    private collectRun;
    private sameRun;
    private createRun;
    private compatibleWidths;
    private hasBranchBarrier;
    private createBranchBarriers;
    private branchBarrierKey;
    private segmentGap;
    private angle;
    private parallelAngleDifference;
    private unitDirection;
    private distancePointToLine;
    private distance;
    private median;
}
//# sourceMappingURL=duct-straight-run-builder.d.ts.map