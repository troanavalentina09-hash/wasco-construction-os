import type { CadEntity, CadPoint } from "@v-cad/geometry-engine";
import type { MepSystem } from "../system-builder/mep-system.js";
export interface DuctCenterlineSegment {
    id: string;
    systemId: string;
    start: CadPoint;
    end: CadPoint;
    lengthMm: number;
    widthMm: number;
    sourceEntityIds: [
        string,
        string
    ];
    boundaryEntityIds: {
        first: string[];
        second: string[];
    };
}
export type DuctGeometryMode = "double-line" | "single-line" | "empty";
export interface DuctWidthQuantity {
    widthMm: number;
    lengthMm: number;
}
export interface DuctCenterlinePairingResult {
    systemId: string;
    mode: DuctGeometryMode;
    centerlineLength: number;
    pairedLength: number;
    rejectedSingleLength: number;
    pairedSegments: number;
    singleSegments: number;
    totalSegments: number;
    widths: DuctWidthQuantity[];
    centerlines: DuctCenterlineSegment[];
}
export declare class DuctCenterlinePairingBuilder {
    build(system: MepSystem, entities: CadEntity[]): DuctCenterlinePairingResult;
    private extractSegments;
    private buildBoundaryChains;
    private canJoinChain;
    private createChain;
    private buildPairCandidates;
    private evaluatePair;
    private selectPairs;
    private createCenterline;
    private commonProjection;
    private parallelDistance;
    private chainOffset;
    private projectSegment;
    private projectPoint;
    private distancePointToInfiniteLine;
    private intervalGap;
    private angleDifference;
    private emptyResult;
}
//# sourceMappingURL=duct-centerline-pairing-builder.d.ts.map