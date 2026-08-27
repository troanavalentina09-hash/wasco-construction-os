import type { RawCadBounds } from "./raw-entity.js";
export type VcadPlanRegionSource = "model-cluster" | "layout-viewport" | "layout+model" | "whole-drawing";
export interface VcadPlanViewportReference {
    layoutName: string;
    viewportId: string;
    viewportNumber?: number;
}
export interface VcadPlanRegion {
    id: string;
    name: string;
    source: VcadPlanRegionSource;
    bounds: RawCadBounds;
    entityIds: string[];
    layoutNames: string[];
    viewportIds: string[];
    viewports: VcadPlanViewportReference[];
    confidence: number;
    evidence: string[];
}
//# sourceMappingURL=plan-region.d.ts.map