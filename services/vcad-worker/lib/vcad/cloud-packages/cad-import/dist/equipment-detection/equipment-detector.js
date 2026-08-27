import { FanComponentAssemblyBuilder, } from "../component-extraction/fan-component-assembly-builder.js";
import { EquipmentAnnotationExtractor, } from "./equipment-annotation-extractor.js";
import { PlanDocumentExtractor, } from "../plan-document/plan-document-extractor.js";
import { EquipmentTextParser, } from "./equipment-text-parser.js";
const DEFAULT_CONFIG = {
    maxComponentAssociationDistanceMm: 5000,
    maxTextClusterDistanceMm: 1500,
    minimumAssociationScore: 0.42,
    minimumTextOnlyConfidence: 0.7,
};
export class EquipmentDetector {
    annotationExtractor;
    fanAssemblyBuilder;
    textParser;
    planDocumentExtractor;
    config;
    constructor(config = {}, annotationExtractor = new EquipmentAnnotationExtractor(), fanAssemblyBuilder = new FanComponentAssemblyBuilder(), textParser = new EquipmentTextParser(), planDocumentExtractor = new PlanDocumentExtractor()) {
        this.annotationExtractor = annotationExtractor;
        this.fanAssemblyBuilder = fanAssemblyBuilder;
        this.textParser = textParser;
        this.planDocumentExtractor = planDocumentExtractor;
        this.config = {
            ...DEFAULT_CONFIG,
            ...config,
        };
    }
    detect(entities, components, context = {}) {
        const planDocument = this.planDocumentExtractor.extract(entities, context);
        const annotations = this.annotationExtractor.extract(entities);
        const documentSourceEntityIds = new Set([
            ...planDocument
                .legendSourceEntityIds,
            ...planDocument
                .titleBlockSourceEntityIds,
        ]);
        const componentAnnotations = annotations.filter((annotation) => !documentSourceEntityIds.has(annotation.sourceEntityId));
        const assembledComponents = this.fanAssemblyBuilder.build(components);
        const candidates = this.buildComponentCandidates(assembledComponents);
        const assignments = this.assignAnnotations(componentAnnotations, candidates);
        const assignedAnnotationIds = new Set(assignments.map((assignment) => assignment.annotation.id));
        const equipment = this.buildComponentEquipment(candidates, assignments);
        const unassigned = annotations.filter((annotation) => !assignedAnnotationIds.has(annotation.id) &&
            !documentSourceEntityIds.has(annotation.sourceEntityId));
        const textOnly = this.buildTextOnlyEquipment(unassigned);
        const placedEquipment = [
            ...equipment,
            ...textOnly.filter((item) => item.sourceKind ===
                "placement-text"),
        ];
        const equipmentSpecifications = textOnly.filter((item) => item.sourceKind ===
            "specification-text");
        const linked = this.attachSpecifications(placedEquipment, equipmentSpecifications);
        const legendLinkedEquipment = this.attachLegendSpecifications(linked.equipment, planDocument.legendEntries);
        const consumedTextOnlyIds = new Set(textOnly.flatMap((item) => item.annotationIds));
        return {
            equipment: legendLinkedEquipment,
            specifications: linked.specifications,
            annotations,
            unassignedAnnotations: unassigned.filter((annotation) => !consumedTextOnlyIds.has(annotation.id)),
            planDocument,
        };
    }
    buildComponentCandidates(components) {
        const result = [];
        for (const component of components) {
            const context = this.componentContext(component);
            const parsedContext = this.textParser.parse(context);
            const fallbackType = this.componentTypeToEquipmentType(component.type);
            const type = parsedContext.equipmentType !==
                "unknown"
                ? parsedContext.equipmentType
                : fallbackType;
            if (type === "unknown") {
                continue;
            }
            result.push({
                component,
                type,
                context,
            });
        }
        return result;
    }
    assignAnnotations(annotations, candidates) {
        const assignments = [];
        for (const annotation of annotations) {
            if (!this.isEligibleComponentAnnotation(annotation)) {
                continue;
            }
            let best;
            for (const candidate of candidates) {
                const distance = this.distanceToBounds(annotation.position, candidate.component);
                if (distance.distanceMm >
                    this.config
                        .maxComponentAssociationDistanceMm) {
                    continue;
                }
                const sameLayer = candidate.component.entities.some((entity) => entity.layer ===
                    annotation.layer);
                const score = this.associationScore(annotation, candidate, distance.distanceMm, distance.insideBounds, sameLayer);
                if (score <
                    this.config
                        .minimumAssociationScore) {
                    continue;
                }
                if (!best ||
                    score > best.score ||
                    (score === best.score &&
                        distance.distanceMm <
                            best.distanceMm)) {
                    best = {
                        annotation,
                        candidate,
                        score,
                        distanceMm: distance.distanceMm,
                        insideBounds: distance.insideBounds,
                        sameLayer,
                    };
                }
            }
            if (best) {
                assignments.push(best);
            }
        }
        return assignments;
    }
    buildComponentEquipment(candidates, assignments) {
        return candidates.map((candidate, index) => {
            const owned = assignments
                .filter((assignment) => assignment.candidate
                .component.id ===
                candidate.component.id)
                .sort((first, second) => second.score -
                first.score);
            const type = this.resolveType(candidate.type, owned.map((item) => item.annotation));
            const technicalData = this.mergeTechnicalData(owned.map((item) => item.annotation
                .technicalData));
            const evidence = [
                {
                    kind: "component-type",
                    sourceId: candidate.component.id,
                    description: `Componentă CAD clasificată ${candidate.component.type}.`,
                    score: 0.55,
                },
            ];
            for (const assignment of owned) {
                evidence.push({
                    kind: "text",
                    sourceId: assignment.annotation.id,
                    description: assignment.annotation.rawText,
                    score: assignment.annotation
                        .confidence,
                });
                evidence.push({
                    kind: assignment.insideBounds
                        ? "inside-bounds"
                        : "proximity",
                    sourceId: assignment.annotation.id,
                    description: assignment.insideBounds
                        ? "Text aflat în limitele geometrice ale echipamentului."
                        : `Text la ${Math.round(assignment.distanceMm)} mm de echipament.`,
                    score: assignment.score,
                });
            }
            const textConfidence = owned.length > 0
                ? owned.reduce((sum, item) => sum +
                    item.score, 0) / owned.length
                : 0;
            const confidence = Math.min(0.99, 0.55 +
                textConfidence *
                    0.45);
            return {
                id: `EQ-CMP-${String(index + 1).padStart(4, "0")}`,
                type,
                sourceKind: "component",
                familyId: this.familyId(type),
                sourceComponentId: candidate.component.id,
                sourceEntityIds: candidate.component.entities.map((entity) => entity.id),
                annotationIds: owned.map((item) => item.annotation.id),
                position: candidate.component.geometry
                    .center,
                layer: candidate.component.entities[0]
                    ?.layer,
                technicalData,
                rawTexts: owned.map((item) => item.annotation.rawText),
                displayLabel: this.displayLabel(type, technicalData),
                confidence: Number(confidence.toFixed(3)),
                evidence,
            };
        });
    }
    buildTextOnlyEquipment(annotations) {
        const anchors = annotations.filter((annotation) => annotation.equipmentType !==
            "unknown" &&
            annotation.confidence >=
                this.config
                    .minimumTextOnlyConfidence &&
            !this.isReferenceOnlyEquipmentText(annotation));
        const parameterOnly = annotations.filter((annotation) => annotation.equipmentType ===
            "unknown" &&
            !this.isDuctPerformanceAnnotation(annotation));
        const ownedByAnchor = new Map();
        for (const anchor of anchors) {
            ownedByAnchor.set(anchor.id, [anchor]);
        }
        for (const annotation of parameterOnly) {
            let nearest;
            let nearestDistance = Number.POSITIVE_INFINITY;
            for (const anchor of anchors) {
                const distance = this.pointDistance(annotation.position, anchor.position);
                if (distance <
                    nearestDistance &&
                    distance <=
                        this.config
                            .maxTextClusterDistanceMm) {
                    nearest = anchor;
                    nearestDistance =
                        distance;
                }
            }
            if (nearest) {
                ownedByAnchor
                    .get(nearest.id)
                    ?.push(annotation);
            }
        }
        return anchors.map((anchor, index) => {
            const owned = ownedByAnchor.get(anchor.id) ?? [anchor];
            const technicalData = this.mergeTechnicalData(owned.map((annotation) => annotation.technicalData));
            return {
                id: `EQ-TEXT-${String(index + 1).padStart(4, "0")}`,
                type: anchor.equipmentType,
                sourceKind: this.isSpecificationAnnotation(anchor)
                    ? "specification-text"
                    : "placement-text",
                familyId: this.familyId(anchor.equipmentType),
                sourceEntityIds: owned.map((annotation) => annotation
                    .sourceEntityId),
                annotationIds: owned.map((annotation) => annotation.id),
                position: anchor.position,
                layer: anchor.layer,
                technicalData,
                rawTexts: owned.map((annotation) => annotation.rawText),
                displayLabel: this.displayLabel(anchor.equipmentType, technicalData),
                confidence: Number(Math.min(0.97, anchor.confidence +
                    Math.min(0.08, (owned.length - 1) * 0.02)).toFixed(3)),
                evidence: owned.map((annotation) => ({
                    kind: "text",
                    sourceId: annotation.id,
                    description: annotation.rawText,
                    score: annotation.confidence,
                })),
            };
        });
    }
    isReferenceOnlyEquipmentText(annotation) {
        const text = annotation.normalizedText;
        /*
         * Note direcționale de tip „spre ventilator” descriu traseul, nu
         * amplasarea unui echipament. În versiunile vechi puteau deveni
         * ancore FAN și absorbeau Q/A×B de la canalele din apropiere.
         */
        if (/^(?:SPRE|CATRE|CĂTRE|LA|DINSPRE)\s+(?:VENTILATOR|FAN)\b/.test(text)) {
            return true;
        }
        return (/\b(?:SPRE|CATRE|CĂTRE)\s+(?:VENTILATOR|FAN)\b/.test(text) &&
            annotation.technicalData.tag === undefined &&
            annotation.technicalData.model === undefined &&
            annotation.technicalData.motorPowerKw === undefined &&
            annotation.technicalData.powerKw === undefined);
    }
    isDuctPerformanceAnnotation(annotation) {
        const text = annotation.normalizedText;
        const hasVelocity = /\b\d+(?:[.,]\d+)?\s*M\s*\/\s*S\b/.test(text);
        const hasSection = /\b\d{2,4}\s*[X×]\s*\d{2,4}\b/.test(text);
        const hasAirflow = /\b\d[0-9 .']*\s*(?:M3|M³|MC)\s*\/\s*H\b/.test(text);
        return (hasVelocity &&
            (hasSection || hasAirflow));
    }
    isSpecificationAnnotation(annotation) {
        const text = annotation.normalizedText;
        const rawLineCount = annotation.rawText
            .split(/\r?\n|\\P/)
            .filter((line) => line.trim().length > 0).length;
        return (rawLineCount >= 2 ||
            text.length >= 100 ||
            (text.length >= 60 &&
                /\b(?:MODEL|PUTERE|DEBIT|PRESIUNE|CARACTERISTICI)\b/.test(text)) ||
            /\bURMATOARELE\s+CARACTERISTICI\b/.test(text) ||
            /\bPREVAZUT(?:A)?\s+CU\b/.test(text) ||
            /\bECHIPAT(?:A)?\s+CU\b/.test(text) ||
            /\bCOMPLET\s+ECHIPAT\b/.test(text));
    }
    attachSpecifications(equipment, specifications) {
        const matchedSpecificationIds = new Set();
        for (const item of equipment) {
            if (item.sourceKind !==
                "placement-text") {
                continue;
            }
            const identityTokens = this.identityTokens(item.rawTexts);
            if (identityTokens.length ===
                0) {
                continue;
            }
            const compatible = specifications.filter((specification) => specification.type ===
                item.type &&
                !matchedSpecificationIds.has(specification.id) &&
                this.specificationContainsIdentity(specification, identityTokens));
            if (compatible.length !== 1) {
                continue;
            }
            const specification = compatible[0];
            if (!specification) {
                continue;
            }
            matchedSpecificationIds.add(specification.id);
            item.technicalData =
                this.mergeTechnicalData([
                    item.technicalData,
                    specification.technicalData,
                ]);
            item.sourceEntityIds = [
                ...new Set([
                    ...item.sourceEntityIds,
                    ...specification.sourceEntityIds,
                ]),
            ];
            item.annotationIds = [
                ...new Set([
                    ...item.annotationIds,
                    ...specification.annotationIds,
                ]),
            ];
            item.rawTexts = [
                ...new Set([
                    ...item.rawTexts,
                    ...specification.rawTexts,
                ]),
            ];
            item.evidence = [
                ...item.evidence,
                ...specification.evidence,
            ];
            item.displayLabel =
                this.displayLabel(item.type, item.technicalData);
            item.confidence =
                Number(Math.min(0.99, Math.max(item.confidence, specification.confidence) + 0.02).toFixed(3));
        }
        return {
            equipment,
            specifications: specifications.filter((specification) => !matchedSpecificationIds.has(specification.id)),
        };
    }
    attachLegendSpecifications(equipment, legendEntries) {
        const entriesByCode = new Map();
        for (const entry of legendEntries) {
            if (!entry.code) {
                continue;
            }
            const code = this.normalizeIdentity(entry.code);
            const existing = entriesByCode.get(code) ??
                [];
            existing.push(entry);
            entriesByCode.set(code, existing);
        }
        for (const item of equipment) {
            const tag = item.technicalData.tag;
            if (!tag) {
                continue;
            }
            const matchingEntries = entriesByCode.get(this.normalizeIdentity(tag)) ?? [];
            if (matchingEntries.length !== 1) {
                continue;
            }
            const entry = matchingEntries[0];
            if (!entry) {
                continue;
            }
            if (entry.equipmentType !==
                "unknown") {
                item.type =
                    entry.equipmentType;
                item.familyId =
                    this.familyId(entry.equipmentType);
            }
            item.technicalData =
                this.mergeTechnicalData([
                    entry.technicalData,
                    item.technicalData,
                ]);
            item.sourceEntityIds = [
                ...new Set([
                    ...item.sourceEntityIds,
                    ...entry.sourceEntityIds,
                ]),
            ];
            item.rawTexts = [
                ...new Set([
                    ...item.rawTexts,
                    ...entry.rawTexts,
                ]),
            ];
            item.evidence.push({
                kind: "legend",
                sourceId: entry.id,
                description: `Date preluate din legendă pentru codul ${entry.code}.`,
                score: entry.confidence,
            });
            item.displayLabel =
                this.displayLabel(item.type, item.technicalData);
            item.confidence =
                Number(Math.min(0.99, Math.max(item.confidence, entry.confidence) + 0.03).toFixed(3));
        }
        return equipment;
    }
    isEligibleComponentAnnotation(annotation) {
        const data = annotation.technicalData;
        return (annotation.equipmentType !==
            "unknown" ||
            data.tag !== undefined ||
            data.model !== undefined ||
            data.powerKw !== undefined ||
            data.motorPowerKw !== undefined ||
            data.coolingCapacityKw !==
                undefined ||
            data.heatingCapacityKw !==
                undefined ||
            data.pressurePa !== undefined);
    }
    normalizeIdentity(value) {
        return this.textParser
            .normalize(value)
            .replace(/[\s_-]+/g, "");
    }
    identityTokens(rawTexts) {
        const ignored = new Set([
            "UNITATE",
            "INTERIOARA",
            "EXTERIOARA",
            "VENTILATOR",
            "BATERIE",
            "RACIRE",
            "INCALZIRE",
            "ECHIPAMENT",
        ]);
        return [
            ...new Set(rawTexts
                .flatMap((text) => this.textParser
                .normalize(text)
                .split(/[^A-Z0-9_-]+/))
                .filter((token) => token.length >= 4 &&
                !ignored.has(token))),
        ];
    }
    specificationContainsIdentity(specification, identityTokens) {
        const searchable = this.textParser.normalize(specification.rawTexts.join(" "));
        return identityTokens.some((token) => searchable.includes(token));
    }
    associationScore(annotation, candidate, distanceMm, insideBounds, sameLayer) {
        let score = this.typeCompatibilityScore(annotation.equipmentType, candidate.type);
        score +=
            Math.max(0, 1 -
                distanceMm /
                    this.config
                        .maxComponentAssociationDistanceMm) * 0.35;
        if (insideBounds) {
            score += 0.1;
        }
        if (sameLayer) {
            score += 0.1;
        }
        return Math.min(1, score);
    }
    typeCompatibilityScore(annotationType, componentType) {
        if (annotationType ===
            "unknown") {
            return 0.12;
        }
        if (annotationType ===
            componentType) {
            return 0.45;
        }
        if (this.isFanType(annotationType) &&
            this.isFanType(componentType)) {
            return 0.4;
        }
        if (this.isDamperType(annotationType) &&
            this.isDamperType(componentType)) {
            return 0.4;
        }
        if (this.isAirTerminalType(annotationType) &&
            this.isAirTerminalType(componentType)) {
            return 0.4;
        }
        return -0.25;
    }
    resolveType(componentType, annotations) {
        const typed = annotations
            .filter((annotation) => annotation.equipmentType !==
            "unknown")
            .sort((first, second) => second
            .equipmentTypeConfidence -
            first
                .equipmentTypeConfidence)[0];
        if (!typed) {
            return componentType;
        }
        if (componentType === "fan" &&
            this.isFanType(typed.equipmentType)) {
            return typed.equipmentType;
        }
        if (componentType === "damper" &&
            this.isDamperType(typed.equipmentType)) {
            return typed.equipmentType;
        }
        if (this.isAirTerminalType(componentType) &&
            this.isAirTerminalType(typed.equipmentType)) {
            return typed.equipmentType;
        }
        if (componentType ===
            "air-handling-unit" &&
            typed.equipmentType ===
                "heat-recovery-unit") {
            return typed.equipmentType;
        }
        return componentType;
    }
    mergeTechnicalData(values) {
        const result = {};
        for (const value of values) {
            for (const [key, item,] of Object.entries(value)) {
                if (item === undefined ||
                    result[key] !== undefined) {
                    continue;
                }
                Object.assign(result, {
                    [key]: item,
                });
            }
        }
        return result;
    }
    componentContext(component) {
        const values = [];
        for (const entity of component.entities) {
            values.push(entity.layer);
            for (const key of [
                "blockName",
                "parentBlockName",
                "componentContainerName",
            ]) {
                const value = entity.metadata[key];
                if (typeof value ===
                    "string") {
                    values.push(value);
                }
            }
        }
        return [
            ...new Set(values),
        ].join(" ");
    }
    componentTypeToEquipmentType(type) {
        switch (type) {
            case "fan":
                return "fan";
            case "ahu":
                return "air-handling-unit";
            case "vrv-indoor-unit":
                return "vrv-indoor-unit";
            case "vrv-outdoor-unit":
                return "vrv-outdoor-unit";
            case "grille":
                return "air-terminal-grille";
            case "diffuser":
                return "air-terminal-diffuser";
            case "damper":
                return "damper";
            case "plenum":
                return "plenum-box";
            case "pump":
                return "pump";
            default:
                return "unknown";
        }
    }
    distanceToBounds(point, component) {
        const bounds = component.geometry.bounds;
        const dx = Math.max(bounds.minX - point.x, 0, point.x - bounds.maxX);
        const dy = Math.max(bounds.minY - point.y, 0, point.y - bounds.maxY);
        return {
            distanceMm: Math.hypot(dx, dy),
            insideBounds: dx === 0 && dy === 0,
        };
    }
    pointDistance(first, second) {
        return Math.hypot(first.x - second.x, first.y - second.y);
    }
    isFanType(type) {
        return (type === "fan" ||
            type.startsWith("fan-"));
    }
    isDamperType(type) {
        return (type === "damper" ||
            type === "fire-damper" ||
            type === "smoke-damper" ||
            type === "vav-terminal" ||
            type === "cav-terminal");
    }
    isAirTerminalType(type) {
        return (type ===
            "air-terminal-grille" ||
            type ===
                "air-terminal-diffuser");
    }
    familyId(type) {
        const familyIds = {
            "air-handling-unit": "equipment.air-handling-unit",
            "heat-recovery-unit": "equipment.heat-recovery-unit",
            chiller: "equipment.chiller",
            "fan-circular-inline": "equipment.fan.circular-inline",
            "fan-rectangular-inline": "equipment.fan.rectangular-inline",
            "fan-centrifugal": "equipment.fan.centrifugal-box",
            "fan-axial": "equipment.fan.axial",
            "fan-roof": "equipment.fan.roof",
            "fan-jet": "equipment.fan.jet",
            "fan-smoke-extract": "equipment.fan.smoke-extract",
            "fan-pressurization": "equipment.fan.pressurization",
            "fan-kitchen-exhaust": "equipment.fan.kitchen-exhaust",
            "vrv-outdoor-unit": "equipment.vrv-vrf.outdoor-unit",
            "vrv-indoor-unit": "equipment.vrv-vrf.indoor-unit",
            "fan-coil": "equipment.fan-coil",
            "heat-pump": "equipment.heat-pump",
            "cooling-coil": "equipment.heating-cooling-coil.chilled-water-duct",
            "heating-coil": "equipment.heating-cooling-coil.hot-water-duct",
            "vav-terminal": "equipment.vav-terminal",
            "cav-terminal": "equipment.cav-terminal",
            "air-terminal-grille": "vent.terminal.mechanical-grille",
            "air-terminal-diffuser": "vent.terminal.design-diffuser",
            damper: "vent.control.rectangular.volume-control-damper",
            "fire-damper": "vent.control.fire-damper.rectangular",
            "smoke-damper": "vent.control.smoke-damper.rectangular",
            "sound-attenuator": "vent.sound-attenuator.rectangular",
            "air-filter": "equipment.air-filter",
            humidifier: "equipment.humidifier",
            "plenum-box": "vent.rectangular.plenum",
            pump: "equipment.pump",
        };
        return familyIds[type];
    }
    displayLabel(type, data) {
        const names = {
            "air-handling-unit": "CTA",
            "heat-recovery-unit": "Recuperator de căldură",
            chiller: "Chiller",
            fan: "Ventilator",
            "fan-circular-inline": "Ventilator circular",
            "fan-rectangular-inline": "Ventilator rectangular",
            "fan-centrifugal": "Ventilator centrifugal",
            "fan-axial": "Ventilator axial",
            "fan-roof": "Ventilator de acoperiș",
            "fan-jet": "Jet fan",
            "fan-smoke-extract": "Ventilator de desfumare",
            "fan-pressurization": "Ventilator de presurizare",
            "fan-kitchen-exhaust": "Ventilator evacuare bucătărie",
            "vrv-outdoor-unit": "Unitate exterioară VRV/VRF",
            "vrv-indoor-unit": "Unitate interioară VRV/VRF",
            "fan-coil": "Ventiloconvector",
            "heat-pump": "Pompă de căldură",
            "cooling-coil": "Baterie de răcire",
            "heating-coil": "Baterie de încălzire",
            "vav-terminal": "Terminal VAV",
            "cav-terminal": "Terminal CAV",
            "air-terminal-grille": "Grilă HVAC",
            "air-terminal-diffuser": "Difuzor / anemostat",
            damper: "Clapetă de reglaj",
            "fire-damper": "Clapetă antifoc",
            "smoke-damper": "Volet / clapetă de desfumare",
            "sound-attenuator": "Atenuator de zgomot",
            "air-filter": "Filtru de aer",
            humidifier: "Umidificator",
            "plenum-box": "Plenum",
            pump: "Pompă HVAC",
            unknown: "Echipament HVAC",
        };
        const parts = [];
        if (data.tag) {
            parts.push(data.tag);
        }
        parts.push(names[type]);
        if (type ===
            "air-handling-unit" &&
            data.powerKw === undefined &&
            data.coolingCapacityKw !==
                undefined &&
            data.heatingCapacityKw !==
                undefined) {
            parts.push(`Răcire ${this.formatNumber(data.coolingCapacityKw)} kW`);
            parts.push(`Încălzire ${this.formatNumber(data.heatingCapacityKw)} kW`);
        }
        else {
            const power = this.isFanType(type)
                ? data.motorPowerKw ??
                    data.powerKw
                : type === "chiller" ||
                    type ===
                        "cooling-coil"
                    ? data.coolingCapacityKw ??
                        data.powerKw
                    : type ===
                        "heating-coil"
                        ? data.heatingCapacityKw ??
                            data.powerKw
                        : data.powerKw ??
                            data.coolingCapacityKw ??
                            data.heatingCapacityKw;
            if (power !== undefined) {
                parts.push(`${this.formatNumber(power)} kW`);
            }
        }
        if (data.diameterMm !==
            undefined) {
            parts.push(`Ø${this.formatNumber(data.diameterMm)}`);
        }
        else if (data.widthMm !== undefined &&
            data.heightMm !== undefined) {
            parts.push(`${this.formatNumber(data.widthMm)}×${this.formatNumber(data.heightMm)}`);
        }
        if (data.airflowM3h !==
            undefined) {
            parts.push(`Q=${this.formatNumber(data.airflowM3h)} m³/h`);
        }
        return parts.join(" – ");
    }
    formatNumber(value) {
        return new Intl.NumberFormat("ro-RO", {
            maximumFractionDigits: 3,
        }).format(value);
    }
}
//# sourceMappingURL=equipment-detector.js.map