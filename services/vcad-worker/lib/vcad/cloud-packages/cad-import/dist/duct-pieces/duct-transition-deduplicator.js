const MAX_LENGTH_DIFFERENCE_MM = 50;
const POSITION_BUCKET_MM = 200;
export class DuctTransitionDeduplicator {
    deduplicate(pieces) {
        const groups = new Map();
        for (const piece of pieces) {
            const key = this.buildKey(piece);
            const group = groups.get(key);
            if (group) {
                group.push(piece);
            }
            else {
                groups.set(key, [piece]);
            }
        }
        const result = [];
        for (const group of groups.values()) {
            const clusters = [];
            for (const piece of group) {
                const length = piece.parameters.L ??
                    0;
                const existing = clusters.find((cluster) => {
                    const reference = cluster[0];
                    if (!reference) {
                        return false;
                    }
                    const referenceLength = reference.parameters.L ??
                        0;
                    return (Math.abs(length -
                        referenceLength) <=
                        MAX_LENGTH_DIFFERENCE_MM);
                });
                if (existing) {
                    existing.push(piece);
                }
                else {
                    clusters.push([piece]);
                }
            }
            for (const cluster of clusters) {
                const best = [...cluster].sort((first, second) => second.confidence -
                    first.confidence)[0];
                if (!best) {
                    continue;
                }
                result.push({
                    ...best,
                    sourceEntityIds: [
                        ...new Set(cluster.flatMap((piece) => piece.sourceEntityIds)),
                    ],
                    evidence: [
                        ...best.evidence,
                        `deduplicated-candidates:${cluster.length}`,
                    ],
                });
            }
        }
        return result.map((piece, index) => ({
            ...piece,
            id: `DUCT-RR-${String(index + 1).padStart(5, "0")}`,
        }));
    }
    buildKey(piece) {
        const first = `${piece.parameters.A ?? 0}x${piece.parameters.B ?? 0}`;
        const second = `${piece.parameters.C ?? 0}x${piece.parameters.D ?? 0}`;
        /*
         * Important:
         *
         * 600x300 -> 300x600
         * și
         * 300x600 -> 600x300
         *
         * reprezintă aceeași piesă fizică
         * dacă sunt în aceeași poziție.
         */
        const sections = [
            first,
            second,
        ].sort();
        const position = this.extractPosition(piece);
        return [
            piece.sourceSystemId ??
                "NO-SYSTEM",
            sections[0],
            sections[1],
            position.x,
            position.y,
        ].join("::");
    }
    extractPosition(piece) {
        const positionEvidence = piece.evidence.find((item) => item.startsWith("transition-position:"));
        if (!positionEvidence) {
            /*
             * Detectorul actual nu exportă încă
             * poziția. Până o adăugăm, folosim
             * gruparea dimensională + L.
             */
            return {
                x: 0,
                y: 0,
            };
        }
        const match = positionEvidence.match(/transition-position:([-\d.]+),([-\d.]+)/);
        if (!match) {
            return {
                x: 0,
                y: 0,
            };
        }
        return {
            x: Math.round(Number(match[1]) /
                POSITION_BUCKET_MM),
            y: Math.round(Number(match[2]) /
                POSITION_BUCKET_MM),
        };
    }
}
//# sourceMappingURL=duct-transition-deduplicator.js.map