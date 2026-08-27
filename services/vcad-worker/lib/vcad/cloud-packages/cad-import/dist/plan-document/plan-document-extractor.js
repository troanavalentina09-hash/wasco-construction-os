import { EquipmentTextParser, } from "../equipment-detection/equipment-text-parser.js";
import { PlanTextExtractor, } from "./plan-text-extractor.js";
const DEFAULT_CONFIG = {
    legendClusterLinkDistanceMm: 6000,
    maxLegendCodeDescriptionDistanceMm: 12000,
    maxTitleBlockLabelValueDistanceMm: 5000,
    titleBlockRowToleranceMm: 600,
};
const TITLE_BLOCK_ALIASES = [
    {
        field: "chiefDesigner",
        aliases: [
            "SEF PROIECT",
            "COORDONATOR PROIECT",
            "PROJECT MANAGER",
        ],
    },
    {
        field: "designer",
        aliases: [
            "PROIECTANT GENERAL",
            "PROIECTANT SPECIALITATE",
            "PROIECTAT DE",
            "PROIECTANT",
            "PROIECTAT",
            "DESIGNER",
        ],
    },
    {
        field: "projectManager",
        aliases: [
            "RESPONSABIL PROIECT",
            "MANAGER PROIECT",
        ],
    },
    {
        field: "drawnBy",
        aliases: [
            "DESENAT DE",
            "INTOCMIT DE",
            "DESENAT",
            "INTOCMIT",
            "DRAWN BY",
        ],
    },
    {
        field: "checkedBy",
        aliases: [
            "VERIFICAT DE",
            "VERIFICATOR",
            "VERIFICAT",
            "CHECKED BY",
        ],
    },
    {
        field: "approvedBy",
        aliases: [
            "APROBAT DE",
            "APROBAT",
            "APPROVED BY",
        ],
    },
    {
        field: "client",
        aliases: [
            "BENEFICIAR",
            "INVESTITOR",
            "CLIENT",
        ],
    },
    {
        field: "projectName",
        aliases: [
            "DENUMIRE PROIECT",
            "TITLU PROIECT",
            "OBIECTIV",
            "PROIECT",
        ],
    },
    {
        field: "projectAddress",
        aliases: [
            "AMPLASAMENT",
            "ADRESA PROIECT",
            "ADRESA",
            "LOCATION",
        ],
    },
    {
        field: "phase",
        aliases: [
            "FAZA DE PROIECTARE",
            "FAZA",
            "PHASE",
        ],
    },
    {
        field: "discipline",
        aliases: [
            "SPECIALITATE",
            "DISCIPLINA",
            "DISCIPLINE",
        ],
    },
    {
        field: "drawingTitle",
        aliases: [
            "DENUMIRE PLANSA",
            "TITLU PLANSA",
            "PLANSA",
            "DRAWING TITLE",
        ],
    },
    {
        field: "drawingNumber",
        aliases: [
            "NUMAR PLANSA",
            "NR. PLANSA",
            "NR PLANSA",
            "DRAWING NUMBER",
            "DRAWING NO",
        ],
    },
    {
        field: "scale",
        aliases: [
            "SCARA",
            "SCALE",
        ],
    },
    {
        field: "date",
        aliases: [
            "DATA",
            "DATE",
        ],
    },
    {
        field: "revision",
        aliases: [
            "REVIZIA",
            "REVIZIE",
            "REVISION",
            "REV.",
        ],
    },
];
const LEGEND_HEADER_PATTERN = /^(?:LEGENDA|LEGEND|SIMBOLURI|SYMBOLS)\s*:?$/;
const IGNORED_LEGEND_CODES = new Set([
    "LEGENDA",
    "LEGEND",
    "SIMBOLURI",
    "SYMBOLS",
    "SA",
    "RA",
    "EA",
    "OA",
    "TEXT",
    "NOTA",
]);
export class PlanDocumentExtractor {
    textExtractor;
    equipmentTextParser;
    config;
    constructor(config = {}, textExtractor = new PlanTextExtractor(), equipmentTextParser = new EquipmentTextParser()) {
        this.textExtractor = textExtractor;
        this.equipmentTextParser = equipmentTextParser;
        this.config = {
            ...DEFAULT_CONFIG,
            ...config,
        };
    }
    extract(entities, context = {}) {
        const documentEntities = [
            ...entities,
            ...(context.documentEntities ??
                []),
        ];
        const textFragments = this.textExtractor.extract(documentEntities);
        const legend = this.extractLegend(textFragments);
        const titleBlock = this.extractTitleBlock(textFragments);
        return {
            documentName: context.documentName,
            textFragments,
            legendEntries: legend.entries,
            titleBlock: titleBlock.value,
            legendSourceEntityIds: legend.sourceEntityIds,
            titleBlockSourceEntityIds: titleBlock.sourceEntityIds,
        };
    }
    extractLegend(fragments) {
        const headers = fragments.filter((fragment) => LEGEND_HEADER_PATTERN.test(fragment.normalizedText));
        const region = headers.length > 0
            ? this.connectedRegion(fragments, headers, this.config
                .legendClusterLinkDistanceMm)
            : fragments.filter((fragment) => /(?:^|[-_ ])(?:LEGEND|LEGENDA)(?:$|[-_ ])/i.test(fragment.layer));
        const content = region.filter((fragment) => !LEGEND_HEADER_PATTERN.test(fragment.normalizedText) &&
            !this.isTitleBlockLabel(fragment.normalizedText));
        const codes = content.filter((fragment) => this.looksLikeLegendCode(fragment));
        const descriptions = content.filter((fragment) => !this.looksLikeLegendCode(fragment) &&
            fragment.normalizedText
                .length >= 18);
        const usedDescriptionIds = new Set();
        const usedCodeIds = new Set();
        const sourceEntityIds = new Set(region.map((fragment) => fragment.sourceEntityId));
        const entries = [];
        for (const code of codes) {
            const description = this.bestLegendDescription(code, descriptions, usedDescriptionIds, false);
            if (!description) {
                continue;
            }
            usedCodeIds.add(code.id);
            usedDescriptionIds.add(description.id);
            entries.push(this.createLegendEntry(entries.length, code, description));
        }
        const regionIds = new Set(region.map((fragment) => fragment.id));
        const detachedCodes = fragments.filter((fragment) => !regionIds.has(fragment.id) &&
            !usedCodeIds.has(fragment.id) &&
            this.looksLikeEquipmentLegendCode(fragment));
        const detachedDescriptions = fragments.filter((fragment) => !usedDescriptionIds.has(fragment.id) &&
            !this.looksLikeLegendCode(fragment) &&
            this.looksLikeSpecification(fragment));
        for (const code of detachedCodes) {
            const description = this.bestLegendDescription(code, detachedDescriptions, usedDescriptionIds, true);
            if (!description) {
                continue;
            }
            usedCodeIds.add(code.id);
            usedDescriptionIds.add(description.id);
            sourceEntityIds.add(code.sourceEntityId);
            sourceEntityIds.add(description.sourceEntityId);
            entries.push(this.createLegendEntry(entries.length, code, description));
        }
        for (const description of descriptions) {
            if (usedDescriptionIds.has(description.id)) {
                continue;
            }
            entries.push(this.createLegendEntry(entries.length, undefined, description));
        }
        return {
            entries,
            sourceEntityIds: [
                ...sourceEntityIds,
            ],
        };
    }
    createLegendEntry(index, code, description) {
        const codeValue = code?.normalizedText;
        const combinedText = [
            codeValue,
            description.rawText,
        ]
            .filter((value) => Boolean(value))
            .join(" ");
        const parsed = this.equipmentTextParser.parse(combinedText);
        const technicalData = {
            ...parsed.technicalData,
            ...(codeValue
                ? { tag: codeValue }
                : {}),
        };
        const technicalValueCount = Object.values(technicalData).filter((value) => value !== undefined).length;
        return {
            id: `PLAN-LEGEND:${String(index + 1).padStart(4, "0")}`,
            code: codeValue,
            category: this.legendCategory(description.normalizedText, parsed.equipmentType),
            description: description.rawText,
            rawTexts: [
                ...(code
                    ? [code.rawText]
                    : []),
                description.rawText,
            ],
            sourceEntityIds: [
                ...new Set([
                    ...(code
                        ? [code.sourceEntityId]
                        : []),
                    description.sourceEntityId,
                ]),
            ],
            position: code?.position ??
                description.position,
            equipmentType: parsed.equipmentType,
            technicalData,
            attributes: this.extractAttributes(description.rawText),
            confidence: Number(Math.min(0.99, 0.68 +
                (code ? 0.12 : 0) +
                Math.min(0.15, technicalValueCount *
                    0.03)).toFixed(3)),
        };
    }
    extractTitleBlock(fragments) {
        const result = {
            additionalFields: {},
        };
        const usedSourceEntityIds = new Set();
        const titleBlockContainerIds = new Set();
        for (const fragment of fragments) {
            if (fragment.parentBlockId &&
                this.isKnownTitleBlockAttribute(fragment.attributeTag)) {
                titleBlockContainerIds.add(fragment.parentBlockId);
            }
        }
        const titleBlockAnchors = fragments.filter((fragment) => this.isStrongTitleBlockAnchor(fragment));
        const titleBlockFragments = fragments.filter((fragment) => this.isTitleBlockAttribute(fragment, titleBlockContainerIds) ||
            titleBlockAnchors.some((anchor) => this.distance(fragment.position, anchor.position) <=
                this.config
                    .maxTitleBlockLabelValueDistanceMm));
        for (const definition of TITLE_BLOCK_ALIASES) {
            const candidates = [];
            for (const fragment of titleBlockFragments) {
                const attributeLabel = this.normalizeAttributeLabel(fragment.attributeTag);
                if (attributeLabel &&
                    definition.aliases.some((alias) => this.isExactLabel(attributeLabel, alias)) &&
                    this.isValidTitleBlockValue(definition.field, fragment.normalizedText)) {
                    candidates.push({
                        value: fragment.normalizedText,
                        rawText: fragment.rawText,
                        sourceEntityIds: [
                            fragment.sourceEntityId,
                        ],
                        confidence: 0.99,
                    });
                }
                for (const line of this.logicalLines(fragment.rawText)) {
                    for (const alias of definition.aliases) {
                        const inlineValue = this.inlineValue(line, alias);
                        if (inlineValue &&
                            this.isValidTitleBlockValue(definition.field, inlineValue)) {
                            candidates.push({
                                value: inlineValue,
                                rawText: fragment.rawText,
                                sourceEntityIds: [
                                    fragment.sourceEntityId,
                                ],
                                confidence: 0.97,
                            });
                        }
                    }
                }
                if (!definition.aliases.some((alias) => this.isExactLabel(fragment.normalizedText, alias))) {
                    continue;
                }
                const nearest = this.nearestTitleBlockValue(fragment, titleBlockFragments);
                if (nearest &&
                    this.isValidTitleBlockValue(definition.field, nearest.normalizedText)) {
                    candidates.push({
                        value: nearest.normalizedText,
                        rawText: `${fragment.rawText} | ${nearest.rawText}`,
                        sourceEntityIds: [
                            fragment.sourceEntityId,
                            nearest.sourceEntityId,
                        ],
                        confidence: nearest.confidence,
                    });
                }
            }
            const best = candidates.sort((first, second) => second.confidence -
                first.confidence)[0];
            if (!best) {
                continue;
            }
            this.setTitleBlockField(result, definition.field, best);
            for (const sourceEntityId of best.sourceEntityIds) {
                usedSourceEntityIds.add(sourceEntityId);
            }
        }
        for (const fragment of titleBlockFragments) {
            const attributeLabel = this.normalizeAttributeLabel(fragment.attributeTag);
            if (!attributeLabel ||
                this.isTitleBlockLabel(attributeLabel) ||
                !this.isTitleBlockAttribute(fragment, titleBlockContainerIds)) {
                continue;
            }
            result.additionalFields[attributeLabel] = {
                value: fragment.normalizedText,
                rawText: fragment.rawText,
                sourceEntityIds: [
                    fragment.sourceEntityId,
                ],
                confidence: 0.96,
            };
            usedSourceEntityIds.add(fragment.sourceEntityId);
        }
        for (const fragment of titleBlockFragments) {
            for (const line of this.logicalLines(fragment.rawText)) {
                const match = /^([A-Z][A-Z0-9 ._/-]{2,40})\s*:\s*(.{1,200})$/.exec(line);
                if (!match) {
                    continue;
                }
                const label = match[1]?.trim();
                const value = match[2]?.trim();
                if (!label ||
                    !value ||
                    this.isTechnicalSpecificationLabel(label) ||
                    this.isTitleBlockLabel(label)) {
                    continue;
                }
                result.additionalFields[label] = {
                    value,
                    rawText: fragment.rawText,
                    sourceEntityIds: [
                        fragment.sourceEntityId,
                    ],
                    confidence: 0.85,
                };
                usedSourceEntityIds.add(fragment.sourceEntityId);
            }
        }
        return {
            value: result,
            sourceEntityIds: [
                ...usedSourceEntityIds,
            ],
        };
    }
    connectedRegion(fragments, seeds, maximumLinkDistanceMm) {
        const selected = new Map();
        for (const seed of seeds) {
            selected.set(seed.id, seed);
        }
        let changed = true;
        while (changed) {
            changed = false;
            for (const fragment of fragments) {
                if (selected.has(fragment.id)) {
                    continue;
                }
                const connected = [...selected.values()].some((selectedFragment) => this.distance(fragment.position, selectedFragment.position) <=
                    maximumLinkDistanceMm);
                if (connected) {
                    selected.set(fragment.id, fragment);
                    changed = true;
                }
            }
        }
        return [...selected.values()];
    }
    nearestTitleBlockValue(label, fragments) {
        return fragments
            .filter((candidate) => candidate.id !== label.id &&
            candidate.normalizedText
                .length > 0 &&
            candidate.normalizedText
                .length <= 200 &&
            !this.isKnownTitleBlockAttribute(candidate.attributeTag) &&
            !this.isTitleBlockLabel(candidate.normalizedText) &&
            !LEGEND_HEADER_PATTERN.test(candidate.normalizedText))
            .map((candidate) => {
            const distance = this.distance(label.position, candidate.position);
            const rowAligned = Math.abs(label.position.y -
                candidate.position.y) <=
                this.config
                    .titleBlockRowToleranceMm;
            const columnAligned = Math.abs(label.position.x -
                candidate.position.x) <=
                this.config
                    .titleBlockRowToleranceMm;
            const alignmentBonus = rowAligned || columnAligned
                ? 0.15
                : 0;
            const confidence = Math.max(0, 0.82 -
                distance /
                    this.config
                        .maxTitleBlockLabelValueDistanceMm *
                    0.35 +
                alignmentBonus);
            return {
                candidate,
                distance,
                confidence,
            };
        })
            .filter((item) => item.distance <=
            this.config
                .maxTitleBlockLabelValueDistanceMm)
            .sort((first, second) => second.confidence -
            first.confidence ||
            first.distance -
                second.distance)
            .map((item) => ({
            normalizedText: item.candidate.normalizedText,
            rawText: item.candidate.rawText,
            sourceEntityId: item.candidate.sourceEntityId,
            confidence: Number(item.confidence.toFixed(3)),
        }))[0];
    }
    legendPairScore(code, description) {
        const distance = this.distance(code.position, description.position);
        const distanceScore = Math.max(0, 1 -
            distance /
                this.config
                    .maxLegendCodeDescriptionDistanceMm);
        const sameRow = Math.abs(code.position.y -
            description.position.y) <=
            this.config
                .titleBlockRowToleranceMm;
        const sameColumn = Math.abs(code.position.x -
            description.position.x) <=
            this.config
                .titleBlockRowToleranceMm;
        return (distanceScore +
            (sameRow || sameColumn
                ? 0.35
                : 0) +
            (this.looksLikeSpecification(description)
                ? 0.2
                : 0));
    }
    bestLegendDescription(code, descriptions, usedDescriptionIds, requireSameRow) {
        return descriptions
            .filter((candidate) => !usedDescriptionIds.has(candidate.id))
            .map((candidate) => ({
            candidate,
            distance: this.distance(code.position, candidate.position),
            rowDifference: Math.abs(code.position.y -
                candidate.position.y),
            score: this.legendPairScore(code, candidate),
        }))
            .filter((item) => item.distance <=
            (requireSameRow
                ? Math.min(6000, this.config
                    .maxLegendCodeDescriptionDistanceMm)
                : this.config
                    .maxLegendCodeDescriptionDistanceMm) &&
            (!requireSameRow ||
                item.rowDifference <=
                    Math.max(800, this.config
                        .titleBlockRowToleranceMm)))
            .sort((first, second) => second.score -
            first.score ||
            first.distance -
                second.distance)[0]?.candidate;
    }
    looksLikeEquipmentLegendCode(fragment) {
        if (!this.looksLikeLegendCode(fragment)) {
            return false;
        }
        const parsed = this.equipmentTextParser.parse(fragment.rawText);
        return (parsed.technicalData.tag !==
            undefined ||
            /^(?:F[-_ ]?G\d+|BR[-_ ]?\d{2,4}[X×]\d{2,4})$/.test(fragment.normalizedText));
    }
    looksLikeLegendCode(fragment) {
        const text = fragment.normalizedText;
        if (IGNORED_LEGEND_CODES.has(text) ||
            this.isTitleBlockLabel(text)) {
            return false;
        }
        return (/^[A-Z][A-Z0-9_-]{1,23}$/.test(text) ||
            /^[A-Z]{1,8}\s+\d{2,4}X\d{2,4}$/.test(text));
    }
    looksLikeSpecification(fragment) {
        return (fragment.normalizedText
            .length >= 45 &&
            /\b(?:CARACTERISTICI|DEBIT|PRESIUNE|PUTERE|DIMENSIUNI|MODEL|TUBULATURA|VENTILATOR|BATERIE|RECUPERATOR|FILTRU|VOLET)\b/.test(fragment.normalizedText));
    }
    legendCategory(description, equipmentType) {
        if (equipmentType !== "unknown") {
            return "equipment";
        }
        if (/\bFILTRU\b/.test(description)) {
            return "filter";
        }
        if (/\b(?:FOC|EI\s*\d+|DESFUMARE|VOLET|STINGERE|SPRINKLER|SPRINKLERE|HIDRANT|HIDRANTI|PSI)\b/.test(description)) {
            return "fire-protection";
        }
        if (/\bTUBULATURA\b/.test(description)) {
            return "duct-material";
        }
        if (/\b(?:CLAPETA|DAMPER|GRILA|DIFUZOR)\b/.test(description)) {
            return "air-control";
        }
        return "general";
    }
    extractAttributes(rawText) {
        const result = {};
        const logicalParts = rawText
            .replace(/\\P/gi, "\n")
            .split(/\r?\n|;/)
            .map((part) => part.trim())
            .filter(Boolean);
        for (const part of logicalParts) {
            const match = /^[-•]?\s*([^:=]{2,80})\s*[:=]\s*(.+)$/.exec(part);
            if (!match) {
                continue;
            }
            const key = this.textExtractor
                .normalize(match[1] ?? "")
                .toLowerCase()
                .replace(/\s+/g, "_");
            const value = match[2]?.trim();
            if (key && value) {
                result[key] = value;
            }
        }
        return result;
    }
    logicalLines(rawText) {
        return rawText
            .replace(/\\P/gi, "\n")
            .split(/\r?\n/)
            .map((line) => this.textExtractor
            .normalize(line))
            .filter(Boolean);
    }
    inlineValue(normalizedLine, alias) {
        if (!normalizedLine.startsWith(alias)) {
            return undefined;
        }
        const nextCharacter = normalizedLine[alias.length];
        if (nextCharacter &&
            !/[\s:=-]/.test(nextCharacter)) {
            return undefined;
        }
        const value = normalizedLine
            .slice(alias.length)
            .replace(/^[\s:=-]+/, "")
            .trim();
        return value || undefined;
    }
    isExactLabel(normalizedText, alias) {
        return normalizedText
            .replace(/[\s:=-]+$/g, "") ===
            alias;
    }
    isTitleBlockLabel(normalizedText) {
        return TITLE_BLOCK_ALIASES.some((definition) => definition.aliases.some((alias) => this.isExactLabel(normalizedText, alias) ||
            this.inlineValue(normalizedText, alias) !== undefined));
    }
    isStrongTitleBlockAnchor(fragment) {
        if (this.isKnownTitleBlockAttribute(fragment.attributeTag) ||
            this.isTitleBlockAttribute(fragment, new Set())) {
            return true;
        }
        const strongFields = new Set([
            "client",
            "projectName",
            "projectAddress",
            "designer",
            "chiefDesigner",
            "projectManager",
            "drawnBy",
            "checkedBy",
            "approvedBy",
            "drawingTitle",
            "drawingNumber",
        ]);
        return this.logicalLines(fragment.rawText).some((line) => TITLE_BLOCK_ALIASES.some((definition) => strongFields.has(definition.field) &&
            definition.aliases.some((alias) => this.isExactLabel(line, alias) ||
                this.inlineValue(line, alias) !== undefined)));
    }
    isValidTitleBlockValue(field, value) {
        const normalized = value.trim();
        if (normalized.length === 0 ||
            normalized.length > 250) {
            return false;
        }
        if (field === "scale") {
            return /^1\s*[:/]\s*\d{1,5}$/.test(normalized);
        }
        return true;
    }
    isTechnicalSpecificationLabel(label) {
        return /^(?:DEBIT|DEBIT DE AER|PRESIUNE|PRESIUNE STATICA|DISPONIBIL DE PRESIUNE|PUTERE|PUTERE ELECTRICA|DIMENSIUNI|GREUTATE|MODEL|DIAMETRU|ALIMENTARE|TENSIUNE|FRECVENTA)$/.test(label);
    }
    normalizeAttributeLabel(value) {
        if (!value) {
            return undefined;
        }
        const normalized = this.textExtractor
            .normalize(value)
            .replace(/[_-]+/g, " ")
            .replace(/\s+/g, " ")
            .trim();
        return normalized || undefined;
    }
    isKnownTitleBlockAttribute(value) {
        const normalized = this.normalizeAttributeLabel(value);
        return Boolean(normalized &&
            this.isTitleBlockLabel(normalized));
    }
    isTitleBlockAttribute(fragment, titleBlockContainerIds) {
        if (fragment.parentBlockId &&
            titleBlockContainerIds.has(fragment.parentBlockId)) {
            return true;
        }
        const context = `${fragment.layer} ${fragment.parentBlockName ?? ""}`;
        return /(?:CARTUS|TITLE[ _-]*BLOCK|INDICATOR)/i.test(context);
    }
    setTitleBlockField(target, field, value) {
        Object.assign(target, {
            [field]: value,
        });
    }
    distance(first, second) {
        return Math.hypot(first.x - second.x, first.y - second.y);
    }
}
//# sourceMappingURL=plan-document-extractor.js.map