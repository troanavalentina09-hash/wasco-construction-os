const DEFAULT_CONFIG = {
    endpointToleranceMm: 100,
    alignmentToleranceDeg: 10,
    seedAmbiguityToleranceMm: 25,
    /*
     * Între două sisteme diferite
     * păstrăm o toleranță strictă.
     */
    nodeToleranceMm: 175,
    /*
     * În același sistem putem traversa
     * golul geometric al unui fitting.
     */
    sameSystemNodeToleranceMm: 500,
    directionGroupingToleranceDeg: 7,
    minimumWidthToleranceMm: 25,
    widthToleranceRatio: 0.05,
    equipmentClearanceMm: 100,
    maximumTraversalMm: 25_000,
    minimumDirectEvidenceConfidence: 0.45,
    minimumEvidenceConfidence: 0.6,
    conflictPathToleranceMm: 50,
};
const distance = (first, second) => Math.hypot(first.x -
    second.x, first.y -
    second.y);
const direction = (start, end) => {
    let result = (Math.atan2(end.y -
        start.y, end.x -
        start.x) *
        180) /
        Math.PI;
    if (result < 0) {
        result += 360;
    }
    return result;
};
const directionDifference = (first, second) => {
    const difference = Math.abs(first -
        second) %
        360;
    return Math.min(difference, 360 -
        difference);
};
export class FanDuctConnectionResolver {
    config;
    constructor(config = {}) {
        this.config = {
            ...DEFAULT_CONFIG,
            ...config,
        };
    }
    resolveAll(fans, centerlines, entities, evidence = [], barriers = []) {
        return fans.map((fan) => this.resolve(fan, centerlines, entities, evidence, barriers));
    }
    resolve(fan, centerlines, entities, evidence = [], barriers = []) {
        const axis = this.fanAxis(fan);
        const ports = this.ports(fan, axis);
        const endpoints = this.endpoints(centerlines);
        const layers = this.layerMap(centerlines, entities);
        const evidenceMap = this.evidenceMap(evidence);
        const connected = new Set();
        const paths = [];
        for (const port of ports) {
            const seeds = this.seeds(port, axis, endpoints);
            for (const seed of seeds) {
                connected.add(port.side);
                paths.push(this.walk(fan, seed, endpoints, layers, evidenceMap, barriers));
            }
        }
        const combined = this.combine(paths);
        return {
            fanId: fan.id,
            axis,
            geometryStatus: paths.length > 0
                ? "connected"
                : "unresolved",
            dataStatus: combined.status,
            connectedPorts: [
                ...connected,
            ],
            unresolvedPorts: ports
                .map((port) => port.side)
                .filter((side) => !connected.has(side)),
            paths,
            resolvedData: combined.data,
            conflictingEvidence: combined.conflicts,
        };
    }
    fanAxis(fan) {
        const stored = fan.metadata
            .assemblyAxis;
        if (stored ===
            "horizontal" ||
            stored ===
                "vertical") {
            return stored;
        }
        return (fan.geometry.width >=
            fan.geometry.height)
            ? "horizontal"
            : "vertical";
    }
    ports(fan, axis) {
        const center = fan.geometry.center;
        if (axis ===
            "horizontal") {
            const half = fan.geometry.width /
                2;
            return [
                {
                    side: "negative",
                    position: {
                        x: center.x -
                            half,
                        y: center.y,
                        z: center.z,
                    },
                    outwardX: -1,
                    outwardY: 0,
                },
                {
                    side: "positive",
                    position: {
                        x: center.x +
                            half,
                        y: center.y,
                        z: center.z,
                    },
                    outwardX: 1,
                    outwardY: 0,
                },
            ];
        }
        const half = fan.geometry.height /
            2;
        return [
            {
                side: "negative",
                position: {
                    x: center.x,
                    y: center.y -
                        half,
                    z: center.z,
                },
                outwardX: 0,
                outwardY: -1,
            },
            {
                side: "positive",
                position: {
                    x: center.x,
                    y: center.y +
                        half,
                    z: center.z,
                },
                outwardX: 0,
                outwardY: 1,
            },
        ];
    }
    endpoints(centerlines) {
        return centerlines.flatMap((line) => [
            {
                line,
                name: "start",
                point: line.start,
                other: line.end,
            },
            {
                line,
                name: "end",
                point: line.end,
                other: line.start,
            },
        ]);
    }
    seeds(port, axis, endpoints) {
        const result = [];
        for (const endpoint of endpoints) {
            const distanceMm = distance(port.position, endpoint.point);
            if (distanceMm >
                this.config
                    .endpointToleranceMm) {
                continue;
            }
            const angleDeg = this.axisAngle(endpoint.line, axis);
            if (angleDeg >
                this.config
                    .alignmentToleranceDeg) {
                continue;
            }
            if (!this.pointsOutward(endpoint, port)) {
                continue;
            }
            result.push({
                port: port.side,
                line: endpoint.line,
                endpoint: endpoint.name,
                distanceMm,
                angleDeg,
                score: distanceMm +
                    angleDeg * 5,
            });
        }
        result.sort((first, second) => first.score -
            second.score);
        const best = result[0];
        if (!best) {
            return [];
        }
        return result.filter((item) => item.score <=
            best.score +
                this.config
                    .seedAmbiguityToleranceMm);
    }
    pointsOutward(endpoint, port) {
        const dx = endpoint.other.x -
            endpoint.point.x;
        const dy = endpoint.other.y -
            endpoint.point.y;
        const length = Math.hypot(dx, dy);
        if (length === 0) {
            return false;
        }
        return ((dx /
            length) *
            port.outwardX +
            (dy /
                length) *
                port.outwardY >
            0);
    }
    walk(fan, seed, endpoints, layers, evidence, barriers) {
        const visited = new Set();
        const centerlineIds = [];
        const crossedReductions = [];
        const pathDistance = new Map();
        let line = seed.line;
        let entry = seed.endpoint;
        let total = 0;
        let stopReason = "dead-end";
        while (true) {
            if (visited.has(line.id)) {
                stopReason =
                    "loop";
                break;
            }
            visited.add(line.id);
            centerlineIds.push(line.id);
            pathDistance.set(line.id, total +
                line.lengthMm /
                    2);
            total +=
                line.lengthMm;
            if (total >
                this.config
                    .maximumTraversalMm) {
                stopReason =
                    "maximum-distance";
                break;
            }
            const exit = entry ===
                "start"
                ? line.end
                : line.start;
            if (this.hasBarrier(exit, fan, barriers)) {
                stopReason =
                    "equipment";
                break;
            }
            const groups = this.nextGroups(line, exit, visited, endpoints, layers);
            if (groups.length ===
                0) {
                break;
            }
            if (groups.length >
                1) {
                stopReason =
                    "junction";
                break;
            }
            const candidates = groups[0];
            if (!candidates) {
                break;
            }
            /*
             * Dacă există mai multe centerline-uri
             * pe aceeași direcție, alegem întâi
             * lățimea cea mai apropiată de canalul
             * curent, apoi distanța cea mai mică.
             */
            const next = [
                ...candidates,
            ].sort((first, second) => Math.abs(first.endpoint
                .line
                .widthMm -
                line.widthMm) -
                Math.abs(second.endpoint
                    .line
                    .widthMm -
                    line.widthMm) ||
                first.distanceMm -
                    second.distanceMm)[0];
            if (!next) {
                break;
            }
            if (!this.widthsCompatible(line.widthMm, next.endpoint
                .line
                .widthMm)) {
                crossedReductions.push({
                    fromCenterlineId: line.id,
                    toCenterlineId: next.endpoint
                        .line
                        .id,
                    fromWidthMm: line.widthMm,
                    toWidthMm: next.endpoint
                        .line
                        .widthMm,
                });
            }
            line =
                next.endpoint.line;
            entry =
                next.endpoint.name;
        }
        const data = this.pathData(centerlineIds, pathDistance, evidence);
        return {
            port: seed.port,
            seedCenterlineId: seed.line.id,
            seedEndpoint: seed.endpoint,
            endpointDistanceMm: seed.distanceMm,
            angleDifferenceDeg: seed.angleDeg,
            centerlineIds,
            traversedLengthMm: total,
            crossedReductions,
            stopReason,
            dataStatus: data.status,
            resolvedData: data.data,
            conflictingEvidence: data.conflicts,
        };
    }
    nextGroups(current, point, visited, endpoints, layers) {
        const groups = [];
        for (const endpoint of endpoints) {
            if (endpoint.line.id ===
                current.id ||
                visited.has(endpoint.line.id)) {
                continue;
            }
            /*
             * systemId este o grupare internă
             * produsă de import.
             *
             * Nu este o barieră fizică.
             *
             * Dacă următorul centerline este în
             * același sistem, permitem golul
             * geometric al unui fitting.
             *
             * Între două sisteme diferite folosim
             * toleranța strictă.
             */
            const distanceMm = distance(point, endpoint.point);
            const nodeToleranceMm = endpoint.line
                .systemId ===
                current.systemId
                ? this.config
                    .sameSystemNodeToleranceMm
                : this.config
                    .nodeToleranceMm;
            if (distanceMm >
                nodeToleranceMm) {
                continue;
            }
            if (!this.layersCompatible(layers.get(current.id), layers.get(endpoint.line.id))) {
                continue;
            }
            const angle = direction(endpoint.point, endpoint.other);
            let group = groups.find((item) => directionDifference(item.angle, angle) <=
                this.config
                    .directionGroupingToleranceDeg);
            if (!group) {
                group = {
                    angle,
                    values: [],
                };
                groups.push(group);
            }
            group.values.push({
                endpoint,
                distanceMm,
            });
        }
        return groups.map((group) => group.values);
    }
    pathData(centerlineIds, pathDistance, evidence) {
        const candidates = [];
        for (const centerlineId of centerlineIds) {
            const distanceMm = pathDistance.get(centerlineId) ??
                0;
            const values = evidence.get(centerlineId) ??
                [];
            for (const value of values) {
                /*
                 * O valoare citită direct din plan
                 * poate fi acceptată de la 0.45.
                 *
                 * Valorile propagate sau inferate
                 * rămân la pragul strict de 0.6.
                 */
                const minimumConfidence = value.source ===
                    "direct-annotation"
                    ? this.config
                        .minimumDirectEvidenceConfidence
                    : this.config
                        .minimumEvidenceConfidence;
                if (value.confidence <
                    minimumConfidence) {
                    continue;
                }
                candidates.push({
                    value,
                    distanceMm,
                    score: distanceMm +
                        (1 -
                            value.confidence) *
                            500,
                });
            }
        }
        candidates.sort((first, second) => first.score -
            second.score);
        const best = candidates[0];
        if (!best) {
            return {
                status: "unresolved",
                conflicts: [],
            };
        }
        const nearby = candidates.filter((candidate) => Math.abs(candidate
            .distanceMm -
            best.distanceMm) <=
            this.config
                .conflictPathToleranceMm);
        const conflicts = nearby
            .filter((candidate) => this.conflicts(best.value, candidate.value))
            .map((candidate) => candidate.value);
        if (conflicts.length >
            0) {
            return {
                status: "ambiguous",
                conflicts: [
                    best.value,
                    ...conflicts,
                ],
            };
        }
        const airflow = nearby
            .map((candidate) => candidate.value)
            .filter((candidate) => !this.conflicts(best.value, candidate) &&
            candidate
                .airflowM3h !==
                undefined)
            .sort((first, second) => second.confidence -
            first.confidence)[0];
        return {
            status: "resolved",
            data: {
                widthMm: best.value
                    .widthMm,
                heightMm: best.value
                    .heightMm,
                airflowM3h: best.value
                    .airflowM3h ??
                    airflow
                        ?.airflowM3h,
                annotationId: best.value
                    .annotationId ??
                    airflow
                        ?.annotationId,
                rawText: best.value
                    .rawText ??
                    airflow
                        ?.rawText,
                confidence: Math.max(best.value
                    .confidence, airflow
                    ?.confidence ??
                    0),
                source: best.value
                    .source,
            },
            conflicts: [],
        };
    }
    combine(paths) {
        const conflicts = paths.flatMap((path) => path
            .conflictingEvidence);
        if (conflicts.length >
            0) {
            return {
                status: "ambiguous",
                conflicts,
            };
        }
        const values = paths
            .map((path) => path.resolvedData)
            .filter((value) => value !==
            undefined)
            .sort((first, second) => second.confidence -
            first.confidence);
        const best = values[0];
        if (!best) {
            return {
                status: "unresolved",
                conflicts: [],
            };
        }
        if (values.some((value) => this.resolvedConflicts(best, value))) {
            return {
                status: "ambiguous",
                conflicts: [],
            };
        }
        const airflow = values.find((value) => value.airflowM3h !==
            undefined);
        return {
            status: "resolved",
            data: {
                ...best,
                airflowM3h: best.airflowM3h ??
                    airflow
                        ?.airflowM3h,
            },
            conflicts: [],
        };
    }
    conflicts(first, second) {
        if (first.widthMm !==
            second.widthMm ||
            first.heightMm !==
                second.heightMm) {
            return true;
        }
        return (first.airflowM3h !==
            undefined &&
            second.airflowM3h !==
                undefined &&
            first.airflowM3h !==
                second.airflowM3h);
    }
    resolvedConflicts(first, second) {
        return (first.airflowM3h !==
            undefined &&
            second.airflowM3h !==
                undefined &&
            first.airflowM3h !==
                second.airflowM3h);
    }
    evidenceMap(evidence) {
        const result = new Map();
        for (const item of evidence) {
            const values = result.get(item.centerlineId) ??
                [];
            values.push(item);
            result.set(item.centerlineId, values);
        }
        return result;
    }
    layerMap(centerlines, entities) {
        const entityById = new Map(entities.map((entity) => [
            entity.id,
            entity,
        ]));
        const result = new Map();
        for (const centerline of centerlines) {
            const layers = new Set();
            for (const entityId of centerline
                .sourceEntityIds) {
                const layer = entityById.get(entityId)?.layer;
                if (layer) {
                    layers.add(layer
                        .trim()
                        .toUpperCase());
                }
            }
            result.set(centerline.id, layers);
        }
        return result;
    }
    layersCompatible(first, second) {
        if (!first?.size ||
            !second?.size) {
            return true;
        }
        return [
            ...first,
        ].some((layer) => second.has(layer));
    }
    widthsCompatible(first, second) {
        const tolerance = Math.max(this.config
            .minimumWidthToleranceMm, Math.max(first, second) *
            this.config
                .widthToleranceRatio);
        return (Math.abs(first -
            second) <=
            tolerance);
    }
    hasBarrier(point, fan, components) {
        const clearance = this.config
            .equipmentClearanceMm;
        return components.some((component) => {
            if (component.id ===
                fan.id ||
                component.type ===
                    "duct") {
                return false;
            }
            const bounds = component.geometry
                .bounds;
            return (point.x >=
                bounds.minX -
                    clearance &&
                point.x <=
                    bounds.maxX +
                        clearance &&
                point.y >=
                    bounds.minY -
                        clearance &&
                point.y <=
                    bounds.maxY +
                        clearance);
        });
    }
    axisAngle(line, axis) {
        const dx = line.end.x -
            line.start.x;
        const dy = line.end.y -
            line.start.y;
        let angle = Math.abs((Math.atan2(dy, dx) *
            180) /
            Math.PI);
        if (angle >
            180) {
            angle %=
                180;
        }
        if (angle >
            90) {
            angle =
                180 -
                    angle;
        }
        return Math.abs(angle -
            (axis ===
                "horizontal"
                ? 0
                : 90));
    }
}
//# sourceMappingURL=fan-duct-connection-resolver.js.map