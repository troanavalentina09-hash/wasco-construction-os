function normalizeSources(piece) {
    return new Set((piece?.sourceEntityIds ?? []).map((value) => String(value ?? "").trim().toUpperCase()).filter(Boolean));
}

/**
 * A geometry-shape RR is not authoritative when the same CAD primitives are
 * already owned by a topology-first RTE/RTR. In real plans a reduced tee can
 * look locally like a taper; publishing both creates a false duplicate RR.
 *
 * We only suppress when provenance overlap is strong (>=2 shared primitives
 * and >=50% of the topology fitting's source geometry), so a legitimate
 * reducer adjacent to a tee is preserved when it has its own geometry.
 */
export function filterReductionsOverlappingTopology(reductions, topologyPieces) {
    const blockers = (topologyPieces ?? []).filter((piece) => piece?.type === "tee" || piece?.type === "reduced-tee");
    let rejected = 0;
    const accepted = (reductions ?? []).filter((reduction) => {
        const reductionSources = normalizeSources(reduction);
        if (!reductionSources.size) return true;
        const overlapsTopology = blockers.some((topology) => {
            if (reduction?.sourceSystemId && topology?.sourceSystemId && reduction.sourceSystemId !== topology.sourceSystemId) return false;
            const topologySources = normalizeSources(topology);
            if (!topologySources.size) return false;
            let shared = 0;
            for (const source of topologySources) if (reductionSources.has(source)) shared += 1;
            const strongProvenanceOverlap = shared >= 2 && shared / topologySources.size >= 0.5;
            if (!strongProvenanceOverlap) return false;
            const rp = reduction?.position;
            const tp = topology?.position;
            if (rp && tp && Number.isFinite(Number(rp.x)) && Number.isFinite(Number(rp.y)) && Number.isFinite(Number(tp.x)) && Number.isFinite(Number(tp.y))) {
                /*
                 * O reducție poate fi montată imediat înainte/după un teu redus.
                 * Provenance-ul lor se poate intersecta la racord, dar sunt două
                 * piese distincte. Suprimăm RR doar când ancorele geometrice sunt
                 * practic în aceeași piesă (<=120 mm).
                 */
                const anchorDistance = Math.hypot(Number(rp.x) - Number(tp.x), Number(rp.y) - Number(tp.y));
                return anchorDistance <= 120;
            }
            return true;
        });
        if (overlapsTopology) rejected += 1;
        return !overlapsTopology;
    });
    return { accepted, rejected };
}
