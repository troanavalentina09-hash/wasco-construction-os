import { GeometryBuilder, } from "./geometry-builder.js";
export class ComponentBuilder {
    geometryBuilder;
    constructor(geometryBuilder = new GeometryBuilder()) {
        this.geometryBuilder = geometryBuilder;
    }
    build(entities) {
        if (entities.length === 0) {
            throw new Error("Cannot build component from empty entity collection.");
        }
        const geometry = this.geometryBuilder.build(entities);
        const componentType = entities.find((entity) => entity.componentType)?.componentType ??
            "unknown";
        const sourceIds = entities
            .map((entity) => entity.id)
            .sort();
        const id = `CMP-${sourceIds[0]}`;
        return {
            id,
            type: componentType,
            entities,
            connectors: [],
            geometry,
            metadata: {},
        };
    }
}
//# sourceMappingURL=component-builder.js.map