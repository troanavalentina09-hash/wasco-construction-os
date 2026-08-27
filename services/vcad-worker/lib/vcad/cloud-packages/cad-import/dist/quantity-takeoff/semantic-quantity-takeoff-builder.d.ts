import type { CadEntity } from "@v-cad/geometry-engine";
import type { HvacSemanticBuildResult } from "../system-builder/hvac-semantic-system-builder.js";
export type HvacQuantityFamily = "VRV" | "PRESSURE" | "EXHAUST" | "FRESH_AIR" | "SUPPLY_AIR";
export interface ComponentQuantitySummary {
    total: number;
    byType: Record<string, number>;
}
export interface SemanticQuantityGroup {
    family: HvacQuantityFamily;
    systemCount: number;
    components: ComponentQuantitySummary;
}
export interface UnassignedSemanticGroup {
    family: Exclude<HvacQuantityFamily, "VRV" | "PRESSURE">;
    components: ComponentQuantitySummary;
}
export interface QuantityComponentReference {
    id: string;
    type: string;
}
export interface SemanticQuantityTakeoff {
    total: ComponentQuantitySummary;
    assigned: {
        total: number;
        groups: SemanticQuantityGroup[];
    };
    pressureUnresolved: {
        systemCount: number;
        components: ComponentQuantitySummary;
        componentIds: string[];
    };
    semanticUnassigned: {
        total: number;
        groups: UnassignedSemanticGroup[];
        components: QuantityComponentReference[];
    };
    unknown: {
        total: number;
        components: QuantityComponentReference[];
    };
    reconciliation: {
        total: number;
        accounted: number;
        difference: number;
    };
}
export declare class SemanticQuantityTakeoffBuilder {
    build(hvac: HvacSemanticBuildResult, entities: CadEntity[]): SemanticQuantityTakeoff;
    private summarize;
    private detectFamily;
}
//# sourceMappingURL=semantic-quantity-takeoff-builder.d.ts.map