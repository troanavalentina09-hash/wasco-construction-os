import type { CadEntity, CadPoint } from "@v-cad/geometry-engine";
import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
import type { DuctReductionShapeCandidate } from "./duct-reduction-shape-detector.js";
export interface DuctReductionResolvedAnnotation {
    widthMm: number;
    heightMm: number;
    annotationId: string;
    annotationLayer: string;
    distanceMm: number;
    lateralOffsetMm: number;
    confidence: number;
}
export declare class DuctReductionAnnotationResolver {
    resolveSection(_shape: DuctReductionShapeCandidate, targetCenterline: DuctCenterlineSegment, sectionCenter: CadPoint, oppositeSectionCenter: CadPoint, entities: CadEntity[]): DuctReductionResolvedAnnotation | undefined;
    private extractAnnotations;
    private getEntityText;
    private getEntityPosition;
    private unitDirection;
}
//# sourceMappingURL=duct-reduction-annotation-resolver.d.ts.map