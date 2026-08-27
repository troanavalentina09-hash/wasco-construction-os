const DIRECT_CONNECTION_TOLERANCE_MM = 75;
const SAME_DIRECTION_TOLERANCE_DEG = 7;
const PARALLEL_TOLERANCE_DEG = 5;
const CLUSTER_TOLERANCE_MM = 75;
const MIN_VIRTUAL_EXTENSION_MM = 150;
const MAX_VIRTUAL_EXTENSION_MM = 900;
const WIDTH_EXTENSION_FACTOR = 0.75;
const MAX_REAL_ARMS = 4;
/*
 * Un teu desenat ca tubulatură rectangulară nu are neapărat
 * trei centerline-uri care se termină în același punct.
 *
 * Foarte des, axa ramurii se oprește în muchia canalului principal,
 * iar axa principală continuă neîntreruptă prin intersecție.
 *
 * Detectăm deci și:
 *
 *   endpoint ramură -> interior centerline principal
 *
 * Toleranța reală este calculată din lățimile canalelor și este
 * limitată de allowedExtension().
 */
const TEE_INTERIOR_END_MARGIN_MM = 75;
export class DuctJunctionTopologyBuilder {
    build(centerlines) {
        const bySystem = new Map();
        for (const centerline of centerlines) {
            const current = bySystem.get(centerline.systemId) ?? [];
            current.push(centerline);
            bySystem.set(centerline.systemId, current);
        }
        const result = [];
        for (const [systemId, lines,] of bySystem) {
            result.push(...this.buildSystem(systemId, lines));
        }
        return result;
    }
    buildSystem(systemId, centerlines) {
        const endpoints = this.createEndpoints(centerlines);
        const raw = [];
        let counter = 1;
        for (let i = 0; i <
            endpoints.length; i++) {
            const first = endpoints[i];
            if (!first) {
                continue;
            }
            for (let j = i + 1; j <
                endpoints.length; j++) {
                const second = endpoints[j];
                if (!second) {
                    continue;
                }
                if (first.centerline.id ===
                    second.centerline.id) {
                    continue;
                }
                const angle = this.angleBetweenDirections(first.directionDeg, second.directionDeg);
                /*
                 * Doua axe care pleaca in aceeasi
                 * directie sunt geometrie duplicata,
                 * nu o jonctiune.
                 */
                if (angle <=
                    SAME_DIRECTION_TOLERANCE_DEG) {
                    continue;
                }
                const directDistance = this.distance(first.point, second.point);
                /*
                 * Conexiune fizica directa.
                 */
                if (directDistance <=
                    DIRECT_CONNECTION_TOLERANCE_MM) {
                    raw.push(this.createJunction(systemId, counter++, this.averagePoint(first.point, second.point), [
                        {
                            endpoint: first,
                            extensionMm: directDistance /
                                2,
                        },
                        {
                            endpoint: second,
                            extensionMm: directDistance /
                                2,
                        },
                    ]));
                    continue;
                }
                /*
                 * Axe aproape paralele sau opuse
                 * nu primesc intersectie virtuala.
                 *
                 * Reducerile coliniare sunt detectate
                 * numai prin endpoint-uri apropiate.
                 */
                if (angle <=
                    PARALLEL_TOLERANCE_DEG ||
                    Math.abs(180 -
                        angle) <=
                        PARALLEL_TOLERANCE_DEG) {
                    continue;
                }
                const intersection = this.intersectForwardRays(first, second);
                if (!intersection) {
                    continue;
                }
                const allowedExtension = this.allowedExtension(first.centerline.widthMm, second.centerline.widthMm);
                if (intersection.firstExtensionMm >
                    allowedExtension ||
                    intersection.secondExtensionMm >
                        allowedExtension) {
                    continue;
                }
                raw.push(this.createJunction(systemId, counter++, intersection.position, [
                    {
                        endpoint: first,
                        extensionMm: intersection.firstExtensionMm,
                    },
                    {
                        endpoint: second,
                        extensionMm: intersection.secondExtensionMm,
                    },
                ]));
            }
        }
        /*
         * ==========================================================
         * TEE / RTR: ENDPOINT RAMURĂ -> INTERIOR AXĂ PRINCIPALĂ
         * ==========================================================
         *
         * Detectorul vechi vedea numai endpoint <-> endpoint.
         * Într-un T real, canalul principal este de regulă continuu,
         * deci punctul ramurii cade în MIJLOCUL axei principale.
         *
         * Fără această etapă, joncțiunea rămânea cu 2 brațe sau nu
         * exista deloc, iar RTE/RTR nu ajungea niciodată în BOM.
         */
        raw.push(...this.buildInteriorTeeJunctions(systemId, centerlines, endpoints, counter));
        return this.clusterJunctions(systemId, raw);
    }
    buildInteriorTeeJunctions(systemId, centerlines, endpoints, startIndex) {
        const result = [];
        let counter = startIndex;
        for (const endpoint of endpoints) {
            for (const main of centerlines) {
                if (main.id ===
                    endpoint.centerline.id) {
                    continue;
                }
                const projection = this.projectPointToSegment(endpoint.point, main.start, main.end);
                if (!projection) {
                    continue;
                }
                /*
                 * Intersecția trebuie să fie în interiorul real al
                 * canalului principal, nu la unul dintre capetele lui.
                 *
                 * Cazurile endpoint -> endpoint sunt deja tratate de
                 * detectorul clasic de mai sus.
                 */
                const distanceToStart = this.distance(projection.point, main.start);
                const distanceToEnd = this.distance(projection.point, main.end);
                if (distanceToStart <=
                    TEE_INTERIOR_END_MARGIN_MM ||
                    distanceToEnd <=
                        TEE_INTERIOR_END_MARGIN_MM) {
                    continue;
                }
                const allowedExtension = this.allowedExtension(endpoint.centerline.widthMm, main.widthMm);
                if (projection.distanceMm >
                    allowedExtension) {
                    continue;
                }
                /*
                 * Ramura trebuie să ajungă spre axa principală.
                 * Comparăm direcția de extensie a endpoint-ului cu
                 * vectorul endpoint -> proiecție.
                 */
                const toMain = this.unitDirection(endpoint.point, projection.point);
                if (!toMain) {
                    continue;
                }
                const toMainAngle = this.directionDeg(toMain);
                const endpointAngleError = this.angleBetweenDirections(endpoint.directionDeg, toMainAngle);
                if (endpointAngleError >
                    15) {
                    continue;
                }
                const mainAxis = this.unitDirection(main.start, main.end);
                if (!mainAxis) {
                    continue;
                }
                const mainAngle = this.directionDeg(mainAxis);
                const branchMainAngle = this.angleBetweenDirections(endpoint.directionDeg, mainAngle);
                /*
                 * Pentru RTE/RTR automat cerem un T aproape ortogonal.
                 * Ramificațiile oblice rămân pentru detectorii specifici.
                 */
                if (Math.abs(90 -
                    branchMainAngle) >
                    15) {
                    continue;
                }
                const towardStart = this.unitDirection(main.start, projection.point);
                const towardEnd = this.unitDirection(main.end, projection.point);
                if (!towardStart ||
                    !towardEnd) {
                    continue;
                }
                const arms = [
                    {
                        centerlineId: main.id,
                        widthMm: main.widthMm,
                        directionDeg: this.directionDeg(towardStart),
                        endpoint: "start",
                        endpointPosition: projection.point,
                        extensionMm: 0,
                    },
                    {
                        centerlineId: main.id,
                        widthMm: main.widthMm,
                        directionDeg: this.directionDeg(towardEnd),
                        endpoint: "end",
                        endpointPosition: projection.point,
                        extensionMm: 0,
                    },
                    {
                        centerlineId: endpoint.centerline.id,
                        widthMm: endpoint.centerline.widthMm,
                        directionDeg: endpoint.directionDeg,
                        endpoint: endpoint.endpoint,
                        endpointPosition: endpoint.point,
                        extensionMm: projection.distanceMm,
                    },
                ];
                result.push({
                    id: `JUNC:${systemId}:TEE-INTERIOR:${counter++}`,
                    systemId,
                    position: projection.point,
                    arms,
                    anglesDeg: this.allAngles(arms.map((arm) => arm.directionDeg)),
                    confidence: Number(Math.min(0.97, projection.distanceMm <=
                        75
                        ? 0.97
                        : projection.distanceMm <=
                            200
                            ? 0.92
                            : 0.86).toFixed(3)),
                });
            }
        }
        return this.deduplicateJunctionPositions(result);
    }
    projectPointToSegment(point, start, end) {
        const dx = end.x -
            start.x;
        const dy = end.y -
            start.y;
        const lengthSquared = dx *
            dx +
            dy *
                dy;
        if (lengthSquared <
            0.001) {
            return undefined;
        }
        const fraction = ((point.x -
            start.x) *
            dx +
            (point.y -
                start.y) *
                dy) /
            lengthSquared;
        if (fraction <=
            0 ||
            fraction >=
                1) {
            return undefined;
        }
        const projected = {
            x: start.x +
                dx *
                    fraction,
            y: start.y +
                dy *
                    fraction,
            z: ((start.z ??
                0) +
                (end.z ??
                    0)) /
                2,
        };
        return {
            point: projected,
            distanceMm: this.distance(point, projected),
            fraction,
        };
    }
    deduplicateJunctionPositions(junctions) {
        const result = [];
        for (const junction of junctions) {
            const duplicate = result.some((existing) => existing.systemId ===
                junction.systemId &&
                this.distance(existing.position, junction.position) <=
                    CLUSTER_TOLERANCE_MM &&
                this.sameArmSignature(existing.arms, junction.arms));
            if (duplicate) {
                continue;
            }
            result.push(junction);
        }
        return result;
    }
    sameArmSignature(first, second) {
        const signature = (arms) => arms
            .map((arm) => `${arm.centerlineId}:${Math.round(arm.directionDeg /
            5)}`)
            .sort()
            .join("|");
        return (signature(first) ===
            signature(second));
    }
    allowedExtension(firstWidth, secondWidth) {
        const referenceWidth = Math.max(firstWidth, secondWidth);
        return Math.min(MAX_VIRTUAL_EXTENSION_MM, Math.max(MIN_VIRTUAL_EXTENSION_MM, referenceWidth *
            WIDTH_EXTENSION_FACTOR));
    }
    createEndpoints(centerlines) {
        const result = [];
        for (const centerline of centerlines) {
            const startDirection = this.unitDirection(centerline.end, centerline.start);
            const endDirection = this.unitDirection(centerline.start, centerline.end);
            if (startDirection) {
                result.push({
                    centerline,
                    endpoint: "start",
                    point: centerline.start,
                    direction: startDirection,
                    directionDeg: this.directionDeg(startDirection),
                });
            }
            if (endDirection) {
                result.push({
                    centerline,
                    endpoint: "end",
                    point: centerline.end,
                    direction: endDirection,
                    directionDeg: this.directionDeg(endDirection),
                });
            }
        }
        return result;
    }
    intersectForwardRays(first, second) {
        const p = first.point;
        const q = second.point;
        const r = first.direction;
        const s = second.direction;
        const denominator = this.cross(r.x, r.y, s.x, s.y);
        if (Math.abs(denominator) <
            0.000001) {
            return undefined;
        }
        const dx = q.x -
            p.x;
        const dy = q.y -
            p.y;
        const t = this.cross(dx, dy, s.x, s.y) /
            denominator;
        const u = this.cross(dx, dy, r.x, r.y) /
            denominator;
        /*
         * Intersectia trebuie sa fie
         * in fata ambelor capete.
         */
        if (t <
            0 ||
            u <
                0) {
            return undefined;
        }
        return {
            position: {
                x: p.x +
                    r.x *
                        t,
                y: p.y +
                    r.y *
                        t,
                z: ((p.z ??
                    0) +
                    (q.z ??
                        0)) /
                    2,
            },
            firstExtensionMm: t,
            secondExtensionMm: u,
        };
    }
    createJunction(systemId, index, position, inputs) {
        const arms = inputs.map(({ endpoint, extensionMm, }) => ({
            centerlineId: endpoint.centerline.id,
            widthMm: endpoint.centerline.widthMm,
            directionDeg: endpoint.directionDeg,
            endpoint: endpoint.endpoint,
            endpointPosition: endpoint.point,
            extensionMm,
        }));
        return {
            id: `JUNC:${systemId}:${index}`,
            systemId,
            position,
            arms,
            anglesDeg: this.allAngles(arms.map((arm) => arm.directionDeg)),
            confidence: this.junctionConfidence(arms),
        };
    }
    clusterJunctions(systemId, junctions) {
        const groups = [];
        const used = new Set();
        for (let i = 0; i <
            junctions.length; i++) {
            if (used.has(i)) {
                continue;
            }
            const first = junctions[i];
            if (!first) {
                continue;
            }
            const group = [
                first,
            ];
            used.add(i);
            let changed = true;
            while (changed) {
                changed =
                    false;
                for (let j = 0; j <
                    junctions.length; j++) {
                    if (used.has(j)) {
                        continue;
                    }
                    const candidate = junctions[j];
                    if (!candidate) {
                        continue;
                    }
                    const near = group.some((existing) => this.distance(existing.position, candidate.position) <=
                        CLUSTER_TOLERANCE_MM);
                    if (!near) {
                        continue;
                    }
                    group.push(candidate);
                    used.add(j);
                    changed =
                        true;
                }
            }
            groups.push(group);
        }
        const result = [];
        let counter = 1;
        for (const group of groups) {
            const merged = this.mergeJunctionGroup(systemId, counter, group);
            if (merged.arms.length <
                2) {
                continue;
            }
            /*
             * O piesa din catalogul nostru nu are
             * nevoie de >4 directii independente.
             *
             * Daca apar, este cluster geometric fals.
             */
            if (merged.arms.length >
                MAX_REAL_ARMS) {
                continue;
            }
            result.push(merged);
            counter++;
        }
        return result;
    }
    mergeJunctionGroup(systemId, index, group) {
        const position = this.averagePositions(group.map((junction) => junction.position));
        const candidates = [];
        for (const junction of group) {
            for (const arm of junction.arms) {
                const existing = candidates.find((candidate) => candidate.centerlineId ===
                    arm.centerlineId &&
                    this.angleBetweenDirections(candidate.directionDeg, arm.directionDeg) <=
                        SAME_DIRECTION_TOLERANCE_DEG);
                if (!existing) {
                    candidates.push(arm);
                    continue;
                }
                if (arm.extensionMm <
                    existing.extensionMm) {
                    const index = candidates.indexOf(existing);
                    candidates[index] =
                        arm;
                }
            }
        }
        const arms = this.deduplicateDirections(candidates);
        return {
            id: `JUNC:${systemId}:${index}`,
            systemId,
            position,
            arms,
            anglesDeg: this.allAngles(arms.map((arm) => arm.directionDeg)),
            confidence: this.junctionConfidence(arms),
        };
    }
    deduplicateDirections(arms) {
        const sorted = [...arms].sort((first, second) => first.extensionMm -
            second.extensionMm);
        const result = [];
        for (const arm of sorted) {
            const duplicate = result.some((existing) => this.angleBetweenDirections(existing.directionDeg, arm.directionDeg) <=
                SAME_DIRECTION_TOLERANCE_DEG);
            if (duplicate) {
                continue;
            }
            result.push(arm);
        }
        return result;
    }
    junctionConfidence(arms) {
        if (arms.length <
            2) {
            return 0.3;
        }
        const maximumExtension = Math.max(...arms.map((arm) => arm.extensionMm));
        if (maximumExtension <=
            75) {
            return 0.98;
        }
        if (maximumExtension <=
            200) {
            return 0.92;
        }
        if (maximumExtension <=
            400) {
            return 0.85;
        }
        return 0.75;
    }
    unitDirection(from, to) {
        const dx = to.x -
            from.x;
        const dy = to.y -
            from.y;
        const length = Math.hypot(dx, dy);
        if (length <
            0.001) {
            return undefined;
        }
        return {
            x: dx /
                length,
            y: dy /
                length,
        };
    }
    directionDeg(direction) {
        let angle = Math.atan2(direction.y, direction.x) *
            180 /
            Math.PI;
        if (angle <
            0) {
            angle +=
                360;
        }
        return angle;
    }
    allAngles(directions) {
        const result = [];
        for (let i = 0; i <
            directions.length; i++) {
            for (let j = i + 1; j <
                directions.length; j++) {
                result.push(this.angleBetweenDirections(directions[i], directions[j]));
            }
        }
        return result.sort((a, b) => a - b);
    }
    angleBetweenDirections(first, second) {
        const difference = Math.abs(first -
            second) %
            360;
        return Math.min(difference, 360 -
            difference);
    }
    distance(first, second) {
        return Math.hypot(first.x -
            second.x, first.y -
            second.y);
    }
    averagePoint(first, second) {
        return {
            x: (first.x +
                second.x) /
                2,
            y: (first.y +
                second.y) /
                2,
            z: ((first.z ??
                0) +
                (second.z ??
                    0)) /
                2,
        };
    }
    averagePositions(points) {
        return {
            x: points.reduce((sum, point) => sum +
                point.x, 0) /
                points.length,
            y: points.reduce((sum, point) => sum +
                point.y, 0) /
                points.length,
            z: points.reduce((sum, point) => sum +
                (point.z ??
                    0), 0) /
                points.length,
        };
    }
    cross(ax, ay, bx, by) {
        return (ax *
            by -
            ay *
                bx);
    }
}
//# sourceMappingURL=duct-junction-topology-builder.js.map