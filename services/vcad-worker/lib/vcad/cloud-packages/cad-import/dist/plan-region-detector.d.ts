import type { RawCadDocument } from "./raw-entity.js";
import type { VcadPlanRegion } from "./plan-region.js";
export declare class PlanRegionDetector {
    detect(drawing: RawCadDocument): VcadPlanRegion[];
    private detectModelClusters;
    private detectViewportCandidates;
    private reconcile;
    private resolveRegionName;
    private wholeDrawingRegion;
    private toSpatialEntities;
    private boundsOfSpatial;
    private pointInside;
    private boundsPadding;
    private validBounds;
    private entityText;
    private entitySetSimilarity;
    private unionBounds;
}
//# sourceMappingURL=plan-region-detector.d.ts.map