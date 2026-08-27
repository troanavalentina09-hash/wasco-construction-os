export class ComponentIndex {
    map = new Map();
    add(component) {
        this.map.set(component.id, component);
    }
    get(id) {
        return this.map.get(id);
    }
}
//# sourceMappingURL=component-index.js.map