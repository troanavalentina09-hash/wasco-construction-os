export function calculateCenter(bounds) {
    return {
        x: (bounds.minX +
            bounds.maxX) / 2,
        y: (bounds.minY +
            bounds.maxY) / 2,
        z: (bounds.minZ +
            bounds.maxZ) / 2,
    };
}
//# sourceMappingURL=center.js.map