import { ComponentBuilder, } from "./component-builder.js";
import { ProximityGrouper, } from "./proximity-grouper.js";
import { getComponentExtractionRule, } from "./component-extraction-config.js";
export class ComponentContainerExtractor {
    proximityGrouper;
    componentBuilder;
    constructor(proximityGrouper = new ProximityGrouper(), componentBuilder = new ComponentBuilder()) {
        this.proximityGrouper = proximityGrouper;
        this.componentBuilder = componentBuilder;
    }
    extract(entities) {
        const entitiesByType = this.groupByComponentType(entities);
        const components = [];
        for (const [componentType, componentEntities,] of entitiesByType) {
            const rule = getComponentExtractionRule(componentType);
            const groups = this.proximityGrouper.group(componentEntities, rule.proximityDistance);
            for (const group of groups) {
                components.push(this.componentBuilder.build(group.entities));
            }
        }
        return components;
    }
    groupByComponentType(entities) {
        const result = new Map();
        for (const entity of entities) {
            if (entity.kind !== "component" ||
                !entity.componentType ||
                entity.componentType === "unknown") {
                continue;
            }
            const current = result.get(entity.componentType) ?? [];
            current.push(entity);
            result.set(entity.componentType, current);
        }
        return result;
    }
}
//# sourceMappingURL=component-container-extractor.js.map