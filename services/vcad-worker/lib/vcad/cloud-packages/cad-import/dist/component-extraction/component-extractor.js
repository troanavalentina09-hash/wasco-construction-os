import { BlockAnalysisBuilder, } from "./block-analysis-builder.js";
import { BlockGrouper, } from "./block-grouper.js";
import { ComponentBuilder, } from "./component-builder.js";
import { ComponentContainerExtractor, } from "./component-container-extractor.js";
import { ContainerDetector, } from "./container-detector.js";
export class ComponentExtractor {
    blockGrouper;
    analysisBuilder;
    containerDetector;
    containerExtractor;
    componentBuilder;
    constructor(blockGrouper = new BlockGrouper(), analysisBuilder = new BlockAnalysisBuilder(), containerDetector = new ContainerDetector(), containerExtractor = new ComponentContainerExtractor(), componentBuilder = new ComponentBuilder()) {
        this.blockGrouper = blockGrouper;
        this.analysisBuilder = analysisBuilder;
        this.containerDetector = containerDetector;
        this.containerExtractor = containerExtractor;
        this.componentBuilder = componentBuilder;
    }
    extract(entities) {
        const componentEntities = entities.filter((entity) => entity.kind === "component" &&
            entity.componentType !== undefined &&
            entity.componentType !== "unknown");
        const groups = this.blockGrouper.group(componentEntities);
        const analyses = this.analysisBuilder.buildMany(groups);
        const components = [];
        for (const analysis of analyses) {
            const detection = this.containerDetector.detect(analysis);
            switch (detection.kind) {
                case "drawing-container":
                    break;
                case "atomic":
                    components.push(this.componentBuilder.build(analysis.group.entities));
                    break;
                case "component-container":
                    components.push(...this.containerExtractor.extract(analysis.group.entities));
                    break;
            }
        }
        return components;
    }
}
//# sourceMappingURL=component-extractor.js.map