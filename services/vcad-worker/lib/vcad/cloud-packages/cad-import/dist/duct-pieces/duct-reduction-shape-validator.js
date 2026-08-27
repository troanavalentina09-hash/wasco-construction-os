/*
 * Confidence rămâne semnal secundar.
 * Nu eliminăm automat doar pe confidence.
 */
const MIN_GEOMETRY_CONFIDENCE = 0;
/*
 * Eliminăm doar tranzițiile aproape colapsate.
 */
const MIN_LENGTH_MM = 20;
const MAX_LENGTH_MM = 4000;
/*
 * Limită absolută de siguranță.
 */
const MAX_AXIS_OFFSET_MM = 1200;
const MAX_PATH_EDGES_PER_SIDE = 6;
/*
 * Un offset mult mai mare decât dimensiunea
 * transversală a formei este foarte probabil
 * o conexiune între două obiecte vecine,
 * nu o reducție.
 *
 * Geometry width NU devine dimensiune nominală.
 * Este folosită strict structural.
 */
const MAX_OFFSET_TO_WIDTH_RATIO = 1.25;
/*
 * Pentru forme foarte scurte, un offset mare
 * este un indicator puternic de false-positive.
 */
const SHORT_SHAPE_LENGTH_MM = 150;
const MAX_SHORT_SHAPE_OFFSET_RATIO = 2.5;
/*
 * Candidate foarte fragmentate pe ambele laturi
 * trebuie să aibă suficientă lungime geometrică.
 */
const COMPLEX_PATH_EDGE_COUNT = 3;
const MIN_COMPLEX_PATH_LENGTH_MM = 120;
export class DuctReductionShapeValidator {
    validate(candidates) {
        const accepted = [];
        const rejected = [];
        let rejectedByConfidence = 0;
        let rejectedByLength = 0;
        let rejectedByOffset = 0;
        let rejectedByPathStructure = 0;
        for (const candidate of candidates) {
            if (candidate.confidence <
                MIN_GEOMETRY_CONFIDENCE) {
                rejectedByConfidence +=
                    1;
                rejected.push(candidate);
                continue;
            }
            if (!Number.isFinite(candidate.geometryLengthMm) ||
                candidate.geometryLengthMm <
                    MIN_LENGTH_MM ||
                candidate.geometryLengthMm >
                    MAX_LENGTH_MM) {
                rejectedByLength +=
                    1;
                rejected.push(candidate);
                continue;
            }
            if (!Number.isFinite(candidate.axisOffsetMm) ||
                candidate.axisOffsetMm <
                    0 ||
                candidate.axisOffsetMm >
                    MAX_AXIS_OFFSET_MM) {
                rejectedByOffset +=
                    1;
                rejected.push(candidate);
                continue;
            }
            const firstPathCount = candidate
                .firstBoundaryPathEntityIds
                .length;
            const secondPathCount = candidate
                .secondBoundaryPathEntityIds
                .length;
            if (firstPathCount === 0 ||
                secondPathCount === 0 ||
                firstPathCount >
                    MAX_PATH_EDGES_PER_SIDE ||
                secondPathCount >
                    MAX_PATH_EDGES_PER_SIDE) {
                rejectedByPathStructure +=
                    1;
                rejected.push(candidate);
                continue;
            }
            const firstGeometryWidth = Math.abs(candidate
                .firstGeometryWidthMm);
            const secondGeometryWidth = Math.abs(candidate
                .secondGeometryWidthMm);
            const referenceGeometryWidth = Math.max(firstGeometryWidth, secondGeometryWidth);
            /*
             * Fără geometrie transversală validă
             * nu putem confirma structural tranziția.
             */
            if (!Number.isFinite(referenceGeometryWidth) ||
                referenceGeometryWidth <=
                    0) {
                rejectedByPathStructure +=
                    1;
                rejected.push(candidate);
                continue;
            }
            /*
             * Filtru structural:
             *
             * L=25, offset=700, width≈400
             * nu arată ca o reducție.
             *
             * Nu comparăm A/B cu C/D.
             */
            if (candidate.axisOffsetMm >
                referenceGeometryWidth *
                    MAX_OFFSET_TO_WIDTH_RATIO) {
                rejectedByOffset +=
                    1;
                rejected.push(candidate);
                continue;
            }
            /*
             * Formele foarte scurte cu offset enorm
             * sunt aproape sigur cross-connections.
             */
            if (candidate.geometryLengthMm <
                SHORT_SHAPE_LENGTH_MM &&
                candidate.axisOffsetMm >
                    candidate.geometryLengthMm *
                        MAX_SHORT_SHAPE_OFFSET_RATIO) {
                rejectedByOffset +=
                    1;
                rejected.push(candidate);
                continue;
            }
            /*
             * 3-6 primitive pe AMBELE laturi într-o
             * formă de câțiva centimetri indică mai
             * degrabă geometrie accidentală decât taper.
             */
            if (firstPathCount >=
                COMPLEX_PATH_EDGE_COUNT &&
                secondPathCount >=
                    COMPLEX_PATH_EDGE_COUNT &&
                candidate.geometryLengthMm <
                    MIN_COMPLEX_PATH_LENGTH_MM) {
                rejectedByPathStructure +=
                    1;
                rejected.push(candidate);
                continue;
            }
            accepted.push(candidate);
        }
        return {
            accepted,
            rejected,
            inputCandidates: candidates.length,
            acceptedCandidates: accepted.length,
            rejectedCandidates: rejected.length,
            rejectedByConfidence,
            rejectedByLength,
            rejectedByOffset,
            rejectedByPathStructure,
        };
    }
}
//# sourceMappingURL=duct-reduction-shape-validator.js.map