export class NodeSpatialIndex {
    cellSize;
    cells = new Map();
    constructor(cellSize = 100) {
        this.cellSize = cellSize;
    }
    build(nodes) {
        this.cells.clear();
        for (const node of nodes) {
            const key = this.cellKey(node.position);
            const current = this.cells.get(key) ??
                [];
            current.push(node);
            this.cells.set(key, current);
        }
    }
    find(point, tolerance = 1) {
        const cellX = Math.floor(point.x /
            this.cellSize);
        const cellY = Math.floor(point.y /
            this.cellSize);
        for (let x = cellX - 1; x <= cellX + 1; x++) {
            for (let y = cellY - 1; y <= cellY + 1; y++) {
                const nodes = this.cells.get(`${x}:${y}`);
                if (!nodes) {
                    continue;
                }
                for (const node of nodes) {
                    const dx = node.position.x -
                        point.x;
                    const dy = node.position.y -
                        point.y;
                    if (Math.hypot(dx, dy) <= tolerance) {
                        return node;
                    }
                }
            }
        }
        return undefined;
    }
    cellKey(point) {
        return `${Math.floor(point.x /
            this.cellSize)}:${Math.floor(point.y /
            this.cellSize)}`;
    }
}
//# sourceMappingURL=node-spatial-index.js.map