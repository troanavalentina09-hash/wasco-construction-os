import type { CadEntity } from "@v-cad/geometry-engine";
import type { MepSystem } from "../system-builder/mep-system.js";
export interface DuctGeometryAudit {
    systemId: string;
    entityCount: number;
    segmentCount: number;
    totalSegmentLength: number;
    horizontalLength: number;
    verticalLength: number;
    diagonalLength: number;
    duplicateSegmentCount: number;
    zeroLengthSegmentCount: number;
}
export declare class DuctGeometryAuditBuilder {
    build(system: MepSystem, entities: CadEntity[]): DuctGeometryAudit;
    private segmentKey;
}
//# sourceMappingURL=duct-geometry-audit-builder.d.ts.map