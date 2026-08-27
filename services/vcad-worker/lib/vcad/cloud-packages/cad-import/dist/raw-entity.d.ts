export interface RawCadPoint {
    x: number;
    y: number;
    z: number;
}
export interface RawCadBounds {
    minX: number;
    minY: number;
    maxX: number;
    maxY: number;
}
export interface RawCadViewport {
    id: string;
    name?: string;
    number?: number;
    layoutName: string;
    modelBounds?: RawCadBounds;
    paperCenterX?: number;
    paperCenterY?: number;
    paperWidth?: number;
    paperHeight?: number;
    viewCenterX?: number;
    viewCenterY?: number;
    viewTargetX?: number;
    viewTargetY?: number;
    viewTargetZ?: number;
    viewHeight?: number;
    viewWidth?: number;
    twistAngle?: number;
    customScale?: number;
    locked?: boolean;
}
export interface RawCadLayout {
    name: string;
    tabOrder?: number;
    viewports: RawCadViewport[];
}
export interface RawCadEntity {
    id: string;
    type: string;
    layer: string;
    points: RawCadPoint[];
    properties: Record<string, unknown>;
    closed?: boolean;
    radius?: number;
    rotation?: number;
    text?: string;
    blockName?: string;
}
export interface RawCadDocument {
    name: string;
    entities: RawCadEntity[];
    /**
     * Geometrie completă pentru randarea fidelă a planului. Poate conține
     * geometrie din blocuri/XREF care nu trebuie măsurată automat.
     */
    previewEntities?: RawCadEntity[];
    paperSpaceEntities: RawCadEntity[];
    layouts?: RawCadLayout[];
}
//# sourceMappingURL=raw-entity.d.ts.map