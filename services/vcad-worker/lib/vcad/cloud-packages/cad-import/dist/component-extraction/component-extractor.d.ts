import type { CadEntity } from "@v-cad/geometry-engine";
import type { MepComponent } from "./mep-component.js";
import { BlockAnalysisBuilder } from "./block-analysis-builder.js";
import { BlockGrouper } from "./block-grouper.js";
import { ComponentBuilder } from "./component-builder.js";
import { ComponentContainerExtractor } from "./component-container-extractor.js";
import { ContainerDetector } from "./container-detector.js";
export declare class ComponentExtractor {
    private readonly blockGrouper;
    private readonly analysisBuilder;
    private readonly containerDetector;
    private readonly containerExtractor;
    private readonly componentBuilder;
    constructor(blockGrouper?: BlockGrouper, analysisBuilder?: BlockAnalysisBuilder, containerDetector?: ContainerDetector, containerExtractor?: ComponentContainerExtractor, componentBuilder?: ComponentBuilder);
    extract(entities: CadEntity[]): MepComponent[];
}
//# sourceMappingURL=component-extractor.d.ts.map