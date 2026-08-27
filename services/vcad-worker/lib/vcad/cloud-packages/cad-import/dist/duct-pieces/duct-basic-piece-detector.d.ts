import type { CadEntity, CadPoint } from "@v-cad/geometry-engine";
import type { MepSystem } from "../system-builder/mep-system.js";
export type DuctJunctionType = "endpoint" | "straight" | "elbow" | "tee" | "multi-branch" | "unknown";
export interface DuctJunction {
    id: string;
    systemId: string;
    nodeId: string;
    position: CadPoint;
    type: DuctJunctionType;
    entityIds: string[];
    directions: number[];
    angles: number[];
    confidence: number;
}
export declare class DuctBasicPieceDetector {
    detect(systems: MepSystem[], entities: CadEntity[]): DuctJunction[];
    private classify;
    private getDirections;
    private directionAwayFromNode;
    private allAngles;
    private angleBetween;
    private angleDifference;
}
//# sourceMappingURL=duct-basic-piece-detector.d.ts.map