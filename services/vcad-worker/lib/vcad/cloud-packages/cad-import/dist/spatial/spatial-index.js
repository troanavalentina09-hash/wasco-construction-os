import { calculateBounds, } from "../component-extraction/bounds.js";
import { cellKey, } from "./spatial-utils.js";
export class SpatialIndex {
    cellSize;
    cells = new Map();
    constructor(cellSize = 1000) {
        this.cellSize = cellSize;
    }
    build(entities) {
        this.cells.clear();
        for (const entity of entities) {
            const bounds = calculateBounds([entity]);
            const minCellX = Math.floor(bounds.minX /
                this.cellSize);
            const maxCellX = Math.floor(bounds.maxX /
                this.cellSize);
            const minCellY = Math.floor(bounds.minY /
                this.cellSize);
            const maxCellY = Math.floor(bounds.maxY /
                this.cellSize);
            for (let x = minCellX; x <= maxCellX; x++) {
                for (let y = minCellY; y <= maxCellY; y++) {
                    const key = cellKey(x, y);
                    let cell = this.cells.get(key);
                    if (!cell) {
                        cell = {
                            entities: [],
                        };
                        this.cells.set(key, cell);
                    }
                    cell.entities.push(entity);
                }
            }
        }
    }
    queryBounds(query) {
        const result = [];
        const visited = new Set();
        const minCellX = Math.floor(query.minX /
            this.cellSize);
        const maxCellX = Math.floor(query.maxX /
            this.cellSize);
        const minCellY = Math.floor(query.minY /
            this.cellSize);
        const maxCellY = Math.floor(query.maxY /
            this.cellSize);
        for (let x = minCellX; x <= maxCellX; x++) {
            for (let y = minCellY; y <= maxCellY; y++) {
                const cell = this.cells.get(cellKey(x, y));
                if (!cell) {
                    continue;
                }
                for (const entity of cell.entities) {
                    if (visited.has(entity.id)) {
                        continue;
                    }
                    visited.add(entity.id);
                    result.push(entity);
                }
            }
        }
        return result;
    }
}
//# sourceMappingURL=spatial-index.js.map