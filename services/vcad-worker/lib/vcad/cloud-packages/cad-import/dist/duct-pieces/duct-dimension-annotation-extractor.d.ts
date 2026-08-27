export type DuctDimensionAnnotationSource = "duct-layer" | "performance-label" | "embedded-label" | "standalone-dimension";
export interface DuctDimensionAnnotation {
    id: string;
    layer: string;
    rawText: string;
    x: number;
    y: number;
    z: number;
    widthMm: number;
    heightMm: number;
    airflowM3h?: number;
    velocityMs?: number;
    parentBlockId?: string;
    parentBlockName?: string;
    sourceKind?: DuctDimensionAnnotationSource;
    confidence: number;
}
interface RawJsonPoint {
    X?: number;
    Y?: number;
    Z?: number;
}
interface RawJsonEntity {
    Id?: string;
    Type?: string;
    Layer?: string;
    Points?: RawJsonPoint[];
    Properties?: Record<string, unknown>;
}
export declare class DuctDimensionAnnotationExtractor {
    extract(entities: RawJsonEntity[]): DuctDimensionAnnotation[];
    private sourceKind;
    private isDuctLayer;
    private isAccessoryPrefix;
    private isAccessoryCodeLabel;
    private normalizeText;
    private readText;
    private readStringProperty;
    private readAirflow;
    private readVelocity;
    private confidence;
}
export {};
//# sourceMappingURL=duct-dimension-annotation-extractor.d.ts.map