const TEXT_PROPERTY_KEYS = new Set([
    "text",
    "contents",
    "content",
    "value",
    "attributevalue",
    "attributetext",
    "mtext",
]);
export class PlanTextExtractor {
    extract(entities) {
        const result = [];
        for (const entity of entities) {
            const position = this.readPosition(entity);
            if (!position) {
                continue;
            }
            const textValues = this.readTextValues(entity);
            const attributeTag = this.readMetadataString(entity, "attributeTag");
            const parentBlockId = this.readMetadataString(entity, "parentBlockId");
            const parentBlockName = this.readMetadataString(entity, "parentBlockName");
            const seenNormalizedTexts = new Set();
            for (let index = 0; index < textValues.length; index += 1) {
                const rawText = textValues[index]?.trim();
                if (!rawText) {
                    continue;
                }
                const normalizedText = this.normalize(rawText);
                if (attributeTag &&
                    normalizedText ===
                        this.normalize(attributeTag)) {
                    continue;
                }
                if (seenNormalizedTexts.has(normalizedText)) {
                    continue;
                }
                seenNormalizedTexts.add(normalizedText);
                result.push({
                    id: `PLAN-TEXT:${entity.id}:${index}`,
                    sourceEntityId: entity.id,
                    layer: entity.layer,
                    attributeTag,
                    parentBlockId,
                    parentBlockName,
                    position,
                    rotationDeg: this.readRotation(entity),
                    rawText,
                    normalizedText,
                });
            }
        }
        return result;
    }
    normalize(value) {
        return value
            .replace(/\\P/gi, " ")
            .replace(/%%C/gi, "Ø")
            .replace(/\\[A-Z][^;]*;/gi, " ")
            .replace(/[{}]/g, " ")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toUpperCase()
            .replace(/\s+/g, " ")
            .trim();
    }
    readTextValues(entity) {
        const result = [];
        const explicitlyTextual = entity.type === "text" ||
            entity.kind === "annotation";
        this.collectTextValues(entity.metadata, result, 0, explicitlyTextual);
        return [...new Set(result.filter((value) => value.trim().length > 0))];
    }
    collectTextValues(value, result, depth, allowDirectString) {
        if (depth > 5) {
            return;
        }
        if (typeof value === "string") {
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
            typeof value !== "object") {
            return;
        }
        for (const [key, item] of Object.entries(value)) {
            const normalizedKey = key
                .toLowerCase()
                .replace(/[^a-z]/g, "");
            const keyIsTextual = TEXT_PROPERTY_KEYS.has(normalizedKey) ||
                normalizedKey.includes("attribute");
            this.collectTextValues(item, result, depth + 1, keyIsTextual);
        }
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
        for (const candidate of [
            entity.metadata.position,
            entity.metadata.insertionPoint,
            entity.metadata.location,
        ]) {
            const point = this.asPoint(candidate);
            if (point) {
                return point;
            }
        }
        return undefined;
    }
    readMetadataString(entity, wantedKey) {
        const entry = Object.entries(entity.metadata).find(([key, value]) => key.toLowerCase() ===
            wantedKey.toLowerCase() &&
            typeof value === "string");
        return typeof entry?.[1] ===
            "string"
            ? entry[1]
            : undefined;
    }
    asPoint(value) {
        if (!value ||
            typeof value !== "object") {
            return undefined;
        }
        const point = value;
        const x = point.x ?? point.X;
        const y = point.y ?? point.Y;
        const z = point.z ?? point.Z ?? 0;
        if (typeof x !== "number" ||
            typeof y !== "number" ||
            typeof z !== "number") {
            return undefined;
        }
        return { x, y, z };
    }
    readRotation(entity) {
        const value = entity.metadata.rotation ??
            entity.metadata.rotationDeg ??
            entity.metadata.angle;
        return typeof value === "number"
            ? value
            : undefined;
    }
}
//# sourceMappingURL=plan-text-extractor.js.map