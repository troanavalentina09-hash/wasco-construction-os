const SUPPLY_LAYER = "I-TUBULATURA-INTRODUCERE AER";
export class VrvNetworkContactBuilder {
    build(components, fragments, entities) {
        const entityById = new Map(entities.map((entity) => [
            entity.id,
            entity,
        ]));
        const fragmentByNodeId = new Map();
        for (const fragment of fragments) {
            for (const node of fragment.nodes) {
                fragmentByNodeId.set(node.id, fragment);
            }
        }
        const vrvs = components.filter((component) => component.type ===
            "vrv-indoor-unit");
        const contacts = [];
        for (const component of vrvs) {
            const fragmentIds = new Set();
            for (const fragment of fragments) {
                let touchesSupply = false;
                for (const node of fragment.nodes) {
                    if (!this.nodeHasLayer(node, SUPPLY_LAYER, entityById)) {
                        continue;
                    }
                    if (this.distanceToBounds(node, component.geometry.bounds) <= 0.001) {
                        touchesSupply =
                            true;
                        break;
                    }
                }
                if (touchesSupply) {
                    fragmentIds.add(fragment.id);
                }
            }
            if (fragmentIds.size ===
                0) {
                continue;
            }
            contacts.push({
                componentId: component.id,
                port: "supply",
                layer: SUPPLY_LAYER,
                fragmentIds: [...fragmentIds],
            });
        }
        return contacts;
    }
    nodeHasLayer(node, layer, entityById) {
        return node.entityIds.some((entityId) => entityById.get(entityId)?.layer ===
            layer);
    }
    distanceToBounds(node, bounds) {
        const dx = Math.max(bounds.minX -
            node.position.x, 0, node.position.x -
            bounds.maxX);
        const dy = Math.max(bounds.minY -
            node.position.y, 0, node.position.y -
            bounds.maxY);
        return Math.hypot(dx, dy);
    }
}
//# sourceMappingURL=vrv-network-contact-builder.js.map