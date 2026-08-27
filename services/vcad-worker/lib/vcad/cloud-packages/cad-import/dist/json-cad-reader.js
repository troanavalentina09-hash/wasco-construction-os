import { readFile } from "node:fs/promises";
const normalizeAutoCadText = (value) => {
    if (typeof value !== "string")
        return "";
    let text = value;
    // Unicode escapes used by AutoCAD MTEXT, for example \U+00B0.
    text = text.replace(/\\U\+([0-9A-Fa-f]{4,8})/g, (_match, hex) => {
        const codePoint = Number.parseInt(hex, 16);
        if (!Number.isFinite(codePoint))
            return "";
        try {
            return String.fromCodePoint(codePoint);
        }
        catch {
            return "";
        }
    });
    // Common AutoCAD %% symbols.
    text = text
        .replace(/%%[dD]/g, "°")
        .replace(/%%[pP]/g, "±")
        .replace(/%%[cC]/g, "Ø");
    // Paragraph/non-breaking-space controls.
    text = text
        .replace(/\\P/g, " ")
        .replace(/\\~/g, " ");
    // Stacked fractions: \S1#2; / \S1^2; / \S1/2; -> 1/2.
    text = text.replace(/\\S([^;]*);/g, (_match, stack) => stack.replace(/[#^]/g, "/"));
    // Formatting commands that end in ';': alignment, color, font, height,
    // oblique, tracking, width and paragraph formatting. They are visual only
    // and must never become engineering text used by the classifiers.
    text = text.replace(/\\(?:A|C|c|F|f|H|Q|T|W|p)[^;]*;/g, "");
    // Toggle controls: underline / overline / strike-through.
    text = text.replace(/\\[LlOoKk]/g, "");
    // MTEXT grouping braces are not content.
    text = text.replace(/[{}]/g, "");
    return text.replace(/\s+/g, " ").trim();
};
const medianNumber = (values) => {
    const finite = values.filter(Number.isFinite).sort((a, b) => a - b);
    if (finite.length === 0)
        return undefined;
    const middle = Math.floor(finite.length / 2);
    return finite.length % 2 === 0
        ? (finite[middle - 1] + finite[middle]) / 2
        : finite[middle];
};
const inferUnknownBridgeScaleToMm = (raw) => {
    if (raw.NativeImport?.unitStatus !== "unknown")
        return 1;
    /*
     * AutoCAD drawings with INSUNITS=0 are common in architectural/MEP offices.
     * The bridge may also expand XREF/legend/block children; those nested entities
     * can have block-definition text heights in a completely different local scale
     * and used to poison the unit inference.  Infer scale from top-level ModelSpace
     * entities first, because those are the coordinates the user actually measures.
     */
    const topLevel = (raw.Entities ?? []).filter((entity) => {
        const props = entity.Properties ?? {};
        return !(typeof props.parentBlockName === "string" && props.parentBlockName.trim().length > 0) &&
            !(typeof props.parentBlockId === "string" && props.parentBlockId.trim().length > 0);
    });
    const inferenceEntities = topLevel.length >= 5 ? topLevel : (raw.Entities ?? []);
    const xs = [];
    const ys = [];
    const textHeights = [];
    let metricEvidence = 0;
    let codedRouteEvidence = 0;
    for (const entity of inferenceEntities) {
        for (const point of entity.Points ?? []) {
            if (Number.isFinite(point.X))
                xs.push(point.X);
            if (Number.isFinite(point.Y))
                ys.push(point.Y);
        }
        const props = entity.Properties ?? {};
        const height = Number(props.height ?? props.textHeight);
        if (Number.isFinite(height) && height > 0)
            textHeights.push(height);
        const searchable = [
            props.text, props.contents, props.lineTypePatternText, props.lineTypeDescription,
            props.lineTypeName, entity.Layer,
        ].filter((value) => typeof value === "string").join(" ");
        if (/(?:\bPP\s*\d{2,3}\b|\bPVC\s*\d{2,3}\b|\bDN\s*\d{2,3}\b|\b(?:CM|CB|VM|CD|CT)\b|m[²2]|l\/s)/i.test(searchable)) {
            metricEvidence += 1;
        }
        if (/(?:52|53)?(?:CM|CB|VM|CD|CT|CP)(?:\d|\b)/i.test(searchable)) {
            codedRouteEvidence += 1;
        }
    }
    if (xs.length < 2 || ys.length < 2)
        return 1;
    const extent = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    const medianTextHeight = medianNumber(textHeights);
    const plausibleMeterSheet = extent >= 3 && extent <= 500;
    const plausibleMeterText = medianTextHeight !== undefined && medianTextHeight >= 0.005 && medianTextHeight <= 2;
    if (plausibleMeterSheet && metricEvidence >= 3 && plausibleMeterText)
        return 1000;
    /* Strong MEP linetype evidence is an additional guard for sheets where text is
     * sparse.  We still require a meter-like drawing span to avoid scaling real-mm DWGs. */
    if (plausibleMeterSheet && codedRouteEvidence >= 12 && (medianTextHeight === undefined || medianTextHeight <= 2)) {
        return 1000;
    }
    return 1;
};
export class JsonCadReader {
    async read(path) {
        const json = await readFile(path, "utf8");
        return this.parse(json);
    }
    parse(json) {
        const raw = JSON.parse(json);
        const inferredScaleToMm = inferUnknownBridgeScaleToMm(raw);
        const mapEntities = (source) => source.map((entity) => {
            const properties = { ...(entity.Properties ?? {}), sourceEntityType: entity.Type };
            // AutoCAD MTEXT carries visual formatting commands in the DXF text
            // stream (\A1;, \fArial...;, \W1.0;, \P etc.). 2.3.7.1 passed
            // those commands directly to the semantic parser and the SVG viewer,
            // which both corrupted labels and covered the plan with raw codes.
            for (const key of ["text", "contents"]) {
                const rawValue = properties[key];
                if (typeof rawValue !== "string")
                    continue;
                const normalized = normalizeAutoCadText(rawValue);
                if (normalized !== rawValue && typeof properties.rawText !== "string") {
                    properties.rawText = rawValue;
                }
                properties[key] = normalized;
            }
            if (inferredScaleToMm !== 1) {
                if (typeof properties.radius === "number")
                    properties.radius *= inferredScaleToMm;
                if (typeof properties.height === "number")
                    properties.height *= inferredScaleToMm;
                if (typeof properties.textHeight === "number")
                    properties.textHeight *= inferredScaleToMm;
                if (typeof properties.curveLengthMm === "number")
                    properties.curveLengthMm *= inferredScaleToMm;
                properties.unitInference = "meters-from-unitless-autocad-geometry";
                properties.unitScaleToMm = inferredScaleToMm;
            }
            return {
                id: entity.Id,
                type: entity.Type.toLowerCase(),
                layer: entity.Layer,
                points: entity.Points.map((point) => ({
                    x: point.X * inferredScaleToMm,
                    y: point.Y * inferredScaleToMm,
                    z: point.Z * inferredScaleToMm,
                })),
                properties,
            };
        });
        const layouts = (raw.Layouts ?? []).map((layout) => ({
            name: layout.Name,
            tabOrder: layout.TabOrder,
            viewports: (layout.Viewports ?? []).map((viewport) => ({
                id: viewport.Id,
                name: viewport.Name,
                number: viewport.Number,
                layoutName: viewport.LayoutName ||
                    layout.Name,
                modelBounds: viewport.ModelBounds
                    ? {
                        minX: viewport.ModelBounds.MinX * inferredScaleToMm,
                        minY: viewport.ModelBounds.MinY * inferredScaleToMm,
                        maxX: viewport.ModelBounds.MaxX * inferredScaleToMm,
                        maxY: viewport.ModelBounds.MaxY * inferredScaleToMm,
                    }
                    : undefined,
                paperCenterX: viewport.PaperCenterX,
                paperCenterY: viewport.PaperCenterY,
                paperWidth: viewport.PaperWidth,
                paperHeight: viewport.PaperHeight,
                viewCenterX: viewport.ViewCenterX === undefined
                    ? undefined
                    : viewport.ViewCenterX * inferredScaleToMm,
                viewCenterY: viewport.ViewCenterY === undefined
                    ? undefined
                    : viewport.ViewCenterY * inferredScaleToMm,
                viewTargetX: viewport.ViewTargetX === undefined
                    ? undefined
                    : viewport.ViewTargetX * inferredScaleToMm,
                viewTargetY: viewport.ViewTargetY === undefined
                    ? undefined
                    : viewport.ViewTargetY * inferredScaleToMm,
                viewTargetZ: viewport.ViewTargetZ === undefined
                    ? undefined
                    : viewport.ViewTargetZ * inferredScaleToMm,
                viewHeight: viewport.ViewHeight === undefined
                    ? undefined
                    : viewport.ViewHeight * inferredScaleToMm,
                viewWidth: viewport.ViewWidth === undefined
                    ? undefined
                    : viewport.ViewWidth * inferredScaleToMm,
                twistAngle: viewport.TwistAngle,
                customScale: viewport.CustomScale,
                locked: viewport.Locked,
            })),
        }));
        return {
            name: raw.Name,
            entities: mapEntities(raw.Entities),
            previewEntities: mapEntities(raw.PreviewEntities ?? raw.Entities),
            paperSpaceEntities: mapEntities(raw.PaperSpaceEntities ?? []),
            layouts,
        };
    }
}
//# sourceMappingURL=json-cad-reader.js.map