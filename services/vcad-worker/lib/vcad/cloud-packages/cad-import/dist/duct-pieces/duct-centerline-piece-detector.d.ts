import type { CadPoint } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
export type CenterlinePieceType = "straight" | "transition" | "elbow" | "tee" | "branch" | "end-cap";
export interface CenterlinePieceCandidate {
    id: string;
    systemId: string;
    type: CenterlinePieceType;
    position: CadPoint;
    centerlineIds: string[];
    widthsMm: number[];
    anglesDeg: number[];
    confidence: number;
}
export declare class DuctCenterlinePieceDetector {
    detect(centerlines: DuctCenterlineSegment[]): CenterlinePieceCandidate[];
    private createEndpoints;
    private groupEndpoints;
    private classifyGroup;
    private uniqueByCenterline;
    private direction;
    private allAngles;
    private angleBetween;
    private averagePosition;
    private distance;
}
//# sourceMappingURL=duct-centerline-piece-detector.d.ts.map