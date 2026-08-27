class UnionFind {
    parent;
    rank;
    constructor(size) {
        this.parent = Array.from({ length: size }, (_, index) => index);
        this.rank = Array.from({ length: size }, () => 0);
    }
    find(value) {
        if (this.parent[value] !== value) {
            this.parent[value] =
                this.find(this.parent[value]);
        }
        return this.parent[value];
    }
    union(first, second) {
        const rootA = this.find(first);
        const rootB = this.find(second);
        if (rootA === rootB) {
            return;
        }
        if (this.rank[rootA] <
            this.rank[rootB]) {
            this.parent[rootA] =
                rootB;
            return;
        }
        if (this.rank[rootA] >
            this.rank[rootB]) {
            this.parent[rootB] =
                rootA;
            return;
        }
        this.parent[rootB] =
            rootA;
        this.rank[rootA]++;
    }
}
export class ProximityGrouper {
    group(entities, distance) {
        if (entities.length === 0) {
            return [];
        }
        const bounds = entities.map((entity) => this.calculateBounds(entity));
        const unionFind = new UnionFind(entities.length);
        for (let i = 0; i < entities.length; i++) {
            for (let j = i + 1; j < entities.length; j++) {
                if (this.distance(bounds[i], bounds[j]) <= distance) {
                    unionFind.union(i, j);
                }
            }
        }
        const grouped = new Map();
        for (let index = 0; index < entities.length; index++) {
            const root = unionFind.find(index);
            const current = grouped.get(root) ??
                [];
            current.push(entities[index]);
            grouped.set(root, current);
        }
        return [
            ...grouped.values(),
        ]
            .map((entities) => ({
            entities,
        }))
            .sort((a, b) => b.entities.length -
            a.entities.length);
    }
    calculateBounds(entity) {
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (const point of entity.points) {
            minX = Math.min(minX, point.x);
            minY = Math.min(minY, point.y);
            maxX = Math.max(maxX, point.x);
            maxY = Math.max(maxY, point.y);
        }
        return {
            minX,
            minY,
            maxX,
            maxY,
        };
    }
    distance(first, second) {
        const dx = Math.max(0, Math.max(first.minX -
            second.maxX, second.minX -
            first.maxX));
        const dy = Math.max(0, Math.max(first.minY -
            second.maxY, second.minY -
            first.maxY));
        return Math.hypot(dx, dy);
    }
}
//# sourceMappingURL=proximity-grouper.js.map