import type { CadEntity } from "@v-cad/geometry-engine";
import type { VcadDiscipline } from "@v-cad/construction-model";
export type VcadSanitaryMode = "water" | "drainage" | "mixed";
export type VcadElectricalMode = "lighting" | "power" | "earthing" | "cable-management" | "fire-alarm" | "security" | "mixed";
export type VcadFireMode = "sprinkler" | "hydrant" | "mixed";
export type VcadFireSprinklerOrientation = "upright" | "pendent" | "sidewall" | "mixed";
export interface DrawingDisciplineContext {
    primary: VcadDiscipline;
    confidence: number;
    sanitaryMode?: VcadSanitaryMode;
    electricalMode?: VcadElectricalMode;
    fireMode?: VcadFireMode;
    fireSprinklerOrientation?: VcadFireSprinklerOrientation;
    scores: Record<VcadDiscipline, number>;
    evidence: string[];
}
export declare class DrawingDisciplineClassifier {
    classify(drawingName: string, entities: CadEntity[]): DrawingDisciplineContext;
}
//# sourceMappingURL=drawing-discipline-classifier.d.ts.map