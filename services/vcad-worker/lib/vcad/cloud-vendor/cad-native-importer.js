const LIBREDWG_VERSION = "0.7.9";
// WASCO installs LibreDWG as an npm dependency. Keep these as runtime strings
// so Turbopack does not try to resolve the legacy standalone V-CAD vendor paths.
const LIBREDWG_LOCAL_MODULE_URL = "@mlightcad/libredwg-web";
const LIBREDWG_LOCAL_WASM_BASE_URL = "node_modules/@mlightcad/libredwg-web/wasm/";
const LIBREDWG_CDN_MODULE_URL =
  `https://cdn.jsdelivr.net/npm/@mlightcad/libredwg-web@${LIBREDWG_VERSION}/dist/libredwg-web.js`;
const LIBREDWG_CDN_WASM_BASE_URL =
  `https://cdn.jsdelivr.net/npm/@mlightcad/libredwg-web@${LIBREDWG_VERSION}/wasm/`;

const MAX_BLOCK_DEPTH = 32;
const MAX_BLOCK_ARRAY_INSTANCES = 2000;
const EPSILON = 1e-9;

let libreDwgRuntimePromise;

const asArray = (value) =>
  Array.isArray(value)
    ? value
    : [];

const number = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed)
    ? parsed
    : fallback;
};

const string = (value, fallback = "") =>
  typeof value === "string"
    ? value
    : value === undefined || value === null
      ? fallback
      : String(value);

/*
 * LibreDWG uses BigInt for several DWG identifiers/handles.
 * V-CAD sends the normalized document to /api/analyze as JSON,
 * therefore every value that survives normalization must be
 * JSON-compatible. Keep 64-bit identifiers lossless by converting
 * BigInt to decimal strings instead of Number.
 */
const jsonSafeValue = (
  value,
  seen = new WeakSet(),
) => {
  if (typeof value === "bigint") {
    return value.toString();
  }

  if (
    value === null ||
    value === undefined ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (
    typeof value === "function" ||
    typeof value === "symbol"
  ) {
    return undefined;
  }

  if (Array.isArray(value)) {
    if (seen.has(value)) {
      return undefined;
    }

    seen.add(value);

    const result =
      value.map((item) => {
        const normalized =
          jsonSafeValue(
            item,
            seen,
          );

        return normalized === undefined
          ? null
          : normalized;
      });

    seen.delete(value);

    return result;
  }

  if (
    typeof ArrayBuffer !== "undefined" &&
    ArrayBuffer.isView?.(value)
  ) {
    return Array.from(value).map(
      (item) =>
        jsonSafeValue(
          item,
          seen,
        ),
    );
  }

  if (typeof value === "object") {
    if (seen.has(value)) {
      return undefined;
    }

    seen.add(value);

    const result = {};

    for (const [key, item] of Object.entries(value)) {
      const normalized =
        jsonSafeValue(
          item,
          seen,
        );

      if (normalized !== undefined) {
        result[key] =
          normalized;
      }
    }

    seen.delete(value);

    return result;
  }

  return String(value);
};

const firstDefined = (...values) =>
  values.find(
    (value) =>
      value !== undefined &&
      value !== null,
  );


/*
 * AutoCAD INSUNITS -> millimetres. V-CAD keeps one internal geometric unit:
 * millimetres. This protects takeoff lengths and spatial tolerances from drawings
 * authored in metres, centimetres, inches, feet, etc.
 * INSUNITS=0 means "unspecified" and must be resolved by the user before analysis.
 */
const DRAWING_UNIT_BY_INSUNITS = new Map([
  [0, { code: 0, name: "unspecified", symbol: "", mm: undefined }],
  [1, { code: 1, name: "inches", symbol: "in", mm: 25.4 }],
  [2, { code: 2, name: "feet", symbol: "ft", mm: 304.8 }],
  [3, { code: 3, name: "miles", symbol: "mi", mm: 1609344 }],
  [4, { code: 4, name: "millimetres", symbol: "mm", mm: 1 }],
  [5, { code: 5, name: "centimetres", symbol: "cm", mm: 10 }],
  [6, { code: 6, name: "metres", symbol: "m", mm: 1000 }],
  [7, { code: 7, name: "kilometres", symbol: "km", mm: 1000000 }],
  [8, { code: 8, name: "microinches", symbol: "uin", mm: 0.0000254 }],
  [9, { code: 9, name: "mils", symbol: "mil", mm: 0.0254 }],
  [10, { code: 10, name: "yards", symbol: "yd", mm: 914.4 }],
  [11, { code: 11, name: "angstroms", symbol: "A", mm: 1e-7 }],
  [12, { code: 12, name: "nanometres", symbol: "nm", mm: 1e-6 }],
  [13, { code: 13, name: "microns", symbol: "um", mm: 0.001 }],
  [14, { code: 14, name: "decimetres", symbol: "dm", mm: 100 }],
  [15, { code: 15, name: "dekametres", symbol: "dam", mm: 10000 }],
  [16, { code: 16, name: "hectometres", symbol: "hm", mm: 100000 }],
  [17, { code: 17, name: "gigametres", symbol: "Gm", mm: 1e12 }],
  [18, { code: 18, name: "astronomical-units", symbol: "AU", mm: 1.495978707e14 }],
  [19, { code: 19, name: "light-years", symbol: "ly", mm: 9.4607304725808e18 }],
  [20, { code: 20, name: "parsecs", symbol: "pc", mm: 3.0856775814913673e19 }],
]);

const normalizeInsUnitsValue = (value) => {
  if (value && typeof value === "object") {
    return normalizeInsUnitsValue(firstDefined(
      value.value,
      value.Value,
      value.intValue,
      value.integer,
      value.code,
    ));
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) && DRAWING_UNIT_BY_INSUNITS.has(parsed)
    ? parsed
    : undefined;
};

const findInsUnitsInObject = (value, depth = 0, seen = new WeakSet()) => {
  if (!value || typeof value !== "object" || depth > 5 || seen.has(value)) return undefined;
  seen.add(value);
  for (const [key, child] of Object.entries(value)) {
    if (/^\$?INSUNITS$/i.test(key)) {
      const parsed = normalizeInsUnitsValue(child);
      if (parsed !== undefined) return parsed;
    }
  }
  for (const [key, child] of Object.entries(value)) {
    if (!/(?:header|variable|var|setting|system)/i.test(key)) continue;
    const parsed = findInsUnitsInObject(child, depth + 1, seen);
    if (parsed !== undefined) return parsed;
  }
  return undefined;
};

const drawingUnitInfo = (database, overrideInsUnits) => {
  const code = normalizeInsUnitsValue(overrideInsUnits) ?? findInsUnitsInObject(database);
  if (code === undefined || code === 0) {
    return {
      code: code ?? 0,
      name: "unspecified",
      symbol: "",
      mm: 1,
      status: "unknown",
      source: code === 0 ? "INSUNITS=0" : "missing",
    };
  }
  const unit = DRAWING_UNIT_BY_INSUNITS.get(code);
  return {
    ...unit,
    status: "resolved",
    source: "INSUNITS",
  };
};

const normalizedUnitAlias = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");

const drawingUnitFromUserValue = (value) => {
  const alias = normalizedUnitAlias(value);
  const aliases = new Map([
    ["mm", 4], ["millimeter", 4], ["millimeters", 4], ["milimetru", 4], ["milimetri", 4],
    ["cm", 5], ["centimeter", 5], ["centimeters", 5], ["centimetru", 5], ["centimetri", 5],
    ["m", 6], ["meter", 6], ["meters", 6], ["metru", 6], ["metri", 6],
    ["in", 1], ["inch", 1], ["inches", 1], ["tol", 1],
    ["ft", 2], ["foot", 2], ["feet", 2], ["picior", 2], ["picioare", 2],
  ]);
  const numeric = Number(alias);
  const code = aliases.get(alias) ?? (Number.isInteger(numeric) ? numeric : undefined);
  const unit = code === undefined ? undefined : DRAWING_UNIT_BY_INSUNITS.get(code);
  return unit?.mm ? unit : undefined;
};


const medianNumber = (values) => {
  const finite = values
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value))
    .sort((a, b) => a - b);
  if (finite.length === 0) return undefined;
  const middle = Math.floor(finite.length / 2);
  return finite.length % 2 === 0
    ? (finite[middle - 1] + finite[middle]) / 2
    : finite[middle];
};

const quantileNumber = (values, q) => {
  const finite = values
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value))
    .sort((a, b) => a - b);
  if (finite.length === 0) return undefined;
  if (finite.length === 1) return finite[0];
  const clamped = Math.max(0, Math.min(1, Number(q)));
  const index = (finite.length - 1) * clamped;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return finite[lower];
  const t = index - lower;
  return finite[lower] * (1 - t) + finite[upper] * t;
};

/**
 * Infer a useful unit only when INSUNITS is unknown and the geometry is strongly
 * self-consistent. This is intentionally conservative: ambiguous drawings still
 * fall back to the explicit user prompt.
 *
 * Real Romanian MEP plans are often authored in metres while INSUNITS remains 0.
 * In that convention a building is typically tens of drawing units wide and
 * model-space annotation heights are around 0.05..0.25. Treating those values as
 * millimetres is what produced the bogus 0.127 m SAN-CM quantity.
 */
export const inferDrawingUnitFromGeometry = (normalizedDocument) => {
  if (!normalizedDocument || typeof normalizedDocument !== "object") return undefined;
  if (normalizedDocument.NativeImport?.unitStatus !== "unknown") return undefined;

  const entities = asArray(normalizedDocument.Entities)
    .filter((entity) => entity && typeof entity === "object")
    .filter((entity) => String(entity.Properties?.space ?? "model").toLowerCase() !== "paper");
  if (entities.length < 4) return undefined;

  const xs = [];
  const ys = [];
  const textHeights = [];
  const segmentLengths = [];
  const routeXs = [];
  const routeYs = [];
  const routeSegmentLengths = [];
  let metricEvidence = 0;
  let metricRouteEvidence = 0;
  let routeEvidence = 0;

  for (const entity of entities) {
    const points = asArray(entity.Points);
    for (const point of points) {
      const x = Number(point?.X);
      const y = Number(point?.Y);
      if (Number.isFinite(x)) xs.push(x);
      if (Number.isFinite(y)) ys.push(y);
    }

    const properties = entity.Properties ?? {};
    const height = Number(properties.height ?? properties.textHeight);
    if (Number.isFinite(height) && height > 0) textHeights.push(height);

    if ((entity.Type === "LINE" || entity.Type === "POLYLINE") && points.length >= 2) {
      for (let index = 1; index < points.length; index += 1) {
        const a = points[index - 1];
        const b = points[index];
        const dx = Number(b?.X) - Number(a?.X);
        const dy = Number(b?.Y) - Number(a?.Y);
        const length = Math.hypot(dx, dy);
        if (Number.isFinite(length) && length > 0) segmentLengths.push(length);
      }
    }

    const searchable = [
      properties.text,
      properties.contents,
      properties.routeCodeHint,
      properties.resolvedLayerName,
      properties.effectiveLayerName,
      properties.lineTypePatternText,
      properties.lineTypeDescription,
      properties.lineTypeName,
      entity.Layer,
      entity.layer,
    ].filter((value) => typeof value === "string").join(" ");
    if (/(?:\bPP\s*\d{2,3}\b|\bPVC\s*\d{2,3}\b|\bDN\s*\d{2,3}\b|\b(?:CM|CB|VM|CD|CT)\b|m[²2]|l\/s)/i.test(searchable)) {
      metricEvidence += 1;
    }

    const routeLike = /(?:D52[-_ ]?(?:CM|CMBUC|CV|CDS?|CP)|PLUV|CANAL.*VENT|VENT.*CANAL|CONDENS|\b(?:CM|CB|VM|CD|CT)\b|52(?:CM|CB|VM|CD|CT)\d*)/i.test(searchable);
    const strongMetricRoute = /(?:D52[-_ ]|\bDN\s*\d{2,4}\b|\b(?:PP|PVC)\s*\d{2,4}\b|52(?:CM|CB|VM|CD|CT)\d*)/i.test(searchable);
    if (routeLike && (entity.Type === "LINE" || entity.Type === "POLYLINE" || entity.Type === "ARC")) {
      routeEvidence += 1;
      if (strongMetricRoute) metricRouteEvidence += 1;
      for (const point of points) {
        const x = Number(point?.X);
        const y = Number(point?.Y);
        if (Number.isFinite(x)) routeXs.push(x);
        if (Number.isFinite(y)) routeYs.push(y);
      }
      if ((entity.Type === "LINE" || entity.Type === "POLYLINE") && points.length >= 2) {
        for (let index = 1; index < points.length; index += 1) {
          const a = points[index - 1];
          const b = points[index];
          const length = Math.hypot(Number(b?.X) - Number(a?.X), Number(b?.Y) - Number(a?.Y));
          if (Number.isFinite(length) && length > 0) routeSegmentLengths.push(length);
        }
      }
    }
  }

  if (xs.length < 2 || ys.length < 2) return undefined;
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const extent = Math.max(maxX - minX, maxY - minY);
  const medianTextHeight = medianNumber(textHeights);
  const medianSegmentLength = medianNumber(segmentLengths);

  const result = (unit, confidence, reason) => ({
    unit,
    confidence,
    reason,
    diagnostics: {
      extent,
      medianTextHeight,
      medianSegmentLength,
      metricEvidence,
    },
  });

  // Metres: building extents of a few/tens/hundreds of units plus model text in
  // hundredths/tenths of a unit. Require metric evidence to avoid guessing feet.
  if (
    metricEvidence >= 3 &&
    extent >= 3 && extent <= 500 &&
    medianTextHeight !== undefined && medianTextHeight >= 0.005 && medianTextHeight <= 2
  ) {
    return result(
      "m",
      0.99,
      `geometrie metrică în metri: extindere ${extent.toFixed(3)}, text median ${medianTextHeight.toFixed(4)}`,
    );
  }

  // Millimetres: same physical scale represented directly in mm.
  if (
    extent >= 3000 && extent <= 1000000 &&
    medianTextHeight !== undefined && medianTextHeight >= 5 && medianTextHeight <= 1000
  ) {
    return result(
      "mm",
      metricEvidence >= 1 ? 0.97 : 0.92,
      `geometrie compatibilă cu milimetri: extindere ${extent.toFixed(1)}, text median ${medianTextHeight.toFixed(2)}`,
    );
  }

  // Centimetres are less common, but a dedicated range prevents forcing mm/m.
  if (
    metricEvidence >= 1 &&
    extent >= 300 && extent < 30000 &&
    medianTextHeight !== undefined && medianTextHeight >= 0.5 && medianTextHeight < 10
  ) {
    return result(
      "cm",
      0.9,
      `geometrie compatibilă cu centimetri: extindere ${extent.toFixed(1)}, text median ${medianTextHeight.toFixed(2)}`,
    );
  }

  // Cloud DWG fallback: architectural XREF annotations can dominate the text-height
  // median even when the actual MEP network is authored in metres. Infer from
  // route-coded MEP geometry only (CM/CB/VM/CT/D52/PLUV/etc.), which mirrors the
  // evidence used by the sanitary takeoff engine and avoids using the title block.
  if (routeEvidence >= 8 && routeXs.length >= 2 && routeYs.length >= 2) {
    let routeMinX = Infinity;
    let routeMaxX = -Infinity;
    let routeMinY = Infinity;
    let routeMaxY = -Infinity;
    for (const x of routeXs) { if (x < routeMinX) routeMinX = x; if (x > routeMaxX) routeMaxX = x; }
    for (const y of routeYs) { if (y < routeMinY) routeMinY = y; if (y > routeMaxY) routeMaxY = y; }
    const routeExtent = Math.max(routeMaxX - routeMinX, routeMaxY - routeMinY);
    // Use a robust 5%-95% extent as the decisive signal. Real DWGs frequently
    // contain a few XREF/legend entities at remote coordinates; min/max alone can
    // make a metre-authored 50 m plan look hundreds of thousands of units wide.
    const q05x = quantileNumber(routeXs, 0.05);
    const q95x = quantileNumber(routeXs, 0.95);
    const q05y = quantileNumber(routeYs, 0.05);
    const q95y = quantileNumber(routeYs, 0.95);
    const robustRouteExtent = [q05x, q95x, q05y, q95y].every((value) => Number.isFinite(value))
      ? Math.max(Number(q95x) - Number(q05x), Number(q95y) - Number(q05y))
      : routeExtent;
    const medianRouteSegmentLength = medianNumber(routeSegmentLengths);
    const p75RouteSegmentLength = quantileNumber(routeSegmentLengths, 0.75);
    const p90RouteSegmentLength = quantileNumber(routeSegmentLengths, 0.90);
    const p95RouteSegmentLength = quantileNumber(routeSegmentLengths, 0.95);
    const routeTotalLength = routeSegmentLengths.reduce((sum, value) => sum + (Number.isFinite(Number(value)) ? Number(value) : 0), 0);

    // LibreDWG can expand complex linetypes into hundreds of tiny child LINEs.
    // On real sanitary plans those fragments can dominate the median even though
    // the authoritative route geometry is still present in the upper quantiles.
    // A D52/DN/PP/PVC route family is unambiguously metric, so for INSUNITS=0 we
    // may safely use robust plan extent + upper route-length quantiles instead of
    // letting linetype glyph fragments force the drawing to remain unresolved.
    const metreSegmentsPlausible =
      (medianRouteSegmentLength !== undefined && medianRouteSegmentLength >= 0.005 && medianRouteSegmentLength <= 25) ||
      (routeEvidence >= 20 && metricRouteEvidence >= 3 && p90RouteSegmentLength !== undefined && p90RouteSegmentLength >= 0.005 && p90RouteSegmentLength <= 50) ||
      (routeEvidence >= 20 && metricRouteEvidence >= 3 && routeTotalLength >= 1 && routeTotalLength <= 10000);

    if (robustRouteExtent >= 3 && robustRouteExtent <= 500 && metreSegmentsPlausible) {
      const fragmentRescue = !(medianRouteSegmentLength !== undefined && medianRouteSegmentLength >= 0.005);
      return {
        ...result(
          "m",
          0.999,
          fragmentRescue
            ? `geometrie MEP metrică în metri, recuperată din fragmente de linetype: extindere robustă ${robustRouteExtent.toFixed(3)}, p90 segment ${Number(p90RouteSegmentLength ?? 0).toFixed(4)}`
            : `geometrie MEP codificată în metri: extindere robustă ${robustRouteExtent.toFixed(3)}, segment median ${medianRouteSegmentLength.toFixed(4)}`,
        ),
        diagnostics: {
          ...result("m", 0.999, "").diagnostics,
          routeEvidence,
          metricRouteEvidence,
          routeExtent,
          robustRouteExtent,
          medianRouteSegmentLength,
          p75RouteSegmentLength,
          p90RouteSegmentLength,
          p95RouteSegmentLength,
          routeTotalLength,
          fragmentRescue,
        },
      };
    }
    if (
      robustRouteExtent >= 3000 && robustRouteExtent <= 1000000 &&
      medianRouteSegmentLength !== undefined && medianRouteSegmentLength >= 10
    ) {
      return {
        ...result("mm", 0.995, `geometrie MEP codificată în milimetri: extindere robustă ${robustRouteExtent.toFixed(1)}, segment median ${medianRouteSegmentLength.toFixed(2)}`),
        diagnostics: {
          ...result("mm", 0.995, "").diagnostics,
          routeEvidence,
          metricRouteEvidence,
          routeExtent,
          robustRouteExtent,
          medianRouteSegmentLength,
          p75RouteSegmentLength,
          p90RouteSegmentLength,
          p95RouteSegmentLength,
          routeTotalLength,
        },
      };
    }
  }

  return undefined;
};

const scaleTransform = (scale) => ({
  a: scale,
  b: 0,
  c: 0,
  d: scale,
  tx: 0,
  ty: 0,
  sz: scale,
  tz: 0,
  rotation: 0,
});

const transformLength = (value, transform) => {
  const sx = Math.hypot(transform.a, transform.b);
  const sy = Math.hypot(transform.c, transform.d);
  const planarScale = (sx + sy) / 2;
  return Number(value) * (Number.isFinite(planarScale) && planarScale > 0 ? planarScale : 1);
};

const point = (
  value,
  fallbackZ = 0,
) => {
  if (!value || typeof value !== "object") {
    return undefined;
  }

  const nested = firstDefined(
    value.point,
    value.position,
    value.location,
    value.vertex,
    value.coordinates,
  );

  if (
    nested &&
    nested !== value
  ) {
    return point(
      nested,
      fallbackZ,
    );
  }

  const x = firstDefined(
    value.x,
    value.X,
    value[0],
  );
  const y = firstDefined(
    value.y,
    value.Y,
    value[1],
  );

  if (
    !Number.isFinite(Number(x)) ||
    !Number.isFinite(Number(y))
  ) {
    return undefined;
  }

  const z = firstDefined(
    value.z,
    value.Z,
    value[2],
    fallbackZ,
  );

  return {
    x: Number(x),
    y: Number(y),
    z:
      Number.isFinite(Number(z))
        ? Number(z)
        : fallbackZ,
  };
};

const identityTransform = () => ({
  a: 1,
  b: 0,
  c: 0,
  d: 1,
  tx: 0,
  ty: 0,
  sz: 1,
  tz: 0,
  rotation: 0,
});

const composeTransform = (
  outer,
  inner,
) => ({
  a:
    outer.a * inner.a +
    outer.c * inner.b,
  b:
    outer.b * inner.a +
    outer.d * inner.b,
  c:
    outer.a * inner.c +
    outer.c * inner.d,
  d:
    outer.b * inner.c +
    outer.d * inner.d,
  tx:
    outer.a * inner.tx +
    outer.c * inner.ty +
    outer.tx,
  ty:
    outer.b * inner.tx +
    outer.d * inner.ty +
    outer.ty,
  sz:
    outer.sz * inner.sz,
  tz:
    outer.sz * inner.tz +
    outer.tz,
  rotation:
    outer.rotation +
    inner.rotation,
});

const normalizeAngleRadians = (
  value,
) => {
  const angle = number(
    value,
    0,
  );

  if (
    Math.abs(angle) >
    Math.PI * 4
  ) {
    return (
      angle * Math.PI / 180
    );
  }

  return angle;
};

const insertTransform = (
  insert,
  blockRecord,
  rowIndex = 0,
  columnIndex = 0,
) => {
  const insertion =
    point(
      firstDefined(
        insert.insertionPoint,
        insert.insertPoint,
        insert.position,
        insert.startPoint,
      ),
    ) ?? {
      x: 0,
      y: 0,
      z: 0,
    };

  const base =
    point(
      firstDefined(
        blockRecord?.basePoint,
        blockRecord?.origin,
        blockRecord?.insertionBasePoint,
      ),
    ) ?? {
      x: 0,
      y: 0,
      z: 0,
    };

  const sx = number(
    firstDefined(
      insert.xScale,
      insert.scaleX,
      insert.scale?.x,
    ),
    1,
  );
  const sy = number(
    firstDefined(
      insert.yScale,
      insert.scaleY,
      insert.scale?.y,
    ),
    1,
  );
  const sz = number(
    firstDefined(
      insert.zScale,
      insert.scaleZ,
      insert.scale?.z,
    ),
    1,
  );

  const rotation =
    normalizeAngleRadians(
      insert.rotation,
    );

  const cos =
    Math.cos(rotation);
  const sin =
    Math.sin(rotation);

  const columnSpacing =
    number(
      insert.columnSpacing,
      0,
    );
  const rowSpacing =
    number(
      insert.rowSpacing,
      0,
    );

  const localArrayX =
    columnIndex *
    columnSpacing;
  const localArrayY =
    rowIndex *
    rowSpacing;

  const translatedBaseX =
    -base.x +
    localArrayX;
  const translatedBaseY =
    -base.y +
    localArrayY;

  return {
    a:
      cos * sx,
    b:
      sin * sx,
    c:
      -sin * sy,
    d:
      cos * sy,
    tx:
      insertion.x +
      cos * sx * translatedBaseX -
      sin * sy * translatedBaseY,
    ty:
      insertion.y +
      sin * sx * translatedBaseX +
      cos * sy * translatedBaseY,
    sz,
    tz:
      insertion.z -
      base.z * sz,
    rotation,
  };
};

const transformPoint = (
  input,
  transform,
) => ({
  x:
    transform.a * input.x +
    transform.c * input.y +
    transform.tx,
  y:
    transform.b * input.x +
    transform.d * input.y +
    transform.ty,
  z:
    transform.sz *
      number(
        input.z,
        0,
      ) +
    transform.tz,
});

const bridgePoint = (
  input,
) => ({
  X: input.x,
  Y: input.y,
  Z: number(
    input.z,
    0,
  ),
});

const tableEntries = (
  table,
) => {
  if (Array.isArray(table)) {
    return table;
  }

  if (!table || typeof table !== "object") {
    return [];
  }

  for (const key of [
    "entries",
    "records",
    "items",
    "values",
  ]) {
    if (
      Array.isArray(
        table[key],
      )
    ) {
      return table[key];
    }
  }

  return [];
};

const blockRecords = (
  database,
) => {
  const tables =
    database?.tables ?? {};

  return [
    ...tableEntries(
      tables.BLOCK_RECORD,
    ),
    ...tableEntries(
      tables.blockRecords,
    ),
  ].filter(Boolean);
};

const blockEntities = (
  record,
) =>
  asArray(
    firstDefined(
      record?.entities,
      record?.ownedEntities,
      record?.entityList,
    ),
  );

/*
 * Complex AutoCAD linetypes can render literal route codes (CM/CB/VM/CD, etc.)
 * from the LTYPE dash definition. Those characters are NOT TEXT entities, so a
 * takeoff engine that only reads entity.text or the raw ltype handle will miss
 * exactly the single-line sanitary convention used in many Romanian MEP plans.
 * Resolve the entity ltype handle to its table record and preserve both the
 * linetype name and any embedded dash text.
 */
const lineTypeRecords = (database) => {
  const result = [];
  const seen = new Set();
  const push = (record) => {
    if (!record || typeof record !== "object" || seen.has(record)) return;
    seen.add(record);
    result.push(record);
  };

  for (const [key, table] of Object.entries(database?.tables ?? {})) {
    if (!/(?:^|_)(?:LTYPE|LINETYPE)(?:$|_)/i.test(key)) continue;
    for (const record of tableEntries(table)) push(record);
  }

  for (const [key, collection] of Object.entries(database?.objects ?? {})) {
    if (!/(?:LTYPE|LINETYPE)/i.test(key)) continue;
    for (const record of tableEntries(collection)) push(record);
    for (const record of asArray(collection)) push(record);
  }

  return result;
};

const handleReferenceKeys = (value, depth = 0) => {
  if (value === undefined || value === null || depth > 3) return [];
  if (["string", "number", "bigint"].includes(typeof value)) {
    const raw = string(value).trim();
    return raw ? [raw, raw.toUpperCase(), raw.toLowerCase()] : [];
  }
  if (typeof value !== "object") return [];
  const keys = [];
  for (const name of [
    "handle", "id", "objectId", "objectID", "absolute_ref", "absoluteRef",
    "value", "ref", "reference", "softId", "hardId", "target", "object", "obj",
  ]) {
    if (value[name] !== undefined) keys.push(...handleReferenceKeys(value[name], depth + 1));
  }
  return [...new Set(keys)];
};

const ltypeDashText = (record) => {
  const values = [];
  const visit = (value, depth = 0) => {
    if (value === undefined || value === null || depth > 4) return;
    if (typeof value === "string") {
      const text = cleanMText(value);
      if (text && /[A-Za-z]/.test(text)) values.push(text);
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) visit(item, depth + 1);
      return;
    }
    if (typeof value !== "object") return;
    for (const [key, child] of Object.entries(value)) {
      if (/(?:text|string|value|contents?|label)/i.test(key)) visit(child, depth + 1);
    }
  };
  visit(firstDefined(record?.dashes, record?.dash, record?.segments, record?.pattern));
  return [...new Set(values)].join(" ").trim();
};

const lineTypeLookup = (database) => {
  const byName = new Map();
  const byId = new Map();
  for (const record of lineTypeRecords(database)) {
    const name = string(firstDefined(record?.name, record?.entryName, record?.ltypeName)).trim();
    if (name) byName.set(name.toUpperCase(), record);
    for (const key of handleReferenceKeys(firstDefined(record?.handle, record?.id, record?.objectId, record?.objectID))) {
      byId.set(key, record);
    }
  }
  return { byName, byId };
};

const resolvedLineTypeInfo = (entity, context) => {
  const rawReference = firstDefined(
    entity?.ltype,
    entity?.lineType,
    entity?.linetype,
    entity?.ltypeHandle,
    entity?.lineTypeHandle,
  );
  const objectName = rawReference && typeof rawReference === "object"
    ? string(firstDefined(rawReference.name, rawReference.entryName, rawReference.ltypeName)).trim()
    : "";
  const directName = string(firstDefined(
    entity?.lineTypeName,
    entity?.linetypeName,
    entity?.ltypeName,
    objectName,
  )).trim();

  let record = directName ? context.lineTypes?.byName?.get(directName.toUpperCase()) : undefined;
  if (!record) {
    for (const key of handleReferenceKeys(rawReference)) {
      record = context.lineTypes?.byId?.get(key);
      if (record) break;
    }
  }

  /* Resolve BYLAYER linetypes through the actual LAYER table record. */
  const directLooksByLayer = /^(?:BYLAYER|BY_LAYER)$/i.test(directName);
  if (!record || directLooksByLayer) {
    const layerInfo = resolvedLayerInfo(entity, context);
    const layerReference = layerInfo.layerLineType;
    let layerRecord;
    const layerRawName = layerReference && typeof layerReference === "object"
      ? string(firstDefined(layerReference.name, layerReference.entryName, layerReference.ltypeName)).trim()
      : (typeof layerReference === "string" ? layerReference.trim() : "");
    if (layerRawName && !/^(?:0X)?[0-9A-F]+$/i.test(layerRawName)) {
      layerRecord = context.lineTypes?.byName?.get(layerRawName.toUpperCase());
    }
    if (!layerRecord) {
      for (const key of handleReferenceKeys(layerReference)) {
        layerRecord = context.lineTypes?.byId?.get(key);
        if (layerRecord) break;
      }
    }
    if (layerRecord) record = layerRecord;
  }

  const rawString = typeof rawReference === "string" ? rawReference.trim() : "";
  const rawLooksLikeName = rawString && !/^(?:0X)?[0-9A-F]+$/i.test(rawString) && !/^(?:BYLAYER|BY_LAYER)$/i.test(rawString);
  const name = string(firstDefined(
    (!directLooksByLayer && directName) || undefined,
    record?.name,
    record?.entryName,
    rawLooksLikeName ? rawString : undefined,
  )).trim();
  const patternText = record
    ? ltypeDashText(record)
    : (rawReference && typeof rawReference === "object" ? ltypeDashText(rawReference) : "");
  const description = string(firstDefined(
    record?.description,
    record?.desc,
    rawReference && typeof rawReference === "object" ? rawReference.description : undefined,
  )).trim();

  return {
    ...(name ? { name } : {}),
    ...(patternText ? { patternText } : {}),
    ...(description ? { description } : {}),
    reference: jsonSafeValue(rawReference),
  };
};

/*
 * LibreDWG often exposes the common entity layer as a handle reference instead
 * of a ready-to-use name. Resolve that handle through the LAYER table. This is
 * essential for MEP drawings where routing identity and effective colour/linetype
 * are inherited from the layer (BYLAYER).
 */
const layerRecords = (database) => {
  const result = [];
  const seen = new Set();
  const push = (record) => {
    if (!record || typeof record !== "object" || seen.has(record)) return;
    seen.add(record);
    result.push(record);
  };

  for (const [key, table] of Object.entries(database?.tables ?? {})) {
    if (!/(?:^|_)(?:LAYER)(?:$|_)/i.test(key)) continue;
    for (const record of tableEntries(table)) push(record);
  }

  for (const [key, collection] of Object.entries(database?.objects ?? {})) {
    if (!/(?:^|_)(?:LAYER)(?:$|_)/i.test(key)) continue;
    for (const record of tableEntries(collection)) push(record);
    for (const record of asArray(collection)) push(record);
  }

  return result;
};

const layerLookup = (database) => {
  const byName = new Map();
  const byId = new Map();
  for (const record of layerRecords(database)) {
    const name = string(firstDefined(record?.name, record?.entryName, record?.layerName)).trim();
    if (name) byName.set(name.toUpperCase(), record);
    for (const key of handleReferenceKeys(firstDefined(record?.handle, record?.id, record?.objectId, record?.objectID))) {
      byId.set(key, record);
    }
  }
  return { byName, byId };
};

const resolvedLayerRecord = (entity, context) => {
  const rawReference = firstDefined(entity?.layer, entity?.layerHandle, entity?.layerId);
  const directName = string(firstDefined(
    entity?.layerName,
    rawReference && typeof rawReference === "string" && !/^(?:0X)?[0-9A-F]+$/i.test(rawReference)
      ? rawReference
      : undefined,
  )).trim();
  let record = directName ? context.layers?.byName?.get(directName.toUpperCase()) : undefined;
  if (!record) {
    for (const key of handleReferenceKeys(rawReference)) {
      record = context.layers?.byId?.get(key);
      if (record) break;
    }
  }
  return record;
};

const resolvedLayerInfo = (entity, context) => {
  const record = resolvedLayerRecord(entity, context);
  const rawReference = firstDefined(entity?.layer, entity?.layerHandle, entity?.layerId);
  const directName = string(firstDefined(
    entity?.layerName,
    rawReference && typeof rawReference === "string" && !/^(?:0X)?[0-9A-F]+$/i.test(rawReference)
      ? rawReference
      : undefined,
  )).trim();
  const name = string(firstDefined(directName || undefined, record?.name, record?.entryName, record?.layerName)).trim();
  const layerColor = firstDefined(record?.color, record?.colour, record?.trueColor, record?.truecolor);
  const layerColorIndex = firstDefined(
    record?.colorIndex,
    record?.colourIndex,
    layerColor && typeof layerColor === "object" ? firstDefined(layerColor.index, layerColor.colorIndex, layerColor.value) : undefined,
  );
  const layerLineType = firstDefined(record?.ltype, record?.lineType, record?.linetype, record?.ltypeHandle);
  return {
    ...(name ? { name } : {}),
    record,
    reference: jsonSafeValue(rawReference),
    layerColor: jsonSafeValue(layerColor),
    layerColorIndex: jsonSafeValue(layerColorIndex),
    layerLineType,
  };
};

const modelSpaceEntities = (
  database,
) => {
  const direct =
    asArray(
      database?.entities,
    );

  if (direct.length > 0) {
    return direct.filter(
      (entity) =>
        !entity?.isInPaperSpace,
    );
  }

  const modelRecord =
    blockRecords(database)
      .find(
        (record) =>
          /\*MODEL[_ ]SPACE/i.test(
            string(
              record?.name,
            ),
          ),
      );

  return blockEntities(
    modelRecord,
  );
};

const paperSpaceRecords = (
  database,
) =>
  blockRecords(database)
    .filter(
      (record) =>
        /\*PAPER[_ ]SPACE/i.test(
          string(
            record?.name,
          ),
        ),
    );

const databaseLayouts = (
  database,
) => {
  const objects =
    database?.objects ?? {};

  return [
    ...asArray(
      objects.LAYOUT,
    ),
    ...asArray(
      objects.layouts,
    ),
    ...asArray(
      database?.layouts,
    ),
  ].filter(Boolean);
};

const entityType = (
  entity,
) =>
  string(
    firstDefined(
      entity?.type,
      entity?.entityType,
      entity?.name,
    ),
    "UNKNOWN",
  )
    .toUpperCase()
    .replace(/^ACDB/, "")
    .replace(/[^A-Z0-9_]/g, "");

const entityLayer = (
  entity,
  inheritedLayer,
  context,
) => {
  const resolved = context ? resolvedLayerInfo(entity, context).name : undefined;
  const rawLayer = firstDefined(entity?.layerName, entity?.layer);
  const rawName = typeof rawLayer === "string" ? rawLayer : undefined;
  const layer = string(firstDefined(resolved, rawName), "0").trim() || "0";

  if (layer === "0" && inheritedLayer) {
    return inheritedLayer;
  }

  return layer || inheritedLayer || "0";
};

const entityHandle = (
  entity,
  fallback,
) =>
  string(
    firstDefined(
      entity?.handle,
      entity?.id,
      entity?.objectId,
      fallback,
    ),
    fallback,
  );

const pointFromVertex = (
  vertex,
  elevation = 0,
) =>
  point(
    firstDefined(
      vertex?.point,
      vertex?.position,
      vertex?.location,
      vertex,
    ),
    elevation,
  );

const flattenNumericPoints = (
  entity,
) => {
  const candidates = [
    entity?.points,
    entity?.vertices,
    entity?.fitPoints,
    entity?.controlPoints,
  ];

  for (const candidate of candidates) {
    if (!Array.isArray(candidate)) {
      continue;
    }

    const points =
      candidate
        .map(
          (item) =>
            pointFromVertex(
              item,
              number(
                entity?.elevation,
                0,
              ),
            ),
        )
        .filter(Boolean);

    if (points.length > 0) {
      return points;
    }
  }

  return [];
};

const sampleCircle = (
  center,
  radius,
  segments = 48,
) => {
  const result = [];

  for (
    let index = 0;
    index < segments;
    index++
  ) {
    const angle =
      index /
      segments *
      Math.PI *
      2;

    result.push({
      x:
        center.x +
        Math.cos(angle) *
        radius,
      y:
        center.y +
        Math.sin(angle) *
        radius,
      z:
        center.z,
    });
  }

  return result;
};

const sampleArc = (
  center,
  radius,
  startAngle,
  endAngle,
) => {
  let start =
    normalizeAngleRadians(
      startAngle,
    );
  let end =
    normalizeAngleRadians(
      endAngle,
    );

  while (end < start) {
    end +=
      Math.PI * 2;
  }

  const sweep =
    Math.max(
      0,
      end - start,
    );

  const segments =
    Math.max(
      4,
      Math.ceil(
        sweep /
        (Math.PI / 24),
      ),
    );

  const result = [];

  for (
    let index = 0;
    index <= segments;
    index++
  ) {
    const angle =
      start +
      sweep *
      index /
      segments;

    result.push({
      x:
        center.x +
        Math.cos(angle) *
        radius,
      y:
        center.y +
        Math.sin(angle) *
        radius,
      z:
        center.z,
    });
  }

  return result;
};

const cleanMText = (
  value,
) =>
  string(value)
    .replace(/\\P/g, "\n")
    .replace(/\\[A-Za-z][^;]*;/g, "")
    .replace(/[{}]/g, "")
    .trim();

const rawEntityProperties = (
  entity,
  context,
  originalType,
) => {
  const lineTypeInfo = resolvedLineTypeInfo(entity, context);
  const layerInfo = resolvedLayerInfo(entity, context);
  const rawColor = firstDefined(entity?.color, entity?.colour, entity?.trueColor, entity?.truecolor);
  const rawColorIndex = firstDefined(
    entity?.colorIndex,
    entity?.colourIndex,
    rawColor && typeof rawColor === "object" ? firstDefined(rawColor.index, rawColor.colorIndex, rawColor.value) : undefined,
  );
  const rawColorMethod = rawColor && typeof rawColor === "object"
    ? firstDefined(rawColor.method, rawColor.colorMethod)
    : undefined;
  const byLayerColor = rawColorIndex === 256 || /BYLAYER/i.test(string(rawColorMethod));
  const effectiveColorIndex = byLayerColor || rawColorIndex === undefined
    ? layerInfo.layerColorIndex
    : rawColorIndex;
  const effectiveColor = byLayerColor || rawColor === undefined
    ? layerInfo.layerColor
    : jsonSafeValue(rawColor);
  const resolvedRawLayerName = String(layerInfo.name ?? "").trim() || "0";
  const effectiveLayerName = entityLayer(entity, context.inheritedLayer, context);
  const layerInheritedFromInsert = Boolean(
    context.blockPath.length > 0 &&
    context.inheritedLayer &&
    ["", "0", "BYLAYER"].includes(resolvedRawLayerName.toUpperCase()) &&
    String(effectiveLayerName).trim().toUpperCase() !== resolvedRawLayerName.toUpperCase()
  );

  const properties = {
    nativeImport: true,
    nativeImportEngine:
      context.engine,
    originalType,
    rawLayerName: resolvedRawLayerName,
    effectiveLayerName,
    layerInheritedFromInsert,
    handle:
      entityHandle(
        entity,
        context.fallbackId,
      ),
    ownerBlockRecordSoftId:
      entity?.ownerBlockRecordSoftId,
    lineType:
      lineTypeInfo.name ?? (typeof entity?.lineType === "string" ? entity.lineType : undefined),
    lineTypeName:
      lineTypeInfo.name,
    lineTypePatternText:
      lineTypeInfo.patternText,
    lineTypeDescription:
      lineTypeInfo.description,
    lineTypeReference:
      lineTypeInfo.reference,
    lineTypeScale:
      firstDefined(entity?.lineTypeScale, entity?.linetypeScale, entity?.ltypeScale),
    lineweight:
      entity?.lineweight,
    color:
      jsonSafeValue(rawColor),
    colorIndex:
      jsonSafeValue(rawColorIndex),
    colorName:
      entity?.colorName,
    resolvedLayerName:
      layerInfo.name,
    layerReference:
      layerInfo.reference,
    layerColor:
      layerInfo.layerColor,
    layerColorIndex:
      layerInfo.layerColorIndex,
    effectiveColor:
      effectiveColor,
    effectiveColorIndex:
      jsonSafeValue(effectiveColorIndex),
    isVisible:
      entity?.isVisible,
    xdata:
      entity?.xdata,
  };

  if (
    context.blockPath.length > 0
  ) {
    const parent =
      context.blockPath[
        context.blockPath.length - 1
      ];

    properties.parentBlockId =
      parent.id;
    properties.parentBlockName =
      parent.name;
    properties.blockPath =
      context.blockPath.map(
        (item) =>
          item.name,
      );
    properties.blockPathIds =
      context.blockPath.map(
        (item) =>
          item.id,
      );
  }

  if (context.xrefName) {
    properties.xrefName =
      context.xrefName;
  }

  return Object.fromEntries(
    Object.entries(properties)
      .filter(
        ([, value]) =>
          value !== undefined,
      ),
  );
};

const makeBridgeEntity = ({
  entity,
  context,
  type,
  points,
  text,
  closed,
  radius,
  rotation,
  blockName,
  extraProperties = {},
}) => {
  if (
    !Array.isArray(points) ||
    points.length === 0
  ) {
    return undefined;
  }

  const transformedPoints =
    points.map(
      (item) =>
        transformPoint(
          item,
          context.transform,
        ),
    );

  const originalType =
    entityType(entity);
  const handle =
    entityHandle(
      entity,
      context.fallbackId,
    );
  const id =
    [
      ...context.blockPath.map(
        (item) =>
          item.id,
      ),
      handle,
    ].join("/");

  const transformedRotation =
    rotation === undefined
      ? undefined
      : normalizeAngleRadians(
          rotation,
        ) +
        context.transform.rotation;

  return {
    Id:
      id ||
      context.fallbackId,
    Type: type,
    Layer:
      entityLayer(
        entity,
        context.inheritedLayer,
        context,
      ),
    Points:
      transformedPoints.map(
        bridgePoint,
      ),
    Properties:
      jsonSafeValue({
        ...rawEntityProperties(
          entity,
          context,
          originalType,
        ),
        ...(text !== undefined
          ? {
              text,
              contents:
                text,
            }
          : {}),
        ...(closed !== undefined
          ? { closed }
          : {}),
        ...(radius !== undefined
          ? { radius: transformLength(radius, context.transform) }
          : {}),
        ...(transformedRotation !== undefined
          ? {
              rotation:
                transformedRotation,
            }
          : {}),
        ...(blockName
          ? {
              blockName,
            }
          : {}),
        ...extraProperties,
      }),
  };
};

const collectLeaderPoints = (
  entity,
) => {
  const direct =
    flattenNumericPoints(
      entity,
    );

  if (direct.length > 0) {
    return direct;
  }

  const result = [];

  const visit = (
    value,
    depth = 0,
  ) => {
    if (
      depth > 6 ||
      value === null ||
      value === undefined
    ) {
      return;
    }

    const candidate =
      point(value);

    if (candidate) {
      result.push(candidate);
      return;
    }

    if (Array.isArray(value)) {
      for (const item of value) {
        visit(
          item,
          depth + 1,
        );
      }
      return;
    }

    if (typeof value === "object") {
      for (const [key, child] of Object.entries(value)) {
        if (
          /point|vertex|landing|dogleg|leader/i.test(
            key,
          )
        ) {
          visit(
            child,
            depth + 1,
          );
        }
      }
    }
  };

  visit(entity);

  return result;
};

const entityToBridge = (
  entity,
  context,
) => {
  const type =
    entityType(entity);

  if (
    type === "INSERT" ||
    type === "MINSERT"
  ) {
    return [];
  }

  const layer =
    entityLayer(
      entity,
      context.inheritedLayer,
      context,
    );
  const localContext = {
    ...context,
    inheritedLayer:
      layer,
  };

  switch (type) {
    case "LINE": {
      const start =
        point(
          firstDefined(
            entity.startPoint,
            entity.start,
            entity.firstPoint,
            entity.p1,
          ),
        );
      const end =
        point(
          firstDefined(
            entity.endPoint,
            entity.end,
            entity.secondPoint,
            entity.p2,
          ),
        );

      if (!start || !end) {
        return [];
      }

      const bridge =
        makeBridgeEntity({
          entity,
          context:
            localContext,
          type:
            "LINE",
          points: [
            start,
            end,
          ],
        });

      return bridge
        ? [bridge]
        : [];
    }

    case "LWPOLYLINE":
    case "POLYLINE2D":
    case "POLYLINE_2D":
    case "POLYLINE3D":
    case "POLYLINE_3D":
    case "POLYLINE": {
      const points =
        flattenNumericPoints(
          entity,
        );

      if (points.length < 2) {
        return [];
      }

      const flag =
        number(
          firstDefined(
            entity.flag,
            entity.flags,
          ),
          0,
        );
      /*
       * LibreDWG expune LWPOLYLINE cu flag-ul DWG nativ.
       * Pentru LWPOLYLINE, bitul CLOSED este 512 (0x200).
       * Unele surse/normalizatoare folosesc insa bitul DXF clasic 1,
       * asa ca il acceptam doar pentru tipurile POLYLINE non-LW.
       */
      const closedByFlag =
        type ===
          "LWPOLYLINE"
          ? Boolean(flag & 512)
          : Boolean(flag & 1);

      const closed =
        Boolean(
          firstDefined(
            entity.closed,
            entity.isClosed,
            closedByFlag,
          ),
        );

      const bridge =
        makeBridgeEntity({
          entity,
          context:
            localContext,
          type:
            "POLYLINE",
          points,
          closed,
          extraProperties: {
            constantWidth:
              entity.constantWidth,
          },
        });

      return bridge
        ? [bridge]
        : [];
    }

    case "ARC": {
      const center =
        point(
          entity.center,
        );
      const radius =
        number(
          entity.radius,
          NaN,
        );

      if (
        !center ||
        !Number.isFinite(radius) ||
        radius <= 0
      ) {
        return [];
      }

      const points =
        sampleArc(
          center,
          radius,
          entity.startAngle,
          entity.endAngle,
        );

      const bridge =
        makeBridgeEntity({
          entity,
          context:
            localContext,
          type:
            "POLYLINE",
          points,
          radius,
          extraProperties: {
            originalArc:
              true,
            arcCenter:
              bridgePoint(transformPoint(center, localContext.transform)),
            startAngle:
              entity.startAngle,
            endAngle:
              entity.endAngle,
          },
        });

      return bridge
        ? [bridge]
        : [];
    }

    case "CIRCLE": {
      const center =
        point(
          entity.center,
        );
      const radius =
        number(
          entity.radius,
          NaN,
        );

      if (
        !center ||
        !Number.isFinite(radius) ||
        radius <= 0
      ) {
        return [];
      }

      const bridge =
        makeBridgeEntity({
          entity,
          context:
            localContext,
          type:
            "POLYLINE",
          points:
            sampleCircle(
              center,
              radius,
            ),
          radius,
          closed:
            true,
          extraProperties: {
            originalCircle:
              true,
            circleCenter:
              bridgePoint(transformPoint(center, localContext.transform)),
          },
        });

      return bridge
        ? [bridge]
        : [];
    }

    case "TEXT":
    case "MTEXT":
    case "ATTRIB":
    case "ATTDEF": {
      const anchor =
        point(
          firstDefined(
            entity.startPoint,
            entity.insertionPoint,
            entity.position,
            entity.alignmentPoint,
            entity.location,
          ),
        );
      const text =
        cleanMText(
          firstDefined(
            entity.text,
            entity.contents,
            entity.content,
            entity.value,
            entity.mtext?.text,
            entity.mtext?.contents,
          ),
        );

      if (
        !anchor ||
        !text
      ) {
        return [];
      }

      const bridge =
        makeBridgeEntity({
          entity,
          context:
            localContext,
          type:
            "TEXT",
          points: [anchor],
          text,
          rotation:
            entity.rotation,
          extraProperties: {
            textHeight:
              entity.textHeight,
            styleName:
              entity.styleName,
            attrTag:
              entity.attrTag,
          },
        });

      return bridge
        ? [bridge]
        : [];
    }

    case "LEADER":
    case "MULTILEADER":
    case "MLEADER":
    case "MLINE": {
      const points =
        collectLeaderPoints(
          entity,
        );

      if (points.length < 2) {
        return [];
      }

      const bridge =
        makeBridgeEntity({
          entity,
          context:
            localContext,
          type:
            "POLYLINE",
          points,
          extraProperties: {
            leaderGeometry:
              true,
          },
        });

      return bridge
        ? [bridge]
        : [];
    }

    case "POINT": {
      const position =
        point(
          entity.position,
        );

      if (!position) {
        return [];
      }

      const bridge =
        makeBridgeEntity({
          entity,
          context:
            localContext,
          type:
            "UNKNOWN",
          points: [position],
        });

      return bridge
        ? [bridge]
        : [];
    }

    default: {
      const points =
        flattenNumericPoints(
          entity,
        );

      if (points.length < 2) {
        return [];
      }

      const bridge =
        makeBridgeEntity({
          entity,
          context:
            localContext,
          type:
            "POLYLINE",
          points,
          closed:
            Boolean(
              entity.closed ??
              entity.isClosed,
            ),
        });

      return bridge
        ? [bridge]
        : [];
    }
  }
};

const blockLookup = (
  database,
) => {
  const byName =
    new Map();
  const byId =
    new Map();

  for (const record of blockRecords(database)) {
    const name =
      string(
        record?.name,
      );
    const id =
      string(
        firstDefined(
          record?.handle,
          record?.id,
          record?.objectId,
        ),
      );

    if (name) {
      byName.set(
        name.toUpperCase(),
        record,
      );
    }

    if (id) {
      byId.set(
        id,
        record,
      );
    }
  }

  return {
    byName,
    byId,
  };
};

const xrefNameForRecord = (
  record,
  existing,
) => {
  if (existing) {
    return existing;
  }

  const xrefPath =
    string(
      firstDefined(
        record?.xrefPathName,
        record?.xrefPath,
        record?.externalReferencePath,
      ),
    );

  const blockRecordFlags =
    number(
      record?.flags,
      0,
    );

  /*
   * DWG BLOCK_RECORD flags:
   * 4  = xref
   * 8  = xref overlay
   * 32 = resolved external reference
   * 64 = referenced xref
   *
   * Pastram si campurile explicite folosite de alte normalizatoare.
   */
  const isXref =
    Boolean(
      firstDefined(
        record?.isXref,
        record?.isExternalReference,
        record?.xref,
      ),
    ) ||
    Boolean(
      blockRecordFlags &
        (4 | 8 | 32 | 64),
    );

  return xrefPath ||
    (isXref
      ? string(
          record?.name,
        )
      : undefined);
};

const expandEntities = ({
  entities,
  database,
  lookup,
  context,
  output,
  diagnostics,
  depth = 0,
  activeBlocks = new Set(),
}) => {
  if (depth > MAX_BLOCK_DEPTH) {
    diagnostics.skippedByDepth += 1;
    return;
  }

  let localIndex = 0;

  for (const entity of entities) {
    localIndex += 1;

    const type =
      entityType(entity);

    if (
      type !== "INSERT" &&
      type !== "MINSERT"
    ) {
      const normalized =
        entityToBridge(
          entity,
          {
            ...context,
            fallbackId:
              `${context.fallbackId}:${localIndex}`,
          },
        );

      if (normalized.length > 0) {
        output.push(
          ...normalized,
        );
        diagnostics.emittedEntities +=
          normalized.length;
      } else {
        diagnostics.skippedEntities += 1;
      }

      continue;
    }

    diagnostics.insertCount += 1;

    const blockName =
      string(
        firstDefined(
          entity.name,
          entity.blockName,
        ),
      );
    const blockId =
      string(
        firstDefined(
          entity.blockRecordSoftId,
          entity.blockRecordId,
          entity.blockHeaderId,
        ),
      );

    const record =
      (
        blockName
          ? lookup.byName.get(
              blockName.toUpperCase(),
            )
          : undefined
      ) ??
      (
        blockId
          ? lookup.byId.get(
              blockId,
            )
          : undefined
      );

    if (!record) {
      diagnostics.unresolvedBlockReferences += 1;

      const insertion =
        point(
          firstDefined(
            entity.insertionPoint,
            entity.position,
          ),
        );

      if (insertion) {
        const bridge =
          makeBridgeEntity({
            entity,
            context:
              {
                ...context,
                fallbackId:
                  `${context.fallbackId}:INSERT:${localIndex}`,
              },
            type:
              "BLOCK",
            points: [insertion],
            blockName,
          });

        if (bridge) {
          output.push(bridge);
          diagnostics.emittedEntities += 1;
        }
      }

      continue;
    }

    const recordName =
      string(
        record.name,
        blockName ||
          "BLOCK",
      );
    const recordId =
      string(
        firstDefined(
          record.handle,
          record.id,
          blockId,
          recordName,
        ),
        recordName,
      );

    const recursionKey =
      `${recordId}|${recordName}`;

    if (
      activeBlocks.has(
        recursionKey,
      )
    ) {
      diagnostics.recursiveBlockReferences += 1;
      continue;
    }

    const children =
      blockEntities(record);

    if (children.length === 0) {
      diagnostics.emptyBlockReferences += 1;
      continue;
    }

    const rows =
      Math.max(
        1,
        Math.round(
          number(
            entity.rowCount,
            1,
          ),
        ),
      );
    const columns =
      Math.max(
        1,
        Math.round(
          number(
            entity.columnCount,
            1,
          ),
        ),
      );
    const instanceCount =
      Math.min(
        rows * columns,
        MAX_BLOCK_ARRAY_INSTANCES,
      );

    if (
      rows * columns >
      MAX_BLOCK_ARRAY_INSTANCES
    ) {
      diagnostics.truncatedBlockArrays += 1;
    }

    let emittedInstances = 0;

    for (
      let rowIndex = 0;
      rowIndex < rows &&
      emittedInstances < instanceCount;
      rowIndex++
    ) {
      for (
        let columnIndex = 0;
        columnIndex < columns &&
        emittedInstances < instanceCount;
        columnIndex++
      ) {
        emittedInstances += 1;

        const localTransform =
          insertTransform(
            entity,
            record,
            rowIndex,
            columnIndex,
          );
        const transform =
          composeTransform(
            context.transform,
            localTransform,
          );
        const insertHandle =
          entityHandle(
            entity,
            `${recordId}:${rowIndex}:${columnIndex}`,
          );
        const pathItem = {
          id:
            `${insertHandle}:${rowIndex}:${columnIndex}`,
          name:
            recordName,
        };
        const xrefName =
          xrefNameForRecord(
            record,
            context.xrefName,
          );
        const childActive =
          new Set(
            activeBlocks,
          );
        childActive.add(
          recursionKey,
        );

        expandEntities({
          entities:
            children,
          database,
          lookup,
          context: {
            transform,
            lineTypes:
              context.lineTypes,
            layers:
              context.layers,
            blockPath: [
              ...context.blockPath,
              pathItem,
            ],
            inheritedLayer:
              entityLayer(
                entity,
                context.inheritedLayer,
                context,
              ),
            xrefName,
            engine:
              context.engine,
            fallbackId:
              `${context.fallbackId}:BLOCK:${insertHandle}:${rowIndex}:${columnIndex}`,
          },
          output,
          diagnostics,
          depth:
            depth + 1,
          activeBlocks:
            childActive,
        });
      }
    }

    for (const attribute of asArray(entity.attribs)) {
      const normalized =
        entityToBridge(
          attribute,
          {
            ...context,
            fallbackId:
              `${context.fallbackId}:ATTR:${localIndex}`,
          },
        );

      output.push(
        ...normalized,
      );
      diagnostics.emittedEntities +=
        normalized.length;
    }
  }
};

const emptyDiagnostics = (
  engine,
) => ({
  engine,
  emittedEntities: 0,
  skippedEntities: 0,
  insertCount: 0,
  unresolvedBlockReferences: 0,
  emptyBlockReferences: 0,
  recursiveBlockReferences: 0,
  skippedByDepth: 0,
  truncatedBlockArrays: 0,
  unknownEntityCount: 0,
});

const layoutsFromDatabase = (
  database,
) => {
  const layouts = [];
  const seen =
    new Set();

  for (const layout of databaseLayouts(database)) {
    const name =
      string(
        firstDefined(
          layout.name,
          layout.layoutName,
        ),
      );

    if (
      !name ||
      /^MODEL$/i.test(name) ||
      seen.has(
        name.toUpperCase(),
      )
    ) {
      continue;
    }

    seen.add(
      name.toUpperCase(),
    );

    layouts.push({
      Name:
        name,
      TabOrder:
        number(
          firstDefined(
            layout.tabOrder,
            layout.tabOrderIndex,
          ),
          layouts.length + 1,
        ),
      Viewports: [],
    });
  }

  if (layouts.length === 0) {
    for (const record of paperSpaceRecords(database)) {
      const name =
        string(
          record.name,
        );

      if (!name) {
        continue;
      }

      layouts.push({
        Name:
          name,
        TabOrder:
          layouts.length + 1,
        Viewports: [],
      });
    }
  }

  return layouts;
};

export const normalizeLibreDwgDatabase = (
  database,
  fileName = "drawing.dwg",
  options = {},
) => {
  if (
    !database ||
    typeof database !== "object"
  ) {
    throw new Error(
      "Motorul DWG nu a returnat o bază de date CAD validă.",
    );
  }

  const engine =
    options.engine ??
    `libredwg-web-${LIBREDWG_VERSION}`;
  const lookup =
    blockLookup(database);
  const diagnostics =
    emptyDiagnostics(
      engine,
    );
  diagnostics.unknownEntityCount =
    number(
      options.unknownEntityCount,
      0,
    );

  const unitInfo = drawingUnitInfo(
    database,
    options.insUnits,
  );
  const entities = [];
  const rootContext = {
    transform:
      scaleTransform(unitInfo.mm),
    lineTypes:
      lineTypeLookup(database),
    layers:
      layerLookup(database),
    blockPath: [],
    inheritedLayer:
      undefined,
    xrefName:
      undefined,
    engine,
    fallbackId:
      "MODEL",
  };

  expandEntities({
    entities:
      modelSpaceEntities(database),
    database,
    lookup,
    context:
      rootContext,
    output:
      entities,
    diagnostics,
  });

  const paperSpaceEntities = [];
  let paperIndex = 0;

  for (const record of paperSpaceRecords(database)) {
    paperIndex += 1;

    expandEntities({
      entities:
        blockEntities(record),
      database,
      lookup,
      context: {
        ...rootContext,
        fallbackId:
          `PAPER:${paperIndex}`,
      },
      output:
        paperSpaceEntities,
      diagnostics,
    });
  }

  return {
    Name:
      fileName,
    Entities:
      entities,
    PaperSpaceEntities:
      paperSpaceEntities,
    Layouts:
      layoutsFromDatabase(
        database,
      ),
    NativeImport: {
      engine,
      parserVersion:
        LIBREDWG_VERSION,
      sourceFormat:
        "dwg",
      drawingUnitCode:
        unitInfo.code,
      drawingUnit:
        unitInfo.name,
      drawingUnitSymbol:
        unitInfo.symbol,
      unitScaleToMm:
        unitInfo.mm,
      unitStatus:
        unitInfo.status,
      unitSource:
        unitInfo.source,
      internalUnit:
        "mm",
      ...diagnostics,
      modelEntityCount:
        entities.length,
      paperEntityCount:
        paperSpaceEntities.length,
    },
  };
};

const loadLibreDwgRuntime = async () => {
  if (!libreDwgRuntimePromise) {
    libreDwgRuntimePromise =
      (async () => {
        const candidates = [
          {
            name:
              "local",
            moduleUrl:
              LIBREDWG_LOCAL_MODULE_URL,
            wasmBaseUrl:
              LIBREDWG_LOCAL_WASM_BASE_URL,
          },
          {
            name:
              "cdn",
            moduleUrl:
              LIBREDWG_CDN_MODULE_URL,
            wasmBaseUrl:
              LIBREDWG_CDN_WASM_BASE_URL,
          },
        ];
        const errors = [];

        for (const candidate of candidates) {
          try {
            const module =
              await import(
                /* @vite-ignore */
                candidate.moduleUrl
              );

            if (
              !module?.LibreDwg ||
              !module?.Dwg_File_Type
            ) {
              throw new Error(
                "modulul nu expune LibreDwg/Dwg_File_Type",
              );
            }

            const runtime =
              await module.LibreDwg.create(
                candidate.wasmBaseUrl,
              );

            return {
              runtime,
              Dwg_File_Type:
                module.Dwg_File_Type,
              source:
                candidate.name,
            };
          } catch (error) {
            errors.push(
              `${candidate.name}: ${
                error instanceof Error
                  ? error.message
                  : String(error)
              }`,
            );
          }
        }

        throw new Error(
          `Motorul DWG nativ nu a putut fi încărcat. Rulează din nou start-vcad.bat cu o conexiune la internet pentru instalarea runtime-ului local. Detalii: ${errors.join(" | ")}`,
        );
      })()
        .catch(
          (error) => {
            libreDwgRuntimePromise =
              undefined;

            throw error;
          },
        );
  }

  return libreDwgRuntimePromise;
};

export const importDwgFile = async (
  file,
  onProgress = () => {},
) => {
  onProgress(
    "Încărcare motor DWG nativ…",
  );

  const {
    runtime,
    Dwg_File_Type,
    source: runtimeSource,
  } =
    await loadLibreDwgRuntime();

  onProgress(
    "Decodare structură DWG…",
  );

  const content =
    await file.arrayBuffer();
  const pointer =
    runtime.dwg_read_data(
      content,
      Dwg_File_Type.DWG,
    );

  if (!pointer) {
    throw new Error(
      "Fișierul DWG nu a putut fi decodat de motorul nativ.",
    );
  }

  try {
    onProgress(
      "Conversie DWG în model CAD V-CAD…",
    );

    const converted =
      typeof runtime.convertEx ===
      "function"
        ? runtime.convertEx(
            pointer,
          )
        : {
            database:
              runtime.convert(
                pointer,
              ),
            stats: {
              unknownEntityCount:
                0,
            },
          };

    onProgress(
      "Rezolvare blocuri și XREF-uri…",
    );

    return normalizeLibreDwgDatabase(
      converted.database,
      file.name,
      {
        unknownEntityCount:
          converted.stats
            ?.unknownEntityCount ??
          0,
        engine:
          `libredwg-web-${LIBREDWG_VERSION}:${runtimeSource}`,
      },
    );
  } finally {
    runtime.dwg_free(
      pointer,
    );
  }
};

const parseDxfPairs = (
  text,
) => {
  const lines =
    String(text)
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/);
  const pairs = [];

  for (
    let index = 0;
    index + 1 < lines.length;
    index += 2
  ) {
    const code =
      Number(
        lines[index]
          .trim(),
      );

    if (!Number.isFinite(code)) {
      continue;
    }

    pairs.push({
      code,
      value:
        lines[index + 1],
    });
  }

  return pairs;
};

const dxfValue = (
  pairs,
  code,
  fallback,
) => {
  const found =
    pairs.find(
      (pair) =>
        pair.code === code,
    );

  return found
    ? found.value
    : fallback;
};

const dxfNumber = (
  pairs,
  code,
  fallback = 0,
) =>
  number(
    dxfValue(
      pairs,
      code,
      fallback,
    ),
    fallback,
  );

const dxfPoint = (
  pairs,
  xCode,
  yCode,
  zCode,
) => ({
  x:
    dxfNumber(
      pairs,
      xCode,
      0,
    ),
  y:
    dxfNumber(
      pairs,
      yCode,
      0,
    ),
  z:
    dxfNumber(
      pairs,
      zCode,
      0,
    ),
});

const dxfEntityFromPairs = (
  type,
  pairs,
  fallbackHandle,
) => {
  const layer =
    string(
      dxfValue(
        pairs,
        8,
        "0",
      ),
    ).trim() ||
    "0";
  const handle =
    string(
      dxfValue(
        pairs,
        5,
        fallbackHandle,
      ),
      fallbackHandle,
    ).trim();
  const paper =
    dxfNumber(
      pairs,
      67,
      0,
    ) === 1;
  const layoutName =
    string(
      dxfValue(
        pairs,
        410,
        "",
      ),
    ).trim();
  const base = {
    type,
    layer,
    handle,
    isInPaperSpace:
      paper,
    layoutName,
    lineType:
      dxfValue(
        pairs,
        6,
        undefined,
      ),
    colorIndex:
      dxfNumber(
        pairs,
        62,
        256,
      ),
  };

  switch (type) {
    case "LINE":
      return {
        ...base,
        startPoint:
          dxfPoint(
            pairs,
            10,
            20,
            30,
          ),
        endPoint:
          dxfPoint(
            pairs,
            11,
            21,
            31,
          ),
      };

    case "CIRCLE":
      return {
        ...base,
        center:
          dxfPoint(
            pairs,
            10,
            20,
            30,
          ),
        radius:
          dxfNumber(
            pairs,
            40,
            0,
          ),
      };

    case "ARC":
      return {
        ...base,
        center:
          dxfPoint(
            pairs,
            10,
            20,
            30,
          ),
        radius:
          dxfNumber(
            pairs,
            40,
            0,
          ),
        startAngle:
          dxfNumber(
            pairs,
            50,
            0,
          ),
        endAngle:
          dxfNumber(
            pairs,
            51,
            0,
          ),
      };

    case "TEXT":
    case "ATTRIB":
    case "ATTDEF":
      return {
        ...base,
        startPoint:
          dxfPoint(
            pairs,
            10,
            20,
            30,
          ),
        text:
          dxfValue(
            pairs,
            1,
            "",
          ),
        attrTag:
          dxfValue(
            pairs,
            2,
            undefined,
          ),
        textHeight:
          dxfNumber(
            pairs,
            40,
            0,
          ),
        rotation:
          dxfNumber(
            pairs,
            50,
            0,
          ) *
          Math.PI /
          180,
      };

    case "MTEXT": {
      const text =
        pairs
          .filter(
            (pair) =>
              pair.code === 1 ||
              pair.code === 3,
          )
          .map(
            (pair) =>
              pair.value,
          )
          .join("");

      return {
        ...base,
        insertionPoint:
          dxfPoint(
            pairs,
            10,
            20,
            30,
          ),
        text,
        textHeight:
          dxfNumber(
            pairs,
            40,
            0,
          ),
        rotation:
          dxfNumber(
            pairs,
            50,
            0,
          ) *
          Math.PI /
          180,
      };
    }

    case "INSERT":
      return {
        ...base,
        name:
          string(
            dxfValue(
              pairs,
              2,
              "",
            ),
          ).trim(),
        insertionPoint:
          dxfPoint(
            pairs,
            10,
            20,
            30,
          ),
        xScale:
          dxfNumber(
            pairs,
            41,
            1,
          ),
        yScale:
          dxfNumber(
            pairs,
            42,
            1,
          ),
        zScale:
          dxfNumber(
            pairs,
            43,
            1,
          ),
        rotation:
          dxfNumber(
            pairs,
            50,
            0,
          ) *
          Math.PI /
          180,
        columnCount:
          dxfNumber(
            pairs,
            70,
            1,
          ),
        rowCount:
          dxfNumber(
            pairs,
            71,
            1,
          ),
        columnSpacing:
          dxfNumber(
            pairs,
            44,
            0,
          ),
        rowSpacing:
          dxfNumber(
            pairs,
            45,
            0,
          ),
      };

    case "LWPOLYLINE": {
      const xs =
        pairs.filter(
          (pair) =>
            pair.code === 10,
        );
      const ys =
        pairs.filter(
          (pair) =>
            pair.code === 20,
        );
      const vertices =
        xs.map(
          (pair, index) => ({
            x:
              number(
                pair.value,
                0,
              ),
            y:
              number(
                ys[index]
                  ?.value,
                0,
              ),
            z:
              dxfNumber(
                pairs,
                38,
                0,
              ),
          }),
        );

      return {
        ...base,
        vertices,
        elevation:
          dxfNumber(
            pairs,
            38,
            0,
          ),
        flag:
          dxfNumber(
            pairs,
            70,
            0,
          ),
      };
    }

    default:
      return {
        ...base,
      };
  }
};

const splitDxfRecords = (
  pairs,
) => {
  const records = [];
  let current;

  for (const pair of pairs) {
    if (pair.code === 0) {
      if (current) {
        records.push(current);
      }

      current = {
        type:
          string(
            pair.value,
          )
            .trim()
            .toUpperCase(),
        pairs: [],
      };
      continue;
    }

    current?.pairs.push(
      pair,
    );
  }

  if (current) {
    records.push(current);
  }

  return records;
};

const dxfToDatabase = (
  text,
) => {
  const records =
    splitDxfRecords(
      parseDxfPairs(text),
    );
  const entities = [];
  const blockRecordsList = [];
  const lineTypeRecordsList = [];
  const layerRecordsList = [];
  const layouts =
    new Map();
  let section = "";
  let currentBlock;
  let entityIndex = 0;
  let polyline;
  let insUnits;

  const pushEntity = (
    entity,
  ) => {
    if (!entity) {
      return;
    }

    if (
      entity.layoutName
    ) {
      layouts.set(
        entity.layoutName.toUpperCase(),
        entity.layoutName,
      );
    }

    if (currentBlock) {
      currentBlock.entities.push(
        entity,
      );
    } else {
      entities.push(entity);
    }
  };

  for (const record of records) {
    if (record.type === "SECTION") {
      section =
        string(
          dxfValue(
            record.pairs,
            2,
            "",
          ),
          "",
        )
          .trim()
          .toUpperCase();

      if (section === "HEADER") {
        const pairs = record.pairs;
        for (let pairIndex = 0; pairIndex < pairs.length; pairIndex += 1) {
          if (pairs[pairIndex]?.code !== 9 || String(pairs[pairIndex]?.value).trim().toUpperCase() !== "$INSUNITS") continue;
          for (let valueIndex = pairIndex + 1; valueIndex < pairs.length; valueIndex += 1) {
            if (pairs[valueIndex]?.code === 9) break;
            if (pairs[valueIndex]?.code === 70) {
              insUnits = normalizeInsUnitsValue(pairs[valueIndex]?.value);
              break;
            }
          }
          if (insUnits !== undefined) break;
        }
      }
      continue;
    }

    if (record.type === "ENDSEC") {
      section = "";
      continue;
    }

    if (record.type === "EOF") {
      break;
    }

    // GNU LibreDWG -> DXF frequently emits entities as BYLAYER. Preserve the
    // LAYER and LTYPE tables so normalization can reconstruct the *effective*
    // linetype/color and, crucially, complex-linetype text such as CM/CB/VM/CT.
    // Without these records the V-CAD sanitary engine sees the geometry but
    // loses the routing identity used for quantity takeoff.
    if (section === "TABLES") {
      if (record.type === "LTYPE") {
        const name = string(dxfValue(record.pairs, 2, "")).trim();
        if (name) {
          const dashTexts = record.pairs
            .filter((pair) => pair.code === 9)
            .map((pair) => ({ text: string(pair.value, "").trim() }))
            .filter((item) => item.text);
          lineTypeRecordsList.push({
            name,
            entryName: name,
            handle: string(dxfValue(record.pairs, 5, "")).trim(),
            description: string(dxfValue(record.pairs, 3, "")).trim(),
            pattern: dashTexts,
          });
        }
      } else if (record.type === "LAYER") {
        const name = string(dxfValue(record.pairs, 2, "")).trim();
        if (name) {
          const trueColor = dxfValue(record.pairs, 420, undefined);
          layerRecordsList.push({
            name,
            entryName: name,
            handle: string(dxfValue(record.pairs, 5, "")).trim(),
            colorIndex: dxfNumber(record.pairs, 62, 7),
            ...(trueColor !== undefined ? { trueColor: dxfNumber(record.pairs, 420, 0) } : {}),
            ltype: string(dxfValue(record.pairs, 6, "Continuous")).trim() || "Continuous",
          });
        }
      }
      continue;
    }

    if (
      section !== "ENTITIES" &&
      section !== "BLOCKS"
    ) {
      continue;
    }

    if (record.type === "BLOCK") {
      const name =
        string(
          dxfValue(
            record.pairs,
            2,
            dxfValue(
              record.pairs,
              3,
              "BLOCK",
            ),
          ),
        ).trim();

      currentBlock = {
        name,
        handle:
          string(
            dxfValue(
              record.pairs,
              5,
              `DXF-BLOCK-${blockRecordsList.length + 1}`,
            ),
          ).trim(),
        basePoint:
          dxfPoint(
            record.pairs,
            10,
            20,
            30,
          ),
        entities: [],
      };

      blockRecordsList.push(
        currentBlock,
      );
      continue;
    }

    if (record.type === "ENDBLK") {
      currentBlock =
        undefined;
      continue;
    }

    if (record.type === "POLYLINE") {
      polyline = {
        type:
          "POLYLINE2D",
        layer:
          string(
            dxfValue(
              record.pairs,
              8,
              "0",
            ),
          ).trim(),
        handle:
          string(
            dxfValue(
              record.pairs,
              5,
              `DXF-${++entityIndex}`,
            ),
          ).trim(),
        flag:
          dxfNumber(
            record.pairs,
            70,
            0,
          ),
        elevation:
          dxfNumber(
            record.pairs,
            30,
            0,
          ),
        vertices: [],
        isInPaperSpace:
          dxfNumber(
            record.pairs,
            67,
            0,
          ) === 1,
        layoutName:
          string(
            dxfValue(
              record.pairs,
              410,
              "",
            ),
          ).trim(),
      };
      continue;
    }

    if (
      record.type === "VERTEX" &&
      polyline
    ) {
      polyline.vertices.push(
        dxfPoint(
          record.pairs,
          10,
          20,
          30,
        ),
      );
      continue;
    }

    if (
      record.type === "SEQEND" &&
      polyline
    ) {
      pushEntity(
        polyline,
      );
      polyline =
        undefined;
      continue;
    }

    const supported =
      new Set([
        "LINE",
        "LWPOLYLINE",
        "CIRCLE",
        "ARC",
        "TEXT",
        "MTEXT",
        "INSERT",
        "ATTRIB",
        "ATTDEF",
      ]);

    if (!supported.has(record.type)) {
      continue;
    }

    entityIndex += 1;

    pushEntity(
      dxfEntityFromPairs(
        record.type,
        record.pairs,
        `DXF-${entityIndex}`,
      ),
    );
  }

  if (polyline) {
    pushEntity(
      polyline,
    );
  }

  return {
    header: {
      INSUNITS: insUnits ?? 0,
    },
    entities,
    tables: {
      BLOCK_RECORD: {
        entries:
          blockRecordsList,
      },
      LTYPE: {
        entries:
          lineTypeRecordsList,
      },
      LAYER: {
        entries:
          layerRecordsList,
      },
    },
    objects: {
      LAYOUT:
        [...layouts.values()]
          .filter(
            (name) =>
              !/^MODEL$/i.test(name),
          )
          .map(
            (name, index) => ({
              name,
              tabOrder:
                index + 1,
            }),
          ),
    },
  };
};

export const importDxfText = (
  text,
  fileName = "drawing.dxf",
) => {
  const database =
    dxfToDatabase(text);
  const normalized =
    normalizeLibreDwgDatabase(
      database,
      fileName,
      {
        engine:
          "vcad-native-dxf-1.0",
      },
    );

  normalized.NativeImport.sourceFormat =
    "dxf";
  normalized.NativeImport.parserVersion =
    "1.1-layer-ltype";
  normalized.NativeImport.dxfLayerTableCount =
    tableEntries(database?.tables?.LAYER).length;
  normalized.NativeImport.dxfLineTypeTableCount =
    tableEntries(database?.tables?.LTYPE).length;

  return normalized;
};

export const importDxfFile = async (
  file,
  onProgress = () => {},
) => {
  onProgress(
    "Citire DXF nativ…",
  );

  const text =
    await file.text();

  onProgress(
    "Rezolvare entități și blocuri DXF…",
  );

  return importDxfText(
    text,
    file.name,
  );
};

export const importCadFile = async (
  file,
  onProgress = () => {},
) => {
  const name =
    file?.name?.toLowerCase() ??
    "";

  if (name.endsWith(".dwg")) {
    return importDwgFile(
      file,
      onProgress,
    );
  }

  if (name.endsWith(".dxf")) {
    return importDxfFile(
      file,
      onProgress,
    );
  }

  throw new Error(
    "Importerul CAD nativ acceptă fișiere .dwg și .dxf.",
  );
};


export const applyDrawingUnitOverride = (
  normalizedDocument,
  userUnit,
) => {
  const unit = drawingUnitFromUserValue(userUnit);
  if (!unit?.mm) {
    throw new Error("Unitate necunoscută. Folosește mm, cm, m, in sau ft.");
  }
  if (!normalizedDocument || typeof normalizedDocument !== "object") {
    throw new Error("Document CAD invalid pentru normalizarea unităților.");
  }

  const currentScale = Number(normalizedDocument.NativeImport?.unitScaleToMm ?? 1);
  const currentStatus = normalizedDocument.NativeImport?.unitStatus;
  /* If the importer already resolved INSUNITS, an override intentionally replaces it. */
  const factor = unit.mm / (currentStatus === "resolved" && Number.isFinite(currentScale) && currentScale > 0 ? currentScale : 1);

  const scaledEntities = new WeakSet();
  const scaleEntity = (entity) => {
    if (!entity || typeof entity !== "object" || scaledEntities.has(entity)) return;
    scaledEntities.add(entity);
    if (Array.isArray(entity.Points)) {
      for (const p of entity.Points) {
        if (!p || typeof p !== "object") continue;
        if (Number.isFinite(Number(p.X))) p.X = Number(p.X) * factor;
        if (Number.isFinite(Number(p.Y))) p.Y = Number(p.Y) * factor;
        if (Number.isFinite(Number(p.Z))) p.Z = Number(p.Z) * factor;
      }
    }
    const properties = entity.Properties;
    if (properties && typeof properties === "object") {
      if (Number.isFinite(Number(properties.radius))) properties.radius = Number(properties.radius) * factor;
      if (Number.isFinite(Number(properties.height))) properties.height = Number(properties.height) * factor;
      if (Number.isFinite(Number(properties.textHeight))) properties.textHeight = Number(properties.textHeight) * factor;
      if (Number.isFinite(Number(properties.curveLengthMm))) properties.curveLengthMm = Number(properties.curveLengthMm) * factor;
      const center = properties.arcCenter;
      if (center && typeof center === "object") {
        if (Number.isFinite(Number(center.X))) center.X = Number(center.X) * factor;
        if (Number.isFinite(Number(center.Y))) center.Y = Number(center.Y) * factor;
        if (Number.isFinite(Number(center.Z))) center.Z = Number(center.Z) * factor;
      }
    }
  };

  for (const collection of [
    normalizedDocument.Entities,
    normalizedDocument.entities,
    normalizedDocument.PreviewEntities,
    normalizedDocument.previewEntities,
    normalizedDocument.PaperSpaceEntities,
    normalizedDocument.paperSpaceEntities,
  ]) {
    for (const entity of asArray(collection)) scaleEntity(entity);
  }

  normalizedDocument.NativeImport = {
    ...(normalizedDocument.NativeImport ?? {}),
    drawingUnitCode: unit.code,
    drawingUnit: unit.name,
    drawingUnitSymbol: unit.symbol,
    unitScaleToMm: unit.mm,
    unitStatus: "resolved",
    unitSource: "user-override",
    internalUnit: "mm",
  };
  return normalizedDocument;
};

export const nativeCadImporterInfo = () => ({
  dwgEngine:
    "LibreDWG WebAssembly",
  dwgParserVersion:
    LIBREDWG_VERSION,
  dwgRuntimeUrl:
    LIBREDWG_LOCAL_MODULE_URL,
  dwgFallbackRuntimeUrl:
    LIBREDWG_CDN_MODULE_URL,
  wasmBaseUrl:
    LIBREDWG_LOCAL_WASM_BASE_URL,
  dxfEngine:
    "V-CAD Native DXF",
  autoCadRequired:
    false,
});
