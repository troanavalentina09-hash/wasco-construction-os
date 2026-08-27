import type { CadEntity } from "@v-cad/geometry-engine";
import type { MepSystem } from "../system-builder/mep-system.js";
import type { HvacSemanticBuildResult } from "../system-builder/hvac-semantic-system-builder.js";
import { DuctCenterlinePairingBuilder } from "./duct-centerline-pairing-builder.js";
export type DuctWidthFamily = "VRV" | "PRESSURE" | "EXHAUST" | "FRESH_AIR" | "SUPPLY_AIR";
export interface DuctWidthQuantityRow {
    family: DuctWidthFamily;
    widthMm: number;
    lengthMm: number;
    lengthM: number;
}
export interface SemanticDuctWidthTakeoff {
    rows: DuctWidthQuantityRow[];
    totalsByFamily: {
        family: DuctWidthFamily;
        lengthMm: number;
        lengthM: number;
    }[];
    totalWidthResolvedLengthMm: number;
    totalWidthResolvedLengthM: number;
}
export declare class SemanticDuctWidthTakeoffBuilder {
    private readonly centerlineBuilder;
    constructor(centerlineBuilder?: DuctCenterlinePairingBuilder);
    build(hvac: HvacSemanticBuildResult, rawSystems: MepSystem[], entities: CadEntity[]): SemanticDuctWidthTakeoff;
    private normalizeWidth;
    private mmToM;
}
//# sourceMappingURL=semantic-duct-width-takeoff-builder.d.ts.map