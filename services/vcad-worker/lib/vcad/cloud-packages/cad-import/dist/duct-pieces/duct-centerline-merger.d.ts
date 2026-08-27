import type { DuctCenterlineSegment } from "../quantity-takeoff/duct-centerline-pairing-builder.js";
export declare class DuctCenterlineMerger {
    merge(centerlines: DuctCenterlineSegment[]): DuctCenterlineSegment[];
    private mergeSystem;
    private tryMerge;
    private unitDirection;
    private distancePointToLine;
    private projectRange;
    private intervalGap;
}
//# sourceMappingURL=duct-centerline-merger.d.ts.map