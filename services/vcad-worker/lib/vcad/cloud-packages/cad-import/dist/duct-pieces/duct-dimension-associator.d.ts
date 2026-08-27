import type { CadEntity } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
import type { DuctDimensionAnnotation } from "./duct-dimension-annotation-extractor.js";
export interface DuctCenterlineDimensionAssignment {
    centerlineId: string;
    systemId: string;
    annotationId: string;
    annotationLayer: string;
    widthMm: number;
    heightMm: number;
    distanceMm: number;
    geometryWidthMm: number;
    geometryDifferenceMm: number;
    confidence: number;
}
export declare class DuctDimensionAssociator {
    associate(centerlines: DuctCenterlineSegment[], annotations: DuctDimensionAnnotation[], entities: CadEntity[]): DuctCenterlineDimensionAssignment[];
    private normalizeLayer;
    private layersCompatible;
    private readParentBlockId;
    private isExplicitDuctLabel;
    private isStandaloneDimension;
    private normalizeText;
    private confidence;
    private distancePointToSegment;
}
//# sourceMappingURL=duct-dimension-associator.d.ts.map