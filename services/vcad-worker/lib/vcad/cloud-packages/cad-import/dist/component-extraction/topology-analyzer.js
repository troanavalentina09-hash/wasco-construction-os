export class TopologyAnalyzer {
    analyze(geometry, networkEntities) {
        return {
            faces: geometry.features?.faces.map((face) => ({
                faceId: face.id,
                connected: false,
            })) ?? [],
        };
    }
}
//# sourceMappingURL=topology-analyzer.js.map