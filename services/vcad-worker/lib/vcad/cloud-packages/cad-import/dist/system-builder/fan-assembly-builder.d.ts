import type { MepComponent } from "../component-extraction/mep-component.js";
import type { MepSystem } from "./mep-system.js";
import type { FanAssembly } from "./fan-assembly.js";
export interface FanAssemblyBuildResult {
    assemblies: FanAssembly[];
    unresolvedFanComponents: MepComponent[];
}
export declare class FanAssemblyBuilder {
    private readonly maxNeighborDistance;
    private readonly maxZDifference;
    private readonly alignmentTolerance;
    private readonly minGap;
    private readonly maxGap;
    private readonly maxGapDifference;
    build(systems: MepSystem[]): FanAssemblyBuildResult;
    private extractFanItems;
    private cluster;
    private validateCluster;
    private calculateCenter;
}
//# sourceMappingURL=fan-assembly-builder.d.ts.map