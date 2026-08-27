import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
import type { DuctJunctionTopology } from "./duct-junction-topology-builder.js";
import type { DuctPiece } from "./duct-piece.js";
import type { DuctCenterlineDimensionAssignment } from "./duct-dimension-associator.js";
export declare class DuctTopologyPieceDetector {
    detect(junctions: DuctJunctionTopology[], centerlines: DuctCenterlineSegment[], assignments?: DuctCenterlineDimensionAssignment[]): DuctPiece[];
    private detectJunction;
    private detectTwoArmPiece;
    private detectThreeArmPiece;
    private bestAssignmentsByCenterline;
    private findOppositePair;
    private isLocalJunction;
    private widthDifferenceRatio;
    private angleBetween;
    private sourceEntityIds;
}
//# sourceMappingURL=duct-topology-piece-detector.d.ts.map