export class DuctBoundaryReductionDetector {
    detect(centerlines, _assignments = [], _resolvedRuns = [], _entities = []) {
        return {
            pieces: [],
            centerlinePairsChecked: (centerlines.length *
                (centerlines.length - 1)) / 2,
            nearbyParallelPairs: 0,
            dimensionResolvedPairs: 0,
            boundaryResolvedPairs: 0,
            connectorMatchedPairs: 0,
            rejectedSameSection: 0,
            rejectedByDimensions: 0,
            rejectedByBoundary: 0,
            rejectedByConnector: 0,
            rejectedByLength: 0,
            acceptedPieces: 0,
        };
    }
}
//# sourceMappingURL=duct-boundary-reduction-detector.js.map