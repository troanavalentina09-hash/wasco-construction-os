import { EquipmentTextParser, } from "./equipment-text-parser.js";
const TEXT_PROPERTY_KEYS = new Set([
    "text",
    "contents",
    "content",
    "value",
    "attributevalue",
    "attributetext",
    "mtext",
]);
export class EquipmentAnnotationExtractor {
    parser;
    constructor(parser = new EquipmentTextParser()) {
        this.parser = parser;
    }
    extract(entities) {
        const result = [];
        for (const entity of entities) {
            const textValues = this.readTextValues(entity);
            if (textValues.length ===
                0) {
                continue;
            }
            const rawText = [...new Set(textValues)]
                .join(" ");
            const context = this.readContext(entity);
            const parsed = this.parser.parse(rawText, context);
            const technicalValueCount = Object.values(parsed.technicalData).filter((value) => value !== undefined).length;
            if (parsed.equipmentType ===
                "unknown" &&
                technicalValueCount ===
                    0) {
                continue;
            }
            const position = this.readPosition(entity);
            if (!position) {
                continue;
            }
            result.push({
                id: `EQ-ANN:${entity.id}`,
                sourceEntityId: entity.id,
                layer: entity.layer,
                position,
                rawText,
                normalizedText: parsed.normalizedText,
                equipmentType: parsed.equipmentType,
                equipmentTypeConfidence: parsed.equipmentTypeConfidence,
                technicalData: parsed.technicalData,
                confidence: parsed.confidence,
            });
        }
        return result;
    }
    readTextValues(entity) {
        const result = [];
        const explicitlyTextual = entity.type === "text" ||
            entity.kind ===
                "annotation";
        this.collectTextValues(entity.metadata, result, 0, explicitlyTextual);
        return result.filter((value) => value.trim().length >
            0);
    }
    collectTextValues(value, result, depth, allowDirectString) {
        if (depth > 4) {
            return;
        }
        if (typeof value ===
            "string") {
            if (allowDirectString) {
                result.push(value);
            }
            return;
        }
        if (Array.isArray(value)) {
            for (const item of value) {
                this.collectTextValues(item, result, depth + 1, allowDirectString);
            }
            return;
        }
        if (!value ||
            typeof value !==
                "object") {
            return;
        }
        for (const [key, item,] of Object.entries(value)) {
            const normalizedKey = key
                .toLowerCase()
                .replace(/[^a-z]/g, "");
            const keyIsTextual = TEXT_PROPERTY_KEYS.has(normalizedKey) ||
                normalizedKey.includes("attribute");
            this.collectTextValues(item, result, depth + 1, keyIsTextual);
        }
    }
    readContext(entity) {
        const metadata = entity.metadata;
        const values = [
            entity.layer,
            metadata.blockName,
            metadata.parentBlockName,
            metadata.componentContainerName,
        ];
        return values
            .filter((value) => typeof value ===
            "string")
            .join(" ");
    }
    readPosition(entity) {
        const firstPoint = entity.points[0];
        if (firstPoint) {
            return {
                x: firstPoint.x,
                y: firstPoint.y,
                z: firstPoint.z ?? 0,
            };
        }
        const candidates = [
            entity.metadata.position,
            entity.metadata.insertionPoint,
            entity.metadata.location,
        ];
        for (const candidate of candidates) {
            if (!candidate ||
                typeof candidate !==
                    "object") {
                continue;
            }
            const point = candidate;
            const x = point.x ?? point.X;
            const y = point.y ?? point.Y;
            const z = point.z ?? point.Z ?? 0;
            if (typeof x ===
                "number" &&
                typeof y ===
                    "number" &&
                typeof z ===
                    "number") {
                return {
                    x,
                    y,
                    z,
                };
            }
        }
        return undefined;
    }
}
//# sourceMappingURL=equipment-annotation-extractor.js.map