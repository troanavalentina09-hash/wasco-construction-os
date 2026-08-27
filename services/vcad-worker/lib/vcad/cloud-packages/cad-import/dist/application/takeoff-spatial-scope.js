const length = (entity) => {
    let total = 0;
    for (let i = 1; i < entity.points.length; i += 1) {
        const a = entity.points[i - 1];
        const b = entity.points[i];
        if (!a || !b)
            continue;
        total += Math.hypot(b.x - a.x, b.y - a.y);
    }
    return total;
};
const center = (entity) => {
    if (entity.points.length === 0)
        return { x: 0, y: 0, z: 0 };
    let x = 0;
    let y = 0;
    let z = 0;
    for (const point of entity.points) {
        x += point.x;
        y += point.y;
        z += point.z ?? 0;
    }
    return {
        x: x / entity.points.length,
        y: y / entity.points.length,
        z: z / entity.points.length,
    };
};
const referenceContext = (entity) => {
    const values = [entity.layer];
    for (const key of ["blockName", "parentBlockName", "layoutName", "xrefName"]) {
        const value = entity.metadata[key];
        if (typeof value === "string")
            values.push(value);
    }
    if (Array.isArray(entity.metadata.blockPath)) {
        for (const item of entity.metadata.blockPath) {
            if (!item || typeof item !== "object")
                continue;
            const name = item.name;
            if (typeof name === "string")
                values.push(name);
        }
    }
    const haystack = values.join(" ").toUpperCase();
    return /LEGEND|LEGENDA|(?:^|[_\s-])LEG(?:SAN)?\d*(?:$|[_\s-])|X-LEG|CARTUS|CARTU[SȘ]|TITLE\s*BLOCK|STAMP|NOTES|NOTE\b|DETAIL\b|DETALIU|SECTION\b|SECTIUN|SCHEDULE|TABEL/.test(haystack);
};
export const isTakeoffReferenceEntity = referenceContext;
export class TakeoffSpatialScopeBuilder {
    build(entities) {
        const geometry = entities.filter((entity) => (entity.type === "line" || entity.type === "polyline" || entity.type === "arc") &&
            entity.points.length >= 2 &&
            !referenceContext(entity));
        if (geometry.length < 40) {
            return this.disabled("geometry-too-small");
        }
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const entity of geometry) {
            for (const point of entity.points) {
                minX = Math.min(minX, point.x);
                minY = Math.min(minY, point.y);
                maxX = Math.max(maxX, point.x);
                maxY = Math.max(maxY, point.y);
            }
        }
        const width = maxX - minX;
        const height = maxY - minY;
        const diagonal = Math.hypot(width, height);
        if (!Number.isFinite(diagonal) || diagonal < 5000) {
            return this.disabled("drawing-span-too-small");
        }
        /* 40-60 celule pe diagonala desenului; limitele mențin stabilitate între mm și cm. */
        const cellSize = Math.max(1500, Math.min(12000, diagonal / 48));
        const cells = new Map();
        for (const entity of geometry) {
            const point = center(entity);
            const ix = Math.floor((point.x - minX) / cellSize);
            const iy = Math.floor((point.y - minY) / cellSize);
            const key = `${ix}:${iy}`;
            const entityLength = length(entity);
            const current = cells.get(key) ?? {
                ix,
                iy,
                count: 0,
                length: 0,
                minX: point.x,
                minY: point.y,
                maxX: point.x,
                maxY: point.y,
            };
            current.count += 1;
            current.length += entityLength;
            current.minX = Math.min(current.minX, point.x);
            current.minY = Math.min(current.minY, point.y);
            current.maxX = Math.max(current.maxX, point.x);
            current.maxY = Math.max(current.maxY, point.y);
            cells.set(key, current);
        }
        const active = [...cells.values()].filter((cell) => cell.count >= 2 || cell.length >= cellSize * 1.5);
        const activeMap = new Map(active.map((cell) => [`${cell.ix}:${cell.iy}`, cell]));
        const visited = new Set();
        const clusters = [];
        for (const cell of active) {
            const root = `${cell.ix}:${cell.iy}`;
            if (visited.has(root))
                continue;
            const queue = [cell];
            visited.add(root);
            const cluster = [];
            while (queue.length > 0) {
                const current = queue.shift();
                if (!current)
                    continue;
                cluster.push(current);
                for (let dx = -1; dx <= 1; dx += 1) {
                    for (let dy = -1; dy <= 1; dy += 1) {
                        if (dx === 0 && dy === 0)
                            continue;
                        const key = `${current.ix + dx}:${current.iy + dy}`;
                        const neighbor = activeMap.get(key);
                        if (!neighbor || visited.has(key))
                            continue;
                        visited.add(key);
                        queue.push(neighbor);
                    }
                }
            }
            clusters.push(cluster);
        }
        if (clusters.length === 0) {
            return this.disabled("no-active-spatial-cluster");
        }
        const scored = clusters.map((cluster) => {
            const cMinX = Math.min(...cluster.map((cell) => cell.minX));
            const cMinY = Math.min(...cluster.map((cell) => cell.minY));
            const cMaxX = Math.max(...cluster.map((cell) => cell.maxX));
            const cMaxY = Math.max(...cluster.map((cell) => cell.maxY));
            const cWidth = Math.max(cellSize, cMaxX - cMinX + cellSize);
            const cHeight = Math.max(cellSize, cMaxY - cMinY + cellSize);
            const count = cluster.reduce((sum, cell) => sum + cell.count, 0);
            const totalLength = cluster.reduce((sum, cell) => sum + cell.length, 0);
            const spanBonus = Math.sqrt(cWidth * cHeight);
            const score = (count + totalLength / Math.max(cellSize, 1)) * spanBonus;
            return {
                cluster,
                count,
                totalLength,
                score,
                bounds: { minX: cMinX, minY: cMinY, maxX: cMaxX, maxY: cMaxY },
                width: cWidth,
                height: cHeight,
            };
        }).sort((a, b) => b.score - a.score);
        const winner = scored[0];
        const runnerUp = scored[1];
        if (!winner)
            return this.disabled("no-cluster");
        const entityRatio = winner.count / Math.max(1, geometry.length);
        const spanRatio = Math.max(winner.width / Math.max(width, 1), winner.height / Math.max(height, 1));
        const dominance = runnerUp ? winner.score / Math.max(1, runnerUp.score) : 99;
        /*
         * Activăm filtrarea numai când clusterul principal are atât densitate,
         * cât și anvergură. Astfel nu tăiem un plan mic doar pentru că există un cartuș mare.
         */
        if (entityRatio < 0.18 || spanRatio < 0.22 || dominance < 1.15) {
            return this.disabled(`scope-ambiguous:r=${entityRatio.toFixed(2)}:d=${dominance.toFixed(2)}`);
        }
        const pad = cellSize * 1.35;
        const bounds = {
            minX: winner.bounds.minX - pad,
            minY: winner.bounds.minY - pad,
            maxX: winner.bounds.maxX + pad,
            maxY: winner.bounds.maxY + pad,
        };
        const containsPoint = (point) => point.x >= bounds.minX &&
            point.x <= bounds.maxX &&
            point.y >= bounds.minY &&
            point.y <= bounds.maxY;
        return {
            enabled: true,
            bounds,
            confidence: Number(Math.min(0.97, 0.62 + Math.min(0.25, (dominance - 1) / 3)).toFixed(2)),
            evidence: [
                `main-plan-cluster:${winner.count}/${geometry.length}`,
                `cluster-dominance:${dominance.toFixed(2)}`,
                `cell-size:${Math.round(cellSize)}mm`,
            ],
            contains: (entity) => !referenceContext(entity) && containsPoint(center(entity)),
            containsPoint,
        };
    }
    disabled(reason) {
        return {
            enabled: false,
            confidence: 0,
            evidence: [reason],
            contains: (entity) => !referenceContext(entity),
            containsPoint: () => true,
        };
    }
}
//# sourceMappingURL=takeoff-spatial-scope.js.map