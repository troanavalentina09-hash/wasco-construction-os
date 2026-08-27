const STRAIGHT_TOLERANCE_DEGREES = 10;
const ELBOW_MIN_ANGLE = 15;
const ELBOW_MAX_ANGLE = 165;
export class DuctBasicPieceDetector {
    detect(systems, entities) {
        const entityById = new Map(entities.map((entity) => [
            entity.id,
            entity,
        ]));
        const result = [];
        for (const system of systems) {
            for (const node of system.nodes) {
                const directions = this.getDirections(node.position, node.entityIds, entityById);
                if (directions.length ===
                    0) {
                    continue;
                }
                const classification = this.classify(directions);
                result.push({
                    id: `DJ:${system.id}:${node.id}`,
                    systemId: system.id,
                    nodeId: node.id,
                    position: node.position,
                    type: classification.type,
                    entityIds: [
                        ...new Set(node.entityIds),
                    ],
                    directions,
                    angles: classification.angles,
                    confidence: classification.confidence,
                });
            }
        }
        return result;
    }
    classify(directions) {
        if (directions.length ===
            1) {
            return {
                type: "endpoint",
                angles: [],
                confidence: 1,
            };
        }
        if (directions.length ===
            2) {
            const angle = this.angleBetween(directions[0], directions[1]);
            const straightDeviation = Math.abs(180 -
                angle);
            if (straightDeviation <=
                STRAIGHT_TOLERANCE_DEGREES) {
                return {
                    type: "straight",
                    angles: [angle],
                    confidence: Math.max(0, 1 -
                        straightDeviation /
                            STRAIGHT_TOLERANCE_DEGREES),
                };
            }
            if (angle >=
                ELBOW_MIN_ANGLE &&
                angle <=
                    ELBOW_MAX_ANGLE) {
                return {
                    type: "elbow",
                    angles: [angle],
                    confidence: 0.9,
                };
            }
            return {
                type: "unknown",
                angles: [angle],
                confidence: 0.4,
            };
        }
        if (directions.length ===
            3) {
            return {
                type: "tee",
                angles: this.allAngles(directions),
                confidence: 0.9,
            };
        }
        return {
            type: "multi-branch",
            angles: this.allAngles(directions),
            confidence: 0.8,
        };
    }
    getDirections(node, entityIds, entityById) {
        const result = [];
        for (const entityId of new Set(entityIds)) {
            const entity = entityById.get(entityId);
            if (!entity ||
                entity.points.length <
                    2) {
                continue;
            }
            const direction = this.directionAwayFromNode(node, entity.points);
            if (direction ===
                undefined) {
                continue;
            }
            if (!result.some((existing) => this.angleDifference(existing, direction) <
                2)) {
                result.push(direction);
            }
        }
        return result.sort((a, b) => a - b);
    }
    directionAwayFromNode(node, points) {
        let closestIndex = -1;
        let closestDistance = Number.POSITIVE_INFINITY;
        for (let index = 0; index <
            points.length; index++) {
            const point = points[index];
            if (!point) {
                continue;
            }
            const distance = Math.hypot(point.x -
                node.x, point.y -
                node.y);
            if (distance <
                closestDistance) {
                closestDistance =
                    distance;
                closestIndex =
                    index;
            }
        }
        if (closestIndex <
            0) {
            return undefined;
        }
        const candidates = [];
        if (closestIndex >
            0) {
            const point = points[closestIndex - 1];
            if (point) {
                candidates.push(point);
            }
        }
        if (closestIndex <
            points.length -
                1) {
            const point = points[closestIndex + 1];
            if (point) {
                candidates.push(point);
            }
        }
        if (candidates.length ===
            0) {
            return undefined;
        }
        const target = candidates.sort((a, b) => Math.hypot(b.x - node.x, b.y - node.y) -
            Math.hypot(a.x - node.x, a.y - node.y))[0];
        if (!target) {
            return undefined;
        }
        const dx = target.x -
            node.x;
        const dy = target.y -
            node.y;
        if (Math.hypot(dx, dy) <
            0.001) {
            return undefined;
        }
        let angle = Math.atan2(dy, dx) *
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
                result.push(this.angleBetween(directions[i], directions[j]));
            }
        }
        return result.sort((a, b) => a - b);
    }
    angleBetween(first, second) {
        const difference = this.angleDifference(first, second);
        return Math.min(difference, 360 -
            difference);
    }
    angleDifference(first, second) {
        const difference = Math.abs(first -
            second) %
            360;
        return Math.min(difference, 360 -
            difference);
    }
}
//# sourceMappingURL=duct-basic-piece-detector.js.map