import type { CadEntity } from "@v-cad/geometry-engine";
import type { VcadDiscipline } from "@v-cad/construction-model";
import type { VcadBomLine, VcadDisciplineItem, VcadUnresolvedItem } from "./vcad-analysis.js";
import { type DrawingDisciplineContext } from "./drawing-discipline-classifier.js";
import type { PlanLegendEntry } from "../plan-document/plan-document.js";
export interface MultiDisciplineTakeoffResult {
    items: VcadDisciplineItem[];
    bom: VcadBomLine[];
    unresolved: VcadUnresolvedItem[];
    counts: Record<Exclude<VcadDiscipline, "hvac">, number>;
}
export interface MultiDisciplineTakeoffOptions {
    drawingName?: string;
    context?: DrawingDisciplineContext;
    legendEntries?: readonly PlanLegendEntry[];
}
export declare class MultiDisciplineTakeoffBuilder {
    private readonly disciplineClassifier;
    private readonly spatialScopeBuilder;
    build(entities: CadEntity[], options?: MultiDisciplineTakeoffOptions): MultiDisciplineTakeoffResult;
}
//# sourceMappingURL=multi-discipline-takeoff-builder.d.ts.map