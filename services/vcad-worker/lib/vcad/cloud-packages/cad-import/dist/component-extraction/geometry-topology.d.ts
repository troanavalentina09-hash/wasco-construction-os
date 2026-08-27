export interface FaceTopology {
    faceId: "top" | "right" | "bottom" | "left";
    connected: boolean;
    nearestEntityId?: string;
    distance?: number;
}
export interface GeometryTopology {
    faces: FaceTopology[];
}
//# sourceMappingURL=geometry-topology.d.ts.map