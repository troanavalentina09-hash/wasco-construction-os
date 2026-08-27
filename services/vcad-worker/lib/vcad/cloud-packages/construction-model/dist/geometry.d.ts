export interface Point {
    x: number;
    y: number;
    z?: number;
}
export interface BoundingBox {
    min: Point;
    max: Point;
}
export interface Geometry {
    center: Point;
    boundingBox: BoundingBox;
    rotation: number;
    vertices: Point[];
}
//# sourceMappingURL=geometry.d.ts.map