export type CadEntityType = "line" | "polyline" | "arc" | "circle" | "ellipse" | "block" | "text" | "unknown";
export interface CadPoint {
    x: number;
    y: number;
    z?: number;
}
export type CadEntityKind = "network" | "component" | "annotation" | "architecture" | "unknown";
export type MepComponentType = "duct" | "pipe" | "grille" | "diffuser" | "damper" | "fan" | "ahu" | "vrv-indoor-unit" | "vrv-outdoor-unit" | "plenum" | "valve" | "pump" | "sprinkler" | "sanitary-fixture" | "electrical-device" | "unknown";
export interface CadEntity {
    id: string;
    type: CadEntityType;
    kind: CadEntityKind;
    componentType?: MepComponentType;
    layer: string;
    points: CadPoint[];
    metadata: Record<string, unknown>;
}
//# sourceMappingURL=cad-entity.d.ts.map