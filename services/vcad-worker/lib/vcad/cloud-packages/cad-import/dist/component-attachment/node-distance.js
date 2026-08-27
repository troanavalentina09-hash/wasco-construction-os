export function nodeDistance(first, second) {
    return Math.hypot(first.x - second.x, first.y - second.y, (first.z ?? 0) -
        (second.z ?? 0));
}
//# sourceMappingURL=node-distance.js.map