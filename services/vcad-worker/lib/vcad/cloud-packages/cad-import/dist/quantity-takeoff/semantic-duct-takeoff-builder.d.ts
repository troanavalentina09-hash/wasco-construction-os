import type { CadEntity } from "@v-cad/geometry-engine";
import type { MepSystem } from "../system-builder/mep-system.js";
import type { HvacSemanticBuildResult } from "../system-builder/hvac-semantic-system-builder.js";
import { DuctCenterlinePairingBuilder } from "./duct-centerline-pairing-builder.js";
export type SemanticDuctFamily = "VRV" | "PRESSURE" | "EXHAUST" | "FRESH_AIR" | "SUPPLY_AIR";
export interface SemanticDuctQuantityGroup {
    family: SemanticDuctFamily;
    semanticSystemCount: number;
    sourceSystemCount: number;
    centerlineLengthMm: number;
    centerlineLengthM: number;
}
export interface SemanticDuctTakeoff {
    groups: SemanticDuctQuantityGroup[];
    total: {
        sourceSystemCount: number;
        centerlineLengthMm: number;
        centerlineLengthM: number;
    };
    unresolvedPressure: {
        systemCount: number;
        centerlineLengthMm: number;
        centerlineLengthM: number;
    };
    unresolvedOther: {
        systemCount: number;
        centerlineLengthMm: number;
        centerlineLengthM: number;
    };
    reconciliation: {
        rawSystemCount: number;
        accountedSystemCount: number;
        difference: number;
    };
}
export declare class SemanticDuctTakeoffBuilder {
    private readonly centerlineBuilder;
    constructor(centerlineBuilder?: DuctCenterlinePairingBuilder);
    build(hvac: HvacSemanticBuildResult, rawSystems: MepSystem[], entities: CadEntity[]): SemanticDuctTakeoff;
    private buildGroup;
    private sumRawSystems;
    private mmToM;
}
//# sourceMappingURL=semantic-duct-takeoff-builder.d.ts.map