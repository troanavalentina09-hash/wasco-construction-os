import type { CadEntity } from "@v-cad/geometry-engine";
import type { MepSystem } from "../system-builder/mep-system.js";
export interface DuctCenterlineTakeoff {
    systemId: string;
    rawLength: number;
    uniqueEdgeLength: number;
    estimatedCenterlineLength: number;
    duplicateSegments: number;
}
export declare class DuctCenterlineTakeoffBuilder {
    build(system: MepSystem, entities: CadEntity[]): DuctCenterlineTakeoff;
    private segmentKey;
}
//# sourceMappingURL=duct-centerline-takeoff-builder.d.ts.map