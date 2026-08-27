const DISCIPLINES = [
    "hvac",
    "sanitary",
    "thermal",
    "electrical",
    "partition",
    "fire",
];
const clean = (value) => value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/#U([0-9A-F]{4})/gi, (_full, hex) => {
    const code = Number.parseInt(hex, 16);
    return Number.isFinite(code)
        ? String.fromCharCode(code)
        : " ";
})
    .replace(/[_$\\/.-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
const entityText = (entity) => {
    const blockPath = Array.isArray(entity.metadata.blockPath)
        ? entity.metadata.blockPath
            .map((entry) => {
            if (!entry || typeof entry !== "object")
                return "";
            const record = entry;
            return typeof record.name === "string" ? record.name : "";
        })
            .join(" ")
        : "";
    return clean([
        entity.layer,
        typeof entity.metadata.text === "string" ? entity.metadata.text : "",
        typeof entity.metadata.blockName === "string" ? entity.metadata.blockName : "",
        typeof entity.metadata.parentBlockName === "string" ? entity.metadata.parentBlockName : "",
        typeof entity.metadata.lineType === "string" ? entity.metadata.lineType : "",
        typeof entity.metadata.linetype === "string" ? entity.metadata.linetype : "",
        typeof entity.metadata.lineTypeName === "string" ? entity.metadata.lineTypeName : "",
        blockPath,
    ].join(" "));
};
const add = (scores, discipline, value) => {
    scores[discipline] += value;
};
export class DrawingDisciplineClassifier {
    classify(drawingName, entities) {
        const scores = {
            hvac: 0,
            sanitary: 0,
            thermal: 0,
            electrical: 0,
            partition: 0,
            fire: 0,
        };
        const evidence = [];
        const name = clean(drawingName);
        const strongName = (discipline, pattern, label, weight = 12) => {
            if (!pattern.test(name))
                return;
            add(scores, discipline, weight);
            evidence.push(`filename:${label}`);
        };
        /*
         * Prefixurile IT/IS/IC/IV/IE sunt convenții foarte răspândite în
         * corpusul real V-CAD, dar sunt tratate ca indicii, nu ca adevăr.
         */
        strongName("thermal", /(?:^|\s)IT\s*0?\d+\b|INST\s+TERMICE|TERMICE\s+RAD/, "thermal");
        strongName("sanitary", /(?:^|\s)IS\s*0?\d+\b|SANITARE/, "sanitary-water");
        strongName("sanitary", /(?:^|\s)IC\s*0?\d+\b|CANALIZARE/, "sanitary-drainage");
        strongName("hvac", /(?:^|\s)IV\s*0?\d+\b|VENTILAT|HVAC|DESFUM/, "hvac");
        strongName("electrical", /(?:^|\s)IE\s*0?\d+\b|\bEL\b|ILUMINAT|PRIZE|ECHIPOT|PATURI\s+CABL|IDSAI|IDAMC|CCTV|SECURITATE/, "electrical");
        strongName("fire", /STINGERE|SPRINK|\bSPK\b|HIDRANT|\bHI\b|(?:^|\s)ISI(?:\s|$|\d)/, "fire-suppression", 16);
        strongName("partition", /COMPARTIMENT|RIGIPS|GIPSCARTON|DRYWALL/, "partition", 10);
        let sanitaryWater = /(?:^|\s)IS\s*0?\d+\b|SANITARE/.test(name) ? 6 : 0;
        let sanitaryDrainage = /(?:^|\s)IC\s*0?\d+\b|CANALIZARE/.test(name) ? 6 : 0;
        let fireSprinkler = /SPRINK|\bSPK\b/.test(name) ? 8 : 0;
        let fireHydrant = /HIDRANT|(?:^|\s)HI(?:\s|$)/.test(name) ? 8 : 0;
        const fireSprinklerOrientation = {
            upright: /UPRIGHT|CAP\s+SUS|SPRINKLER\s+SUS/.test(name) ? 10 : 0,
            pendent: /PENDENT|PENDANT|CAP\s+JOS|SPRINKLER\s+JOS/.test(name) ? 10 : 0,
            sidewall: /SIDEWALL|SIDE\s+WALL|LATERAL/.test(name) ? 10 : 0,
        };
        const electricalSubtype = {
            lighting: /ILUMINAT/.test(name) ? 6 : 0,
            power: /PRIZE|FORTA|FOR\b/.test(name) ? 6 : 0,
            earthing: /ECHIPOT|IMPAMANT|PAMANT|IPT/.test(name) ? 6 : 0,
            "cable-management": /PATURI\s+CABL|CABLE\s+TRAY|CABLOFIL/.test(name) ? 6 : 0,
            "fire-alarm": /IDSAI|DETECTIE\s+INCENDIU|ALARMA\s+INCENDIU|SCHEMA\s+INCENDIU/.test(name) ? 8 : 0,
            security: /CCTV|SECURITATE|VIDEOINTERFON|VOCE\s+DATE|\bVD\b/.test(name) ? 6 : 0,
            mixed: 0,
        };
        const textEntities = entities.filter((entity) => entity.type === "text");
        const sample = entities.slice(0, 200000);
        for (const entity of textEntities) {
            const value = entityText(entity);
            if (!value)
                continue;
            const titleBoost = /\bPLAN\b|INSTALAT|SCHEMA|LEGENDA/.test(value) ? 1 : 0.45;
            const weight = 8 * titleBoost;
            if (/INSTALATII\s+TERMICE|INCALZIRE\s+PRIN\s+PARDOSEALA|AGENT\s+TERMIC/.test(value)) {
                add(scores, "thermal", weight);
            }
            if (/INSTALATII\s+SANITARE|ALIMENTARE\s+CU\s+APA|APA\s+RECE|APA\s+CALDA/.test(value)) {
                add(scores, "sanitary", weight);
                sanitaryWater += weight;
            }
            if (/INSTALATII\s+(?:DE\s+)?CANALIZARE|CANALIZARE\s+MENAJERA|APE\s+UZATE/.test(value)) {
                add(scores, "sanitary", weight);
                sanitaryDrainage += weight;
            }
            if (/VENTILATIE|CLIMATIZARE|DESFUMARE|TRATARE\s+AER|TUBULATURA\s+AER/.test(value)) {
                add(scores, "hvac", weight);
            }
            if (/INSTALATII\s+ELECTRICE|ILUMINAT|PRIZE\s+SI\s+FORTA|TABLOU\s+ELECTRIC/.test(value)) {
                add(scores, "electrical", weight);
            }
            if (/IDSAI|DETECTIE\s+SI\s+ALARMARE\s+INCENDIU|ALARMARE\s+INCENDIU/.test(value)) {
                add(scores, "electrical", weight + 3);
                electricalSubtype["fire-alarm"] += weight + 3;
                /* IDSAI nu este stingere. */
                scores.fire = Math.max(0, scores.fire - 2);
            }
            if (/STINGERE\s+INCENDIU|INSTALATII\s+DE\s+STINGERE|SPRINKLER|HIDRANT/.test(value)) {
                add(scores, "fire", weight + 4);
                if (/SPRINKLER|(?:^|[^A-Z0-9])SPK(?:[A-Z0-9@]{0,2})?(?:$|[^A-Z0-9])/.test(value))
                    fireSprinkler += weight;
                if (/HIDRANT/.test(value))
                    fireHydrant += weight;
                if (/UPRIGHT|CAP\s+SUS|SPRINKLER\s+SUS/.test(value)) {
                    fireSprinklerOrientation.upright += weight;
                }
                if (/PENDENT|PENDANT|CAP\s+JOS|SPRINKLER\s+JOS/.test(value)) {
                    fireSprinklerOrientation.pendent += weight;
                }
                if (/SIDEWALL|SIDE\s+WALL|LATERAL/.test(value)) {
                    fireSprinklerOrientation.sidewall += weight;
                }
            }
            if (/COMPARTIMENTARI|GIPSCARTON|RIGIPS|\bW11[12356]\b/.test(value)) {
                add(scores, "partition", weight);
            }
        }
        /*
         * Layerele și blocurile completează titlul. Ponderea este intenționat
         * mică: un XREF arhitectural nu trebuie să schimbe disciplina planșei.
         */
        const uniqueLayerHits = new Map();
        for (const entity of sample) {
            const value = entityText(entity);
            const layer = clean(entity.layer);
            if (!value && !layer)
                continue;
            const register = (discipline, pattern) => {
                if (!pattern.test(`${layer} ${value}`))
                    return;
                const key = `${discipline}:${layer}`;
                if (uniqueLayerHits.has(key))
                    return;
                uniqueLayerHits.set(key, discipline);
                add(scores, discipline, 0.55);
            };
            register("thermal", /TERM|INCALZ|PARDO|UFH|PE\s*XA|RADIAT|AGENT\s+TERMIC/);
            register("sanitary", /SANIT|CANAL|PLUV|MENAJ|APA\s+(?:RECE|CALD)|WATER|SEWER|DRAIN/);
            register("hvac", /HVAC|VENT|DUCT|DESFUM|EXHAUST|SUPPLY\s+AIR|FRESH\s+AIR/);
            register("electrical", /ELECTR|ILUM|PRIZ|CABL|CABLE|IDSAI|CCTV|ECHIPOT|IMPAMANT/);
            register("partition", /RIGIPS|GIPSCARTON|DRYWALL|PARTITION|\bW11[12356]\b/);
            register("fire", /SPRINK|(?:^|[^A-Z0-9])SPK(?:[A-Z0-9@]{0,2})?(?:$|[^A-Z0-9])|HIDRANT|HIDR|STINGERE|FIRE\s+PROTECTION|(?:^|\s)ISI(?:\s|$)/);
        }
        const ranked = DISCIPLINES
            .map((discipline) => ({ discipline, score: scores[discipline] }))
            .sort((a, b) => b.score - a.score);
        const best = ranked[0] ?? { discipline: "hvac", score: 0 };
        const second = ranked[1]?.score ?? 0;
        const margin = best.score - second;
        const confidence = best.score <= 0
            ? 0.35
            : Math.max(0.4, Math.min(0.99, 0.52 + margin / Math.max(10, best.score + second)));
        evidence.push(`score:${best.discipline}=${best.score.toFixed(2)}`);
        if (second > 0)
            evidence.push(`margin:${margin.toFixed(2)}`);
        const result = {
            primary: best.discipline,
            confidence: Number(confidence.toFixed(2)),
            scores,
            evidence,
        };
        if (best.discipline === "sanitary") {
            result.sanitaryMode =
                sanitaryWater > sanitaryDrainage * 1.25
                    ? "water"
                    : sanitaryDrainage > sanitaryWater * 1.25
                        ? "drainage"
                        : "mixed";
            evidence.push(`sanitary-mode:${result.sanitaryMode}`);
        }
        if (best.discipline === "fire") {
            result.fireMode =
                fireSprinkler > fireHydrant * 1.25
                    ? "sprinkler"
                    : fireHydrant > fireSprinkler * 1.25
                        ? "hydrant"
                        : "mixed";
            evidence.push(`fire-mode:${result.fireMode}`);
            const rankedOrientation = Object.entries(fireSprinklerOrientation)
                .sort((first, second) => second[1] - first[1]);
            const firstOrientation = rankedOrientation[0];
            const secondOrientation = rankedOrientation[1];
            if (firstOrientation && firstOrientation[1] > 0) {
                result.fireSprinklerOrientation =
                    !secondOrientation || firstOrientation[1] > secondOrientation[1] * 1.25
                        ? firstOrientation[0]
                        : "mixed";
                evidence.push(`fire-sprinkler-orientation:${result.fireSprinklerOrientation}`);
            }
        }
        if (best.discipline === "electrical") {
            const subtypes = Object.entries(electricalSubtype)
                .filter(([key]) => key !== "mixed")
                .sort((a, b) => b[1] - a[1]);
            const first = subtypes[0];
            const next = subtypes[1];
            result.electricalMode = first && first[1] > 0 && (!next || first[1] > next[1] * 1.25)
                ? first[0]
                : "mixed";
            evidence.push(`electrical-mode:${result.electricalMode}`);
        }
        return result;
    }
}
//# sourceMappingURL=drawing-discipline-classifier.js.map