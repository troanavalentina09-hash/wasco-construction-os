export interface GraphNode {
    id: string;
    x: number;
    y: number;
    z?: number;
}
export interface GraphEdge {
    id: string;
    from: string;
    to: string;
    entityId: string;
}
export interface ConstructionGraph {
    nodes: GraphNode[];
    edges: GraphEdge[];
}
//# sourceMappingURL=graph.d.ts.map