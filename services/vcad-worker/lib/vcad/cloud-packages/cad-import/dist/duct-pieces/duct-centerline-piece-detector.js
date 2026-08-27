const NODE_TOLERANCE_MM = 50;
const SAME_DIRECTION_TOLERANCE_DEG = 10;
const STRAIGHT_TOLERANCE_DEG = 10;
const MIN_ELBOW_ANGLE_DEG = 20;
const MAX_ELBOW_ANGLE_DEG = 160;
const MIN_BRANCH_ANGLE_DEG = 15;
export class DuctCenterlinePieceDetector {
    detect(centerlines) {
        const bySystem = new Map();
        for (const centerline of centerlines) {
            const current = bySystem.get(centerline.systemId) ?? [];
            current.push(centerline);
            bySystem.set(centerline.systemId, current);
        }
        const result = [];
        for (const [systemId, systemCenterlines,] of bySystem) {
            const endpoints = this.createEndpoints(systemCenterlines);
            const groups = this.groupEndpoints(endpoints);
            let index = 1;
            for (const group of groups) {
                const candidate = this.classifyGroup(systemId, group, index++);
                if (candidate) {
                    result.push(candidate);
                }
            }
        }
        return result;
    }
    createEndpoints(centerlines) {
        const result = [];
        for (const centerline of centerlines) {
            result.push({
                centerline,
                endpoint: "start",
                point: centerline.start,
                direction: this.direction(centerline.start, centerline.end),
            });
            result.push({
                centerline,
                endpoint: "end",
                point: centerline.end,
                direction: this.direction(centerline.end, centerline.start),
            });
        }
        return result;
    }
    groupEndpoints(endpoints) {
        const groups = [];
        const used = new Set();
        for (let i = 0; i <
            endpoints.length; i++) {
            if (used.has(i)) {
                continue;
            }
            const first = endpoints[i];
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
                    endpoints.length; j++) {
                    if (used.has(j)) {
                        continue;
                    }
                    const candidate = endpoints[j];
                    if (!candidate) {
                        continue;
                    }
                    const nearGroup = group.some((existing) => this.distance(existing.point, candidate.point) <=
                        NODE_TOLERANCE_MM);
                    if (!nearGroup) {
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
        return groups;
    }
    classifyGroup(systemId, group, index) {
        const unique = this.uniqueByCenterline(group);
        if (unique.length ===
            0) {
            return undefined;
        }
        const position = this.averagePosition(unique.map((item) => item.point));
        const widthsMm = unique.map((item) => Math.round(item.centerline.widthMm));
        const directions = unique.map((item) => item.direction);
        const anglesDeg = this.allAngles(directions);
        /*
         * =====================================================
         * ENDPOINT
         * =====================================================
         */
        if (unique.length ===
            1) {
            return {
                id: `CP:${systemId}:${index}`,
                systemId,
                type: "end-cap",
                position,
                centerlineIds: unique.map((item) => item.centerline.id),
                widthsMm,
                anglesDeg,
                confidence: 0.7,
            };
        }
        /*
         * =====================================================
         * TWO CENTERLINES
         * =====================================================
         */
        if (unique.length ===
            2) {
            const angle = anglesDeg[0] ??
                0;
            /*
             * Doua axe care pleaca practic
             * in aceeasi directie.
             *
             * Suprapunere / geometrie duplicata,
             * nu piesa HVAC.
             */
            if (angle <=
                SAME_DIRECTION_TOLERANCE_DEG) {
                return undefined;
            }
            /*
             * Continuitate coliniara.
             */
            if (Math.abs(180 -
                angle) <=
                STRAIGHT_TOLERANCE_DEG) {
                const firstWidth = widthsMm[0] ??
                    0;
                const secondWidth = widthsMm[1] ??
                    0;
                const widthDifference = Math.abs(firstWidth -
                    secondWidth);
                /*
          * =====================================================
          * CONTINUITATE COLINIARĂ
          * =====================================================
          *
          * IMPORTANT:
          *
          * Diferența dintre lățimile geometrice ale
          * centerline-urilor NU este suficientă pentru
          * a declara o schimbare de secțiune.
          *
          * Centerline-urile sunt reconstruite automat
          * din conturul CAD și pot avea mici diferențe
          * din cauza:
          *
          * - segmentării conturului;
          * - liniilor auxiliare;
          * - întreruperilor;
          * - simbolurilor;
          * - geometriei imperfecte din DWG.
          *
          * O reducție / schimbare de secțiune trebuie
          * confirmată separat prin:
          *
          * 1. geometrie reală de tranziție;
          * 2. două secțiuni A×B diferite din text;
          * 3. sau un simbol/text explicit de reducție.
          *
          * Acest detector topologic NU mai inventează
          * o reducție doar din diferența de widthMm.
          */
                return {
                    id: `CP:${systemId}:${index}`,
                    systemId,
                    type: "straight",
                    position,
                    centerlineIds: unique.map((item) => item.centerline.id),
                    widthsMm,
                    anglesDeg,
                    confidence: widthDifference <=
                        25
                        ? 0.95
                        : 0.82,
                };
                return {
                    id: `CP:${systemId}:${index}`,
                    systemId,
                    type: "straight",
                    position,
                    centerlineIds: unique.map((item) => item.centerline.id),
                    widthsMm,
                    anglesDeg,
                    confidence: 0.95,
                };
            }
            /*
             * Schimbare reala de directie.
             */
            if (angle >=
                MIN_ELBOW_ANGLE_DEG &&
                angle <=
                    MAX_ELBOW_ANGLE_DEG) {
                return {
                    id: `CP:${systemId}:${index}`,
                    systemId,
                    type: "elbow",
                    position,
                    centerlineIds: unique.map((item) => item.centerline.id),
                    widthsMm,
                    anglesDeg,
                    confidence: 0.9,
                };
            }
            return undefined;
        }
        /*
         * =====================================================
         * THREE CENTERLINES
         * =====================================================
         */
        if (unique.length ===
            3) {
            if (anglesDeg.length !==
                3) {
                return undefined;
            }
            const minimumAngle = Math.min(...anglesDeg);
            /*
             * Directii duplicate.
             * Nu este un teu real.
             */
            if (minimumAngle <
                MIN_BRANCH_ANGLE_DEG) {
                return undefined;
            }
            const maximumAngle = Math.max(...anglesDeg);
            /*
             * Exista doua ramuri aproape opuse:
             *
             *       |
             * ------+------
             *
             * candidat de TEU.
             */
            if (maximumAngle >=
                160) {
                return {
                    id: `CP:${systemId}:${index}`,
                    systemId,
                    type: "tee",
                    position,
                    centerlineIds: unique.map((item) => item.centerline.id),
                    widthsMm,
                    anglesDeg,
                    confidence: 0.9,
                };
            }
            /*
             * Trei directii fara traseu principal
             * coliniar:
             *
             * Y / pantalon / ramificatie speciala.
             */
            return {
                id: `CP:${systemId}:${index}`,
                systemId,
                type: "branch",
                position,
                centerlineIds: unique.map((item) => item.centerline.id),
                widthsMm,
                anglesDeg,
                confidence: 0.8,
            };
        }
        /*
         * =====================================================
         * FOUR OR MORE CENTERLINES
         * =====================================================
         */
        const minimumAngle = anglesDeg.length >
            0
            ? Math.min(...anglesDeg)
            : 0;
        /*
         * Axe duplicate / suprapuse.
         */
        if (minimumAngle <
            SAME_DIRECTION_TOLERANCE_DEG) {
            return undefined;
        }
        return {
            id: `CP:${systemId}:${index}`,
            systemId,
            type: "branch",
            position,
            centerlineIds: unique.map((item) => item.centerline.id),
            widthsMm,
            anglesDeg,
            confidence: 0.75,
        };
    }
    uniqueByCenterline(group) {
        const result = new Map();
        for (const item of group) {
            if (!result.has(item.centerline.id)) {
                result.set(item.centerline.id, item);
            }
        }
        return [
            ...result.values(),
        ];
    }
    direction(from, to) {
        let angle = Math.atan2(to.y -
            from.y, to.x -
            from.x) *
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
                const first = directions[i];
                const second = directions[j];
                if (first ===
                    undefined ||
                    second ===
                        undefined) {
                    continue;
                }
                result.push(this.angleBetween(first, second));
            }
        }
        return result.sort((a, b) => a - b);
    }
    angleBetween(first, second) {
        const difference = Math.abs(first -
            second) %
            360;
        return Math.min(difference, 360 -
            difference);
    }
    averagePosition(points) {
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
    distance(first, second) {
        return Math.hypot(first.x -
            second.x, first.y -
            second.y);
    }
}
//# sourceMappingURL=duct-centerline-piece-detector.js.map