const STANDARD_LONG_MM = 1250;
const STANDARD_SHORT_MM = 625;
/*
 * Nu permitem bucăți de canal drept mai mici de 200 mm.
 */
const MIN_INSTALLED_PIECE_MM = 200;
const MIN_DIRECT_CONFIDENCE = 0.6;
const MIN_INFERRED_CONFIDENCE = 0.7;
const MAX_GEOMETRY_DIFFERENCE_MM = 125;
export class DuctStraightPieceBuilder {
    build(runs) {
        const pieces = [];
        let acceptedRuns = 0;
        let rejectedRuns = 0;
        let acceptedDirectRuns = 0;
        let acceptedInferredRuns = 0;
        let rejectedDirectRuns = 0;
        let rejectedInferredRuns = 0;
        let totalRunLengthMm = 0;
        let totalStockLengthMm = 0;
        let cutRequiredPieces = 0;
        let pieceIndex = 1;
        for (const run of runs) {
            const geometryDifference = Math.abs(run.geometryWidthMm -
                run.widthMm);
            const isInferred = run.dimensionSource ===
                "neighbor-run" ||
                run.dimensionSource ===
                    "nearby-annotation";
            const minimumConfidence = isInferred
                ? MIN_INFERRED_CONFIDENCE
                : MIN_DIRECT_CONFIDENCE;
            const accepted = run.confidence >=
                minimumConfidence &&
                geometryDifference <=
                    MAX_GEOMETRY_DIFFERENCE_MM;
            if (!accepted) {
                rejectedRuns += 1;
                if (isInferred) {
                    rejectedInferredRuns += 1;
                }
                else {
                    rejectedDirectRuns += 1;
                }
                continue;
            }
            const allocation = this.allocateStock(run.lengthMm);
            /*
             * Dacă întregul tronson are sub 200 mm,
             * nu îl considerăm canal drept.
             *
             * Va trebui tratat ulterior ca ajustaj /
             * absorbție în piesa specială vecină.
             */
            if (allocation.length === 0) {
                rejectedRuns += 1;
                if (isInferred) {
                    rejectedInferredRuns += 1;
                }
                else {
                    rejectedDirectRuns += 1;
                }
                continue;
            }
            acceptedRuns += 1;
            if (isInferred) {
                acceptedInferredRuns += 1;
            }
            else {
                acceptedDirectRuns += 1;
            }
            totalRunLengthMm +=
                allocation.reduce((sum, piece) => sum +
                    piece.installedLengthMm, 0);
            for (const allocationPiece of allocation) {
                const requiresCut = allocationPiece
                    .installedLengthMm !==
                    allocationPiece
                        .stockLengthMm;
                pieces.push(this.createPiece(pieceIndex++, run, allocationPiece));
                totalStockLengthMm +=
                    allocationPiece
                        .stockLengthMm;
                if (requiresCut) {
                    cutRequiredPieces += 1;
                }
            }
        }
        return {
            pieces,
            /*
             * Temporar rămâne aici pentru compatibilitate.
             * În viewer îl vom redenumi/elimina.
             */
            freeFlangePieces: cutRequiredPieces,
            acceptedRuns,
            rejectedRuns,
            acceptedDirectRuns,
            acceptedInferredRuns,
            rejectedDirectRuns,
            rejectedInferredRuns,
            totalRunLengthMm,
            totalStockLengthMm,
            wasteMm: totalStockLengthMm -
                totalRunLengthMm,
        };
    }
    allocateStock(lengthMm) {
        const installedLengthMm = Math.max(0, Math.round(lengthMm));
        /*
         * Canal drept sub 200 mm:
         * nu îl generăm.
         */
        if (installedLengthMm <
            MIN_INSTALLED_PIECE_MM) {
            return [];
        }
        const result = [];
        /*
         * Mai întâi extragem toate bucățile
         * complete de 1250.
         */
        const fullLongPieces = Math.floor(installedLengthMm /
            STANDARD_LONG_MM);
        const remainder = installedLengthMm -
            fullLongPieces *
                STANDARD_LONG_MM;
        for (let index = 0; index < fullLongPieces; index++) {
            result.push({
                installedLengthMm: STANDARD_LONG_MM,
                stockLengthMm: STANDARD_LONG_MM,
            });
        }
        /*
         * Exact multiplu de 1250.
         */
        if (remainder === 0) {
            return result;
        }
        /*
         * Rest exact 625.
         */
        if (remainder ===
            STANDARD_SHORT_MM) {
            result.push({
                installedLengthMm: STANDARD_SHORT_MM,
                stockLengthMm: STANDARD_SHORT_MM,
            });
            return result;
        }
        /*
         * Rest între 200 și 624.
         *
         * În BOM:
         *   1 × canal L625
         *
         * În lista separată:
         *   debitat la lungimea reală.
         */
        if (remainder >=
            MIN_INSTALLED_PIECE_MM &&
            remainder <
                STANDARD_SHORT_MM) {
            result.push({
                installedLengthMm: remainder,
                stockLengthMm: STANDARD_SHORT_MM,
            });
            return result;
        }
        /*
         * Rest între 626 și 1249.
         *
         * În BOM:
         *   1 × canal L1250
         *
         * În lista separată:
         *   debitat la lungimea reală.
         */
        if (remainder >
            STANDARD_SHORT_MM) {
            result.push({
                installedLengthMm: remainder,
                stockLengthMm: STANDARD_LONG_MM,
            });
            return result;
        }
        /*
         * Dacă ajungem aici:
         *
         * remainder = 1...199 mm.
         *
         * NU permitem:
         *
         * 1250 + 50
         *
         * deoarece rezultă o bucată
         * de canal mai mică de 200 mm.
         *
         * Redistribuim lungimea.
         *
         * Exemplu:
         *
         * tronson = 1300 mm
         *
         * GREȘIT:
         *   1250 + 50
         *
         * CORECT:
         *   1100 + 200
         *
         * Pentru aprovizionare:
         *   1 × L1250
         *   1 × L625
         *
         * Pentru debitare:
         *   1250 -> 1100
         *   625  -> 200
         */
        const previous = result.pop();
        if (!previous) {
            return [];
        }
        const adjustedPreviousLength = previous.installedLengthMm +
            remainder -
            MIN_INSTALLED_PIECE_MM;
        if (adjustedPreviousLength <
            MIN_INSTALLED_PIECE_MM ||
            adjustedPreviousLength >
                STANDARD_LONG_MM) {
            return [];
        }
        result.push({
            installedLengthMm: adjustedPreviousLength,
            stockLengthMm: STANDARD_LONG_MM,
        });
        result.push({
            installedLengthMm: MIN_INSTALLED_PIECE_MM,
            stockLengthMm: STANDARD_SHORT_MM,
        });
        return result;
    }
    createPiece(index, run, allocation) {
        const requiresCut = allocation
            .installedLengthMm !==
            allocation
                .stockLengthMm;
        return {
            id: `DUCT-RD-${String(index).padStart(5, "0")}`,
            type: "straight-duct",
            /*
             * NU mai există RD-FL
             * ca articol separat în BOM.
             */
            code: requiresCut
                ? "RD-FL"
                : "RD",
            label: requiresCut
                ? allocation
                    .stockLengthMm ===
                    STANDARD_LONG_MM
                    ? "Canal drept rectangular L-1250 cu flanșă liberă"
                    : "Canal drept rectangular L-625 cu flanșă liberă"
                : allocation
                    .stockLengthMm ===
                    STANDARD_LONG_MM
                    ? "Canal drept rectangular standard L-1250"
                    : "Canal drept rectangular standard L-625",
            /*
             * FOARTE IMPORTANT:
             *
             * În parameters.L punem numai lungimea
             * standard de aprovizionare.
             *
             * Astfel BOM-ul poate avea numai:
             *
             * L = 1250
             * L = 625
             */
            parameters: {
                A: run.widthMm,
                B: run.heightMm,
                L: allocation
                    .stockLengthMm,
            },
            unit: "buc",
            quantity: 1,
            sourceEntityIds: [
                ...run.centerlineIds,
            ],
            sourceSystemId: run.systemId,
            confidence: run.confidence,
            /*
             * Lungimea efectiv necesară rămâne aici.
             *
             * În pasul următor o vom folosi pentru
             * tabelul separat "Debitări / ajustaje".
             */
            evidence: [
                `straight-run:${run.id}`,
                ...("annotationId" in run &&
                    run.annotationId
                    ? [
                        `annotation:${run.annotationId}`,
                    ]
                    : []),
                ...("sourceRunId" in run &&
                    run.sourceRunId
                    ? [
                        `source-run:${run.sourceRunId}`,
                    ]
                    : []),
                `dimension-source:${run.dimensionSource}`,
                `run-length:${Math.round(run.lengthMm)}mm`,
                `installed-piece-length:${allocation.installedLengthMm}mm`,
                `stock-piece-length:${allocation.stockLengthMm}mm`,
                ...(requiresCut
                    ? [
                        "cut-required:true",
                        `cut-to:${allocation.installedLengthMm}mm`,
                        "connection:FL",
                        "flange:free",
                    ]
                    : [
                        "cut-required:false",
                    ]),
                `geometry-width:${Math.round(run.geometryWidthMm)}mm`,
                `geometry-diff:${Math.round(Math.abs(run.geometryWidthMm -
                    run.widthMm))}mm`,
            ],
        };
    }
}
//# sourceMappingURL=duct-straight-piece-builder.js.map