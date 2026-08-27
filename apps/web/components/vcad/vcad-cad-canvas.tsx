"use client";

import {
  Brain,
  Check,
  Crosshair,
  Layers3,
  Link2,
  Maximize2,
  Move,
  Pencil,
  Ruler,
  ScanSearch,
  Sparkles,
  SunMoon,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PlanReviewItem } from "./vcad-interactive-plan";

type ViewerTool = "pan" | "select" | "measure";
type CadEntity = Record<string, any>;
type CadPoint = { x: number; y: number };
type CadViewTransform = { scale: number; offsetX: number; offsetY: number };
type ReviewDecision = "pending" | "approved" | "rejected" | "modified";
type CadViewerApi = {
  loadArrayBuffer: (buffer: ArrayBuffer) => void;
  fitToView: () => void;
  setTool: (tool: ViewerTool) => void;
  setTheme: (theme: "dark" | "light") => void;
  getLayers: () => unknown;
  setLayerVisible: (name: string, visible: boolean) => void;
  getViewTransform: () => CadViewTransform;
  getEntities?: () => CadEntity[];
  getDocument?: () => unknown;
  on: (event: string, callback: (payload: any) => void) => void;
  off?: (event: string, callback: (payload: any) => void) => void;
  destroy: () => void;
};

type LayerRow = { name: string; visible: boolean };
type CadViewerArtifact = {
  format: string;
  urls: string[];
  originalBytes?: number;
  compressedBytes?: number;
  partCount?: number;
};

export type CadControlBomItem = {
  id: string;
  discipline?: string | null;
  category: string;
  code: string;
  description: string;
  quantity: number;
  unit: string;
  parameters_text?: string | null;
  confidence?: number | null;
  decision: ReviewDecision;
  source_ids?: string[] | null;
  review_item_ids?: string[] | null;
};

export type CadControlCorrection = {
  code: string;
  label: string;
  discipline: string;
  category: string;
};

export type CadControlAiSuggestion = {
  reviewId: string;
  suggestionId?: string | null;
  code: string;
  label: string;
  discipline: string;
  category: string;
  confidence: number;
  reason?: string;
};

export type CadEntityFeedbackDraft = {
  handle: string;
  layer: string;
  entityType: string;
  text?: string | null;
  x?: number | null;
  y?: number | null;
  length?: number | null;
  code?: string | null;
  label?: string | null;
  discipline?: string | null;
  category?: string | null;
  properties?: Record<string, unknown> | null;
  decision: ReviewDecision;
};

type CadPipeSemantic = {
  routeCode: string;
  code: string;
  label: string;
  discipline: "sanitary";
  category: "pipe";
  confidence: number;
  evidence: string[];
};


type CadAnalysisPreviewLine = {
  id: string;
  systemId?: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  widthMm?: number;
  status?: string;
  section?: string;
  sourceIds?: string[];
};

type CadAnalysisPreviewPolyline = {
  id: string;
  layer?: string;
  type?: string;
  points: CadPoint[];
};

type CadAnalysisPreviewPoint = {
  id: string;
  type?: string;
  label?: string;
  code?: string;
  x: number;
  y: number;
  reviewId?: string;
  sourceIds?: string[];
  evidence?: string[];
  centerlineId?: string;
  geometry?: CadAnalysisPreviewPolyline[];
};

type CadAnalysisDuctRun = {
  id: string;
  systemId: string;
  lengthMm: number;
  geometryWidthMm: number;
  section: string;
  centerlineIds?: string[];
  start?: CadPoint;
  end?: CadPoint;
  widthMm?: number;
  heightMm?: number;
  confidence?: number;
  status?: string;
};

type CadAnalysisDuctPiece = {
  id: string;
  code: string;
  type: string;
  label: string;
  parameters?: Record<string, number>;
  quantity?: number;
  unit?: string;
  systemId?: string;
  confidence?: number;
  evidence?: string[];
  sourceIds?: string[];
  x?: number;
  y?: number;
};

type CadAnalysisPipeItem = {
  id: string;
  code: string;
  label: string;
  pieceType?: string;
  diameterMm?: number;
  lengthMm?: number;
  layer?: string;
  confidence?: number;
  sourceIds?: string[];
};

type CadAnalysisDisciplineItem = {
  id: string;
  discipline?: string;
  code: string;
  label: string;
  category?: string;
  kind?: string;
  parameters?: Record<string, string | number | boolean>;
  lengthMm?: number;
  layer?: string;
  x?: number;
  y?: number;
  confidence?: number;
  sourceIds?: string[];
};

type CadAnalysisPayload = {
  summary?: Record<string, unknown>;
  ductRuns?: CadAnalysisDuctRun[];
  ductPieces?: CadAnalysisDuctPiece[];
  pipes?: CadAnalysisPipeItem[];
  disciplineItems?: CadAnalysisDisciplineItem[];
  preview?: {
    centerlines?: CadAnalysisPreviewLine[];
    fittings?: CadAnalysisPreviewPoint[];
    equipment?: CadAnalysisPreviewPoint[];
    background?: CadAnalysisPreviewPolyline[];
  };
};

type CadSemanticObject = {
  id: string;
  priority: number;
  kind: string;
  code?: string | null;
  label: string;
  discipline?: string | null;
  category?: string | null;
  confidence?: number | null;
  reviewId?: string | null;
  systemId?: string | null;
  sourceIds?: string[];
  geometry: CadAnalysisPreviewPolyline[];
  polygon?: CadPoint[];
  polygons?: CadPoint[][];
  position?: CadPoint | null;
  start?: CadPoint | null;
  end?: CadPoint | null;
  section?: string | null;
  stockLengthMm?: number | null;
  installedLengthMm?: number | null;
  cutRequired?: boolean;
  parameters?: string | null;
};

type CadSemanticSelection = {
  kind: string;
  code?: string | null;
  label: string;
  discipline?: string | null;
  category?: string | null;
  confidence?: number | null;
  source: string;
  systemId?: string | null;
  parameters?: string | null;
  start?: { x: number; y: number } | null;
  end?: { x: number; y: number } | null;
  position?: { x: number; y: number } | null;
  centerline?: CadAnalysisPreviewLine | null;
  section?: string | null;
  stockLengthMm?: number | null;
  installedLengthMm?: number | null;
  cutRequired?: boolean;
};

async function fetchCadViewerBuffer({ dxfUrl, artifact, signal, onStatus }: {
  dxfUrl?: string | null;
  analysisUrl?: string | null;
  drawingUnit?: string | null;
  artifact?: CadViewerArtifact | null;
  signal: AbortSignal;
  onStatus: (text: string) => void;
}) {
  if (artifact?.urls?.length) {
    if (artifact.format !== "dxf-gzip-chunks-v1") throw new Error(`Format CAD necunoscut: ${artifact.format}`);
    if (typeof DecompressionStream === "undefined") throw new Error("Browserul nu suportă decomprimarea gzip necesară viewerului CAD.");
    onStatus(`Descarc CAD comprimat · ${artifact.urls.length} părți…`);
    const buffers: ArrayBuffer[] = [];
    for (let index = 0; index < artifact.urls.length; index += 1) {
      const response = await fetch(artifact.urls[index], { signal, cache: "force-cache" });
      if (!response.ok) throw new Error(`CAD viewer part ${index + 1}/${artifact.urls.length}: HTTP ${response.status}`);
      buffers.push(await response.arrayBuffer());
      onStatus(`Descarc CAD comprimat · ${index + 1}/${artifact.urls.length}`);
    }
    onStatus("Decomprim desenul CAD…");
    const compressedBlob = new Blob(buffers, { type: "application/gzip" });
    const stream = compressedBlob.stream().pipeThrough(new DecompressionStream("gzip"));
    return new Response(stream).arrayBuffer();
  }
  if (!dxfUrl) throw new Error("Artefactul CAD nu este disponibil.");
  onStatus("Descarc DXF-ul vectorial complet…");
  const response = await fetch(dxfUrl, { signal, cache: "force-cache" });
  if (!response.ok) throw new Error(`DXF viewer HTTP ${response.status}`);
  return response.arrayBuffer();
}

function normalizeLayers(value: unknown): LayerRow[] {
  if (value instanceof Map) {
    return Array.from(value.entries()).map(([name, item]: [unknown, any]) => ({ name: String(name), visible: item?.visible !== false }));
  }
  if (Array.isArray(value)) {
    return value.map((item: any) => ({ name: String(item?.name ?? item?.layer ?? item ?? "0"), visible: item?.visible !== false }));
  }
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, any>).map(([name, item]) => ({ name, visible: item?.visible !== false }));
  }
  return [];
}

function entityHandle(entity: CadEntity | null) {
  if (!entity) return "";
  return String(entity.handle ?? entity.id ?? entity.Handle ?? entity.properties?.handle ?? entity.properties?.id ?? "").trim();
}

function entityLayer(entity: CadEntity | null) {
  if (!entity) return "—";
  return String(entity.layer ?? entity.Layer ?? entity.properties?.layer ?? "0");
}

function entityType(entity: CadEntity | null) {
  if (!entity) return "—";
  return String(entity.type ?? entity.Type ?? entity.entityType ?? "ENTITATE").toUpperCase();
}

function entityText(entity: CadEntity | null) {
  if (!entity) return "";
  const value = entity.text ?? entity.value ?? entity.contents ?? entity.properties?.text ?? entity.properties?.contents;
  return value == null ? "" : String(value);
}

function point(value: any) {
  if (!value || typeof value !== "object") return null;
  const x = Number(value.x ?? value.X ?? value[0]);
  const y = Number(value.y ?? value.Y ?? value[1]);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function entityPoints(entity: CadEntity | null) {
  if (!entity) return [] as Array<{ x: number; y: number }>;
  const candidates = [entity.points, entity.Points, entity.vertices, entity.Vertices, entity.properties?.points, entity.properties?.vertices];
  for (const source of candidates) {
    if (!Array.isArray(source)) continue;
    const rows = source.map(point).filter((item): item is { x: number; y: number } => Boolean(item));
    if (rows.length) return rows;
  }
  const start = point(entity.start ?? entity.startPoint ?? entity.properties?.start ?? entity.properties?.startPoint);
  const end = point(entity.end ?? entity.endPoint ?? entity.properties?.end ?? entity.properties?.endPoint);
  return [start, end].filter((item): item is { x: number; y: number } => Boolean(item));
}

function entityLength(entity: CadEntity | null) {
  if (!entity) return null;
  const explicit = Number(
    entity.length ?? entity.Length ?? entity.properties?.length ?? entity.properties?.curveLength ?? entity.properties?.curveLengthMm,
  );
  if (Number.isFinite(explicit) && explicit >= 0) return explicit;
  const points = entityPoints(entity);
  if (points.length < 2) return null;
  let total = 0;
  for (let index = 1; index < points.length; index += 1) total += Math.hypot(points[index].x - points[index - 1].x, points[index].y - points[index - 1].y);
  return Number.isFinite(total) ? total : null;
}

function entityAnchor(entity: CadEntity | null) {
  const points = entityPoints(entity);
  if (!points.length) return { x: null, y: null };
  const x = points.reduce((sum, item) => sum + item.x, 0) / points.length;
  const y = points.reduce((sum, item) => sum + item.y, 0) / points.length;
  return { x, y };
}

function cadEntitySearchText(entity: CadEntity | null) {
  if (!entity) return "";
  const properties = entity.properties && typeof entity.properties === "object" ? entity.properties : {};
  return [
    entityLayer(entity),
    entity.lineType,
    entity.linetype,
    entity.lineTypeName,
    entity.linetypeName,
    properties.lineType,
    properties.linetype,
    properties.lineTypeName,
    properties.linetypeName,
    properties.lineTypePatternText,
    properties.lineTypeDescription,
  ].filter(Boolean).join(" ").toUpperCase();
}

function sanitaryRouteFromCadEntity(entity: CadEntity | null): CadPipeSemantic | null {
  if (!entity) return null;
  const type = entityType(entity);
  if (!["LINE", "POLYLINE", "LWPOLYLINE", "ARC"].includes(type)) return null;
  const layer = entityLayer(entity).toUpperCase();
  const search = cadEntitySearchText(entity);
  let routeCode = "";
  let source = "linetype";

  if (/D52[-_ ]?CMBUC(?:$|[_ -])|COLOANEBUC/.test(layer)) { routeCode = "CB"; source = "layer"; }
  else if (/D52[-_ ]?CV(?:$|[_ -])|CANAL.*VENT|VENT.*CANAL/.test(layer)) { routeCode = "VM"; source = "layer"; }
  else if (/D52[-_ ]?CM(?:POMP|POMPA)|CMPOMP/.test(layer)) { routeCode = "CMX"; source = "layer"; }
  else if (/D52[-_ ]?CM(?:EXT|$|[_ -])/.test(layer) && !/CMBUC|CMPOMP|CM_POMP|CM-POMP/.test(layer)) { routeCode = "CM"; source = "layer"; }
  else if (/D52[-_ ]?CDS?(?:$|[_ -])|CONDENS/.test(layer)) { routeCode = "CD"; source = "layer"; }
  else if (/(?:D52[^A-Z0-9]*CP[_ -]?BALC|D52[^A-Z0-9]*PLUVIAL[_ -]?BALC|D52.*BALC.*PLUV)/.test(layer)) { routeCode = "CT"; source = "layer"; }
  else if (/D52[-_ ]?CP(?:EXT|COL|$|[_ -])|D52[-_ ]?PLUV/.test(layer)) { routeCode = "CP"; source = "layer"; }
  else {
    const candidates = ["CMX", "CTX", "CPH", "CPX", "CM", "CB", "VM", "CD", "CT", "CP"];
    routeCode = candidates.find((code) => new RegExp(`(?:52${code}\\d*|(?:^|[^A-Z0-9])${code}(?:$|[^A-Z0-9]))`, "i").test(search)) ?? "";
  }
  if (!routeCode) return null;

  const dictionary: Record<string, Pick<CadPipeSemantic, "code" | "label">> = {
    CM: { code: "SAN-CM", label: "Conductă canalizare menajeră" },
    CB: { code: "SAN-CB", label: "Conductă canalizare bucătării" },
    VM: { code: "SAN-VM", label: "Conductă ventilare canalizare menajeră" },
    CD: { code: "SAN-CD", label: "Conductă drenaj condens" },
    CP: { code: "SAN-PL", label: "Conductă canalizare pluvială" },
    CT: { code: "SAN-CT", label: "Conductă canalizare balcoane" },
    CMX: { code: "SAN-CMX", label: "Conductă canalizare menajeră pompată" },
    CTX: { code: "SAN-CTX", label: "Conductă canalizare cu hidrocarburi pompată" },
    CPH: { code: "SAN-CPH", label: "Conductă canalizare cu hidrocarburi" },
    CPX: { code: "SAN-CPX", label: "Conductă canalizare pluvială pompată" },
  };
  const match = dictionary[routeCode];
  if (!match) return null;
  return {
    routeCode,
    ...match,
    discipline: "sanitary",
    category: "pipe",
    confidence: source === "layer" ? 0.99 : 0.95,
    evidence: [
      "tip-semantic:conducta",
      `route:${routeCode}`,
      `source:cad-${source}`,
      `layer:${entityLayer(entity)}`,
    ],
  };
}

function reviewMatchesPipe(item: PlanReviewItem, pipe: CadPipeSemantic) {
  const code = String(item.code ?? "").trim().toUpperCase();
  if (code === pipe.code) return true;
  const legendCode = String((item.parameters as Record<string, unknown> | null | undefined)?.legendCode ?? "").trim().toUpperCase();
  return legendCode === pipe.routeCode;
}

function sourceMatchesHandle(sourceId: unknown, handle: string) {
  const source = String(sourceId ?? "").trim().toUpperCase();
  const needle = handle.trim().toUpperCase();
  if (!source || !needle) return false;
  if (source === needle) return true;

  // Un INSERT mare poate conține sute de primitive: PARENT:0:0/CHILD.
  // Selectarea PARENT-ului nu dovedește că utilizatorul a apăsat pe CHILD.
  // Potrivim numai handle-ul terminal din provenance; astfel nu mai alegem
  // primul cot/reducție din același block doar pentru că au același INSERT părinte.
  if (source.includes("/")) {
    const terminal = source.slice(source.lastIndexOf("/") + 1);
    return terminal === needle || terminal.startsWith(`${needle}:`);
  }

  // Pentru sursele ne-nested păstrăm forma handle:subindex folosită de parser.
  return source.startsWith(`${needle}:`);
}

function isVerticalOffsetReview(item: Pick<PlanReviewItem, "label" | "evidence">) {
  const evidence = item.evidence ?? [];
  const haystack = `${item.label ?? ""} ${evidence.join(" ")}`.toUpperCase();
  return /COBOR(?:A|Â|I)|SUB GRIND|SEMANTIC-Z-OFFSET|VERTICAL-OFFSET/.test(haystack);
}

function verticalOffsetLeaderHandle(item: PlanReviewItem) {
  const evidence = item.evidence ?? [];
  const row = evidence.find((value) => /^leader-entity:/i.test(String(value)));
  return row ? String(row).slice("leader-entity:".length).trim() : "";
}

function findAnyLinkedReview(entity: CadEntity | null, review: PlanReviewItem[]) {
  const handle = entityHandle(entity);
  if (!handle) return null;
  return review.find((item) => {
    const sourceMatch = (item.source_ids ?? []).some((sourceId) => sourceMatchesHandle(sourceId, handle));
    if (!sourceMatch) return false;
    // O adnotare de tip „coborâre sub grindă” nu are voie să transforme
    // orice linie/cot din apropiere în offset vertical. Pentru acest caz,
    // numai LEADER/MLEADER-ul explicit este selectabil semantic.
    if (String(item.category ?? "").toLowerCase() === "fitting" && isVerticalOffsetReview(item)) {
      const leaderHandle = verticalOffsetLeaderHandle(item);
      return Boolean(leaderHandle && sourceMatchesHandle(leaderHandle, handle));
    }
    return true;
  }) ?? null;
}

function findExactBom(entity: CadEntity | null, bom: CadControlBomItem[]) {
  const handle = entityHandle(entity);
  if (!handle) return null;
  return bom.find((item) => {
    // Liniile BOM de offset vertical nu conțin provenance suficient ca să
    // distingem leader-ul de conturul canalului. Semantica lor vine exclusiv
    // prin review-ul cu leader exact, nu prin această scurtătură BOM.
    if (String(item.category ?? "").toLowerCase() === "fitting" && /COBOR(?:A|Â)|SUB GRIND/i.test(String(item.description ?? ""))) return false;
    return (item.source_ids ?? []).some((sourceId) => sourceMatchesHandle(sourceId, handle));
  }) ?? null;
}

function sourceMatchesSemanticId(sourceId: unknown, semanticId: string) {
  const source = String(sourceId ?? "").trim().toUpperCase();
  const semantic = String(semanticId ?? "").trim().toUpperCase();
  if (!source || !semantic) return false;
  return source === semantic || semantic.endsWith(`:${source}`) || source.endsWith(`:${semantic}`);
}

function distancePointToSegment(pointValue: { x: number; y: number }, start: { x: number; y: number }, end: { x: number; y: number }) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (dx === 0 && dy === 0) return Math.hypot(pointValue.x - start.x, pointValue.y - start.y);
  const t = Math.max(0, Math.min(1, ((pointValue.x - start.x) * dx + (pointValue.y - start.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(pointValue.x - (start.x + t * dx), pointValue.y - (start.y + t * dy));
}

function mmToCadUnits(valueMm: number, drawingUnit?: string | null) {
  if (!Number.isFinite(valueMm)) return valueMm;
  const unit = String(drawingUnit ?? "").toLowerCase();
  if (unit.startsWith("metre") || unit === "m" || unit === "meters" || unit === "metres") return valueMm / 1000;
  if (unit.startsWith("centimetre") || unit === "cm" || unit === "centimeters" || unit === "centimetres") return valueMm / 10;
  return valueMm;
}

function drawingUnitShort(drawingUnit?: string | null) {
  const unit = String(drawingUnit ?? "").toLowerCase();
  if (unit.startsWith("metre") || unit === "m" || unit === "meters" || unit === "metres") return "m";
  if (unit.startsWith("centimetre") || unit === "cm" || unit === "centimeters" || unit === "centimetres") return "cm";
  if (unit.startsWith("millimetre") || unit === "mm" || unit === "millimeters" || unit === "millimetres") return "mm";
  return "unit. CAD";
}

function formatPoint(value?: { x: number; y: number } | null) {
  if (!value) return "—";
  return `X ${value.x.toLocaleString("ro-RO", { maximumFractionDigits: 3 })} · Y ${value.y.toLocaleString("ro-RO", { maximumFractionDigits: 3 })}`;
}

function semanticKind(category?: string | null, code?: string | null, label?: string | null) {
  const haystack = `${category ?? ""} ${code ?? ""} ${label ?? ""}`.toUpperCase();
  if (/COBOR(?:A|Â|I)|SUB GRIND|UNDER-BEAM|VERTICAL-OFFSET|SEMANTIC-Z-OFFSET/.test(haystack)) return "COBORÂRE SUB GRINDĂ";
  if (/VENTILATOR|FAN/.test(haystack)) return "VENTILATOR";
  if (/COT|ELBOW|\bRC\b|RECTANGULAR-ELBOW/.test(haystack)) return "COT";
  if (/REDUC|TRANSITION/.test(haystack)) return "REDUCȚIE";
  if (/TEU|TEE|RAMIF/.test(haystack)) return "TEU / RAMIFICAȚIE";
  if (/CABLU|CABLE/.test(haystack)) return "CABLU";
  if (/CONDUCT|PIPE|SANITARY|\bSAN-/.test(haystack)) return "ȚEAVĂ / CONDUCTĂ";
  if (/DUCT|CANAL|\bRD(?:-|\b)/.test(haystack)) return "CANAL";
  if (/GRIL|DIFUZ|AIR-TERMINAL/.test(haystack)) return "GRILĂ / TERMINAL";
  if (/EQUIPMENT|ECHIPAMENT/.test(haystack)) return "ECHIPAMENT";
  if (/FITTING|PIES/.test(haystack)) return "PIESĂ";
  return "ELEMENT";
}


function evidenceValue(evidence: string[] | null | undefined, prefix: string) {
  const row = (evidence ?? []).find((value) => String(value).toLowerCase().startsWith(prefix.toLowerCase()));
  return row ? String(row).slice(prefix.length).trim() : "";
}

function evidenceMm(evidence: string[] | null | undefined, prefix: string) {
  const raw = evidenceValue(evidence, prefix).replace(/mm$/i, "").trim();
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function evidenceNumber(evidence: string[] | null | undefined, prefix: string) {
  const value = Number(evidenceValue(evidence, prefix).replace(/(?:mm|deg)$/i, "").trim());
  return Number.isFinite(value) ? value : null;
}

function evidencePoint(evidence: string[] | null | undefined, prefix: string): CadPoint | null {
  const raw = evidenceValue(evidence, prefix);
  if (!raw) return null;
  const [xRaw, yRaw] = raw.split(",");
  const x = Number(xRaw);
  const y = Number(yRaw);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function directionFromDeg(value: number | null): CadPoint | null {
  if (value === null || !Number.isFinite(value)) return null;
  const radians = value * Math.PI / 180;
  return { x: Math.cos(radians), y: Math.sin(radians) };
}

function evidenceBoolean(evidence: string[] | null | undefined, prefix: string) {
  const raw = evidenceValue(evidence, prefix).toLowerCase();
  if (raw === "true") return true;
  if (raw === "false") return false;
  return null;
}

function pointAlong(start: CadPoint, end: CadPoint, ratio: number): CadPoint {
  const t = Math.max(0, Math.min(1, ratio));
  return { x: start.x + (end.x - start.x) * t, y: start.y + (end.y - start.y) * t };
}

function rectangleAroundSegment(start: CadPoint, end: CadPoint, widthCad: number): CadPoint[] {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (!Number.isFinite(length) || length <= 1e-9) return [start, end];
  const half = Math.max(0, widthCad) / 2;
  const nx = (-dy / length) * half;
  const ny = (dx / length) * half;
  return [
    { x: start.x + nx, y: start.y + ny },
    { x: end.x + nx, y: end.y + ny },
    { x: end.x - nx, y: end.y - ny },
    { x: start.x - nx, y: start.y - ny },
  ];
}

function pointInPolygon(pointValue: CadPoint, polygon: CadPoint[]) {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    const intersects = ((a.y > pointValue.y) !== (b.y > pointValue.y)) &&
      pointValue.x < ((b.x - a.x) * (pointValue.y - a.y)) / ((b.y - a.y) || Number.EPSILON) + a.x;
    if (intersects) inside = !inside;
  }
  return inside;
}

function distanceToPolyline(pointValue: CadPoint, polyline: CadAnalysisPreviewPolyline) {
  if (!polyline.points?.length) return Number.POSITIVE_INFINITY;
  if (polyline.points.length === 1) return Math.hypot(pointValue.x - polyline.points[0].x, pointValue.y - polyline.points[0].y);
  let best = Number.POSITIVE_INFINITY;
  for (let index = 1; index < polyline.points.length; index += 1) {
    best = Math.min(best, distancePointToSegment(pointValue, polyline.points[index - 1], polyline.points[index]));
  }
  return best;
}

function geometryFromSourceIds(analysis: CadAnalysisPayload | null, sourceIds: string[] | undefined) {
  if (!analysis?.preview?.background?.length || !sourceIds?.length) return [] as CadAnalysisPreviewPolyline[];
  const ids = new Set(sourceIds.map((value) => String(value).toUpperCase()));
  return analysis.preview.background.filter((item) => ids.has(String(item.id).toUpperCase()));
}

function geometryFromHandle(analysis: CadAnalysisPayload | null, handle: string) {
  if (!analysis?.preview?.background?.length || !handle) return [] as CadAnalysisPreviewPolyline[];
  return analysis.preview.background.filter((item) => sourceMatchesHandle(item.id, handle));
}

function segmentIntersectionPoint(firstA: CadPoint, firstB: CadPoint, secondA: CadPoint, secondB: CadPoint): { point: CadPoint; t: number } | null {
  const rx = firstB.x - firstA.x;
  const ry = firstB.y - firstA.y;
  const sx = secondB.x - secondA.x;
  const sy = secondB.y - secondA.y;
  const denominator = rx * sy - ry * sx;
  if (Math.abs(denominator) <= 1e-9) return null;
  const qpx = secondA.x - firstA.x;
  const qpy = secondA.y - firstA.y;
  const t = (qpx * sy - qpy * sx) / denominator;
  const u = (qpx * ry - qpy * rx) / denominator;
  if (t < -1e-9 || t > 1 + 1e-9 || u < -1e-9 || u > 1 + 1e-9) return null;
  return { point: { x: firstA.x + rx * t, y: firstA.y + ry * t }, t: Math.max(0, Math.min(1, t)) };
}

function clipSegmentToPolygon(start: CadPoint, end: CadPoint, polygon: CadPoint[]): [CadPoint, CadPoint] | null {
  if (polygon.length < 3) return null;
  const hits: Array<{ point: CadPoint; t: number }> = [];
  if (pointInPolygon(start, polygon)) hits.push({ point: start, t: 0 });
  if (pointInPolygon(end, polygon)) hits.push({ point: end, t: 1 });
  for (let index = 0; index < polygon.length; index += 1) {
    const edgeStart = polygon[index];
    const edgeEnd = polygon[(index + 1) % polygon.length];
    const hit = segmentIntersectionPoint(start, end, edgeStart, edgeEnd);
    if (hit) hits.push(hit);
  }
  const unique = hits
    .sort((a, b) => a.t - b.t)
    .filter((item, index, rows) => index === 0 || Math.abs(item.t - rows[index - 1].t) > 1e-7);
  if (unique.length < 2) return null;
  return [unique[0].point, unique[unique.length - 1].point];
}

function geometryClippedToPolygons(
  analysis: CadAnalysisPayload | null,
  seedGeometry: CadAnalysisPreviewPolyline[],
  polygons: CadPoint[][],
): CadAnalysisPreviewPolyline[] {
  if (!polygons.length) return seedGeometry;
  const layers = new Set(seedGeometry.map((item) => String(item.layer ?? "").toUpperCase()).filter(Boolean));
  const source = analysis?.preview?.background?.length
    ? analysis.preview.background.filter((item) => !layers.size || layers.has(String(item.layer ?? "").toUpperCase()))
    : seedGeometry;
  const clipped: CadAnalysisPreviewPolyline[] = [];
  for (const polyline of source) {
    if (!polyline.points?.length) continue;
    if (polyline.points.length === 1) {
      if (polygons.some((polygon) => pointInPolygon(polyline.points[0], polygon))) clipped.push(polyline);
      continue;
    }
    for (let segmentIndex = 1; segmentIndex < polyline.points.length; segmentIndex += 1) {
      const start = polyline.points[segmentIndex - 1];
      const end = polyline.points[segmentIndex];
      for (let polygonIndex = 0; polygonIndex < polygons.length; polygonIndex += 1) {
        const segment = clipSegmentToPolygon(start, end, polygons[polygonIndex]);
        if (!segment) continue;
        clipped.push({
          id: `${polyline.id}:clip:${segmentIndex}:${polygonIndex}`,
          layer: polyline.layer,
          type: polyline.type,
          points: segment,
        });
        if (clipped.length >= 260) return clipped;
      }
    }
  }
  return clipped.length ? clipped : seedGeometry;
}

function fittingParametersText(item: PlanReviewItem | undefined) {
  if (!item?.parameters) return null;
  const p = item.parameters as Record<string, unknown>;
  const number = (key: string) => Number.isFinite(Number(p[key])) ? Number(p[key]) : null;
  const code = String(item.code ?? "").toUpperCase();
  if (isVerticalOffsetReview(item)) {
    const A = number("A1") ?? number("A");
    const B = number("B") ?? number("heightMm");
    const beamWidth = evidenceMm(item.evidence, "beam-width:");
    return [
      A && B ? `Secțiune ${Math.round(A)}×${Math.round(B)} mm` : null,
      "Ansamblu vertical: 4 × RC90",
      beamWidth ? `Grindă ≈ ${Math.round(beamWidth)} mm` : null,
    ].filter(Boolean).join(" · ");
  }
  if (/^(RTE|RTR)/.test(code)) {
    const rows = ["A", "B", "C", "D"].map((key) => [key, number(key)] as const).filter(([, value]) => value !== null);
    return rows.length ? rows.map(([key, value]) => `${key}=${Math.round(value!)} mm`).join(" · ") : null;
  }
  if (/^RR/.test(code) || /REDUC/i.test(item.label ?? "")) {
    const A = number("A") ?? number("A1");
    const B = number("B");
    const C = number("C") ?? number("A2");
    const D = number("D") ?? B;
    const L = number("L");
    const section = A && B && C && D ? `${Math.round(A)}×${Math.round(B)} → ${Math.round(C)}×${Math.round(D)}` : null;
    return [section ? `Secțiuni ${section} mm` : null, L ? `L=${Math.round(L)} mm` : null].filter(Boolean).join(" · ") || null;
  }
  const A = number("A") ?? number("A1") ?? number("widthMm");
  const B = number("B") ?? number("heightMm");
  const angle = number("angle");
  return [A && B ? `Secțiune ${Math.round(A)}×${Math.round(B)} mm` : null, angle ? `Unghi ${Math.round(angle)}°` : null].filter(Boolean).join(" · ") || null;
}


function vectorAngleDeg(first: CadPoint, second: CadPoint) {
  const firstLength = Math.hypot(first.x, first.y);
  const secondLength = Math.hypot(second.x, second.y);
  if (firstLength <= 1e-9 || secondLength <= 1e-9) return 0;
  const dot = Math.max(-1, Math.min(1, (first.x * second.x + first.y * second.y) / (firstLength * secondLength)));
  return Math.acos(dot) * 180 / Math.PI;
}

type FittingArm = {
  line: CadAnalysisPreviewLine;
  near: CadPoint;
  far: CadPoint;
  direction: CadPoint;
  nearDistance: number;
};

function fittingArmCandidates(
  lines: CadAnalysisPreviewLine[],
  position: CadPoint,
  connectionRadiusCad: number,
): FittingArm[] {
  const candidates: FittingArm[] = [];
  for (const line of lines) {
    const a = { x: Number(line.x1), y: Number(line.y1) };
    const b = { x: Number(line.x2), y: Number(line.y2) };
    if (![a.x, a.y, b.x, b.y].every(Number.isFinite)) continue;
    const da = Math.hypot(a.x - position.x, a.y - position.y);
    const db = Math.hypot(b.x - position.x, b.y - position.y);
    const near = da <= db ? a : b;
    const far = da <= db ? b : a;
    const nearDistance = Math.min(da, db);
    if (nearDistance > connectionRadiusCad) continue;
    const dx = far.x - near.x;
    const dy = far.y - near.y;
    const length = Math.hypot(dx, dy);
    if (length <= 1e-9) continue;
    candidates.push({ line, near, far, direction: { x: dx / length, y: dy / length }, nearDistance });
  }

  // Un plan poate conține centerline-uri duplicate aproape identice. Păstrăm
  // un singur braț pe direcție, preferând capătul cel mai apropiat de nod.
  const result: FittingArm[] = [];
  for (const candidate of candidates.sort((a, b) => a.nearDistance - b.nearDistance)) {
    const sameDirection = result.some((existing) => vectorAngleDeg(existing.direction, candidate.direction) < 12);
    if (!sameDirection) result.push(candidate);
  }
  return result;
}

function chooseTeeArms(candidates: FittingArm[]) {
  let best: { score: number; arms: FittingArm[] } | null = null;
  for (let i = 0; i < candidates.length; i += 1) {
    for (let j = i + 1; j < candidates.length; j += 1) {
      for (let k = j + 1; k < candidates.length; k += 1) {
        const arms = [candidates[i], candidates[j], candidates[k]];
        const pairs = [
          [0, 1, 2], [0, 2, 1], [1, 2, 0],
        ] as const;
        for (const [aIndex, bIndex, branchIndex] of pairs) {
          const opposite = vectorAngleDeg(arms[aIndex].direction, arms[bIndex].direction);
          const branchA = vectorAngleDeg(arms[aIndex].direction, arms[branchIndex].direction);
          const branchB = vectorAngleDeg(arms[bIndex].direction, arms[branchIndex].direction);
          if (opposite < 150 || branchA < 55 || branchA > 125 || branchB < 55 || branchB > 125) continue;
          const score = Math.abs(180 - opposite) + Math.abs(90 - branchA) + Math.abs(90 - branchB) + arms.reduce((sum, arm) => sum + arm.nearDistance, 0) * 0.02;
          if (!best || score < best.score) best = { score, arms };
        }
      }
    }
  }
  return best?.arms ?? candidates.slice(0, 3);
}

function chooseElbowArms(candidates: FittingArm[]) {
  let best: { score: number; arms: FittingArm[] } | null = null;
  for (let i = 0; i < candidates.length; i += 1) {
    for (let j = i + 1; j < candidates.length; j += 1) {
      const angle = vectorAngleDeg(candidates[i].direction, candidates[j].direction);
      if (angle < 55 || angle > 125) continue;
      const score = Math.abs(90 - angle) + (candidates[i].nearDistance + candidates[j].nearDistance) * 0.02;
      if (!best || score < best.score) best = { score, arms: [candidates[i], candidates[j]] };
    }
  }
  return best?.arms ?? candidates.slice(0, 2);
}

function chooseOppositeArms(candidates: FittingArm[]) {
  let best: { score: number; arms: FittingArm[] } | null = null;
  for (let i = 0; i < candidates.length; i += 1) {
    for (let j = i + 1; j < candidates.length; j += 1) {
      const angle = vectorAngleDeg(candidates[i].direction, candidates[j].direction);
      const score = Math.abs(180 - angle) + (candidates[i].nearDistance + candidates[j].nearDistance) * 0.02;
      if (!best || score < best.score) best = { score, arms: [candidates[i], candidates[j]] };
    }
  }
  return best?.arms ?? candidates.slice(0, 2);
}

function verticalOffsetFootprintPolygons(
  reviewItem: PlanReviewItem,
  analysis: CadAnalysisPayload | null,
  drawingUnit?: string | null,
): CadPoint[][] {
  if (!analysis?.preview?.centerlines?.length || !Number.isFinite(Number(reviewItem.x)) || !Number.isFinite(Number(reviewItem.y))) return [];
  const position = { x: Number(reviewItem.x), y: Number(reviewItem.y) };
  const centerlineIds = fittingCenterlineIds(reviewItem);
  const line = analysis.preview.centerlines.find((candidate) => centerlineIds.some((id) => sourceMatchesSemanticId(id, candidate.id)))
    ?? analysis.preview.centerlines
      .map((candidate) => ({
        candidate,
        distance: distancePointToSegment(position, { x: Number(candidate.x1), y: Number(candidate.y1) }, { x: Number(candidate.x2), y: Number(candidate.y2) }),
      }))
      .sort((a, b) => a.distance - b.distance)[0]?.candidate;
  if (!line) return [];

  const a = { x: Number(line.x1), y: Number(line.y1) };
  const b = { x: Number(line.x2), y: Number(line.y2) };
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared <= 1e-9) return [];
  const t = Math.max(0, Math.min(1, ((position.x - a.x) * dx + (position.y - a.y) * dy) / lengthSquared));
  const target = { x: a.x + dx * t, y: a.y + dy * t };
  const axisLength = Math.sqrt(lengthSquared);
  const ux = dx / axisLength;
  const uy = dy / axisLength;
  const p = (reviewItem.parameters ?? {}) as Record<string, unknown>;
  const sectionWidthMm = Number(p.A1 ?? p.A ?? line.widthMm ?? 400);
  const beamWidthMm = evidenceMm(reviewItem.evidence, "beam-width:");
  // În plan offsetul pe Z rămâne un canal drept. Evidențiem zona indicată de
  // leader, nu inventăm un cot în XY. Lățimea zonei vine din grindă când este
  // măsurabilă, altfel dintr-o fereastră locală raportată la secțiunea canalului.
  const zoneLengthMm = beamWidthMm && beamWidthMm > 0
    ? Math.max(300, Math.min(2500, beamWidthMm))
    : Math.max(420, Math.min(1250, sectionWidthMm * 1.6));
  const halfLengthCad = mmToCadUnits(zoneLengthMm, drawingUnit) / 2;
  const start = { x: target.x - ux * halfLengthCad, y: target.y - uy * halfLengthCad };
  const end = { x: target.x + ux * halfLengthCad, y: target.y + uy * halfLengthCad };
  return [rectangleAroundSegment(start, end, mmToCadUnits(sectionWidthMm, drawingUnit))];
}

function fittingFootprintPolygons(
  item: CadAnalysisPreviewPoint,
  reviewItem: PlanReviewItem | undefined,
  analysis: CadAnalysisPayload | null,
  drawingUnit?: string | null,
): CadPoint[][] {
  if (!analysis?.preview?.centerlines?.length) return [];
  if (reviewItem && isVerticalOffsetReview(reviewItem)) return verticalOffsetFootprintPolygons(reviewItem, analysis, drawingUnit);
  const position = Number.isFinite(Number(item.x)) && Number.isFinite(Number(item.y))
    ? { x: Number(item.x), y: Number(item.y) }
    : reviewItem && Number.isFinite(Number(reviewItem.x)) && Number.isFinite(Number(reviewItem.y))
      ? { x: Number(reviewItem.x), y: Number(reviewItem.y) }
      : null;
  if (!position) return [];

  const parameters = (reviewItem?.parameters ?? {}) as Record<string, unknown>;
  const dimensions = ["A", "B", "C", "D", "A1", "A2", "widthMm", "heightMm"]
    .map((key) => Number(parameters[key]))
    .filter((value) => Number.isFinite(value) && value > 0);
  const largestMm = dimensions.length ? Math.max(...dimensions) : 500;
  const explicitIds = fittingCenterlineIds(reviewItem ?? { evidence: [] });
  const explicitLines = analysis.preview.centerlines.filter((line) => explicitIds.some((id) => sourceMatchesSemanticId(id, line.id)));
  const code = String(reviewItem?.code ?? item.code ?? "").toUpperCase();
  const evidence = reviewItem?.evidence ?? item.evidence ?? [];
  const junctionPoint = evidencePoint(evidence, "junction-point:") ?? position;

  // FIX 3.6.10: limitele fittingului vin din porturile/topologia detectată, nu din
  // o lungime arbitrară în jurul punctului. Asta separă piesa de tronsoanele vecine.
  if (/^RC/.test(code)) {
    const firstPort = evidencePoint(evidence, "port-1:");
    const secondPort = evidencePoint(evidence, "port-2:");
    if (firstPort && secondPort) {
      const firstWidthMm = Number(parameters.A1 ?? parameters.A ?? dimensions[0] ?? 400);
      const secondWidthMm = Number(parameters.A2 ?? parameters.C ?? firstWidthMm);
      return [
        rectangleAroundSegment(firstPort, junctionPoint, mmToCadUnits(firstWidthMm, drawingUnit)),
        rectangleAroundSegment(secondPort, junctionPoint, mmToCadUnits(secondWidthMm, drawingUnit)),
      ];
    }
  }

  if (/^(RTE|RTR)/.test(code)) {
    const mainA = Number(parameters.A ?? dimensions[0] ?? 400);
    const mainC = Number(parameters.C ?? mainA);
    const branchD = Number(parameters.D ?? mainA);
    const rows = [
      { name: "A", widthMm: mainA, fallbackMm: Math.max(120, branchD / 2) },
      { name: "C", widthMm: mainC, fallbackMm: Math.max(120, branchD / 2) },
      { name: "D", widthMm: branchD, fallbackMm: Math.max(120, Math.max(mainA, mainC) / 2) },
    ];
    const polygons: CadPoint[][] = [];
    for (const row of rows) {
      const port = evidencePoint(evidence, `port-${row.name}:`);
      const direction = directionFromDeg(evidenceNumber(evidence, `direction-${row.name}:`));
      const distanceToPort = port ? Math.hypot(port.x - junctionPoint.x, port.y - junctionPoint.y) : 0;
      const meaningfulPort = port && distanceToPort > mmToCadUnits(25, drawingUnit);
      const end = meaningfulPort
        ? port
        : direction
          ? {
              x: junctionPoint.x - direction.x * mmToCadUnits(row.fallbackMm, drawingUnit),
              y: junctionPoint.y - direction.y * mmToCadUnits(row.fallbackMm, drawingUnit),
            }
          : null;
      if (end) polygons.push(rectangleAroundSegment(junctionPoint, end, mmToCadUnits(row.widthMm, drawingUnit)));
    }
    if (polygons.length >= 2) return polygons;
  }

  if (/^RR/.test(code)) {
    const firstCenter = evidencePoint(evidence, "section-center-1:");
    const secondCenter = evidencePoint(evidence, "section-center-2:");
    if (firstCenter && secondCenter) {
      const dx = secondCenter.x - firstCenter.x;
      const dy = secondCenter.y - firstCenter.y;
      const axisLength = Math.hypot(dx, dy);
      if (axisLength > 1e-9) {
        const nx = -dy / axisLength;
        const ny = dx / axisLength;
        const width1Mm = Number(parameters.A ?? parameters.B ?? dimensions[0] ?? 400);
        const width2Mm = Number(parameters.C ?? parameters.D ?? width1Mm);
        const halfW1 = mmToCadUnits(width1Mm, drawingUnit) / 2;
        const halfW2 = mmToCadUnits(width2Mm, drawingUnit) / 2;
        return [[
          { x: firstCenter.x + nx * halfW1, y: firstCenter.y + ny * halfW1 },
          { x: secondCenter.x + nx * halfW2, y: secondCenter.y + ny * halfW2 },
          { x: secondCenter.x - nx * halfW2, y: secondCenter.y - ny * halfW2 },
          { x: firstCenter.x - nx * halfW1, y: firstCenter.y - ny * halfW1 },
        ]];
      }
    }
  }

  const connectionRadiusCad = mmToCadUnits(Math.max(180, Math.min(720, largestMm * 0.55)), drawingUnit);
  const requiredArms = /^(RTE|RTR)/.test(code) ? 3 : /^(RC|RR)/.test(code) ? 2 : 2;
  // Pentru coturi și reduceri, evidence-ul workerului conține de regulă exact
  // centerline-urile piesei. Dacă avem deja numărul necesar, NU amestecăm alte
  // trasee din vecinătate. Teurile folosesc topologia locală când nu au IDs explicite.
  const candidateLines = explicitLines.length >= requiredArms ? explicitLines : analysis.preview.centerlines;
  const candidates = fittingArmCandidates(candidateLines, position, connectionRadiusCad);

  let arms: FittingArm[] = [];
  if (/^(RTE|RTR)/.test(code)) arms = chooseTeeArms(candidates);
  else if (/^RC/.test(code)) arms = chooseElbowArms(candidates);
  else if (/^RR/.test(code)) arms = chooseOppositeArms(candidates);
  else arms = candidates.slice(0, 2);

  if (/^RR$/.test(code) && arms.length) {
    const Lmm = Number(parameters.L ?? 0);
    const axis = arms[0];
    const ux = axis.direction.x;
    const uy = axis.direction.y;
    const nx = -uy;
    const ny = ux;
    const reducerLengthMm = Number.isFinite(Lmm) && Lmm > 0 ? Lmm : Math.max(300, Math.min(1250, largestMm));
    const halfL = mmToCadUnits(reducerLengthMm, drawingUnit) / 2;
    const width1Mm = Number(parameters.A ?? parameters.B ?? arms[0]?.line.widthMm ?? dimensions[0] ?? 400);
    const width2Mm = Number(parameters.C ?? parameters.D ?? arms[1]?.line.widthMm ?? width1Mm);
    const halfW1 = mmToCadUnits(width1Mm, drawingUnit) / 2;
    const halfW2 = mmToCadUnits(width2Mm, drawingUnit) / 2;
    const start = { x: position.x - ux * halfL, y: position.y - uy * halfL };
    const end = { x: position.x + ux * halfL, y: position.y + uy * halfL };
    return [[
      { x: start.x + nx * halfW1, y: start.y + ny * halfW1 },
      { x: end.x + nx * halfW2, y: end.y + ny * halfW2 },
      { x: end.x - nx * halfW2, y: end.y - ny * halfW2 },
      { x: start.x - nx * halfW1, y: start.y - ny * halfW1 },
    ]];
  }

  // Lungimea vizuală a fittingului este locală. Nu extindem brațele 625/1250 mm,
  // fiindcă acelea sunt lungimi de CANAL DREPT și ar lipi piesa de tronsoanele vecine.
  const bodyLengthCad = mmToCadUnits(Math.max(180, Math.min(850, largestMm * 0.72)), drawingUnit);
  const polygons: CadPoint[][] = [];
  for (const arm of arms) {
    const physicalLength = Math.hypot(arm.far.x - position.x, arm.far.y - position.y);
    const used = Math.min(physicalLength, bodyLengthCad);
    if (!Number.isFinite(used) || used <= 1e-9) continue;
    const end = { x: position.x + arm.direction.x * used, y: position.y + arm.direction.y * used };
    const widthMm = Number(arm.line.widthMm ?? dimensions[0] ?? 400);
    polygons.push(rectangleAroundSegment(position, end, mmToCadUnits(widthMm, drawingUnit)));
  }
  return polygons;
}

function buildSemanticObjects(analysis: CadAnalysisPayload | null, review: PlanReviewItem[], drawingUnit?: string | null): CadSemanticObject[] {
  if (!analysis) return [];
  const objects: CadSemanticObject[] = [];
  const reviewById = new Map(review.map((item) => [item.id, item]));

  // 1) Piesele au prioritate maximă. Dacă un cot/teu/reducție este desenat peste
  // axul canalului, click-ul trebuie să aleagă piesa, nu centerline-ul de dedesubt.
  for (const item of analysis.preview?.fittings ?? []) {
    const reviewItem = item.reviewId ? reviewById.get(item.reviewId) : undefined;
    const verticalOffset = Boolean(reviewItem && isVerticalOffsetReview(reviewItem));
    const rawGeometry = item.geometry?.length ? item.geometry : geometryFromSourceIds(analysis, item.sourceIds ?? reviewItem?.source_ids ?? undefined);
    const polygons = fittingFootprintPolygons(item, reviewItem, analysis, drawingUnit);
    const localGeometry = polygons.length ? geometryClippedToPolygons(analysis, rawGeometry, polygons) : rawGeometry;
    const code = String(reviewItem?.code ?? item.code ?? "").toUpperCase();
    const priority = verticalOffset ? 116 : /^(RTE|RTR)/.test(code) ? 112 : /^RR/.test(code) ? 110 : /^RC/.test(code) ? 106 : 100;
    objects.push({
      id: `fitting:${item.reviewId ?? item.id}`,
      priority,
      kind: verticalOffset ? "COBORÂRE SUB GRINDĂ" : semanticKind("fitting", reviewItem?.code ?? item.code, reviewItem?.label ?? item.label),
      code: reviewItem?.code ?? item.code ?? null,
      label: reviewItem?.label ?? item.label ?? "Piesă HVAC",
      discipline: reviewItem?.discipline ?? "hvac",
      category: "fitting",
      confidence: reviewItem?.confidence ?? null,
      reviewId: item.reviewId ?? null,
      sourceIds: item.sourceIds ?? reviewItem?.source_ids ?? undefined,
      // Conturul semantic stabilește limita fizică, iar geometria CAD este tăiată
      // la acea limită. Astfel vedem forma reală (arc/muchii) fără să colorăm
      // tronsoanele vecine care împart aceleași primitive sursă.
      geometry: localGeometry,
      polygons,
      position: { x: Number(item.x), y: Number(item.y) },
      parameters: fittingParametersText(reviewItem),
    });
  }

  for (const item of analysis.preview?.equipment ?? []) {
    const reviewItem = item.reviewId ? reviewById.get(item.reviewId) : undefined;
    const geometry = item.geometry?.length ? item.geometry : geometryFromSourceIds(analysis, item.sourceIds ?? reviewItem?.source_ids ?? undefined);
    objects.push({
      id: `equipment:${item.reviewId ?? item.id}`,
      priority: 90,
      kind: semanticKind("equipment", reviewItem?.code ?? item.code, reviewItem?.label ?? item.label),
      code: reviewItem?.code ?? item.code ?? null,
      label: reviewItem?.label ?? item.label ?? "Echipament",
      discipline: reviewItem?.discipline ?? "hvac",
      category: "equipment",
      confidence: reviewItem?.confidence ?? null,
      reviewId: item.reviewId ?? null,
      sourceIds: item.sourceIds ?? reviewItem?.source_ids ?? undefined,
      geometry,
      position: { x: Number(item.x), y: Number(item.y) },
    });
  }

  // 2) Canalele drepte sunt obiecte fizice, nu centerline-uri. Segmentăm fiecare
  // tronson în piesele reale de 625/1250 mm și desenăm amprenta rectangulară.
  const piecesByRun = new Map<string, CadAnalysisDuctPiece[]>();
  for (const piece of analysis.ductPieces ?? []) {
    if (!/^RD(?:-FL)?$/i.test(String(piece.code ?? ""))) continue;
    const runId = evidenceValue(piece.evidence, "straight-run:");
    if (!runId) continue;
    const rows = piecesByRun.get(runId) ?? [];
    rows.push(piece);
    piecesByRun.set(runId, rows);
  }

  for (const run of analysis.ductRuns ?? []) {
    if (!run.start || !run.end || !Number.isFinite(Number(run.lengthMm)) || Number(run.lengthMm) <= 0) continue;
    const runPieces = [...piecesByRun.entries()]
      .filter(([pieceRunId]) => sourceMatchesSemanticId(pieceRunId, run.id))
      .flatMap(([, rows]) => rows);
    if (!runPieces.length) {
      const sectionWidthMm = Number(run.widthMm ?? run.geometryWidthMm ?? 0);
      const polygon = rectangleAroundSegment(run.start, run.end, mmToCadUnits(sectionWidthMm, drawingUnit));
      objects.push({
        id: `duct-run:${run.id}`,
        priority: 55,
        kind: "CANAL",
        code: "HVAC-DUCT",
        label: run.section && run.section !== "UNRESOLVED" ? `Canal HVAC ${run.section}` : "Canal HVAC · dimensiune de verificat",
        discipline: "hvac",
        category: "duct",
        confidence: run.confidence ?? null,
        systemId: run.systemId,
        sourceIds: run.centerlineIds,
        geometry: [],
        polygon,
        start: run.start,
        end: run.end,
        section: run.section && run.section !== "UNRESOLVED" ? run.section : null,
        parameters: run.section && run.section !== "UNRESOLVED" ? `Secțiune ${run.section} mm` : null,
      });
      continue;
    }
    let consumedMm = 0;
    for (let index = 0; index < runPieces.length; index += 1) {
      const piece = runPieces[index];
      const installedMm = evidenceMm(piece.evidence, "installed-piece-length:") ?? Number(piece.parameters?.L ?? 0);
      const stockLengthMm = Number(piece.parameters?.L ?? evidenceMm(piece.evidence, "stock-piece-length:") ?? 0);
      if (!Number.isFinite(installedMm) || installedMm <= 0) continue;
      const startRatio = consumedMm / Number(run.lengthMm);
      const endRatio = Math.min(1, (consumedMm + installedMm) / Number(run.lengthMm));
      const start = pointAlong(run.start, run.end, startRatio);
      const end = pointAlong(run.start, run.end, endRatio);
      consumedMm += installedMm;
      const A = Number(piece.parameters?.A ?? run.widthMm ?? run.geometryWidthMm ?? 0);
      const B = Number(piece.parameters?.B ?? run.heightMm ?? 0);
      const section = A > 0 && B > 0 ? `${Math.round(A)}×${Math.round(B)}` : run.section !== "UNRESOLVED" ? run.section : null;
      const polygon = rectangleAroundSegment(start, end, mmToCadUnits(A > 0 ? A : Number(run.geometryWidthMm ?? 0), drawingUnit));
      const cutRequired = evidenceBoolean(piece.evidence, "cut-required:") ?? (stockLengthMm > 0 && Math.abs(stockLengthMm - installedMm) > 0.5);
      objects.push({
        id: `duct-piece:${piece.id}:${index}`,
        priority: 70,
        kind: "CANAL DREPT",
        code: piece.code,
        label: piece.label,
        discipline: "hvac",
        category: "duct",
        confidence: piece.confidence ?? run.confidence ?? null,
        systemId: piece.systemId ?? run.systemId,
        sourceIds: piece.sourceIds ?? run.centerlineIds,
        geometry: [],
        polygon,
        start,
        end,
        section,
        stockLengthMm: stockLengthMm || null,
        installedLengthMm: installedMm,
        cutRequired: Boolean(cutRequired),
        parameters: [section ? `Secțiune ${section} mm` : null, stockLengthMm ? `L standard=${Math.round(stockLengthMm)} mm` : null].filter(Boolean).join(" · ") || null,
      });
    }
  }

  // 3) Țevi/cabluri/alte discipline: evidențiem primitivele CAD care au produs
  // obiectul, nu un punct generic din apropiere.
  for (const item of analysis.pipes ?? []) {
    const geometry = geometryFromSourceIds(analysis, item.sourceIds);
    objects.push({
      id: `pipe:${item.id}`,
      priority: item.pieceType && item.pieceType !== "straight" ? 82 : 65,
      kind: item.pieceType && item.pieceType !== "straight" ? semanticKind("fitting", item.code, item.label) : "ȚEAVĂ / CONDUCTĂ",
      code: item.code,
      label: item.label,
      discipline: "hvac",
      category: item.pieceType && item.pieceType !== "straight" ? "fitting" : "pipe",
      confidence: item.confidence ?? null,
      sourceIds: item.sourceIds,
      geometry,
      section: item.diameterMm ? `Ø${Math.round(item.diameterMm)}` : null,
      installedLengthMm: item.lengthMm ?? null,
      parameters: [item.diameterMm ? `Ø${Math.round(item.diameterMm)} mm` : null, item.lengthMm ? `L=${Math.round(item.lengthMm)} mm` : null].filter(Boolean).join(" · ") || null,
    });
  }

  for (const item of analysis.disciplineItems ?? []) {
    const geometry = geometryFromSourceIds(analysis, item.sourceIds);
    objects.push({
      id: `discipline:${item.id}`,
      priority: /fitting|tee|elbow|reduc|junction/i.test(`${item.category ?? ""} ${item.kind ?? ""} ${item.label}`) ? 84 : 64,
      kind: semanticKind(item.category, item.code, item.label),
      code: item.code,
      label: item.label,
      discipline: item.discipline ?? null,
      category: item.category ?? null,
      confidence: item.confidence ?? null,
      sourceIds: item.sourceIds,
      geometry,
      position: Number.isFinite(Number(item.x)) && Number.isFinite(Number(item.y)) ? { x: Number(item.x), y: Number(item.y) } : null,
      installedLengthMm: item.lengthMm ?? null,
      parameters: item.parameters ? Object.entries(item.parameters).slice(0, 6).map(([key, value]) => `${key}=${String(value)}`).join(" · ") : null,
    });
  }

  return objects.sort((a, b) => b.priority - a.priority);
}

function semanticHitTest(objects: CadSemanticObject[], pointValue: CadPoint, drawingUnit?: string | null) {
  for (const item of objects) {
    if (item.polygons?.some((polygon) => pointInPolygon(pointValue, polygon))) return item;
    if (item.polygon?.length && pointInPolygon(pointValue, item.polygon)) return item;
    const parameterText = item.parameters ?? "";
    const dimensions = [...parameterText.matchAll(/(?:^|[^0-9])(\d{2,4})(?=\s*(?:mm|×|x|$))/gi)].map((match) => Number(match[1])).filter(Number.isFinite);
    const largestMm = dimensions.length ? Math.max(...dimensions) : 400;
    const toleranceMm = item.category === "fitting" ? Math.max(120, Math.min(420, largestMm * 0.35)) : item.category === "equipment" ? 220 : 100;
    const tolerance = mmToCadUnits(toleranceMm, drawingUnit);
    if (item.geometry.some((polyline) => distanceToPolyline(pointValue, polyline) <= tolerance)) return item;
    if (!item.geometry.length && item.position && Math.hypot(pointValue.x - item.position.x, pointValue.y - item.position.y) <= tolerance) return item;
  }
  return null;
}

function worldToScreen(pointValue: CadPoint, transform: CadViewTransform): CadPoint {
  return {
    x: pointValue.x * transform.scale + transform.offsetX,
    y: -pointValue.y * transform.scale + transform.offsetY,
  };
}

function screenToWorld(pointValue: CadPoint, transform: CadViewTransform): CadPoint {
  const scale = Math.abs(transform.scale) > Number.EPSILON ? transform.scale : 1;
  return {
    x: (pointValue.x - transform.offsetX) / scale,
    y: -(pointValue.y - transform.offsetY) / scale,
  };
}

function nearestCenterline(entity: CadEntity | null, analysis: CadAnalysisPayload | null, drawingUnit?: string | null) {
  if (!entity || !analysis?.preview?.centerlines?.length) return null;
  if (!["LINE", "POLYLINE", "LWPOLYLINE", "ARC", "SPLINE"].includes(entityType(entity))) return null;
  const handle = entityHandle(entity);
  if (handle) {
    const exact = analysis.preview.centerlines.find((line) => (line.sourceIds ?? []).some((sourceId) => sourceMatchesHandle(sourceId, handle)));
    if (exact) return exact;
  }
  const anchor = entityAnchor(entity);
  if (anchor.x === null || anchor.y === null) return null;
  let best: { line: CadAnalysisPreviewLine; distance: number } | null = null;
  for (const line of analysis.preview.centerlines) {
    const distance = distancePointToSegment(
      { x: anchor.x, y: anchor.y },
      { x: Number(line.x1), y: Number(line.y1) },
      { x: Number(line.x2), y: Number(line.y2) },
    );
    if (!Number.isFinite(distance)) continue;
    if (!best || distance < best.distance) best = { line, distance };
  }
  if (!best) return null;
  const tolerance = Math.max(mmToCadUnits(Number(best.line.widthMm ?? 0) * 0.65, drawingUnit), mmToCadUnits(160, drawingUnit));
  return best.distance <= tolerance ? best.line : null;
}

function fittingCenterlineIds(item: Pick<PlanReviewItem, "evidence">) {
  return (item.evidence ?? [])
    .map((value) => String(value).match(/^centerline(?:-(?:\d+|[ACD]))?:([^\s]+)$/i)?.[1]?.trim() ?? "")
    .filter(Boolean);
}

function fittingLocalTolerance(item: PlanReviewItem, drawingUnit?: string | null) {
  const parameters = item.parameters ?? {};
  const dimensions = ["A", "B", "C", "D", "A1", "A2", "widthMm", "heightMm"]
    .map((key) => Number((parameters as Record<string, unknown>)[key]))
    .filter((value) => Number.isFinite(value) && value > 0);
  const largestMm = dimensions.length ? Math.max(...dimensions) : 400;
  return mmToCadUnits(Math.max(260, Math.min(1800, largestMm * 1.35)), drawingUnit);
}

function fittingReviewForSelection(
  entity: CadEntity | null,
  review: PlanReviewItem[],
  analysis: CadAnalysisPayload | null,
  selectedCenterline: CadAnalysisPreviewLine | null,
  drawingUnit?: string | null,
) {
  const handle = entityHandle(entity);
  if (!handle) return null;

  // 1. Geometrie CAD care aparține explicit piesei. Pentru offseturile verticale
  // acceptăm EXCLUSIV leader-ul explicit; nu contururile din vecinătate.
  const exact = review.find((item) => {
    if (String(item.category ?? "").toLowerCase() !== "fitting") return false;
    const sourceMatch = (item.source_ids ?? []).some((sourceId) => sourceMatchesHandle(sourceId, handle));
    if (!sourceMatch) return false;
    if (isVerticalOffsetReview(item)) {
      const leaderHandle = verticalOffsetLeaderHandle(item);
      return Boolean(leaderHandle && sourceMatchesHandle(leaderHandle, handle));
    }
    return true;
  });
  if (exact) return exact;

  const preview = analysis?.preview?.fittings?.find((item) =>
    (item.sourceIds ?? []).some((sourceId) => sourceMatchesHandle(sourceId, handle))
  );
  if (preview?.reviewId) {
    const item = review.find((candidate) => candidate.id === preview.reviewId) ?? null;
    if (item && !isVerticalOffsetReview(item)) return item;
    if (item && isVerticalOffsetReview(item)) {
      const leaderHandle = verticalOffsetLeaderHandle(item);
      if (leaderHandle && sourceMatchesHandle(leaderHandle, handle)) return item;
    }
  }

  // 2. Unele coturi/teuri/reducții sunt construite din mai multe primitive DXF,
  // iar detectorul păstrează doar o parte dintre handles în source_ids. Atunci
  // permitem un fallback TOPOLOGIC: aceeași centerline + click local lângă piesă.
  // Offsetul „sub grindă” este exclus deliberat din acest fallback.
  if (!selectedCenterline) return null;
  const anchor = entityAnchor(entity);
  if (anchor.x === null || anchor.y === null) return null;
  let best: { item: PlanReviewItem; distance: number } | null = null;
  for (const item of review) {
    if (String(item.category ?? "").toLowerCase() !== "fitting" || isVerticalOffsetReview(item)) continue;
    const fittingCode = String(item.code ?? "").trim().toUpperCase();
    const fittingLabel = String(item.label ?? "").toUpperCase();
    // Reducțiile și teurile sunt prea ușor de confundat prin proximitate pe un
    // INSERT mare. Acestea se selectează numai prin provenance exact sau din
    // overlay-ul semantic al planului principal. Fallback-ul local rămâne doar
    // pentru coturi simple.
    if (/^(RR|RTE|RTR|RSC|RSE)$/.test(fittingCode) || /REDUC|TEU|TEE|RAMIF/.test(fittingLabel)) continue;
    if (!Number.isFinite(Number(item.x)) || !Number.isFinite(Number(item.y))) continue;
    const linkedCenterlines = fittingCenterlineIds(item);
    if (!linkedCenterlines.some((id) => sourceMatchesSemanticId(id, selectedCenterline.id))) continue;
    const distance = Math.hypot(anchor.x - Number(item.x), anchor.y - Number(item.y));
    if (distance > fittingLocalTolerance(item, drawingUnit)) continue;
    if (!best || distance < best.distance) best = { item, distance };
  }
  return best?.item ?? null;
}

function findLinkedReview(entity: CadEntity | null, review: PlanReviewItem[], pipe: CadPipeSemantic | null = null) {
  const handle = entityHandle(entity);
  if (!handle) return null;
  return review.find((item) =>
    (!pipe || reviewMatchesPipe(item, pipe)) &&
    (item.source_ids ?? []).some((sourceId) => sourceMatchesHandle(sourceId, handle))
  ) ?? null;
}

function confidenceLabel(value?: number | null) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  const n = Number(value);
  return `${Math.round((n <= 1 ? n * 100 : n) * 10) / 10}%`;
}

function decisionLabel(value?: string | null) {
  if (value === "approved") return "Păstrat";
  if (value === "rejected") return "Exclus";
  if (value === "modified") return "Corectat";
  return "De verificat";
}

function decisionClass(value?: string | null) {
  if (value === "approved") return "bg-emerald-500/15 text-emerald-300 border-emerald-400/30";
  if (value === "rejected") return "bg-red-500/15 text-red-300 border-red-400/30";
  if (value === "modified") return "bg-cyan-500/15 text-cyan-300 border-cyan-400/30";
  return "bg-amber-500/15 text-amber-300 border-amber-400/30";
}

export default function VcadCadCanvas({
  dxfUrl,
  analysisUrl,
  drawingUnit,
  artifact,
  review,
  bom,
  selectedReviewId,
  correction,
  aiSuggestion,
  aiBusyId,
  onSelectReview,
  onReviewDecision,
  onReviewCorrection,
  onApplyLearningPrediction,
  onRequestAiSuggestion,
  onApplyAiSuggestion,
  onCorrectionChange,
  onBomDecision,
  onCreateEntityReview,
}: {
  dxfUrl?: string | null;
  analysisUrl?: string | null;
  drawingUnit?: string | null;
  artifact?: CadViewerArtifact | null;
  review: PlanReviewItem[];
  bom: CadControlBomItem[];
  selectedReviewId: string | null;
  correction: CadControlCorrection;
  aiSuggestion: CadControlAiSuggestion | null;
  aiBusyId: string | null;
  onSelectReview: (id: string | null) => void;
  onReviewDecision: (id: string, decision: ReviewDecision) => void;
  onReviewCorrection: (id: string, correction: CadControlCorrection) => void;
  onApplyLearningPrediction: (id: string) => void;
  onRequestAiSuggestion: (id: string) => void;
  onApplyAiSuggestion: (id: string) => void;
  onCorrectionChange: (next: CadControlCorrection) => void;
  onBomDecision: (id: string, decision: ReviewDecision) => void;
  onCreateEntityReview: (draft: CadEntityFeedbackDraft) => void;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewerRef = useRef<CadViewerApi | null>(null);
  const [tool, setToolState] = useState<ViewerTool>("select");
  const [theme, setThemeState] = useState<"dark" | "light">("dark");
  const [status, setStatus] = useState("Încarc desenul CAD…");
  const [error, setError] = useState("");
  const [selectedEntity, setSelectedEntity] = useState<CadEntity | null>(null);
  const [selectedSemanticObject, setSelectedSemanticObject] = useState<CadSemanticObject | null>(null);
  const [analysis, setAnalysis] = useState<CadAnalysisPayload | null>(null);
  const [viewTransform, setViewTransform] = useState<CadViewTransform | null>(null);
  const [measurement, setMeasurement] = useState<number | null>(null);
  const [layers, setLayers] = useState<LayerRow[]>([]);
  const [showLayers, setShowLayers] = useState(false);
  const [showControl, setShowControl] = useState(true);
  const [manualCorrection, setManualCorrection] = useState<CadControlCorrection>({ code: "", label: "", discipline: "", category: "cad-entity" });
  const reviewRef = useRef(review);
  const onSelectReviewRef = useRef(onSelectReview);
  const emittedReviewIdRef = useRef<string | null>(null);
  const awaitingReviewPropRef = useRef(false);
  const previousSelectedReviewIdRef = useRef<string | null>(selectedReviewId);
  const semanticObjectsRef = useRef<CadSemanticObject[]>([]);
  const drawingUnitRef = useRef<string | null | undefined>(drawingUnit);
  const toolRef = useRef<ViewerTool>("select");
  const lastPointerWorldRef = useRef<CadPoint | null>(null);

  useEffect(() => { reviewRef.current = review; }, [review]);
  useEffect(() => { onSelectReviewRef.current = onSelectReview; }, [onSelectReview]);
  useEffect(() => { drawingUnitRef.current = drawingUnit; }, [drawingUnit]);

  const semanticObjects = useMemo(() => buildSemanticObjects(analysis, review, drawingUnit), [analysis, drawingUnit, review]);
  useEffect(() => { semanticObjectsRef.current = semanticObjects; }, [semanticObjects]);

  const pipeSemantic = useMemo(() => sanitaryRouteFromCadEntity(selectedEntity), [selectedEntity]);
  const linkedReview = useMemo(() => findLinkedReview(selectedEntity, review, pipeSemantic), [pipeSemantic, review, selectedEntity]);
  const anyLinkedReview = useMemo(() => pipeSemantic ? null : findAnyLinkedReview(selectedEntity, review), [pipeSemantic, review, selectedEntity]);
  const exactBom = useMemo(() => findExactBom(selectedEntity, bom), [bom, selectedEntity]);
  const selectedReview = useMemo(() => review.find((item) => item.id === selectedReviewId) ?? null, [review, selectedReviewId]);
  const semanticReview = useMemo(
    () => selectedSemanticObject?.reviewId ? review.find((item) => item.id === selectedSemanticObject.reviewId) ?? null : null,
    [review, selectedSemanticObject?.reviewId],
  );
  const activeReview = semanticReview ?? (selectedEntity ? (linkedReview ?? anyLinkedReview) : selectedReview);
  const handle = entityHandle(selectedEntity);
  const length = entityLength(selectedEntity);
  const anchor = entityAnchor(selectedEntity);
  const selectedPoints = useMemo(() => entityPoints(selectedEntity), [selectedEntity]);
  const rawStart = selectedPoints.length ? selectedPoints[0] : null;
  const rawEnd = selectedPoints.length > 1 ? selectedPoints[selectedPoints.length - 1] : null;
  const selectedCenterline = useMemo(() => nearestCenterline(selectedEntity, analysis, drawingUnit), [analysis, drawingUnit, selectedEntity]);
  const exactFitting = useMemo(
    () => fittingReviewForSelection(selectedEntity, review, analysis, selectedCenterline, drawingUnit),
    [analysis, drawingUnit, review, selectedCenterline, selectedEntity],
  );
  const centerlineBom = useMemo(() => selectedCenterline
    ? bom.find((item) => (item.source_ids ?? []).some((sourceId) => sourceMatchesSemanticId(sourceId, selectedCenterline.id))) ?? null
    : null, [bom, selectedCenterline]);

  const semanticSelection = useMemo<CadSemanticSelection | null>(() => {
    if (selectedSemanticObject) {
      return {
        kind: selectedSemanticObject.kind,
        code: selectedSemanticObject.code,
        label: selectedSemanticObject.label,
        discipline: selectedSemanticObject.discipline,
        category: selectedSemanticObject.category,
        confidence: selectedSemanticObject.confidence,
        source: "obiect V-CAD · geometrie completă pe planul CAD",
        systemId: selectedSemanticObject.systemId,
        parameters: selectedSemanticObject.parameters,
        start: selectedSemanticObject.start,
        end: selectedSemanticObject.end,
        position: selectedSemanticObject.position,
        section: selectedSemanticObject.section,
        stockLengthMm: selectedSemanticObject.stockLengthMm,
        installedLengthMm: selectedSemanticObject.installedLengthMm,
        cutRequired: selectedSemanticObject.cutRequired,
      };
    }
    if (!selectedEntity) return null;
    const fallbackPosition = anchor.x !== null && anchor.y !== null ? { x: anchor.x, y: anchor.y } : null;
    const reviewItem = linkedReview ?? anyLinkedReview;
    if (reviewItem) {
      return {
        kind: semanticKind(reviewItem.category, reviewItem.code, reviewItem.label),
        code: reviewItem.code,
        label: reviewItem.label,
        discipline: reviewItem.discipline,
        category: reviewItem.category,
        confidence: reviewItem.confidence,
        source: "review V-CAD · legătură exactă",
        start: rawStart,
        end: rawEnd,
        position: Number.isFinite(Number(reviewItem.x)) && Number.isFinite(Number(reviewItem.y)) ? { x: Number(reviewItem.x), y: Number(reviewItem.y) } : fallbackPosition,
      };
    }
    if (exactBom) {
      return {
        kind: semanticKind(exactBom.category, exactBom.code, exactBom.description),
        code: exactBom.code,
        label: exactBom.description,
        category: exactBom.category,
        confidence: exactBom.confidence,
        source: "BOM V-CAD · source-id exact",
        parameters: exactBom.parameters_text,
        start: rawStart,
        end: rawEnd,
        position: fallbackPosition,
      };
    }
    if (pipeSemantic) {
      return {
        kind: "ȚEAVĂ / CONDUCTĂ",
        code: pipeSemantic.code,
        label: pipeSemantic.label,
        discipline: pipeSemantic.discipline,
        category: pipeSemantic.category,
        confidence: pipeSemantic.confidence,
        source: "layer / linetype CAD",
        start: rawStart,
        end: rawEnd,
        position: fallbackPosition,
      };
    }
    if (exactFitting) {
      return {
        kind: semanticKind(exactFitting.category, exactFitting.code, exactFitting.label),
        code: exactFitting.code,
        label: exactFitting.label,
        discipline: exactFitting.discipline ?? "hvac",
        category: exactFitting.category,
        confidence: exactFitting.confidence,
        source: "piesă V-CAD · source-id exact",
        systemId: selectedCenterline?.systemId ?? null,
        parameters: fittingParametersText(exactFitting),
        start: rawStart,
        end: rawEnd,
        position: Number.isFinite(Number(exactFitting.x)) && Number.isFinite(Number(exactFitting.y)) ? { x: Number(exactFitting.x), y: Number(exactFitting.y) } : fallbackPosition,
        centerline: selectedCenterline,
      };
    }
    if (selectedCenterline) {
      return {
        kind: "TRONSON CANAL",
        code: centerlineBom?.code ?? "HVAC-DUCT",
        label: centerlineBom?.description ?? `Tronson HVAC${selectedCenterline.section ? ` ${selectedCenterline.section}` : ""}`,
        discipline: "hvac",
        category: "duct",
        confidence: centerlineBom?.confidence ?? 0.9,
        source: "fallback centerline V-CAD · de verificat",
        systemId: selectedCenterline.systemId ?? null,
        parameters: centerlineBom?.parameters_text ?? (selectedCenterline.section ? `Secțiune ${selectedCenterline.section}` : null),
        start: { x: selectedCenterline.x1, y: selectedCenterline.y1 },
        end: { x: selectedCenterline.x2, y: selectedCenterline.y2 },
        position: fallbackPosition,
        centerline: selectedCenterline,
        section: selectedCenterline.section ?? null,
      };
    }
    return {
      kind: entityType(selectedEntity),
      label: entityText(selectedEntity) || `${entityType(selectedEntity)} · ${entityLayer(selectedEntity)}`,
      category: "cad-entity",
      source: "entitate CAD brută",
      start: rawStart,
      end: rawEnd,
      position: fallbackPosition,
    };
  }, [anchor.x, anchor.y, anyLinkedReview, centerlineBom, exactBom, linkedReview, exactFitting, pipeSemantic, rawEnd, rawStart, selectedCenterline, selectedEntity, selectedSemanticObject]);

  const linkedBom = useMemo(() => {
    return bom.filter((item) => {
      if (selectedSemanticObject) {
        const semanticSources = selectedSemanticObject.sourceIds ?? [];
        if ((item.source_ids ?? []).some((sourceId) => semanticSources.some((semanticId) => sourceMatchesSemanticId(sourceId, semanticId) || sourceMatchesHandle(sourceId, semanticId)))) return true;
        if (selectedSemanticObject.reviewId && (item.review_item_ids ?? []).includes(selectedSemanticObject.reviewId)) return true;
        if (/^RD(?:-FL)?$/i.test(String(selectedSemanticObject.code ?? "")) && item.code === selectedSemanticObject.code && selectedSemanticObject.systemId && (item.source_ids ?? []).some((sourceId) => semanticSources.some((semanticId) => sourceMatchesSemanticId(sourceId, semanticId)))) return true;
      }
      const exactHandle = handle && (item.source_ids ?? []).some((sourceId) => sourceMatchesHandle(sourceId, handle));
      if (exactHandle && (!pipeSemantic || item.code === pipeSemantic.code)) return true;
      if (selectedCenterline && (item.source_ids ?? []).some((sourceId) => sourceMatchesSemanticId(sourceId, selectedCenterline.id))) return true;
      if (activeReview?.id && (!pipeSemantic || item.code === pipeSemantic.code) && (item.review_item_ids ?? []).includes(activeReview.id)) return true;
      return false;
    });
  }, [activeReview?.id, bom, handle, pipeSemantic, selectedCenterline, selectedSemanticObject]);

  const editCorrection = activeReview ? correction : manualCorrection;

  useEffect(() => {
    if (!analysisUrl) {
      setAnalysis(null);
      return;
    }
    const controller = new AbortController();
    void fetch(analysisUrl, { cache: "force-cache", signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`analysis.json HTTP ${response.status}`);
        return response.json();
      })
      .then((payload) => setAnalysis(payload as CadAnalysisPayload))
      .catch(() => { if (!controller.signal.aborted) setAnalysis(null); });
    return () => controller.abort();
  }, [analysisUrl]);

  useEffect(() => {
    const previous = previousSelectedReviewIdRef.current;
    previousSelectedReviewIdRef.current = selectedReviewId;
    if (!selectedEntity) return;
    if (awaitingReviewPropRef.current) {
      if (selectedReviewId === emittedReviewIdRef.current) awaitingReviewPropRef.current = false;
      return;
    }
    if (previous !== selectedReviewId && linkedReview?.id !== selectedReviewId && anyLinkedReview?.id !== selectedReviewId) {
      // Navigarea explicită din lista de review schimbă contextul. Un click CAD
      // nu mai este șters în renderul intermediar în care părintele încă are
      // vechiul selectedReviewId — acesta era race-condition-ul care făcea
      // selecția să pară că nu funcționează.
      setSelectedEntity(null);
      setSelectedSemanticObject(null);
    }
  }, [anyLinkedReview?.id, linkedReview?.id, selectedEntity, selectedReviewId]);

  useEffect(() => {
    if (selectedSemanticObject && !semanticReview && semanticSelection?.code) {
      setManualCorrection({
        code: semanticSelection.code,
        label: semanticSelection.label,
        discipline: semanticSelection.discipline ?? "",
        category: semanticSelection.category ?? "cad-entity",
      });
      return;
    }
    if (!selectedEntity || linkedReview || anyLinkedReview) return;
    if (semanticSelection?.code) {
      setManualCorrection({
        code: semanticSelection.code,
        label: semanticSelection.label,
        discipline: semanticSelection.discipline ?? "",
        category: semanticSelection.category ?? "cad-entity",
      });
      return;
    }
    setManualCorrection({
      code: "",
      label: entityText(selectedEntity) || `${entityType(selectedEntity)} · ${entityLayer(selectedEntity)}`,
      discipline: "",
      category: "cad-entity",
    });
  }, [handle, linkedReview, anyLinkedReview, semanticSelection?.code, semanticSelection?.label, semanticSelection?.discipline, semanticSelection?.category]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let cancelled = false;
    let selectHandler: ((payload: any) => void) | null = null;
    let measureHandler: ((payload: any) => void) | null = null;
    let viewChangeHandler: ((payload?: any) => void) | null = null;
    let pointerDownHandler: ((event: PointerEvent) => void) | null = null;
    let pointerUpHandler: ((event: PointerEvent) => void) | null = null;
    let pointerStart: { x: number; y: number } | null = null;
    const controller = new AbortController();

    async function boot() {
      try {
        setError("");
        const buffer = await fetchCadViewerBuffer({ dxfUrl, artifact, signal: controller.signal, onStatus: setStatus });
        if (cancelled) return;

        setStatus("Inițializez rendererul CAD…");
        const module = await import("@cadview/core");
        if (cancelled || !canvasRef.current) return;
        const ViewerCtor = (module as any).CadViewer;
        const viewer = new ViewerCtor(canvasRef.current, {
          theme: "dark",
          initialTool: "select",
          minZoom: 0.00001,
          maxZoom: 1000000,
          zoomSpeed: 1.12,
        }) as CadViewerApi;
        viewerRef.current = viewer;

        selectHandler = (payload: any) => {
          const entity = payload?.entity ?? payload?.selected ?? null;
          const next = entity && typeof entity === "object" ? entity : null;
          const clickedPoint = point(payload?.worldPoint ?? payload?.point ?? payload?.position) ?? lastPointerWorldRef.current;
          const semantic = clickedPoint ? semanticHitTest(semanticObjectsRef.current, clickedPoint, drawingUnitRef.current) : null;
          setSelectedEntity(next);
          setSelectedSemanticObject(semantic);
          setShowControl(true);

          const pipe = sanitaryRouteFromCadEntity(next);
          const exactRawReview = findLinkedReview(next, reviewRef.current, pipe) ?? (pipe ? null : findAnyLinkedReview(next, reviewRef.current));
          const emittedReviewId = semantic?.reviewId ?? exactRawReview?.id ?? null;
          emittedReviewIdRef.current = emittedReviewId;
          awaitingReviewPropRef.current = true;
          onSelectReviewRef.current(emittedReviewId);
          setStatus(semantic
            ? `SELECTAT · ${semantic.kind} · ${semantic.code ? `${semantic.code} · ` : ""}${semantic.label}`
            : next
              ? `SELECTAT CAD · ${entityType(next)} · ${entityLayer(next)}`
              : "Selectează activ · click pe orice element din plan");
        };
        measureHandler = (payload: any) => {
          const distance = Number(payload?.distance ?? payload?.length ?? payload?.value);
          setMeasurement(Number.isFinite(distance) ? distance : null);
        };
        viewChangeHandler = () => {
          try { setViewTransform({ ...viewer.getViewTransform() }); } catch { /* API optional at runtime */ }
        };
        pointerDownHandler = (event: PointerEvent) => {
          pointerStart = { x: event.clientX, y: event.clientY };
        };
        pointerUpHandler = (event: PointerEvent) => {
          if (toolRef.current !== "select" || !canvasRef.current) return;
          const start = pointerStart;
          pointerStart = null;
          if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 7) return;
          try {
            const rect = canvasRef.current.getBoundingClientRect();
            const transform = viewer.getViewTransform();
            const world = screenToWorld({ x: event.clientX - rect.left, y: event.clientY - rect.top }, transform);
            lastPointerWorldRef.current = world;
            const semantic = semanticHitTest(semanticObjectsRef.current, world, drawingUnitRef.current);
            if (!semantic) return;
            queueMicrotask(() => {
              setSelectedSemanticObject(semantic);
              setShowControl(true);
              const emittedReviewId = semantic.reviewId ?? null;
              emittedReviewIdRef.current = emittedReviewId;
              awaitingReviewPropRef.current = true;
              onSelectReviewRef.current(emittedReviewId);
              setStatus(`SELECTAT · ${semantic.kind} · ${semantic.code ? `${semantic.code} · ` : ""}${semantic.label}`);
              try { setViewTransform({ ...viewer.getViewTransform() }); } catch { /* optional */ }
            });
          } catch { /* semantic overlay remains optional; raw CAD selection still works */ }
        };
        canvasRef.current.addEventListener("pointerdown", pointerDownHandler, true);
        canvasRef.current.addEventListener("pointerup", pointerUpHandler, true);
        viewer.on("select", selectHandler);
        viewer.on("measure", measureHandler);
        viewer.on("viewchange", viewChangeHandler);
        viewer.loadArrayBuffer(buffer);
        viewer.setTool("select");
        viewer.fitToView();
        viewChangeHandler();
        setLayers(normalizeLayers(viewer.getLayers()));
        setStatus("Selectează activ · click pe orice element din plan");
      } catch (cause) {
        if (controller.signal.aborted || cancelled) return;
        setError(cause instanceof Error ? cause.message : "Rendererul CAD nu a putut fi încărcat.");
        setStatus("");
      }
    }

    void boot();
    return () => {
      cancelled = true;
      controller.abort();
      const viewer = viewerRef.current;
      if (viewer && selectHandler && viewer.off) viewer.off("select", selectHandler);
      if (viewer && measureHandler && viewer.off) viewer.off("measure", measureHandler);
      if (viewer && viewChangeHandler && viewer.off) viewer.off("viewchange", viewChangeHandler);
      if (canvasRef.current && pointerDownHandler) canvasRef.current.removeEventListener("pointerdown", pointerDownHandler, true);
      if (canvasRef.current && pointerUpHandler) canvasRef.current.removeEventListener("pointerup", pointerUpHandler, true);
      viewer?.destroy();
      viewerRef.current = null;
    };
  }, [artifact, dxfUrl]);

  function setTool(next: ViewerTool) {
    toolRef.current = next;
    setToolState(next);
    viewerRef.current?.setTool(next);
    if (next === "select") setStatus("Selectează activ · click pe orice entitate CAD");
    if (next === "pan") setStatus("Pan activ · deplasează planul");
    if (next === "measure") setStatus("Măsurare activă · indică două puncte");
  }

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setThemeState(next);
    viewerRef.current?.setTheme(next);
  }

  function toggleLayer(name: string) {
    setLayers((current) => current.map((row) => {
      if (row.name !== name) return row;
      const visible = !row.visible;
      viewerRef.current?.setLayerVisible(name, visible);
      return { ...row, visible };
    }));
  }

  async function fullscreen() {
    const host = hostRef.current;
    if (!host) return;
    if (document.fullscreenElement === host) await document.exitFullscreen();
    else await host.requestFullscreen();
  }

  function changeCorrection<K extends keyof CadControlCorrection>(key: K, value: CadControlCorrection[K]) {
    const next = { ...editCorrection, [key]: value };
    if (activeReview) onCorrectionChange(next);
    else setManualCorrection(next);
  }

  function createManual(decision: ReviewDecision) {
    if (!selectedEntity || !handle) return;
    onCreateEntityReview({
      handle,
      layer: entityLayer(selectedEntity),
      entityType: entityType(selectedEntity),
      text: entityText(selectedEntity) || null,
      x: anchor.x,
      y: anchor.y,
      length,
      code: editCorrection.code || null,
      label: editCorrection.label || null,
      discipline: editCorrection.discipline || null,
      category: editCorrection.category || "cad-entity",
      properties: selectedEntity.properties && typeof selectedEntity.properties === "object" ? selectedEntity.properties : {},
      decision,
    });
  }

  const learningPrediction = activeReview?.learning_prediction && (!pipeSemantic || String(activeReview.learning_prediction.code ?? "").toUpperCase() === pipeSemantic.code)
    ? activeReview.learning_prediction
    : null;
  const activeAiSuggestion = activeReview && aiSuggestion?.reviewId === activeReview.id && (!pipeSemantic || String(aiSuggestion.code ?? "").toUpperCase() === pipeSemantic.code)
    ? aiSuggestion
    : null;
  const interpretationCode = selectedSemanticObject ? semanticSelection?.code ?? null : activeReview?.code ?? semanticSelection?.code ?? pipeSemantic?.code ?? null;
  const interpretationLabel = selectedSemanticObject ? semanticSelection?.label ?? "Element V-CAD" : activeReview?.label ?? semanticSelection?.label ?? pipeSemantic?.label ?? "Entitate încă neclasificată";
  const interpretationConfidence = selectedSemanticObject ? semanticSelection?.confidence : activeReview?.confidence ?? semanticSelection?.confidence ?? pipeSemantic?.confidence;
  const interpretationEvidence = selectedSemanticObject
    ? [semanticSelection?.source ?? "obiect V-CAD"]
    : activeReview?.evidence?.length ? activeReview.evidence : pipeSemantic?.evidence ?? (semanticSelection?.source ? [semanticSelection.source] : undefined);

  const selectedOverlayGeometry = useMemo(() => {
    if (!selectedSemanticObject || !viewTransform) return { polylines: [] as CadPoint[][], polygon: [] as CadPoint[], polygons: [] as CadPoint[][], position: null as CadPoint | null };
    return {
      polylines: selectedSemanticObject.geometry.map((polyline) => polyline.points.map((value) => worldToScreen(value, viewTransform))),
      polygon: (selectedSemanticObject.polygon ?? []).map((value) => worldToScreen(value, viewTransform)),
      polygons: (selectedSemanticObject.polygons ?? []).map((polygon) => polygon.map((value) => worldToScreen(value, viewTransform))),
      position: selectedSemanticObject.position ? worldToScreen(selectedSemanticObject.position, viewTransform) : null,
    };
  }, [selectedSemanticObject, viewTransform]);

  return (
    <div ref={hostRef} className="relative h-[78vh] min-h-[680px] overflow-hidden rounded-2xl border border-slate-700 bg-[#05070b] shadow-2xl fullscreen:h-screen fullscreen:rounded-none">
      <canvas ref={canvasRef} className={`absolute inset-0 h-full w-full bg-black ${tool === "select" ? "cursor-crosshair" : tool === "pan" ? "cursor-grab active:cursor-grabbing" : "cursor-cell"}`} aria-label="Viewer CAD vectorial interactiv" />

      {selectedSemanticObject && viewTransform && (
        <svg className="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible" aria-hidden="true">
          {selectedOverlayGeometry.polygons.map((polygon, index) => polygon.length >= 3 ? (
            <polygon
              key={`${selectedSemanticObject.id}-footprint-${index}`}
              points={polygon.map((value) => `${value.x},${value.y}`).join(" ")}
              fill="rgba(34,211,238,0.24)"
              stroke="#22d3ee"
              strokeWidth={3}
              vectorEffect="non-scaling-stroke"
            />
          ) : null)}
          {selectedOverlayGeometry.polygon.length >= 3 && (
            <polygon
              points={selectedOverlayGeometry.polygon.map((value) => `${value.x},${value.y}`).join(" ")}
              fill="rgba(34,211,238,0.20)"
              stroke="#22d3ee"
              strokeWidth={3}
              vectorEffect="non-scaling-stroke"
            />
          )}
          {selectedOverlayGeometry.polylines.map((polyline, index) => polyline.length >= 2 ? (
            <g key={`${selectedSemanticObject.id}-geometry-${index}`}>
              <polyline points={polyline.map((value) => `${value.x},${value.y}`).join(" ")} fill="none" stroke="rgba(34,211,238,0.24)" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
              <polyline points={polyline.map((value) => `${value.x},${value.y}`).join(" ")} fill="none" stroke="#22d3ee" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            </g>
          ) : null)}
          {!selectedOverlayGeometry.polygons.length && !selectedOverlayGeometry.polygon.length && !selectedOverlayGeometry.polylines.length && selectedOverlayGeometry.position && (
            <circle cx={selectedOverlayGeometry.position.x} cy={selectedOverlayGeometry.position.y} r={12} fill="rgba(34,211,238,0.22)" stroke="#22d3ee" strokeWidth={3} />
          )}
        </svg>
      )}

      <div className="absolute left-3 top-3 z-20 flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-700/90 bg-slate-950/92 p-1.5 text-white shadow-xl backdrop-blur">
        <button type="button" onClick={() => setTool("pan")} className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-black ${tool === "pan" ? "bg-blue-600" : "hover:bg-slate-800"}`}><Move size={15} /> Pan</button>
        <button type="button" onClick={() => setTool("select")} className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-black ${tool === "select" ? "bg-blue-600" : "hover:bg-slate-800"}`}><ScanSearch size={15} /> Selectează</button>
        <button type="button" onClick={() => setTool("measure")} className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-black ${tool === "measure" ? "bg-blue-600" : "hover:bg-slate-800"}`}><Ruler size={15} /> Măsoară</button>
        <span className="mx-1 h-6 w-px bg-slate-700" />
        <button type="button" onClick={() => viewerRef.current?.fitToView()} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-black hover:bg-slate-800"><Crosshair size={15} /> Încadrează</button>
        <button type="button" onClick={() => setShowLayers((value) => !value)} className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-black ${showLayers ? "bg-slate-700" : "hover:bg-slate-800"}`}><Layers3 size={15} /> Layere</button>
        <button type="button" onClick={() => setShowControl((value) => !value)} className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-black ${showControl ? "bg-cyan-700" : "hover:bg-slate-800"}`}><Brain size={15} /> Control V-CAD</button>
        <button type="button" onClick={toggleTheme} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-slate-800" title="Fundal CAD"><SunMoon size={15} /></button>
        <button type="button" onClick={() => void fullscreen()} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-slate-800" title="Ecran complet"><Maximize2 size={15} /></button>
      </div>

      {showLayers && (
        <div className="absolute left-3 top-16 z-30 max-h-[65vh] w-72 overflow-auto rounded-xl border border-slate-700 bg-slate-950/95 p-2 text-white shadow-2xl backdrop-blur">
          <div className="sticky top-0 bg-slate-950 px-2 py-2 text-xs font-black uppercase tracking-wide text-slate-400">Layere ({layers.length})</div>
          {layers.map((layer) => (
            <label key={layer.name} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-slate-800">
              <input type="checkbox" checked={layer.visible} onChange={() => toggleLayer(layer.name)} />
              <span className="truncate" title={layer.name}>{layer.name}</span>
            </label>
          ))}
        </div>
      )}

      {showControl && (selectedEntity || activeReview || selectedSemanticObject) && (
        <aside className="absolute bottom-3 right-3 top-16 z-20 flex w-[390px] max-w-[calc(100%-24px)] flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-950/95 text-white shadow-2xl backdrop-blur-xl">
          <div className="border-b border-slate-800 px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-cyan-400">CAD Control Center</p>
                <h3 className="mt-1 text-sm font-black">{semanticSelection ? `${semanticSelection.kind} · ${semanticSelection.label}` : `${activeReview?.code ?? "V-CAD"} · ${activeReview?.label ?? "Element"}`}</h3>
              </div>
              <span className={`rounded-lg border px-2 py-1 text-[10px] font-black ${decisionClass(activeReview?.decision)}`}>{decisionLabel(activeReview?.decision)}</span>
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            {semanticSelection && (selectedEntity || selectedSemanticObject) && (
              <section className="rounded-xl border border-cyan-700/60 bg-cyan-950/25 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-[0.14em] text-cyan-300">Ce ai selectat</div>
                    <div className="mt-1 text-base font-black text-white">{semanticSelection.kind}</div>
                    <div className="mt-0.5 text-xs font-bold text-cyan-100">{semanticSelection.code ? `${semanticSelection.code} · ` : ""}{semanticSelection.label}</div>
                  </div>
                  <span className="rounded-md border border-cyan-700/60 bg-cyan-950 px-2 py-1 text-[10px] font-black text-cyan-300">SELECTAT</span>
                </div>
                <dl className="mt-3 grid grid-cols-[78px_1fr] gap-x-3 gap-y-1.5 text-[11px]">
                  <dt className="text-slate-500">Sursă</dt><dd className="font-bold text-slate-200">{semanticSelection.source}</dd>
                  {semanticSelection.systemId && <><dt className="text-slate-500">Sistem</dt><dd className="truncate font-mono text-cyan-200" title={semanticSelection.systemId}>{semanticSelection.systemId}</dd></>}
                  {semanticSelection.parameters && <><dt className="text-slate-500">Date</dt><dd className="font-bold text-slate-200">{semanticSelection.parameters}</dd></>}
                  {semanticSelection.start && <><dt className="text-slate-500">De la</dt><dd className="font-mono text-emerald-300">{formatPoint(semanticSelection.start)} {drawingUnitShort(drawingUnit)}</dd></>}
                  {semanticSelection.end && <><dt className="text-slate-500">Până la</dt><dd className="font-mono text-emerald-300">{formatPoint(semanticSelection.end)} {drawingUnitShort(drawingUnit)}</dd></>}
                  {semanticSelection.position && !semanticSelection.start && <><dt className="text-slate-500">Poziție</dt><dd className="font-mono text-emerald-300">{formatPoint(semanticSelection.position)} {drawingUnitShort(drawingUnit)}</dd></>}
                  {semanticSelection.section && <><dt className="text-slate-500">Secțiune</dt><dd className="font-black text-white">{semanticSelection.section} mm</dd></>}
                  {semanticSelection.stockLengthMm && <><dt className="text-slate-500">Lungime standard</dt><dd className="font-black text-white">{Math.round(semanticSelection.stockLengthMm)} mm</dd></>}
                  {semanticSelection.cutRequired && semanticSelection.installedLengthMm && <><dt className="text-slate-500">Debitare la</dt><dd className="font-black text-amber-300">{Math.round(semanticSelection.installedLengthMm)} mm</dd></>}
                  {!semanticSelection.stockLengthMm && semanticSelection.installedLengthMm && <><dt className="text-slate-500">Lungime</dt><dd className="font-black text-white">{Math.round(semanticSelection.installedLengthMm)} mm</dd></>}
                </dl>
                <p className="mt-2 text-[10px] leading-4 text-slate-400">Elementul evidențiat este obiectul tehnic complet. Pentru canale, A×B reprezintă secțiunea, iar L standard este numai 625 sau 1250 mm.</p>
              </section>
            )}

            {selectedEntity && (
              <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <div className="mb-2 text-[10px] font-black uppercase tracking-wide text-slate-400">Entitate CAD</div>
                <dl className="grid grid-cols-[82px_1fr] gap-x-3 gap-y-1.5 text-xs">
                  <dt className="text-slate-500">Tip</dt><dd className="font-black">{entityType(selectedEntity)}</dd>
                  <dt className="text-slate-500">Layer</dt><dd className="truncate font-bold" title={entityLayer(selectedEntity)}>{entityLayer(selectedEntity)}</dd>
                  <dt className="text-slate-500">Handle</dt><dd className="truncate font-mono text-[11px]">{handle || "—"}</dd>
                  {length !== null && <><dt className="text-slate-500">Lungime</dt><dd className="font-black text-emerald-300">{length.toLocaleString("ro-RO", { maximumFractionDigits: 3 })} {drawingUnitShort(drawingUnit)}</dd></>}
                  {rawStart && <><dt className="text-slate-500">Start CAD</dt><dd className="font-mono text-[10px] text-slate-300">{formatPoint(rawStart)}</dd></>}
                  {rawEnd && <><dt className="text-slate-500">Final CAD</dt><dd className="font-mono text-[10px] text-slate-300">{formatPoint(rawEnd)}</dd></>}
                  {entityText(selectedEntity) && <><dt className="text-slate-500">Text</dt><dd className="break-words font-bold">{entityText(selectedEntity)}</dd></>}
                </dl>
              </section>
            )}

            <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-black uppercase tracking-wide text-cyan-400">Interpretare V-CAD</div>
                  <div className="mt-1 text-sm font-black">{interpretationCode ? `${interpretationCode} · ` : ""}{interpretationLabel}</div>
                  {pipeSemantic && <div className="mt-1 inline-flex rounded-md border border-emerald-700/60 bg-emerald-950/45 px-2 py-1 text-[10px] font-black text-emerald-300">CONDUCTĂ · traseu {pipeSemantic.routeCode}</div>}
                </div>
                {interpretationConfidence !== undefined && <span className="text-xs font-black text-slate-300">{confidenceLabel(interpretationConfidence)}</span>}
              </div>
              {interpretationEvidence?.length ? <p className="mt-2 line-clamp-3 text-[11px] leading-4 text-slate-400">{interpretationEvidence.join(" · ")}</p> : null}
              {pipeSemantic && !activeReview && <p className="mt-2 rounded-lg border border-emerald-900/70 bg-emerald-950/25 px-2.5 py-2 text-[10px] leading-4 text-emerald-200">Layerul/linetype-ul CAD identifică această geometrie drept conductă. Obiectele sanitare din apropiere nu pot suprascrie clasificarea traseului.</p>}

              <div className="mt-3 grid grid-cols-3 gap-2">
                <button type="button" onClick={() => activeReview ? onReviewDecision(activeReview.id, "approved") : createManual("approved")} className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-black ${activeReview?.decision === "approved" ? "border-emerald-500 bg-emerald-500 text-white" : "border-emerald-700/60 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/60"}`}><Check size={13}/> Păstrează</button>
                <button type="button" onClick={() => activeReview ? onReviewDecision(activeReview.id, "rejected") : createManual("rejected")} className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-black ${activeReview?.decision === "rejected" ? "border-red-500 bg-red-500 text-white" : "border-red-700/60 bg-red-950/40 text-red-300 hover:bg-red-900/60"}`}><X size={13}/> Exclude</button>
                <button type="button" onClick={() => activeReview ? onReviewDecision(activeReview.id, "pending") : createManual("pending")} className={`rounded-lg border px-2 py-2 text-[11px] font-black ${!activeReview || activeReview.decision === "pending" ? "border-amber-500 bg-amber-500/15 text-amber-300" : "border-slate-700 text-slate-300 hover:bg-slate-800"}`}>De verificat</button>
              </div>
              {!activeReview && <p className="mt-2 text-[10px] leading-4 text-slate-500">Prima decizie creează o poziție V-CAD legată exact de handle-ul selectat. {pipeSemantic ? "Clasificarea de conductă este deja precompletată din geometria CAD." : "Pentru ca AI-ul să învețe o clasificare, completează codul și salvează corecția."}</p>}
            </section>

            {learningPrediction && (
              <section className="rounded-xl border border-indigo-700/60 bg-indigo-950/35 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1 text-[10px] font-black uppercase text-indigo-300"><Brain size={12}/> Memorie V-CAD</div>
                    <div className="mt-1 text-xs font-black">{learningPrediction.code} · {learningPrediction.label}</div>
                    <div className="mt-1 text-[10px] text-indigo-300/80">{confidenceLabel(learningPrediction.confidence)} · {learningPrediction.support ?? 0} confirmări</div>
                  </div>
                  {activeReview && <button type="button" onClick={() => onApplyLearningPrediction(activeReview.id)} className="rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[10px] font-black text-white">Aplică</button>}
                </div>
              </section>
            )}

            <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="mb-2 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wide text-slate-400"><Pencil size={12}/> Corecție / clasificare</div>
              <div className="grid gap-2">
                <input value={editCorrection.code} onChange={(event) => changeCorrection("code", event.target.value)} placeholder="Cod, ex. SAN-CB" className="h-9 rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-xs text-white outline-none focus:border-cyan-500" />
                <input value={editCorrection.label} onChange={(event) => changeCorrection("label", event.target.value)} placeholder="Denumire corectă" className="h-9 rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-xs text-white outline-none focus:border-cyan-500" />
                <div className="grid grid-cols-2 gap-2">
                  <input value={editCorrection.discipline} onChange={(event) => changeCorrection("discipline", event.target.value)} placeholder="Disciplină" className="h-9 rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-xs text-white outline-none focus:border-cyan-500" />
                  <input value={editCorrection.category} onChange={(event) => changeCorrection("category", event.target.value)} placeholder="Categorie" className="h-9 rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-xs text-white outline-none focus:border-cyan-500" />
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => activeReview ? onReviewCorrection(activeReview.id, editCorrection) : createManual("modified")} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-2 text-[11px] font-black text-white hover:bg-cyan-500"><Pencil size={13}/> Salvează & învață</button>
                {activeReview && <button type="button" onClick={() => onRequestAiSuggestion(activeReview.id)} disabled={aiBusyId === activeReview.id} className="inline-flex items-center justify-center gap-1 rounded-lg border border-violet-600 bg-violet-950/40 px-3 py-2 text-[11px] font-black text-violet-200 disabled:opacity-50"><Sparkles size={13}/>{aiBusyId === activeReview.id ? "AI…" : "Sugestie AI"}</button>}
              </div>
            </section>

            {activeAiSuggestion && (
              <section className="rounded-xl border border-violet-700/60 bg-violet-950/35 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1 text-[10px] font-black uppercase text-violet-300"><Sparkles size={12}/> Sugestie AI</div>
                    <div className="mt-1 text-xs font-black">{activeAiSuggestion.code} · {activeAiSuggestion.label}</div>
                    <div className="mt-1 text-[10px] text-violet-300/80">{activeAiSuggestion.discipline || "—"} · {activeAiSuggestion.category || "—"} · {confidenceLabel(activeAiSuggestion.confidence)}</div>
                    {activeAiSuggestion.reason && <p className="mt-2 text-[10px] leading-4 text-slate-400">{activeAiSuggestion.reason}</p>}
                  </div>
                  <button type="button" onClick={() => onApplyAiSuggestion(activeReview!.id)} className="shrink-0 rounded-lg bg-violet-600 px-2.5 py-1.5 text-[10px] font-black text-white">Aplică & învață</button>
                </div>
              </section>
            )}

            <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="mb-2 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wide text-slate-400"><Link2 size={12}/> Legătură cu BOM</div>
              {linkedBom.length === 0 ? <p className="text-[11px] leading-4 text-slate-500">{pipeSemantic ? `Conducta ${pipeSemantic.routeCode} este recunoscută, dar handle-ul selectat nu este încă legat exact de o linie BOM. Nu asociem automat o cantitate doar prin proximitate.` : "Entitatea nu este legată încă de o linie BOM. O clasificare corectă salvată aici devine exemplu pentru citirile următoare."}</p> : <div className="space-y-2">{linkedBom.map((item) => (
                <div key={item.id} className="rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                  <div className="flex items-start justify-between gap-2"><div><div className="text-[10px] font-mono text-cyan-300">{item.code}</div><div className="text-[11px] font-black">{item.description}</div></div><span className="rounded-md bg-slate-800 px-2 py-1 text-[10px] font-black">{Number(item.quantity).toLocaleString("ro-RO", { maximumFractionDigits: 3 })} {item.unit}</span></div>
                  {item.parameters_text && <p className="mt-1 line-clamp-2 text-[10px] text-slate-500">{item.parameters_text}</p>}
                  <div className="mt-2 flex items-center justify-between gap-2"><span className={`text-[10px] font-black ${item.decision === "approved" ? "text-emerald-300" : item.decision === "rejected" ? "text-red-300" : "text-amber-300"}`}>{decisionLabel(item.decision)}</span><div className="flex gap-1"><button type="button" onClick={() => onBomDecision(item.id, "approved")} className="grid h-7 w-7 place-items-center rounded-md border border-emerald-800 text-emerald-300 hover:bg-emerald-950"><Check size={12}/></button><button type="button" onClick={() => onBomDecision(item.id, "rejected")} className="grid h-7 w-7 place-items-center rounded-md border border-red-800 text-red-300 hover:bg-red-950"><X size={12}/></button></div></div>
                </div>
              ))}</div>}
            </section>
          </div>
        </aside>
      )}

      {measurement !== null && (
        <div className="absolute bottom-3 left-1/2 z-20 -translate-x-1/2 rounded-lg border border-emerald-700/60 bg-slate-950/92 px-3 py-2 text-xs font-black text-emerald-300 shadow-xl backdrop-blur">Măsurătoare CAD: {measurement.toLocaleString("ro-RO", { maximumFractionDigits: 3 })} unități desen</div>
      )}

      {selectedEntity && semanticSelection && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-20 max-w-[calc(100%-430px)] rounded-xl border-2 border-cyan-400 bg-slate-950/95 px-3 py-2 text-xs font-black text-white shadow-2xl backdrop-blur">
          <span className="text-cyan-300">SELECTAT PE PLAN</span> · {semanticSelection.kind} · {semanticSelection.code ? `${semanticSelection.code} · ` : ""}{semanticSelection.label}
          {semanticSelection.start && semanticSelection.end ? <span className="ml-2 text-emerald-300">{formatPoint(semanticSelection.start)} → {formatPoint(semanticSelection.end)}</span> : null}
        </div>
      )}
      <div className={`pointer-events-none absolute ${selectedEntity ? "bottom-16" : "bottom-3"} left-3 z-10 rounded-lg border border-slate-700 bg-slate-950/88 px-3 py-2 text-[11px] font-bold text-slate-300 backdrop-blur`}>
        {error ? <span className="text-red-300">{error}</span> : status || "CAD"}
      </div>
    </div>
  );
}
