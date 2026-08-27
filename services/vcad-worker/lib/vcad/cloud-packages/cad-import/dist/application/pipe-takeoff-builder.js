const CONNECTION_TOLERANCE_MM = 10;
const STRAIGHT_TOLERANCE_DEG = 8;
const INCH_DIAMETERS = {
    "1/4": 6.35,
    "3/8": 9.52,
    "1/2": 12.7,
    "5/8": 15.88,
    "3/4": 19.05,
    "7/8": 22.23,
    "1 1/8": 28.58,
    "1 3/8": 34.93,
    "1 5/8": 41.28,
};
export class PipeTakeoffBuilder {
    build(entities) {
        const items = [];
        const segments = [];
        for (const entity of entities) {
            const circuit = this.circuit(entity.layer);
            if (!circuit) {
                continue;
            }
            const diameterMm = this.diameter(entity);
            if (entity.type ===
                "arc") {
                items.push(this.fitting(items.length + 1, circuit, "elbow", entity.layer, diameterMm, [entity.id], diameterMm
                    ? 0.85
                    : 0.55));
                continue;
            }
            if (entity.type !==
                "line" &&
                entity.type !==
                    "polyline") {
                continue;
            }
            for (let index = 1; index <
                entity.points.length; index += 1) {
                const start = entity.points[index - 1];
                const end = entity.points[index];
                if (!start ||
                    !end) {
                    continue;
                }
                const lengthMm = this.distance(start, end);
                if (lengthMm <
                    1) {
                    continue;
                }
                segments.push({
                    id: `PIPE-SEG:${entity.id}:${index}`,
                    entityId: entity.id,
                    circuit,
                    layer: entity.layer,
                    diameterMm,
                    start,
                    end,
                    lengthMm,
                });
            }
        }
        for (const segment of segments) {
            items.push({
                id: `PIPE-${String(items.length + 1).padStart(5, "0")}`,
                circuit: segment.circuit,
                pieceType: "straight",
                code: segment.circuit ===
                    "refrigerant"
                    ? "CU-RD"
                    : "COND-RD",
                label: segment.circuit ===
                    "refrigerant"
                    ? "Țeavă cupru frigorifică"
                    : "Țeavă condens",
                diameterMm: segment.diameterMm,
                lengthMm: Math.round(segment.lengthMm),
                quantity: Number((segment.lengthMm /
                    1000).toFixed(3)),
                unit: "m",
                layer: segment.layer,
                confidence: segment.diameterMm
                    ? 0.9
                    : 0.6,
                status: segment.diameterMm
                    ? "resolved"
                    : "unresolved",
                sourceIds: [
                    segment.entityId,
                ],
            });
        }
        const groups = this.endpointGroups(segments);
        for (const group of groups) {
            const unique = this.uniqueEndpoints(group);
            if (unique.length <
                2) {
                continue;
            }
            const first = unique[0];
            if (!first) {
                continue;
            }
            const diameters = unique
                .map((endpoint) => endpoint.segment
                .diameterMm)
                .filter((value) => typeof value ===
                "number");
            const diameterMm = diameters.length >
                0
                ? Math.max(...diameters)
                : undefined;
            const confidence = diameterMm
                ? 0.82
                : 0.52;
            if (unique.length ===
                2) {
                const second = unique[1];
                if (!second ||
                    this.isStraight(first, second)) {
                    continue;
                }
                items.push(this.fitting(items.length + 1, first.segment.circuit, "elbow", first.segment.layer, diameterMm, unique.map((endpoint) => endpoint.segment
                    .entityId), confidence));
                continue;
            }
            items.push(this.fitting(items.length + 1, first.segment.circuit, unique.length ===
                3
                ? "tee"
                : "cross", first.segment.layer, diameterMm, unique.map((endpoint) => endpoint.segment
                .entityId), confidence));
        }
        const unresolved = items
            .filter((item) => item.status ===
            "unresolved")
            .map((item) => ({
            id: `UNRESOLVED:${item.id}`,
            category: "pipe",
            description: `${item.label}: diametrul nu poate fi citit din layer sau din proprietățile entității.`,
            sourceIds: item.sourceIds,
        }));
        return {
            items,
            unresolved,
        };
    }
    circuit(layer) {
        const normalized = layer
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toUpperCase();
        if (/CONDENS/.test(normalized)) {
            return "condensate";
        }
        if (/(?:^|[_$ -])(?:CU|CUPRU|FREON|REFRIGERANT)(?:$|[_$ -])/.test(normalized) ||
            /VR[ FV].*(?:LICHID|LIQUID|LIQ|GAZ|GAS|PIPE|TEAVA)/.test(normalized)) {
            return "refrigerant";
        }
        return undefined;
    }
    diameter(entity) {
        const context = [
            entity.layer,
            ...Object.values(entity.metadata)
                .filter((value) => typeof value ===
                "string"),
        ]
            .join(" ")
            .replace(/[_$-]+/g, " ");
        const metric = /(?:Ø|%%C|\bDN|\bD)[-_ ]?(\d{1,3}(?:[.,]\d+)?)/i.exec(context);
        if (metric?.[1]) {
            const value = Number(metric[1].replace(",", "."));
            if (value >=
                4 &&
                value <=
                    315) {
                return value;
            }
        }
        const copperMetric = /\b(?:CU|CUPRU)\s+(\d{1,3}(?:[.,]\d+)?)(?:\s|$)/i.exec(context);
        if (copperMetric?.[1]) {
            const value = Number(copperMetric[1].replace(",", "."));
            if (value >=
                4 &&
                value <=
                    80) {
                return value;
            }
        }
        const inch = /\b(1\s+[1357]\/8|[1357]\/8|[13]\/4|1\/2|1\/4)\s*(?:"|INCH|ȚOL|TOL)/i.exec(context);
        if (!inch?.[1]) {
            return undefined;
        }
        return INCH_DIAMETERS[inch[1].replace(/\s+/g, " ")];
    }
    endpointGroups(segments) {
        const byCircuit = new Map();
        for (const segment of segments) {
            const grid = byCircuit.get(segment.circuit) ??
                new Map();
            const endpoints = [
                {
                    segment,
                    point: segment.start,
                    other: segment.end,
                },
                {
                    segment,
                    point: segment.end,
                    other: segment.start,
                },
            ];
            for (const endpoint of endpoints) {
                const key = this.gridKey(endpoint.point);
                const current = grid.get(key) ?? [];
                current.push(endpoint);
                grid.set(key, current);
            }
            byCircuit.set(segment.circuit, grid);
        }
        return [...byCircuit.values()]
            .flatMap((grid) => [
            ...grid.values(),
        ]);
    }
    uniqueEndpoints(endpoints) {
        const seen = new Set();
        return endpoints.filter((endpoint) => {
            if (seen.has(endpoint.segment.id)) {
                return false;
            }
            seen.add(endpoint.segment.id);
            return true;
        });
    }
    isStraight(first, second) {
        const firstAngle = Math.atan2(first.other.y -
            first.point.y, first.other.x -
            first.point.x) *
            180 /
            Math.PI;
        const secondAngle = Math.atan2(second.other.y -
            second.point.y, second.other.x -
            second.point.x) *
            180 /
            Math.PI;
        let difference = Math.abs(firstAngle -
            secondAngle) %
            360;
        if (difference >
            180) {
            difference =
                360 -
                    difference;
        }
        return Math.abs(180 -
            difference) <=
            STRAIGHT_TOLERANCE_DEG;
    }
    fitting(index, circuit, type, layer, diameterMm, sourceIds, confidence) {
        const prefix = circuit ===
            "refrigerant"
            ? "CU"
            : "COND";
        const names = {
            elbow: "Cot",
            tee: "Teu",
            cross: "Cruce",
        };
        return {
            id: `PIPE-${String(index).padStart(5, "0")}`,
            circuit,
            pieceType: type,
            code: `${prefix}-${type === "elbow" ? "COT" : type === "tee" ? "TEU" : "CRUCE"}`,
            label: `${names[type]} ${circuit === "refrigerant" ? "cupru frigorific" : "condens"}`,
            diameterMm,
            quantity: 1,
            unit: "buc",
            layer,
            confidence,
            status: diameterMm
                ? "resolved"
                : "unresolved",
            sourceIds: [
                ...new Set(sourceIds),
            ],
        };
    }
    gridKey(point) {
        return [
            Math.round(point.x /
                CONNECTION_TOLERANCE_MM),
            Math.round(point.y /
                CONNECTION_TOLERANCE_MM),
            Math.round((point.z ?? 0) /
                CONNECTION_TOLERANCE_MM),
        ].join(":");
    }
    distance(first, second) {
        return Math.hypot(second.x -
            first.x, second.y -
            first.y, (second.z ?? 0) -
            (first.z ?? 0));
    }
}
//# sourceMappingURL=pipe-takeoff-builder.js.map