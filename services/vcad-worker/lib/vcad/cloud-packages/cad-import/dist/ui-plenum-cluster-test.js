import { JsonCadReader } from "./json-cad-reader.js";
import { rawToCadEntities } from "./raw-to-cad-entity.js";
import { classifyEntities } from "./entity-classifier.js";
const reader = new JsonCadReader();
const drawing = await reader.read("C:/Users/HP/Desktop/drawing.vcad.json");
const entities = classifyEntities(rawToCadEntities(drawing.entities));
const items = entities.filter((e) => e.componentType === "vrv-indoor-unit" &&
    e.metadata.parentBlockName === "UI + Plenum");
function getBox(entity) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of entity.points) {
        minX = Math.min(minX, p.x);
        minY = Math.min(minY, p.y);
        maxX = Math.max(maxX, p.x);
        maxY = Math.max(maxY, p.y);
    }
    return { minX, minY, maxX, maxY };
}
function boxesNear(a, b, distance) {
    const dx = Math.max(0, Math.max(a.minX - b.maxX, b.minX - a.maxX));
    const dy = Math.max(0, Math.max(a.minY - b.maxY, b.minY - a.maxY));
    return Math.hypot(dx, dy) <= distance;
}
const boxes = items.map(getBox);
function cluster(distance) {
    const parent = Array.from({ length: items.length }, (_, i) => i);
    function find(x) {
        while (parent[x] !== x) {
            parent[x] = parent[parent[x]];
            x = parent[x];
        }
        return x;
    }
    function union(a, b) {
        const ra = find(a);
        const rb = find(b);
        if (ra !== rb) {
            parent[rb] = ra;
        }
    }
    for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
            if (boxesNear(boxes[i], boxes[j], distance)) {
                union(i, j);
            }
        }
    }
    const groups = new Map();
    for (let i = 0; i < items.length; i++) {
        const root = find(i);
        const current = groups.get(root) ?? [];
        current.push(i);
        groups.set(root, current);
    }
    return [...groups.values()];
}
console.log("\n=== UI + PLENUM PROXIMITY CLUSTER TEST ===");
for (const distance of [
    25,
    50,
    100,
    250,
    500,
    1000,
]) {
    const groups = cluster(distance);
    const sizes = groups
        .map((g) => g.length)
        .sort((a, b) => b - a);
    console.log(`Distance ${distance} mm:`, {
        clusters: groups.length,
        largest: sizes[0] ?? 0,
        top20: sizes.slice(0, 20),
    });
    if (distance === 500) {
        console.log("\nAll cluster sizes @500:", sizes);
    }
}
//# sourceMappingURL=ui-plenum-cluster-test.js.map