import { HVAC_COMPLETE_PRODUCT_FAMILIES, } from "../../../construction-model/dist/index.js";
const DUCTWORK_CATEGORIES = new Set([
    "circular-ductwork",
    "smoke-control-ductwork",
    "flexible-ductwork",
]);
const DOCUMENT_LAYER = /LEGEND|LEGENDA|CARTUS|CARTUȘ|TITLE|NOTE|NOTA|TEXT[-_ ]?GENERAL|SPECIF/i;
const DUCT_CONTEXT_LAYER = /DUCT|TUBUL|VENT|HVAC|SPIRO|CIRC|DESFUM|SMOKE|FUM|NOXE|EXHAUST|INTRODUC|REFUL|ASPIR/i;
const TEXT_CONTEXT_DISTANCE_MM = 1600;
/*
 * Detector generic pentru familiile de tubulatură din catalog care nu pot fi
 * diferențiate sigur numai din topologia rectangulară: SPIRO/circular,
 * piese speciale de desfumare și racorduri flexibile.
 *
 * Un block cu nume/cod de catalog este dovadă puternică. Textul este acceptat
 * numai în context geometric HVAC; textele din legendă/cartuș nu devin piese.
 * Familiile cu unitatea m (canale drepte/flexibile) sunt lăsate motorului de
 * lungimi, ca să nu inventăm 1 m dintr-o simplă etichetă.
 */
export class DuctProductCatalogDetector {
    families = HVAC_COMPLETE_PRODUCT_FAMILIES
        .filter((family) => DUCTWORK_CATEGORIES.has(family.category) &&
        family.detectableFromCad &&
        family.active &&
        (family.quantityUnit === "buc" ||
            family.quantityUnit === "m"))
        .sort((first, second) => second.code.length -
        first.code.length);
    detect(entities) {
        const groups = this.groups(entities);
        const result = [];
        for (const [groupId, group] of groups) {
            const match = this.match(group);
            if (!match) {
                continue;
            }
            const position = this.position(group);
            if (!position) {
                continue;
            }
            if (match.source === "text" &&
                !this.textHasPhysicalContext(group, position, entities)) {
                continue;
            }
            const text = group
                .map((entity) => this.contentText(entity))
                .join(" ");
            const parameters = this.parseParameters(text, match.family);
            const missingRequired = match.family.parameters
                .filter((parameter) => parameter.required &&
                parameter.valueType === "number" &&
                parameters[parameter.key] ===
                    undefined)
                .map((parameter) => parameter.key);
            const quantityResolution = this.quantityFor(match.family, parameters);
            result.push({
                id: `CATALOG-PRODUCT:${groupId}:${match.family.code}`,
                type: "catalog-ductwork-piece",
                code: match.family.code,
                label: match.family.name,
                parameters,
                unit: match.family.quantityUnit === "m"
                    ? "m"
                    : "buc",
                quantity: quantityResolution.quantity,
                sourceEntityIds: group.map((entity) => entity.id),
                confidence: Number(Math.max(0, match.confidence -
                    Math.min(0.18, missingRequired.length *
                        0.04)).toFixed(3)),
                evidence: [
                    match.evidence,
                    `catalog-family:${match.family.id}`,
                    `catalog-category:${match.family.category}`,
                    `source:${match.source}`,
                    ...(missingRequired.length > 0
                        ? [
                            `missing-required:${missingRequired.join(",")}`,
                        ]
                        : []),
                ],
                position,
                detectionMode: "catalog-product",
                reviewRequired: match.source === "text" ||
                    missingRequired.length > 0 ||
                    match.confidence < 0.9 ||
                    !quantityResolution.includeInBom,
                catalogFamilyId: match.family.id,
                catalogCategory: match.family.category,
                catalogKind: match.family.kind,
                includeInBom: quantityResolution.includeInBom,
            });
        }
        return this.deduplicate(result).map((piece, index) => ({
            ...piece,
            id: `DUCT-PRODUCT-${String(index + 1).padStart(5, "0")}`,
        }));
    }
    match(entities) {
        const blockText = entities
            .map((entity) => this.blockText(entity))
            .filter(Boolean)
            .join(" ");
        const annotationText = entities
            .filter((entity) => entity.type === "text" ||
            entity.kind === "annotation")
            .map((entity) => this.contentText(entity))
            .filter(Boolean)
            .join(" ");
        for (const family of this.families) {
            if (blockText &&
                this.containsCode(blockText, family.code)) {
                return {
                    family,
                    source: "block",
                    confidence: 0.98,
                    evidence: `catalog-block-code:${family.code}`,
                };
            }
            if (blockText &&
                this.containsAlias(blockText, family)) {
                return {
                    family,
                    source: "block",
                    confidence: 0.93,
                    evidence: `catalog-block-alias:${family.code}`,
                };
            }
            if (annotationText &&
                this.containsCode(annotationText, family.code)) {
                return {
                    family,
                    source: "text",
                    confidence: 0.86,
                    evidence: `catalog-text-code:${family.code}`,
                };
            }
            if (annotationText &&
                this.containsAlias(annotationText, family)) {
                return {
                    family,
                    source: "text",
                    confidence: 0.78,
                    evidence: `catalog-text-alias:${family.code}`,
                };
            }
        }
        return undefined;
    }
    containsCode(text, code) {
        const normalized = this.normalize(text);
        const normalizedCode = this.normalize(code);
        return new RegExp(`(?:^|[^A-Z0-9])${this.escapeRegex(normalizedCode)}(?:$|[^A-Z0-9])`).test(normalized);
    }
    containsAlias(text, family) {
        const normalized = this.normalize(text);
        const candidates = [
            family.name,
            ...(family.aliases ?? []),
        ];
        return candidates.some((candidate) => {
            const alias = this.normalize(candidate);
            return (alias.length >= 5 &&
                normalized.includes(alias));
        });
    }
    parseParameters(text, family) {
        const result = {};
        const normalized = text
            .replace(/×/g, "x")
            .replace(/,/g, ".");
        for (const parameter of family.parameters) {
            if (parameter.valueType !==
                "number") {
                continue;
            }
            const key = parameter.key;
            const direct = normalized.match(new RegExp(`(?:^|[^A-Z0-9])${this.escapeRegex(key)}\\s*[=:]\\s*(\\d+(?:\\.\\d+)?)`, "i"));
            if (direct?.[1]) {
                result[key] =
                    Number(direct[1]);
            }
        }
        const angleMatch = normalized.match(/(?:UNGHI|ANGLE|α)?\s*(15|30|45|60|90|120|135|180)\s*°/i);
        if (angleMatch?.[1] &&
            family.parameters.some((parameter) => parameter.key === "angle")) {
            result.angle =
                Number(angleMatch[1]);
        }
        const diameters = [...normalized.matchAll(/(?:Ø|DN)\s*(\d{2,5}(?:\.\d+)?)/gi)].map((match) => Number(match[1]));
        const diameterKeys = [
            "diameter",
            "diameter1",
            "diameter2",
            "diameter3",
            "diameter4",
        ].filter((key) => family.parameters.some((parameter) => parameter.key === key));
        for (let index = 0; index < diameterKeys.length; index++) {
            const key = diameterKeys[index];
            const value = diameters[index];
            if (key &&
                value !== undefined &&
                result[key] === undefined) {
                result[key] = value;
            }
        }
        const pairs = [...normalized.matchAll(/(\d{2,5}(?:\.\d+)?)\s*[xX]\s*(\d{2,5}(?:\.\d+)?)/g)].map((match) => [
            Number(match[1]),
            Number(match[2]),
        ]);
        const has = (key) => family.parameters.some((parameter) => parameter.key === key);
        if (pairs[0]) {
            const [first, second] = pairs[0];
            if (has("A1")) {
                result.A1 ??= first;
                result.B1 ??= second;
            }
            else if (has("A")) {
                result.A ??= first;
                result.B ??= second;
            }
            else if (has("width")) {
                result.width ??= first;
                result.height ??= second;
            }
        }
        if (pairs[1]) {
            const [first, second] = pairs[1];
            if (has("A2")) {
                result.A2 ??= first;
                result.B2 ??= second;
            }
            else if (has("C")) {
                result.C ??= first;
                result.D ??= second;
            }
        }
        const parameterAliases = [
            ["length", /(?:^|\s)L\s*[=:]\s*(\d+(?:\.\d+)?)/i],
            ["radius", /(?:^|\s)R\s*[=:]\s*(\d+(?:\.\d+)?)/i],
            ["offsetE", /(?:^|\s)e\s*[=:]\s*(\d+(?:\.\d+)?)/i],
            ["offsetF", /(?:^|\s)f\s*[=:]\s*(\d+(?:\.\d+)?)/i],
            ["radiusRatio", /R\s*\/\s*(?:Ø|D)\s*[=:]?\s*(\d+(?:\.\d+)?)/i],
        ];
        for (const [key, pattern] of parameterAliases) {
            if (!has(key) ||
                result[key] !== undefined) {
                continue;
            }
            const match = normalized.match(pattern);
            if (match?.[1]) {
                result[key] =
                    Number(match[1]);
            }
        }
        return result;
    }
    quantityFor(family, parameters) {
        if (family.quantityUnit === "buc") {
            return {
                quantity: 1,
                includeInBom: true,
            };
        }
        if (family.quantityUnit !== "m") {
            return {
                quantity: 0,
                includeInBom: false,
            };
        }
        const length = parameters.length ??
            parameters.L;
        if (length === undefined ||
            !Number.isFinite(length) ||
            length <= 0) {
            return {
                quantity: 0,
                includeInBom: false,
            };
        }
        const lengthDefinition = family.parameters.find((parameter) => parameter.key === "length" ||
            parameter.key === "L");
        return {
            quantity: lengthDefinition?.unit === "m"
                ? length
                : length / 1000,
            includeInBom: true,
        };
    }
    textHasPhysicalContext(group, position, entities) {
        if (group.some((entity) => DOCUMENT_LAYER.test(entity.layer))) {
            return false;
        }
        if (group.some((entity) => DUCT_CONTEXT_LAYER.test(entity.layer))) {
            return true;
        }
        let best = Infinity;
        for (const entity of entities) {
            if (entity.points.length === 0 ||
                entity.kind === "annotation" ||
                entity.type === "text") {
                continue;
            }
            if (!DUCT_CONTEXT_LAYER.test(entity.layer) &&
                entity.kind !== "network") {
                continue;
            }
            for (const point of entity.points) {
                const distance = Math.hypot(point.x - position.x, point.y - position.y);
                if (distance < best) {
                    best = distance;
                }
            }
            if (best <=
                TEXT_CONTEXT_DISTANCE_MM) {
                return true;
            }
        }
        return false;
    }
    groups(entities) {
        const result = new Map();
        for (const entity of entities) {
            const parentBlockId = this.metadataString(entity, "parentBlockId");
            const key = parentBlockId
                ? `BLOCK:${parentBlockId}`
                : `ENTITY:${entity.id}`;
            const group = result.get(key) ?? [];
            group.push(entity);
            result.set(key, group);
        }
        return result;
    }
    position(entities) {
        const points = entities.flatMap((entity) => entity.points);
        if (points.length === 0) {
            return undefined;
        }
        let x = 0;
        let y = 0;
        let z = 0;
        for (const point of points) {
            x += point.x;
            y += point.y;
            z += point.z ?? 0;
        }
        return {
            x: x / points.length,
            y: y / points.length,
            z: z / points.length,
        };
    }
    blockText(entity) {
        const result = [];
        for (const key of [
            "parentBlockName",
            "blockName",
        ]) {
            const value = this.metadataString(entity, key);
            if (value) {
                result.push(value);
            }
        }
        const blockPath = entity.metadata.blockPath;
        if (Array.isArray(blockPath)) {
            for (const item of blockPath) {
                if (item &&
                    typeof item === "object" &&
                    "name" in item &&
                    typeof item.name === "string") {
                    result.push(item.name);
                }
            }
        }
        return result.join(" ");
    }
    contentText(entity) {
        const result = [
            this.blockText(entity),
        ];
        const visit = (value, depth) => {
            if (depth > 4) {
                return;
            }
            if (typeof value === "string") {
                result.push(value);
                return;
            }
            if (Array.isArray(value)) {
                for (const item of value) {
                    visit(item, depth + 1);
                }
                return;
            }
            if (value &&
                typeof value === "object") {
                for (const [key, item] of Object.entries(value)) {
                    if (/text|content|value|attribute|name/i.test(key)) {
                        visit(item, depth + 1);
                    }
                }
            }
        };
        visit(entity.metadata, 0);
        return result.join(" ");
    }
    metadataString(entity, key) {
        const value = entity.metadata[key];
        return typeof value === "string"
            ? value
            : undefined;
    }
    normalize(value) {
        return value
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toUpperCase()
            .replace(/\s+/g, " ")
            .trim();
    }
    escapeRegex(value) {
        return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
    deduplicate(pieces) {
        const result = [];
        for (const piece of pieces) {
            const duplicate = result.find((existing) => existing.code ===
                piece.code &&
                existing.position &&
                piece.position &&
                Math.hypot(existing.position.x -
                    piece.position.x, existing.position.y -
                    piece.position.y) <= 200);
            if (!duplicate) {
                result.push(piece);
                continue;
            }
            duplicate.sourceEntityIds = [
                ...new Set([
                    ...duplicate.sourceEntityIds,
                    ...piece.sourceEntityIds,
                ]),
            ];
            duplicate.evidence = [
                ...new Set([
                    ...duplicate.evidence,
                    ...piece.evidence,
                    "deduplicated-catalog-product",
                ]),
            ];
            duplicate.confidence =
                Math.max(duplicate.confidence, piece.confidence);
            duplicate.reviewRequired =
                Boolean(duplicate.reviewRequired ||
                    piece.reviewRequired);
        }
        return result;
    }
}
//# sourceMappingURL=duct-product-catalog-detector.js.map