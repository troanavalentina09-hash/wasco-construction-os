export class NetworkAuditor {
    analyze(entities) {
        let lineCount = 0;
        let polylineCount = 0;
        let arcCount = 0;
        for (const entity of entities) {
            switch (entity.type) {
                case "line":
                    lineCount++;
                    break;
                case "polyline":
                    polylineCount++;
                    break;
                case "arc":
                    arcCount++;
                    break;
            }
        }
        return {
            totalEntities: entities.length,
            lineCount,
            polylineCount,
            arcCount,
            uniqueEndpoints: 0,
            duplicateEndpoints: 0,
        };
    }
}
//# sourceMappingURL=network-auditor.js.map