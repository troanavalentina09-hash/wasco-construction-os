import { ConnectedComponents, } from "../graph/connected-components.js";
export class ConnectedSystemBuilder {
    connectedComponents;
    constructor(connectedComponents = new ConnectedComponents()) {
        this.connectedComponents = connectedComponents;
    }
    build(graph, components, attachments) {
        const componentById = new Map(components.map((component) => [
            component.id,
            component,
        ]));
        const attachmentsByNode = new Map();
        for (const attachment of attachments) {
            const current = attachmentsByNode.get(attachment.nodeId) ?? [];
            current.push(attachment);
            attachmentsByNode.set(attachment.nodeId, current);
        }
        const connected = this.connectedComponents.find(graph);
        const nodeById = new Map(graph.nodes.map((node) => [
            node.id,
            node,
        ]));
        const systems = [];
        let nextId = 1;
        for (const nodeIds of connected) {
            const systemComponents = new Map();
            const systemNodes = nodeIds
                .map((nodeId) => nodeById.get(nodeId))
                .filter((node) => node !== undefined);
            for (const nodeId of nodeIds) {
                const nodeAttachments = attachmentsByNode.get(nodeId) ?? [];
                for (const attachment of nodeAttachments) {
                    const component = componentById.get(attachment.componentId);
                    if (!component) {
                        continue;
                    }
                    systemComponents.set(component.id, component);
                }
            }
            if (systemComponents.size === 0) {
                continue;
            }
            systems.push({
                id: `SYS-${String(nextId++)
                    .padStart(4, "0")}`,
                components: [
                    ...systemComponents.values(),
                ],
                nodes: systemNodes,
            });
        }
        return systems;
    }
}
//# sourceMappingURL=connected-system-builder.js.map