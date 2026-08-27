import { ComponentBuilder } from "./component-builder.js";
import type { MepComponent } from "./mep-component.js";
export interface FanComponentAssemblyConfig {
    minimumCoreThicknessMm: number;
    maximumCoreThicknessMm: number;
    minimumBodyDistanceMm: number;
    maximumBodyDistanceMm: number;
    alignmentToleranceMm: number;
    symmetryToleranceMm: number;
}
export declare class FanComponentAssemblyBuilder {
    private readonly componentBuilder;
    private readonly config;
    constructor(config?: Partial<FanComponentAssemblyConfig>, componentBuilder?: ComponentBuilder);
    build(components: MepComponent[]): MepComponent[];
    private buildAssembly;
    private isFanCore;
    private assemblyAxis;
    private bodyCandidate;
    private bestCandidate;
    private sharesLayer;
    private uniqueEntities;
}
//# sourceMappingURL=fan-component-assembly-builder.d.ts.map