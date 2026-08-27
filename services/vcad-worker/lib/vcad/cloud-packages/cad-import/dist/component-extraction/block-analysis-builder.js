import { calculateBounds, } from "./bounds.js";
import { calculateCenter, } from "./center.js";
export class BlockAnalysisBuilder {
    build(group) {
        const bounds = calculateBounds(group.entities);
        const center = calculateCenter(bounds);
        const semanticCounts = {
            component: 0,
            network: 0,
            annotation: 0,
            architecture: 0,
            unknown: 0,
        };
        const layerCounts = new Map();
        const entityTypeCounts = new Map();
        const componentTypeCounts = new Map();
        let blockPathDepth = 0;
        for (const entity of group.entities) {
            semanticCounts[entity.kind]++;
            layerCounts.set(entity.layer, (layerCounts.get(entity.layer) ?? 0) + 1);
            entityTypeCounts.set(entity.type, (entityTypeCounts.get(entity.type) ?? 0) + 1);
            if (entity.componentType) {
                componentTypeCounts.set(entity.componentType, (componentTypeCounts.get(entity.componentType) ?? 0) + 1);
            }
            const blockPath = entity.metadata
                .blockPath;
            if (Array.isArray(blockPath)) {
                blockPathDepth =
                    Math.max(blockPathDepth, blockPath.length);
            }
        }
        const entityCount = group.entities.length;
        const ratio = (value) => entityCount === 0
            ? 0
            : value /
                entityCount;
        return {
            group,
            bounds,
            center,
            entityCount,
            semanticCounts,
            semanticRatios: {
                component: ratio(semanticCounts.component),
                network: ratio(semanticCounts.network),
                annotation: ratio(semanticCounts.annotation),
                architecture: ratio(semanticCounts.architecture),
                unknown: ratio(semanticCounts.unknown),
            },
            layerCounts,
            entityTypeCounts,
            componentTypeCounts,
            blockPathDepth,
            parentBlockId: group.parentBlockId,
            parentBlockName: group.parentBlockName,
        };
    }
    buildMany(groups) {
        return groups.map((group) => this.build(group));
    }
}
//# sourceMappingURL=block-analysis-builder.js.map