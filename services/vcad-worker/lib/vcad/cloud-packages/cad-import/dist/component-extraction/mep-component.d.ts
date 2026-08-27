import type { CadEntity, MepComponentType } from "@v-cad/geometry-engine";
import type { Connector } from "./connector.js";
import type { ComponentGeometry } from "./component-geometry.js";
export interface Bounds {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
}
export interface MepComponent {
    id: string;
    type: MepComponentType;
    entities: CadEntity[];
    connectors: Connector[];
    geometry: ComponentGeometry;
    metadata: Record<string, unknown>;
}
//# sourceMappingURL=mep-component.d.ts.map