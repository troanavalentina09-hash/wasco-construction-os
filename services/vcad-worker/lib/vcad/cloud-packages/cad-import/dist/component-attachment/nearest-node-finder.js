export class NearestNodeFinder {
    findForBounds(bounds, nodes) {
        let best;
        for (const node of nodes) {
            const distance = this.distanceToBounds(node.position.x, node.position.y, bounds);
            if (!best ||
                distance < best.distance) {
                best = {
                    node,
                    distance,
                };
            }
        }
        return best;
    }
    distanceToBounds(x, y, bounds) {
        const dx = Math.max(bounds.minX - x, 0, x - bounds.maxX);
        const dy = Math.max(bounds.minY - y, 0, y - bounds.maxY);
        return Math.hypot(dx, dy);
    }
}
//# sourceMappingURL=nearest-node-finder.js.map