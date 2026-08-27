import { TJunctionSplitter, } from "./t-junction-splitter.js";
export class GraphNormalizer {
    tJunctionSplitter;
    constructor(tJunctionSplitter = new TJunctionSplitter()) {
        this.tJunctionSplitter = tJunctionSplitter;
    }
    normalize(entities) {
        const segments = [];
        for (const entity of entities) {
            if (entity.points.length < 2) {
                continue;
            }
            for (let i = 0; i <
                entity.points.length - 1; i++) {
                segments.push({
                    id: `${entity.id}-${i}`,
                    entityId: entity.id,
                    start: entity.points[i],
                    end: entity.points[i + 1],
                });
            }
        }
        return this.tJunctionSplitter.split(segments, 5);
    }
}
//# sourceMappingURL=graph-normalizer.js.map