import type { CadEntity } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
import type { DuctCenterlineDimensionAssignment } from "./duct-dimension-associator.js";
import type { DuctDimensionAnnotation } from "./duct-dimension-annotation-extractor.js";
import type { DuctPiece } from "./duct-piece.js";
export declare class DuctVerticalOffsetAnnotationDetector {
    detect(entities: CadEntity[], centerlines: DuctCenterlineSegment[], assignments: DuctCenterlineDimensionAssignment[], dimensionAnnotations: DuctDimensionAnnotation[]): DuctPiece[];
    private extractAnnotations;
    private resolveDuctAssociation;
    private resolveFromDimensionText;
    private annotationAnchors;
    private detectBeamCrossing;
    private buildElbowGroup;
    private buildUnderBeamStraightPiece;
    private allocateStock;
    private bestAssignments;
    private centerlineHasParentBlock;
    private uniqueCrossings;
    private uniquePoints;
    private unitDirection;
    private distancePointToSegment;
    private distance;
    private searchText;
    private normalizeText;
    private metadataString;
    private metadataBoolean;
}
//# sourceMappingURL=duct-vertical-offset-annotation-detector.d.ts.map