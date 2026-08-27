import type { CadEntity } from "@v-cad/geometry-engine";
import type { MepSystem } from "../system-builder/mep-system.js";
export interface QuantityTakeoff {
    systemId: string;
    ductLength: number;
    componentCounts: Record<string, number>;
    networkEntityCount: number;
}
export declare class QuantityTakeoffBuilder {
    build(system: MepSystem, entities: CadEntity[]): QuantityTakeoff;
    private entityLength;
}
//# sourceMappingURL=quantity-takeoff-builder.d.ts.map