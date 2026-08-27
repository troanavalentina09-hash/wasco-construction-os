const TITLE_PATTERNS = [
    /\bPLAN\s+(SUBSOL|PARTER|DEMISOL|MEZANIN|TERASA|ACOPERIS|ACOPERIȘ|POD)\b/i,
    /\bPLAN\s+(ETAJ(?:UL)?\s*[+\-]?\s*\d+|NIVEL(?:UL)?\s*[+\-]?\s*\d+)\b/i,
    /\b(SUBSOL|PARTER|DEMISOL|MEZANIN|TERASA|ACOPERIS|ACOPERIȘ|POD)\b/i,
    /\b(ETAJ(?:UL)?\s*[+\-]?\s*\d+|NIVEL(?:UL)?\s*[+\-]?\s*\d+)\b/i,
];
const MIN_MODEL_CLUSTER_ENTITIES = 20;
const MIN_VIEWPORT_ENTITIES = 10;
const MAX_ENTITY_GRID_CELLS = 800;
export class PlanRegionDetector {
    detect(drawing) {
        /*
         * 2.3.8.0 - plan segmentation must use the VISUAL drawing, not only the
         * analytical stream. AutoCAD Bridge intentionally keeps walls, doors,
         * furniture and most XREF geometry out of `Entities` so they cannot enter
         * quantities. Using `Entities` here made a small legend/table cluster look
         * like the only plan while the real architectural floor existed only in
         * `PreviewEntities`.
         */
        const detectionEntities = drawing.previewEntities?.length
            ? drawing.previewEntities
            : drawing.entities;
        const spatial = this.toSpatialEntities(detectionEntities);
        if (spatial.length === 0) {
            return [
                this.wholeDrawingRegion(drawing, detectionEntities),
            ];
        }
        const globalBounds = this.boundsOfSpatial(spatial);
        const modelClusters = this.detectModelClusters(spatial, globalBounds);
        const viewportCandidates = this.detectViewportCandidates(drawing, spatial);
        const regions = this.reconcile(drawing, detectionEntities, spatial, modelClusters, viewportCandidates, globalBounds);
        if (regions.length === 0) {
            return [
                this.wholeDrawingRegion(drawing, detectionEntities),
            ];
        }
        /*
         * Main plan first. The old left-to-right ordering selected legends placed
         * to the left of the floor plan as PLAN-001. Rank by viewport evidence,
         * architectural/entity mass and area instead. We keep every region, only
         * the default order changes.
         */
        const maxEntities = Math.max(...regions.map((region) => region.entityIds.length), 1);
        const maxArea = Math.max(...regions.map((region) => Math.max(1, region.bounds.maxX - region.bounds.minX) *
            Math.max(1, region.bounds.maxY - region.bounds.minY)), 1);
        const score = (region) => {
            const entityRatio = region.entityIds.length / maxEntities;
            const area = Math.max(1, region.bounds.maxX - region.bounds.minX) *
                Math.max(1, region.bounds.maxY - region.bounds.minY);
            const areaRatio = area / maxArea;
            const viewportBonus = region.source === "layout+model" || region.source === "layout-viewport"
                ? 900
                : 0;
            const planTitleBonus = /\bPLAN\b|ETAJ|PARTER|SUBSOL|NIVEL/i.test(region.name)
                ? 250
                : 0;
            const legendPenalty = /LEGEND|LEGENDA|TABEL|CARTU[SȘ]|NOT[EA]/i.test(region.name)
                ? 800
                : 0;
            return (viewportBonus +
                region.confidence * 250 +
                entityRatio * 700 +
                areaRatio * 450 +
                planTitleBonus -
                legendPenalty);
        };
        return regions
            .sort((first, second) => score(second) - score(first) ||
            second.entityIds.length - first.entityIds.length ||
            first.bounds.minX - second.bounds.minX)
            .map((region, index) => ({
            ...region,
            id: `PLAN-${String(index + 1).padStart(3, "0")}`,
        }));
    }
    detectModelClusters(spatial, globalBounds) {
        const spanX = Math.max(globalBounds.maxX -
            globalBounds.minX, 1);
        const spanY = Math.max(globalBounds.maxY -
            globalBounds.minY, 1);
        const globalSpan = Math.max(spanX, spanY);
        /*
         * Grid-ul este intenționat relativ la desen, nu la mm absoluți.
         * Astfel funcționează și în desene în mm, cm sau unități custom.
         */
        const cellSize = Math.max(globalSpan / 90, Math.min(spanX, spanY) / 120, globalSpan / 500, 1);
        const occupied = new Map();
        const register = (x, y, entityId) => {
            const ix = Math.floor((x - globalBounds.minX) /
                cellSize);
            const iy = Math.floor((y - globalBounds.minY) /
                cellSize);
            const key = `${ix}:${iy}`;
            const current = occupied.get(key) ??
                new Set();
            current.add(entityId);
            occupied.set(key, current);
        };
        for (const item of spatial) {
            const minIx = Math.floor((item.bounds.minX -
                globalBounds.minX) /
                cellSize);
            const maxIx = Math.floor((item.bounds.maxX -
                globalBounds.minX) /
                cellSize);
            const minIy = Math.floor((item.bounds.minY -
                globalBounds.minY) /
                cellSize);
            const maxIy = Math.floor((item.bounds.maxY -
                globalBounds.minY) /
                cellSize);
            const cellsWide = maxIx - minIx + 1;
            const cellsHigh = maxIy - minIy + 1;
            if (cellsWide * cellsHigh <=
                MAX_ENTITY_GRID_CELLS) {
                for (let ix = minIx; ix <= maxIx; ix++) {
                    for (let iy = minIy; iy <= maxIy; iy++) {
                        register(globalBounds.minX +
                            (ix + 0.5) *
                                cellSize, globalBounds.minY +
                            (iy + 0.5) *
                                cellSize, item.entity.id);
                    }
                }
            }
            else {
                register(item.centerX, item.centerY, item.entity.id);
                for (const point of item.entity.points) {
                    register(point.x, point.y, item.entity.id);
                }
            }
        }
        const visited = new Set();
        const components = [];
        for (const startKey of occupied.keys()) {
            if (visited.has(startKey)) {
                continue;
            }
            const queue = [startKey];
            const keys = [];
            const entityIds = new Set();
            visited.add(startKey);
            while (queue.length > 0) {
                const key = queue.pop();
                if (!key) {
                    continue;
                }
                keys.push(key);
                for (const id of occupied.get(key) ?? []) {
                    entityIds.add(id);
                }
                const [rawX, rawY] = key
                    .split(":")
                    .map(Number);
                if (rawX === undefined ||
                    rawY === undefined) {
                    continue;
                }
                for (let dx = -1; dx <= 1; dx++) {
                    for (let dy = -1; dy <= 1; dy++) {
                        if (dx === 0 && dy === 0) {
                            continue;
                        }
                        const neighbor = `${rawX + dx}:${rawY + dy}`;
                        if (occupied.has(neighbor) &&
                            !visited.has(neighbor)) {
                            visited.add(neighbor);
                            queue.push(neighbor);
                        }
                    }
                }
            }
            components.push({
                keys,
                entityIds,
            });
        }
        const minimumEntities = Math.max(MIN_MODEL_CLUSTER_ENTITIES, Math.floor(spatial.length * 0.006));
        const spatialById = new Map(spatial.map((item) => [
            item.entity.id,
            item,
        ]));
        const large = components
            .filter((component) => component.entityIds.size >=
            minimumEntities)
            .map((component) => {
            const members = [...component.entityIds]
                .map((id) => spatialById.get(id))
                .filter((item) => item !== undefined);
            return {
                bounds: this.boundsOfSpatial(members),
                entityIds: members.map((item) => item.entity.id),
                cellCount: component.keys.length,
            };
        });
        /*
         * Dacă grila nu a separat desenul, păstrăm un singur plan.
         * Nu forțăm segmentarea pe desene în care nu avem dovezi spațiale.
         */
        if (large.length <= 1) {
            return large.length === 1
                ? large
                : [
                    {
                        bounds: globalBounds,
                        entityIds: spatial.map((item) => item.entity.id),
                        cellCount: occupied.size,
                    },
                ];
        }
        /*
         * Elemente izolate (ventilatoare exterioare, note locale, guri,
         * mici blocuri) pot forma componente de grid prea mici. Le atașăm
         * la planul mare cel mai apropiat dacă sunt în vecinătatea lui.
         * Fiecare entitate ajunge într-un singur plan, deci nu dublăm BOM-ul.
         */
        const assigned = large.map((cluster) => ({
            ...cluster,
            entityIds: new Set(cluster.entityIds),
        }));
        for (const item of spatial) {
            if (assigned.some((cluster) => cluster.entityIds.has(item.entity.id))) {
                continue;
            }
            let bestIndex = -1;
            let bestDistance = Number.POSITIVE_INFINITY;
            for (let index = 0; index < assigned.length; index++) {
                const cluster = assigned[index];
                if (!cluster) {
                    continue;
                }
                const span = Math.max(cluster.bounds.maxX -
                    cluster.bounds.minX, cluster.bounds.maxY -
                    cluster.bounds.minY, cellSize);
                const padding = Math.max(cellSize * 3, span * 0.12);
                if (!this.pointInside(item.centerX, item.centerY, cluster.bounds, padding)) {
                    continue;
                }
                const centerX = (cluster.bounds.minX +
                    cluster.bounds.maxX) / 2;
                const centerY = (cluster.bounds.minY +
                    cluster.bounds.maxY) / 2;
                const distance = Math.hypot(item.centerX - centerX, item.centerY - centerY);
                if (distance < bestDistance) {
                    bestDistance = distance;
                    bestIndex = index;
                }
            }
            if (bestIndex >= 0) {
                assigned[bestIndex]?.entityIds.add(item.entity.id);
            }
        }
        return assigned.map((cluster) => ({
            ...cluster,
            entityIds: [
                ...cluster.entityIds,
            ],
        }));
    }
    detectViewportCandidates(drawing, spatial) {
        const result = [];
        for (const layout of drawing.layouts ?? []) {
            for (const viewport of layout.viewports) {
                if (viewport.number !== undefined &&
                    viewport.number <= 1) {
                    continue;
                }
                const bounds = viewport.modelBounds;
                if (!bounds ||
                    !this.validBounds(bounds)) {
                    continue;
                }
                const entityIds = spatial
                    .filter((item) => this.pointInside(item.centerX, item.centerY, bounds, this.boundsPadding(bounds)))
                    .map((item) => item.entity.id);
                if (entityIds.length <
                    MIN_VIEWPORT_ENTITIES) {
                    continue;
                }
                result.push({
                    viewport,
                    layoutName: layout.name,
                    bounds,
                    entityIds,
                });
            }
        }
        return result;
    }
    reconcile(drawing, detectionEntities, spatial, clusters, viewports, globalBounds) {
        const regions = clusters.map((cluster, index) => ({
            id: `MODEL-${index + 1}`,
            name: this.resolveRegionName(detectionEntities, cluster.bounds, index + 1),
            source: clusters.length === 1 &&
                viewports.length === 0
                ? "whole-drawing"
                : "model-cluster",
            bounds: cluster.bounds,
            entityIds: cluster.entityIds,
            layoutNames: [],
            viewportIds: [],
            viewports: [],
            confidence: clusters.length > 1
                ? 0.9
                : 0.75,
            evidence: [
                `model-cluster:${cluster.entityIds.length}-entities`,
                `grid-cells:${cluster.cellCount}`,
            ],
        }));
        const matchedViewportIndexes = new Set();
        for (let viewportIndex = 0; viewportIndex < viewports.length; viewportIndex++) {
            const candidate = viewports[viewportIndex];
            if (!candidate) {
                continue;
            }
            let bestRegion;
            let bestCoverage = 0;
            const viewportIds = new Set(candidate.entityIds);
            for (const region of regions) {
                const common = region.entityIds.reduce((count, id) => count +
                    (viewportIds.has(id)
                        ? 1
                        : 0), 0);
                const clusterCoverage = common /
                    Math.max(region.entityIds.length, 1);
                const viewportCoverage = common /
                    Math.max(candidate.entityIds.length, 1);
                const score = Math.max(clusterCoverage, viewportCoverage);
                if (score > bestCoverage) {
                    bestCoverage = score;
                    bestRegion = region;
                }
            }
            if (bestRegion &&
                bestCoverage >= 0.55) {
                const reference = {
                    layoutName: candidate.layoutName,
                    viewportId: candidate.viewport.id,
                    viewportNumber: candidate.viewport.number,
                };
                /*
                 * A matching paper-space viewport is stronger evidence of what the
                 * sheet actually shows than a coarse ModelSpace cluster. Preserve the
                 * viewport crop instead of keeping global/model-cluster bounds.
                 */
                const regionArea = Math.max(1, bestRegion.bounds.maxX - bestRegion.bounds.minX) *
                    Math.max(1, bestRegion.bounds.maxY - bestRegion.bounds.minY);
                const viewportArea = Math.max(1, candidate.bounds.maxX - candidate.bounds.minX) *
                    Math.max(1, candidate.bounds.maxY - candidate.bounds.minY);
                if (viewportArea <= regionArea * 1.12) {
                    bestRegion.bounds = candidate.bounds;
                    bestRegion.entityIds = candidate.entityIds;
                    bestRegion.evidence.push("viewport-bounds-authoritative");
                }
                bestRegion.source =
                    "layout+model";
                bestRegion.layoutNames = [
                    ...new Set([
                        ...bestRegion.layoutNames,
                        candidate.layoutName,
                    ]),
                ];
                bestRegion.viewportIds = [
                    ...new Set([
                        ...bestRegion.viewportIds,
                        candidate.viewport.id,
                    ]),
                ];
                bestRegion.viewports.push(reference);
                bestRegion.confidence =
                    Math.max(bestRegion.confidence, 0.96);
                bestRegion.evidence.push(`viewport:${candidate.layoutName}/${candidate.viewport.id}`, `viewport-match:${bestCoverage.toFixed(3)}`);
                if (bestRegion.name.startsWith("Plan ")) {
                    bestRegion.name =
                        candidate.viewport.name?.trim() ||
                            candidate.layoutName;
                }
                matchedViewportIndexes.add(viewportIndex);
            }
        }
        for (let viewportIndex = 0; viewportIndex < viewports.length; viewportIndex++) {
            if (matchedViewportIndexes.has(viewportIndex)) {
                continue;
            }
            const candidate = viewports[viewportIndex];
            if (!candidate) {
                continue;
            }
            regions.push({
                id: `VIEWPORT-${viewportIndex + 1}`,
                name: candidate.viewport.name?.trim() ||
                    candidate.layoutName,
                source: "layout-viewport",
                bounds: candidate.bounds,
                entityIds: candidate.entityIds,
                layoutNames: [
                    candidate.layoutName,
                ],
                viewportIds: [
                    candidate.viewport.id,
                ],
                viewports: [
                    {
                        layoutName: candidate.layoutName,
                        viewportId: candidate.viewport.id,
                        viewportNumber: candidate.viewport.number,
                    },
                ],
                confidence: 0.95,
                evidence: [
                    `layout:${candidate.layoutName}`,
                    `viewport:${candidate.viewport.id}`,
                    `viewport-entities:${candidate.entityIds.length}`,
                ],
            });
        }
        /*
         * Eliminăm regiuni aproape identice rezultate din mai multe layout-uri
         * care prezintă aceeași zonă din ModelSpace. Păstrăm referințele tuturor
         * viewport-urilor pe o singură regiune de analiză, ca BOM-ul să nu dubleze.
         */
        const deduplicated = [];
        for (const region of regions) {
            const duplicate = deduplicated.find((existing) => this.entitySetSimilarity(existing.entityIds, region.entityIds) >= 0.88);
            if (!duplicate) {
                deduplicated.push(region);
                continue;
            }
            duplicate.layoutNames = [
                ...new Set([
                    ...duplicate.layoutNames,
                    ...region.layoutNames,
                ]),
            ];
            duplicate.viewportIds = [
                ...new Set([
                    ...duplicate.viewportIds,
                    ...region.viewportIds,
                ]),
            ];
            duplicate.viewports.push(...region.viewports.filter((reference) => !duplicate.viewports.some((existing) => existing.viewportId ===
                reference.viewportId)));
            duplicate.evidence.push(...region.evidence, "deduplicated-layout-view");
            duplicate.confidence =
                Math.max(duplicate.confidence, region.confidence);
            duplicate.source =
                duplicate.layoutNames.length > 0
                    ? "layout+model"
                    : duplicate.source;
        }
        /*
         * Dacă segmentarea a produs o singură regiune care reprezintă aproape
         * întreg desenul, îi păstrăm limitele reale globale.
         */
        if (deduplicated.length === 1) {
            const only = deduplicated[0];
            if (only &&
                only.layoutNames.length === 0 &&
                only.source !== "layout-viewport" &&
                only.source !== "layout+model") {
                only.bounds =
                    this.unionBounds(only.bounds, globalBounds);
            }
        }
        return deduplicated;
    }
    resolveRegionName(entities, bounds, index) {
        const span = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY, 1);
        const padding = span * 0.35;
        const candidates = entities
            .map((entity) => ({
            entity,
            text: this.entityText(entity),
            point: entity.points[0],
        }))
            .filter((item) => Boolean(item.text &&
            item.point))
            .filter((item) => this.pointInside(item.point.x, item.point.y, bounds, padding));
        for (const pattern of TITLE_PATTERNS) {
            const match = candidates
                .map((item) => item.text
                .replace(/\\P/gi, " ")
                .replace(/\s+/g, " ")
                .trim())
                .find((text) => pattern.test(text));
            if (match) {
                const normalized = match
                    .toUpperCase()
                    .replace(/\s+/g, " ")
                    .trim();
                if (normalized.startsWith("PLAN ")) {
                    return normalized;
                }
                return `PLAN ${normalized}`;
            }
        }
        return `Plan ${index}`;
    }
    wholeDrawingRegion(drawing, detectionEntities = drawing.previewEntities?.length
        ? drawing.previewEntities
        : drawing.entities) {
        const spatial = this.toSpatialEntities(detectionEntities);
        const bounds = spatial.length > 0
            ? this.boundsOfSpatial(spatial)
            : {
                minX: 0,
                minY: 0,
                maxX: 1,
                maxY: 1,
            };
        return {
            id: "PLAN-001",
            name: this.resolveRegionName(detectionEntities, bounds, 1),
            source: "whole-drawing",
            bounds,
            entityIds: detectionEntities.map((entity) => entity.id),
            layoutNames: [],
            viewportIds: [],
            viewports: [],
            confidence: 0.7,
            evidence: [
                "single-model-space-region",
            ],
        };
    }
    toSpatialEntities(entities) {
        const result = [];
        const safeEntities = Array.isArray(entities) ? entities : [];
        for (const entity of safeEntities) {
            const points = Array.isArray(entity?.points) ? entity.points : [];
            const finitePoints = points.filter((point) => Number.isFinite(point?.x) &&
                Number.isFinite(point?.y));
            if (finitePoints.length === 0) {
                continue;
            }
            let minX = Number.POSITIVE_INFINITY;
            let minY = Number.POSITIVE_INFINITY;
            let maxX = Number.NEGATIVE_INFINITY;
            let maxY = Number.NEGATIVE_INFINITY;
            for (const point of finitePoints) {
                minX =
                    Math.min(minX, point.x);
                minY =
                    Math.min(minY, point.y);
                maxX =
                    Math.max(maxX, point.x);
                maxY =
                    Math.max(maxY, point.y);
            }
            result.push({
                entity,
                bounds: {
                    minX,
                    minY,
                    maxX,
                    maxY,
                },
                centerX: (minX + maxX) / 2,
                centerY: (minY + maxY) / 2,
            });
        }
        return result;
    }
    boundsOfSpatial(items) {
        let minX = Number.POSITIVE_INFINITY;
        let minY = Number.POSITIVE_INFINITY;
        let maxX = Number.NEGATIVE_INFINITY;
        let maxY = Number.NEGATIVE_INFINITY;
        for (const item of items) {
            minX =
                Math.min(minX, item.bounds.minX);
            minY =
                Math.min(minY, item.bounds.minY);
            maxX =
                Math.max(maxX, item.bounds.maxX);
            maxY =
                Math.max(maxY, item.bounds.maxY);
        }
        return {
            minX,
            minY,
            maxX,
            maxY,
        };
    }
    pointInside(x, y, bounds, padding = 0) {
        return (x >= bounds.minX - padding &&
            x <= bounds.maxX + padding &&
            y >= bounds.minY - padding &&
            y <= bounds.maxY + padding);
    }
    boundsPadding(bounds) {
        return (Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY, 1) * 0.015);
    }
    validBounds(bounds) {
        return (Number.isFinite(bounds.minX) &&
            Number.isFinite(bounds.minY) &&
            Number.isFinite(bounds.maxX) &&
            Number.isFinite(bounds.maxY) &&
            bounds.maxX > bounds.minX &&
            bounds.maxY > bounds.minY);
    }
    entityText(entity) {
        const values = [
            entity.text,
            entity.properties.text,
            entity.properties.contents,
            entity.properties.value,
            entity.properties.attributeValue,
            entity.properties.parentBlockName,
            entity.blockName,
        ];
        return [
            ...new Set(values.filter((value) => typeof value === "string" &&
                value.trim().length > 0)),
        ].join(" ");
    }
    entitySetSimilarity(first, second) {
        const firstSet = new Set(first);
        const secondSet = new Set(second);
        let common = 0;
        for (const id of firstSet) {
            if (secondSet.has(id)) {
                common++;
            }
        }
        return (common /
            Math.max(Math.min(firstSet.size, secondSet.size), 1));
    }
    unionBounds(first, second) {
        return {
            minX: Math.min(first.minX, second.minX),
            minY: Math.min(first.minY, second.minY),
            maxX: Math.max(first.maxX, second.maxX),
            maxY: Math.max(first.maxY, second.maxY),
        };
    }
}
//# sourceMappingURL=plan-region-detector.js.map