import type { Point } from "./geometry.js";
export type SelectionType = "rectangle" | "polygon" | "layer" | "entities";
export interface ConstructionSelection {
    id: string;
    type: SelectionType;
    points?: Point[];
    layerNames?: string[];
    entityIds?: string[];
}
//# sourceMappingURL=selection.d.ts.map