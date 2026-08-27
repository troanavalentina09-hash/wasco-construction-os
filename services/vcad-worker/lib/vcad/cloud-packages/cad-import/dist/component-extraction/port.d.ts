import type { CadPoint } from "@v-cad/geometry-engine";
export type PortDirection = "in" | "out" | "bidirectional";
export interface Port {
    id: string;
    connectorId: string;
    position: CadPoint;
    direction: PortDirection;
}
//# sourceMappingURL=port.d.ts.map