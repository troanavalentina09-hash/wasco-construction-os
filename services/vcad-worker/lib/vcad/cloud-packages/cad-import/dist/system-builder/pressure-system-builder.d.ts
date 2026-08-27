import type { CadEntity } from "@v-cad/geometry-engine";
import type { MepComponent } from "../component-extraction/mep-component.js";
import type { NetworkNode } from "../graph/network-node.js";
import { FanAssemblyBuilder } from "./fan-assembly-builder.js";
import type { MepSystem } from "./mep-system.js";
export interface PressureSystemAssignment {
    sourceSystemId: string;
    distance: number;
    secondDistance: number;
    gap: number;
    ratio: number;
}
export interface PressureSemanticSystem {
    id: string;
    kind: "pressurization";
    fanAssemblyIds: string[];
    sourceSystemIds: string[];
    components: MepComponent[];
    nodes: NetworkNode[];
    assignments: PressureSystemAssignment[];
}
export interface PressureSystemBuildResult {
    systems: PressureSemanticSystem[];
    absorbedFragmentIds: string[];
    unresolvedPressureSystemIds: string[];
}
export declare class PressureSystemBuilder {
    private readonly fanAssemblyBuilder;
    constructor(fanAssemblyBuilder?: FanAssemblyBuilder);
    build(systems: MepSystem[], entities: CadEntity[]): PressureSystemBuildResult;
    private createSystemInfo;
    private getDominantLayer;
    private buildFanGroups;
    private findAssignment;
    private distanceToGroup;
    private mergeComponents;
    private mergeNodes;
}
//# sourceMappingURL=pressure-system-builder.d.ts.map