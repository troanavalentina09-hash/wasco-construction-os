import type { BlockAnalysis } from "./block-analysis.js";
export type BlockGroupKind = "atomic" | "component-container" | "drawing-container";
export interface ContainerDetectionResult {
    kind: BlockGroupKind;
    reason: string;
}
export declare class ContainerDetector {
    detect(analysis: BlockAnalysis): ContainerDetectionResult;
}
//# sourceMappingURL=container-detector.d.ts.map