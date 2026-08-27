export class NodeComponentMap {
    map = new Map();
    add(nodeId, componentId) {
        const current = this.map.get(nodeId) ??
            [];
        current.push(componentId);
        this.map.set(nodeId, current);
    }
    get(nodeId) {
        return (this.map.get(nodeId) ?? []);
    }
}
//# sourceMappingURL=node-component-map.js.map