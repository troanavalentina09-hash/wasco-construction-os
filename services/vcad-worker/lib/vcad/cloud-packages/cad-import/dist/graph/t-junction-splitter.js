export class TJunctionSplitter {
    split(segments, tolerance = 5) {
        if (segments.length === 0) {
            return [];
        }
        const index = this.buildSpatialIndex(segments, Math.max(tolerance * 4, 100));
        const result = [];
        for (let i = 0; i < segments.length; i++) {
            const target = segments[i];
            const splitPoints = [
                {
                    point: target.start,
                    t: 0,
                },
                {
                    point: target.end,
                    t: 1,
                },
            ];
            const nearbyIndices = this.querySpatialIndex(index, this.expandBounds(this.getBounds(target), tolerance));
            for (const candidateIndex of nearbyIndices) {
                if (candidateIndex === i) {
                    continue;
                }
                const candidate = segments[candidateIndex];
                this.addEndpointIfOnSegment(candidate.start, target, tolerance, splitPoints);
                this.addEndpointIfOnSegment(candidate.end, target, tolerance, splitPoints);
            }
            const ordered = this.uniqueAndSort(splitPoints, tolerance);
            for (let index = 0; index <
                ordered.length - 1; index++) {
                const start = ordered[index].point;
                const end = ordered[index + 1].point;
                if (this.distance(start, end) <= 0.001) {
                    continue;
                }
                result.push({
                    id: `${target.id}-split-${index}`,
                    entityId: target.entityId,
                    start,
                    end,
                });
            }
        }
        return result;
    }
    buildSpatialIndex(segments, cellSize) {
        const cells = new Map();
        for (let index = 0; index < segments.length; index++) {
            const bounds = this.getBounds(segments[index]);
            const minCellX = Math.floor(bounds.minX /
                cellSize);
            const maxCellX = Math.floor(bounds.maxX /
                cellSize);
            const minCellY = Math.floor(bounds.minY /
                cellSize);
            const maxCellY = Math.floor(bounds.maxY /
                cellSize);
            for (let x = minCellX; x <= maxCellX; x++) {
                for (let y = minCellY; y <= maxCellY; y++) {
                    const key = this.cellKey(x, y);
                    const current = cells.get(key) ?? [];
                    current.push(index);
                    cells.set(key, current);
                }
            }
        }
        return {
            cellSize,
            cells,
        };
    }
    querySpatialIndex(index, bounds) {
        const result = new Set();
        const minCellX = Math.floor(bounds.minX /
            index.cellSize);
        const maxCellX = Math.floor(bounds.maxX /
            index.cellSize);
        const minCellY = Math.floor(bounds.minY /
            index.cellSize);
        const maxCellY = Math.floor(bounds.maxY /
            index.cellSize);
        for (let x = minCellX; x <= maxCellX; x++) {
            for (let y = minCellY; y <= maxCellY; y++) {
                const cell = index.cells.get(this.cellKey(x, y));
                if (!cell) {
                    continue;
                }
                for (const segmentIndex of cell) {
                    result.add(segmentIndex);
                }
            }
        }
        return [
            ...result,
        ];
    }
    addEndpointIfOnSegment(point, segment, tolerance, splitPoints) {
        const projection = this.projectPoint(point, segment);
        if (!projection) {
            return;
        }
        if (projection.distance >
            tolerance) {
            return;
        }
        if (projection.t <= 0 ||
            projection.t >= 1) {
            return;
        }
        splitPoints.push({
            point: projection.point,
            t: projection.t,
        });
    }
    projectPoint(point, segment) {
        const ax = segment.start.x;
        const ay = segment.start.y;
        const bx = segment.end.x;
        const by = segment.end.y;
        const dx = bx - ax;
        const dy = by - ay;
        const lengthSquared = dx * dx +
            dy * dy;
        if (lengthSquared === 0) {
            return undefined;
        }
        const t = ((point.x - ax) * dx +
            (point.y - ay) * dy) /
            lengthSquared;
        if (t < 0 ||
            t > 1) {
            return undefined;
        }
        const projectedPoint = {
            x: ax + t * dx,
            y: ay + t * dy,
            z: segment.start.z ??
                0,
        };
        return {
            point: projectedPoint,
            t,
            distance: this.distance(point, projectedPoint),
        };
    }
    uniqueAndSort(points, tolerance) {
        const sorted = [...points].sort((a, b) => a.t - b.t);
        const result = [];
        const duplicateTolerance = Math.max(0.001, tolerance * 0.001);
        for (const item of sorted) {
            const previous = result[result.length - 1];
            if (previous &&
                this.distance(previous.point, item.point) <= duplicateTolerance) {
                continue;
            }
            result.push(item);
        }
        return result;
    }
    getBounds(segment) {
        return {
            minX: Math.min(segment.start.x, segment.end.x),
            minY: Math.min(segment.start.y, segment.end.y),
            maxX: Math.max(segment.start.x, segment.end.x),
            maxY: Math.max(segment.start.y, segment.end.y),
        };
    }
    expandBounds(bounds, amount) {
        return {
            minX: bounds.minX -
                amount,
            minY: bounds.minY -
                amount,
            maxX: bounds.maxX +
                amount,
            maxY: bounds.maxY +
                amount,
        };
    }
    cellKey(x, y) {
        return `${x}:${y}`;
    }
    distance(first, second) {
        return Math.hypot(first.x -
            second.x, first.y -
            second.y);
    }
}
//# sourceMappingURL=t-junction-splitter.js.map