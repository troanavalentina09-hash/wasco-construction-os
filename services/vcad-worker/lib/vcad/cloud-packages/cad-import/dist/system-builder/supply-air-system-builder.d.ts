import type { CadEntity } from "@v-cad/geometry-engine";
import type { MepSystem } from "./mep-system.js";
export interface SupplyAirSemanticSystem extends MepSystem {
    kind: "supply-air";
    sourceSystemIds: string[];
}
export declare class SupplyAirSystemBuilder {
    build(systems: MepSystem[], entities: CadEntity[]): SupplyAirSemanticSystem[];
}
//# sourceMappingURL=supply-air-system-builder.d.ts.map