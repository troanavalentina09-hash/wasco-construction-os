import type { CadEntity } from "@v-cad/geometry-engine";
import type { MepComponent } from "./mep-component.js";
import { ComponentBuilder } from "./component-builder.js";
import { ProximityGrouper } from "./proximity-grouper.js";
export declare class ComponentContainerExtractor {
    private readonly proximityGrouper;
    private readonly componentBuilder;
    constructor(proximityGrouper?: ProximityGrouper, componentBuilder?: ComponentBuilder);
    extract(entities: CadEntity[]): MepComponent[];
    private groupByComponentType;
}
//# sourceMappingURL=component-container-extractor.d.ts.map