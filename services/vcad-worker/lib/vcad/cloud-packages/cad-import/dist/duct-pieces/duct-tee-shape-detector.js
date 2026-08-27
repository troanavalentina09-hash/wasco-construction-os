const RIGHT_ANGLE_TOLERANCE_DEG = 12;
const OPPOSITE_TOLERANCE_DEG = 10;
const APPROACH_TOLERANCE_DEG = 15;
const DIRECT_CONTACT_TOLERANCE_MM = 75;
const MIN_INTERIOR_MARGIN_MM = 75;
const MAX_INTERIOR_MARGIN_MM = 250;
const MIN_TEE_REACH_MM = 250;
const MAX_TEE_REACH_MM = 2000;
const TEE_REACH_WIDTH_FACTOR = 1.75;
const POSITION_DEDUPLICATION_MM = 150;
export class DuctTeeShapeDetector {
    detect(centerlines) {
        const bySystem = this.groupBySystem(centerlines);
        const raw = [];
        let continuousMainChecks = 0;
        let splitMainChecks = 0;
        for (const [systemId, systemCenterlines,] of bySystem) {
            const endpoints = this.createEndpoints(systemCenterlines);
            /*
             * CAZUL 1
             *
             * Axa principală trece continuu
             * prin zona teului.
             *
             * Ramificația se termină în
             * interiorul axei principale.
             */
            for (const main of systemCenterlines) {
                for (const branchEndpoint of endpoints) {
                    if (branchEndpoint.centerline.id ===
                        main.id) {
                        continue;
                    }
                    continuousMainChecks++;
                    const candidate = this.detectContinuousMainTee(systemId, main, branchEndpoint, raw.length + 1);
                    if (candidate) {
                        raw.push(candidate);
                    }
                }
            }
            /*
             * CAZUL 2
             *
             * Corpul teului întrerupe axa
             * principală.
             *
             * Avem trei capete de canal
             * orientate spre aceeași piesă.
             */
            for (let i = 0; i < endpoints.length; i++) {
                const firstMain = endpoints[i];
                if (!firstMain) {
                    continue;
                }
                for (let j = i + 1; j < endpoints.length; j++) {
                    const secondMain = endpoints[j];
                    if (!secondMain ||
                        secondMain.centerline.id ===
                            firstMain.centerline.id) {
                        continue;
                    }
                    for (const branchEndpoint of endpoints) {
                        if (branchEndpoint.centerline.id ===
                            firstMain.centerline.id ||
                            branchEndpoint.centerline.id ===
                                secondMain.centerline.id) {
                            continue;
                        }
                        splitMainChecks++;
                        const candidate = this.detectSplitMainTee(systemId, firstMain, secondMain, branchEndpoint, raw.length + 1);
                        if (candidate) {
                            raw.push(candidate);
                        }
                    }
                }
            }
        }
        const candidates = this.deduplicate(raw).map((candidate, index) => ({
            ...candidate,
            id: `TEE-SHAPE-${String(index + 1).padStart(5, "0")}`,
        }));
        return {
            candidates,
            continuousMainChecks,
            splitMainChecks,
            rawCandidates: raw.length,
            deduplicatedCandidates: candidates.length,
        };
    }
    detectContinuousMainTee(systemId, main, branchEndpoint, index) {
        const mainDirection = this.unitDirection(main.start, main.end);
        if (!mainDirection) {
            return undefined;
        }
        const mainAngle = this.directionDeg(mainDirection);
        const branchAngle = this.angleBetween(mainAngle, branchEndpoint.approachDirectionDeg);
        if (Math.abs(90 -
            branchAngle) >
            RIGHT_ANGLE_TOLERANCE_DEG) {
            return undefined;
        }
        const projection = this.projectPointToSegment(branchEndpoint.point, main.start, main.end);
        const mainLength = Math.max(main.lengthMm, 0.001);
        const interiorMargin = Math.min(MAX_INTERIOR_MARGIN_MM, Math.max(MIN_INTERIOR_MARGIN_MM, main.widthMm * 0.25));
        const minimumParameter = Math.min(0.45, interiorMargin /
            mainLength);
        /*
         * Ramificația trebuie să ajungă
         * în interiorul axei principale,
         * nu foarte aproape de capăt.
         */
        if (projection.parameter <=
            minimumParameter ||
            projection.parameter >=
                1 - minimumParameter) {
            return undefined;
        }
        const allowedReach = this.allowedReach(main.widthMm, branchEndpoint.centerline.widthMm);
        if (projection.distanceMm >
            allowedReach) {
            return undefined;
        }
        /*
         * Capătul ramificației trebuie să
         * fie orientat spre axa principală.
         */
        if (projection.distanceMm >
            DIRECT_CONTACT_TOLERANCE_MM &&
            !this.endpointPointsToward(branchEndpoint, projection.point)) {
            return undefined;
        }
        const distanceToStart = this.distance(projection.point, main.start);
        const distanceToEnd = this.distance(projection.point, main.end);
        if (distanceToStart <
            interiorMargin ||
            distanceToEnd <
                interiorMargin) {
            return undefined;
        }
        const ports = [
            this.createInteriorPort("main-first", main, projection.point, main.start),
            this.createInteriorPort("main-second", main, projection.point, main.end),
            this.createEndpointPort("branch", branchEndpoint),
        ];
        const extensionQuality = 1 -
            Math.min(1, projection.distanceMm /
                allowedReach);
        const angleQuality = 1 -
            Math.min(1, Math.abs(90 -
                branchAngle) /
                RIGHT_ANGLE_TOLERANCE_DEG);
        const confidence = Number((0.75 +
            angleQuality * 0.15 +
            extensionQuality * 0.1).toFixed(3));
        return this.createCandidate(index, systemId, "continuous-main", projection.point, ports, confidence, [
            "formă geometrică de teu",
            "ax principal continuu",
            "ramificație perpendiculară",
            `distanță ramificație:${Math.round(projection.distanceMm)}mm`,
        ]);
    }
    detectSplitMainTee(systemId, firstMain, secondMain, branchEndpoint, index) {
        const mainDirection = this.unitDirection(firstMain.point, secondMain.point);
        if (!mainDirection) {
            return undefined;
        }
        const mainAngle = this.directionDeg(mainDirection);
        /*
         * Cele două racorduri principale
         * trebuie să fie orientate unul
         * spre celălalt.
         */
        const oppositeDeviation = Math.abs(180 -
            this.angleBetween(firstMain.approachDirectionDeg, secondMain.approachDirectionDeg));
        if (oppositeDeviation >
            OPPOSITE_TOLERANCE_DEG) {
            return undefined;
        }
        const firstApproachAngle = this.angleBetween(firstMain.approachDirectionDeg, mainAngle);
        const secondApproachAngle = this.angleBetween(secondMain.approachDirectionDeg, this.normalizeAngle(mainAngle + 180));
        if (firstApproachAngle >
            APPROACH_TOLERANCE_DEG ||
            secondApproachAngle >
                APPROACH_TOLERANCE_DEG) {
            return undefined;
        }
        const branchAngle = this.angleBetween(mainAngle, branchEndpoint.approachDirectionDeg);
        if (Math.abs(90 -
            branchAngle) >
            RIGHT_ANGLE_TOLERANCE_DEG) {
            return undefined;
        }
        const projection = this.projectPointToSegment(branchEndpoint.point, firstMain.point, secondMain.point);
        /*
         * Ramificația trebuie să ajungă
         * între cele două racorduri
         * principale.
         */
        if (projection.parameter < 0 ||
            projection.parameter > 1) {
            return undefined;
        }
        const allowedReach = this.allowedReach(firstMain.centerline.widthMm, secondMain.centerline.widthMm, branchEndpoint.centerline.widthMm);
        const firstReach = this.distance(firstMain.point, projection.point);
        const secondReach = this.distance(secondMain.point, projection.point);
        if (firstReach >
            allowedReach ||
            secondReach >
                allowedReach ||
            projection.distanceMm >
                allowedReach) {
            return undefined;
        }
        if (projection.distanceMm >
            DIRECT_CONTACT_TOLERANCE_MM &&
            !this.endpointPointsToward(branchEndpoint, projection.point)) {
            return undefined;
        }
        const ports = [
            this.createEndpointPort("main-first", firstMain),
            this.createEndpointPort("main-second", secondMain),
            this.createEndpointPort("branch", branchEndpoint),
        ];
        const maximumReach = Math.max(firstReach, secondReach, projection.distanceMm);
        const reachQuality = 1 -
            Math.min(1, maximumReach /
                allowedReach);
        const angleQuality = 1 -
            Math.min(1, Math.abs(90 -
                branchAngle) /
                RIGHT_ANGLE_TOLERANCE_DEG);
        const confidence = Number((0.72 +
            angleQuality * 0.15 +
            reachQuality * 0.13).toFixed(3));
        return this.createCandidate(index, systemId, "split-main", projection.point, ports, confidence, [
            "formă geometrică de teu",
            "ax principal întrerupt de piesă",
            "două racorduri principale opuse",
            "ramificație perpendiculară",
            `extensii:${Math.round(firstReach)}/${Math.round(secondReach)}/${Math.round(projection.distanceMm)}mm`,
        ]);
    }
    createCandidate(index, systemId, mode, position, ports, confidence, evidence) {
        return {
            id: `TEE-SHAPE-RAW-${index}`,
            systemId,
            mode,
            position,
            ports,
            sourceEntityIds: [
                ...new Set(ports.flatMap((port) => port.sourceEntityIds)),
            ],
            confidence,
            evidence: [
                ...evidence,
                `tee-position:${position.x},${position.y}`,
            ],
        };
    }
    createEndpointPort(role, endpoint) {
        return {
            role,
            centerlineId: endpoint.centerline.id,
            contactKind: endpoint.endpoint,
            contactPosition: endpoint.point,
            /*
             * approachDirection este orientată
             * din canal spre teu.
             *
             * Pentru căutarea dimensiunii avem
             * nevoie de direcția inversă:
             * din teu spre canal.
             */
            traceDirectionDeg: this.normalizeAngle(endpoint.approachDirectionDeg +
                180),
            geometryWidthMm: endpoint.centerline.widthMm,
            sourceEntityIds: this.centerlineSourceEntityIds(endpoint.centerline),
        };
    }
    createInteriorPort(role, centerline, contactPosition, traceTarget) {
        return {
            role,
            centerlineId: centerline.id,
            contactKind: "interior",
            contactPosition,
            traceDirectionDeg: this.angleFromPointToPoint(contactPosition, traceTarget),
            geometryWidthMm: centerline.widthMm,
            sourceEntityIds: this.centerlineSourceEntityIds(centerline),
        };
    }
    centerlineSourceEntityIds(centerline) {
        return [
            ...new Set([
                ...centerline.sourceEntityIds,
                ...centerline.boundaryEntityIds.first,
                ...centerline.boundaryEntityIds.second,
            ]),
        ];
    }
    groupBySystem(centerlines) {
        const result = new Map();
        for (const centerline of centerlines) {
            const current = result.get(centerline.systemId) ?? [];
            current.push(centerline);
            result.set(centerline.systemId, current);
        }
        return result;
    }
    createEndpoints(centerlines) {
        const result = [];
        for (const centerline of centerlines) {
            /*
             * La START, direcția spre piesă
             * este end -> start.
             */
            const startDirection = this.unitDirection(centerline.end, centerline.start);
            if (startDirection) {
                result.push({
                    centerline,
                    endpoint: "start",
                    point: centerline.start,
                    approachDirectionDeg: this.directionDeg(startDirection),
                });
            }
            /*
             * La END, direcția spre piesă
             * este start -> end.
             */
            const endDirection = this.unitDirection(centerline.start, centerline.end);
            if (endDirection) {
                result.push({
                    centerline,
                    endpoint: "end",
                    point: centerline.end,
                    approachDirectionDeg: this.directionDeg(endDirection),
                });
            }
        }
        return result;
    }
    endpointPointsToward(endpoint, target) {
        const targetAngle = this.angleFromPointToPoint(endpoint.point, target);
        return (this.angleBetween(endpoint.approachDirectionDeg, targetAngle) <=
            APPROACH_TOLERANCE_DEG);
    }
    allowedReach(...widths) {
        return Math.min(MAX_TEE_REACH_MM, Math.max(MIN_TEE_REACH_MM, Math.max(...widths) *
            TEE_REACH_WIDTH_FACTOR));
    }
    projectPointToSegment(point, start, end) {
        const dx = end.x -
            start.x;
        const dy = end.y -
            start.y;
        const lengthSquared = dx * dx +
            dy * dy;
        if (lengthSquared <
            0.001) {
            return {
                point: start,
                parameter: 0,
                distanceMm: this.distance(point, start),
            };
        }
        const parameter = ((point.x -
            start.x) *
            dx +
            (point.y -
                start.y) *
                dy) /
            lengthSquared;
        const projected = {
            x: start.x +
                parameter *
                    dx,
            y: start.y +
                parameter *
                    dy,
            z: (start.z ??
                0) +
                parameter *
                    ((end.z ??
                        0) -
                        (start.z ??
                            0)),
        };
        return {
            point: projected,
            parameter,
            distanceMm: this.distance(point, projected),
        };
    }
    deduplicate(candidates) {
        const sorted = [...candidates].sort((first, second) => second.confidence -
            first.confidence);
        const result = [];
        for (const candidate of sorted) {
            const duplicate = result.some((accepted) => accepted.systemId ===
                candidate.systemId &&
                this.distance(accepted.position, candidate.position) <=
                    POSITION_DEDUPLICATION_MM);
            if (duplicate) {
                continue;
            }
            result.push(candidate);
        }
        return result.sort((first, second) => first.systemId.localeCompare(second.systemId) ||
            first.position.x -
                second.position.x ||
            first.position.y -
                second.position.y);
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
        return this.normalizeAngle(Math.atan2(direction.y, direction.x) *
            180 /
            Math.PI);
    }
    angleFromPointToPoint(from, to) {
        return this.normalizeAngle(Math.atan2(to.y -
            from.y, to.x -
            from.x) *
            180 /
            Math.PI);
    }
    normalizeAngle(angle) {
        return ((angle %
            360) +
            360) %
            360;
    }
    angleBetween(first, second) {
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
}
//# sourceMappingURL=duct-tee-shape-detector.js.map