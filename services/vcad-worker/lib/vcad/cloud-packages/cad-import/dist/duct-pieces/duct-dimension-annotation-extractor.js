const DIMENSION_PATTERN = /\b(\d{2,4})\s*[xX×]\s*(\d{2,4})\b/;
const STANDALONE_DIMENSION_PATTERN = /^\s*\d{2,4}\s*[xX×]\s*\d{2,4}\s*$/i;
/*
 * Etichetă de tip:
 *   2250,300x300
 *   3700,500x300 X
 *   C4 4100,500X300
 */
const EMBEDDED_DUCT_LABEL_PATTERN = /^(?:[A-ZĂÂÎȘȚ]{1,4}\d{1,3}\s+)?[1-9]\d{2,5}\s*,\s*\d{2,4}\s*[xX×]\s*\d{2,4}(?:\s+X)?\s*$/i;
/*
 * Formate reale întâlnite pe plan:
 *   10.5m/s 15300 m3/h 900x450
 *   4.2 m/s 1800 m³/h 400x300
 *   Q=5200 m3/h 500x250
 */
const PERFORMANCE_DUCT_LABEL_PATTERN = /(?:(?:\d+(?:[.,]\d+)?\s*m\s*\/\s*s)|(?:Q\s*=\s*)?(?:[1-9]\d{2,5})\s*(?:m3|m³|mc)\s*\/\s*h).*?\b\d{2,4}\s*[xX×]\s*\d{2,4}\b/i;
const AIRFLOW_PATTERN = /(?:Q\s*=\s*)?([1-9]\d{2,5})\s*(?:m3|m³|mc)\s*\/\s*h/i;
const VELOCITY_PATTERN = /(\d+(?:[.,]\d+)?)\s*m\s*\/\s*s/i;
/*
 * A×B există și în etichetele grilelor/clapetelor.
 * Acestea nu trebuie transformate în dimensiuni de canal.
 */
const ACCESSORY_CODE_PATTERN = /^(?:GD|GR|GP|GEXT|CR|GI|GA|VD|VA|VR|DIF|DIFUZOR|GRILA|GRILĂ|CLAPETA|CLAPETĂ)\b/i;
const ACCESSORY_PREFIX_PATTERN = /^[A-ZĂÂÎȘȚ]{1,8}\s*[-:/]?\s*$/i;
export class DuctDimensionAnnotationExtractor {
    extract(entities) {
        const result = [];
        for (const entity of entities) {
            const type = String(entity.Type ??
                "").toUpperCase();
            if (type !== "TEXT" &&
                type !== "MTEXT") {
                continue;
            }
            const layer = String(entity.Layer ??
                "");
            const properties = entity.Properties ??
                {};
            const rawText = this.readText(properties);
            if (!rawText) {
                continue;
            }
            const normalizedText = this.normalizeText(rawText);
            const match = DIMENSION_PATTERN.exec(normalizedText);
            if (!match) {
                continue;
            }
            const widthMm = Number(match[1]);
            const heightMm = Number(match[2]);
            if (!Number.isFinite(widthMm) ||
                !Number.isFinite(heightMm) ||
                widthMm < 100 ||
                heightMm < 100 ||
                widthMm > 3000 ||
                heightMm > 3000) {
                continue;
            }
            /*
             * Nu mai cerem ca textul să se afle pe un layer HVAC.
             * Un text simplu "400x300" este informație de proiect validă;
             * geometria și proximitatea vor decide ulterior cui îi aparține.
             */
            const standaloneDimension = STANDALONE_DIMENSION_PATTERN.test(normalizedText);
            const embeddedDuctLabel = EMBEDDED_DUCT_LABEL_PATTERN.test(normalizedText);
            const performanceDuctLabel = PERFORMANCE_DUCT_LABEL_PATTERN.test(normalizedText);
            const ductLayer = this.isDuctLayer(layer);
            if (!standaloneDimension &&
                !embeddedDuctLabel &&
                !performanceDuctLabel &&
                !ductLayer) {
                continue;
            }
            const prefix = normalizedText
                .slice(0, match.index)
                .trim();
            if (this.isAccessoryPrefix(prefix) ||
                this.isAccessoryCodeLabel(normalizedText)) {
                continue;
            }
            const point = entity.Points?.[0];
            if (!point ||
                typeof point.X !==
                    "number" ||
                typeof point.Y !==
                    "number") {
                continue;
            }
            const sourceKind = this.sourceKind(ductLayer, performanceDuctLabel, embeddedDuctLabel, standaloneDimension);
            result.push({
                id: String(entity.Id ??
                    `TEXT-${result.length + 1}`),
                layer,
                rawText,
                x: point.X,
                y: point.Y,
                z: typeof point.Z ===
                    "number"
                    ? point.Z
                    : 0,
                widthMm,
                heightMm,
                airflowM3h: this.readAirflow(normalizedText),
                velocityMs: this.readVelocity(normalizedText),
                parentBlockId: this.readStringProperty(properties, "parentBlockId"),
                parentBlockName: this.readStringProperty(properties, "parentBlockName"),
                sourceKind,
                confidence: this.confidence(sourceKind),
            });
        }
        return result;
    }
    sourceKind(ductLayer, performance, embedded, standalone) {
        if (performance) {
            return "performance-label";
        }
        if (embedded) {
            return "embedded-label";
        }
        if (ductLayer) {
            return "duct-layer";
        }
        if (standalone) {
            return "standalone-dimension";
        }
        return "standalone-dimension";
    }
    isDuctLayer(layer) {
        const normalized = layer
            .trim()
            .toUpperCase();
        return /TUBULATURA|TUBULATURI|DUCT|DUCTWORK|HVAC|VENTILAT|DESFUM|PRESUR|INTRODUCERE[-_ ]?AER|EVACUARE[-_ ]?AER|AER[-_ ]?PROASPAT|AER[-_ ]?PROASPĂT|SUPPLY[-_ ]?AIR|RETURN[-_ ]?AIR|EXHAUST[-_ ]?AIR|FRESH[-_ ]?AIR|SMOKE[-_ ]?EXTRACT/i.test(normalized);
    }
    isAccessoryPrefix(prefix) {
        if (!prefix) {
            return false;
        }
        return ACCESSORY_PREFIX_PATTERN.test(prefix);
    }
    isAccessoryCodeLabel(text) {
        return ACCESSORY_CODE_PATTERN.test(text);
    }
    normalizeText(text) {
        return text
            .replace(/\\P/gi, " ")
            .replace(/\\[A-Z][^;]*;/gi, " ")
            .replace(/[{}]/g, " ")
            .replace(/\s+/g, " ")
            .trim();
    }
    readText(properties) {
        if (typeof properties.text ===
            "string") {
            return properties.text;
        }
        if (typeof properties.contents ===
            "string") {
            return properties.contents;
        }
        return undefined;
    }
    readStringProperty(properties, key) {
        const value = properties[key];
        return typeof value ===
            "string"
            ? value
            : undefined;
    }
    readAirflow(text) {
        const match = AIRFLOW_PATTERN.exec(text);
        if (!match) {
            return undefined;
        }
        const value = Number(match[1]);
        return Number.isFinite(value)
            ? value
            : undefined;
    }
    readVelocity(text) {
        const match = VELOCITY_PATTERN.exec(text);
        if (!match) {
            return undefined;
        }
        const value = Number(match[1]?.replace(",", "."));
        return Number.isFinite(value)
            ? value
            : undefined;
    }
    confidence(source) {
        switch (source) {
            case "performance-label":
                return 0.96;
            case "embedded-label":
                return 0.94;
            case "duct-layer":
                return 0.9;
            case "standalone-dimension":
                return 0.78;
        }
    }
}
//# sourceMappingURL=duct-dimension-annotation-extractor.js.map