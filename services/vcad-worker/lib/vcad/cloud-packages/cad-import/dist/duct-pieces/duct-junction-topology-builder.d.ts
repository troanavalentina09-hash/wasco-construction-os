import type { CadPoint } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
export interface DuctJunctionArm {
    centerlineId: string;
    widthMm: number;
    directionDeg: number;
    endpoint: "start" | "end";
    endpointPosition: CadPoint;
    extensionMm: number;
}
export interface DuctJunctionTopology {
    id: string;
    systemId: string;
    position: CadPoint;
    arms: DuctJunctionArm[];
    anglesDeg: number[];
    confidence: number;
}
export declare class DuctJunctionTopologyBuilder {
    build(centerlines: DuctCenterlineSegment[]): DuctJunctionTopology[];
    private buildSystem;
    private buildInteriorTeeJunctions;
    private projectPointToSegment;
    private deduplicateJunctionPositions;
    private sameArmSignature;
    private allowedExtension;
    private createEndpoints;
    private intersectForwardRays;
    private createJunction;
    private clusterJunctions;
    private mergeJunctionGroup;
    private deduplicateDirections;
    private junctionConfidence;
    private unitDirection;
    private directionDeg;
    private allAngles;
    private angleBetweenDirections;
    private distance;
    private averagePoint;
    private averagePositions;
    private cross;
}
//# sourceMappingURL=duct-junction-topology-builder.d.ts.map