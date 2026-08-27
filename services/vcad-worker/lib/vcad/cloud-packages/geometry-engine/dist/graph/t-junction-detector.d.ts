import type { CadEntity, CadPoint } from "../types/cad-entity.js";
export interface TJunction {
    endpointEntityId: string;
    segmentEntityId: string;
    point: CadPoint;
    distance: number;
}
export declare function detectTJunctions(entities: CadEntity[], tolerance?: number): TJunction[];
//# sourceMappingURL=t-junction-detector.d.ts.map