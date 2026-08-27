"use client";

import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Eye,
  EyeOff,
  Maximize2,
  Move,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import VcadCadCanvas, {
  type CadControlAiSuggestion,
  type CadControlBomItem,
  type CadControlCorrection,
  type CadEntityFeedbackDraft,
} from "./vcad-cad-canvas";

export type PlanReviewItem = {
  id: string;
  category: string;
  discipline?: string | null;
  code?: string | null;
  label: string;
  x?: number | string | null;
  y?: number | string | null;
  confidence?: number | null;
  resolution_status?: string | null;
  decision?: "pending" | "approved" | "rejected" | "modified" | null;
  evidence?: string[] | null;
  parameters?: Record<string, unknown> | null;
  learning_prediction?: {
    code?: string;
    label?: string;
    discipline?: string;
    category?: string;
    confidence?: number;
    similarity?: number;
    support?: number;
    autoEligible?: boolean;
  } | null;
  source_ids?: string[] | null;
};

type ViewBox = { x: number; y: number; width: number; height: number };
type DragState = {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startViewBox: ViewBox;
  inverseScreenMatrix: DOMMatrix;
};
type RenderMode = "cad" | "native" | "trace";

type SemanticLine = {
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

type SemanticPoint = {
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
};

type SemanticAnalysis = {
  preview?: {
    centerlines?: SemanticLine[];
    fittings?: SemanticPoint[];
    equipment?: SemanticPoint[];
  };
};

type SemanticSelection =
  | { kind: "line"; item: SemanticLine }
  | { kind: "point"; item: SemanticPoint };

const MAX_VISIBLE_MARKERS = 2500;

function finite(value: unknown): value is number | string {
  return value !== null && value !== undefined && Number.isFinite(Number(value));
}

function parseViewBox(value: string | null): ViewBox | null {
  if (!value) return null;
  const parts = value.trim().split(/[\s,]+/).map(Number);
  if (parts.length !== 4 || parts.some((item) => !Number.isFinite(item))) return null;
  const [x, y, width, height] = parts;
  if (width <= 0 || height <= 0) return null;
  return { x, y, width, height };
}

function viewBoxText(box: ViewBox) {
  return `${box.x} ${box.y} ${box.width} ${box.height}`;
}

function viewBoxFromSvgPrefix(text: string) {
  const match = text.match(/<svg\b[^>]*\bviewBox\s*=\s*["']([^"']+)["']/i);
  return parseViewBox(match?.[1] ?? null);
}

async function readRemoteSvgViewBox(url: string, signal: AbortSignal) {
  const response = await fetch(url, { cache: "force-cache", signal });
  if (!response.ok) throw new Error(`Preview-ul SVG nu poate fi încărcat (HTTP ${response.status}).`);
  if (!response.body) {
    const text = await response.text();
    const box = viewBoxFromSvgPrefix(text.slice(0, 262144));
    if (!box) throw new Error("Preview-ul nu conține un viewBox valid.");
    return box;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let prefix = "";
  try {
    while (prefix.length < 262144) {
      const { value, done } = await reader.read();
      if (value) prefix += decoder.decode(value, { stream: !done });
      const box = viewBoxFromSvgPrefix(prefix);
      if (box) return box;
      if (done) break;
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  throw new Error("Preview-ul nu conține un viewBox valid.");
}

function decisionColor(decision?: string | null) {
  if (decision === "approved") return "#23c985";
  if (decision === "rejected") return "#db5555";
  if (decision === "modified") return "#00c4d8";
  return "#f3a526";
}

export default function VcadInteractivePlan({
  previewUrl,
  analysisUrl,
  drawingUnit,
  nativePreviewUrl,
  cadViewerUrl,
  cadViewerArtifact,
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
  onPrevious,
  onNext,
  selectedIndex,
}: {
  previewUrl: string;
  analysisUrl?: string | null;
  drawingUnit?: string | null;
  nativePreviewUrl?: string | null;
  cadViewerUrl?: string | null;
  cadViewerArtifact?: { format: string; urls: string[]; originalBytes?: number; compressedBytes?: number; partCount?: number } | null;
  review: PlanReviewItem[];
  bom: CadControlBomItem[];
  selectedReviewId: string | null;
  correction: CadControlCorrection;
  aiSuggestion: CadControlAiSuggestion | null;
  aiBusyId: string | null;
  onSelectReview: (id: string | null) => void;
  onReviewDecision: (id: string, decision: "pending" | "approved" | "rejected" | "modified") => void;
  onReviewCorrection: (id: string, correction: CadControlCorrection) => void;
  onApplyLearningPrediction: (id: string) => void;
  onRequestAiSuggestion: (id: string) => void;
  onApplyAiSuggestion: (id: string) => void;
  onCorrectionChange: (next: CadControlCorrection) => void;
  onBomDecision: (id: string, decision: "pending" | "approved" | "rejected" | "modified") => void;
  onCreateEntityReview: (draft: CadEntityFeedbackDraft) => void;
  onPrevious: () => void;
  onNext: () => void;
  selectedIndex: number;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const initialViewBoxRef = useRef<ViewBox | null>(null);
  const currentViewBoxRef = useRef<ViewBox | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const zoomFrameRef = useRef<number | null>(null);
  const pendingZoomRef = useRef(100);
  const lastFocusedReviewIdRef = useRef<string | null>(null);
  const hasCadViewer = Boolean(cadViewerUrl || cadViewerArtifact?.urls?.length);
  const [renderMode, setRenderMode] = useState<RenderMode>(hasCadViewer ? "cad" : "trace");
  const [initialViewBox, setInitialViewBox] = useState<ViewBox | null>(null);
  const [loading, setLoading] = useState(!nativePreviewUrl);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [error, setError] = useState("");
  const [zoomPercent, setZoomPercent] = useState(100);
  // The network is the primary information. Review points are opt-in so they do
  // not merge into large yellow/green blobs over dense sanitary plans. The
  // currently selected item is still shown even when the full overlay is hidden.
  const [showMarkers, setShowMarkers] = useState(false);
  const [pendingOnly, setPendingOnly] = useState(true);
  const [highContrast, setHighContrast] = useState(false);
  const [semanticAnalysis, setSemanticAnalysis] = useState<SemanticAnalysis | null>(null);
  const [semanticSelection, setSemanticSelection] = useState<SemanticSelection | null>(null);

  const selectedReview = useMemo(
    () => review.find((item) => item.id === selectedReviewId) ?? null,
    [review, selectedReviewId],
  );

  const previewIdentity = useMemo(() => previewUrl.split("?")[0] ?? previewUrl, [previewUrl]);

  useEffect(() => {
    if (!analysisUrl) {
      setSemanticAnalysis(null);
      return;
    }
    const controller = new AbortController();
    fetch(analysisUrl, { cache: "force-cache", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`analysis HTTP ${response.status}`);
        return response.json();
      })
      .then((payload) => { if (!controller.signal.aborted) setSemanticAnalysis(payload as SemanticAnalysis); })
      .catch(() => { if (!controller.signal.aborted) setSemanticAnalysis(null); });
    return () => controller.abort();
  }, [analysisUrl]);

  const markerReview = useMemo(
    () => pendingOnly
      ? review.filter((item) => item.decision === "pending" || item.id === selectedReviewId)
      : review,
    [pendingOnly, review, selectedReviewId],
  );

  const coordinateReview = useMemo(
    () => markerReview.filter((item) => finite(item.x) && finite(item.y)),
    [markerReview],
  );

  const visibleMarkers = useMemo(() => {
    if (coordinateReview.length <= MAX_VISIBLE_MARKERS) return coordinateReview;
    const result: PlanReviewItem[] = [];
    const stride = coordinateReview.length / MAX_VISIBLE_MARKERS;
    for (let index = 0; index < MAX_VISIBLE_MARKERS; index += 1) {
      result.push(coordinateReview[Math.min(coordinateReview.length - 1, Math.floor(index * stride))]);
    }
    if (selectedReview && !result.some((item) => item.id === selectedReview.id)) result.push(selectedReview);
    return result;
  }, [coordinateReview, selectedReview]);

  const markersToRender = useMemo(() => {
    if (showMarkers) return visibleMarkers;
    return selectedReview && finite(selectedReview.x) && finite(selectedReview.y) ? [selectedReview] : [];
  }, [selectedReview, showMarkers, visibleMarkers]);

  const updateZoomLabel = useCallback((box: ViewBox) => {
    const initial = initialViewBoxRef.current;
    if (!initial) return;
    const scale = Math.max(initial.width / box.width, initial.height / box.height);
    pendingZoomRef.current = Math.max(1, Math.round(scale * 100));
    if (zoomFrameRef.current !== null) return;
    zoomFrameRef.current = requestAnimationFrame(() => {
      zoomFrameRef.current = null;
      setZoomPercent(pendingZoomRef.current);
    });
  }, []);

  const applyViewBox = useCallback((box: ViewBox) => {
    const svg = svgRef.current;
    if (!svg) return;
    currentViewBoxRef.current = box;
    // Mutăm direct viewBox-ul în DOM, ca în viewer-ul V-CAD original. Pan/zoom
    // nu mai provoacă rerender React la fiecare pixel de mouse.
    svg.setAttribute("viewBox", viewBoxText(box));
    updateZoomLabel(box);
  }, [updateZoomLabel]);

  const fitPlan = useCallback(() => {
    const initial = initialViewBoxRef.current;
    if (initial) applyViewBox({ ...initial });
  }, [applyViewBox]);

  const zoomAt = useCallback((factor: number, clientX?: number, clientY?: number) => {
    const svg = svgRef.current;
    const current = currentViewBoxRef.current;
    const initial = initialViewBoxRef.current;
    if (!svg || !current || !initial) return;

    const currentScale = initial.width / current.width;
    const wantedScale = Math.min(120, Math.max(0.6, currentScale / factor));
    const actualFactor = currentScale / wantedScale;

    let anchorX = current.x + current.width / 2;
    let anchorY = current.y + current.height / 2;
    if (clientX !== undefined && clientY !== undefined) {
      const matrix = svg.getScreenCTM();
      if (matrix) {
        const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
        anchorX = point.x;
        anchorY = point.y;
      }
    }

    applyViewBox({
      x: anchorX - (anchorX - current.x) * actualFactor,
      y: anchorY - (anchorY - current.y) * actualFactor,
      width: current.width * actualFactor,
      height: current.height * actualFactor,
    });
  }, [applyViewBox]);

  const focusReview = useCallback((item: PlanReviewItem | null) => {
    const initial = initialViewBoxRef.current;
    if (!initial || !item || !finite(item.x) || !finite(item.y)) return;
    const x = Number(item.x);
    const y = -Number(item.y);
    const width = Math.max(initial.width * 0.055, initial.width / 120);
    const height = Math.max(initial.height * 0.055, initial.height / 120);
    applyViewBox({ x: x - width / 2, y: y - height / 2, width, height });
  }, [applyViewBox]);

  useEffect(() => {
    // Nu schimbăm automat modul de randare când API-ul reînnoiește URL-urile semnate.
    // Cădem pe următorul renderer doar dacă artefactul selectat chiar lipsește.
    if (hasCadViewer && renderMode === "trace") setRenderMode("cad");
    if (renderMode === "cad" && !hasCadViewer) setRenderMode("trace");
    if (renderMode === "native" && !nativePreviewUrl) setRenderMode(hasCadViewer ? "cad" : "trace");
  }, [hasCadViewer, nativePreviewUrl, renderMode]);

  useEffect(() => {
    if (renderMode !== "trace") return;
    const controller = new AbortController();
    lastFocusedReviewIdRef.current = selectedReviewId;
    setLoading(true);
    setImageLoaded(false);
    setError("");
    setInitialViewBox(null);
    initialViewBoxRef.current = null;
    currentViewBoxRef.current = null;

    void readRemoteSvgViewBox(previewUrl, controller.signal)
      .then((box) => {
        if (controller.signal.aborted) return;
        initialViewBoxRef.current = box;
        currentViewBoxRef.current = { ...box };
        setInitialViewBox(box);
        setZoomPercent(100);
      })
      .catch((loadError) => {
        if (controller.signal.aborted) return;
        setError(loadError instanceof Error ? loadError.message : "Preview-ul interactiv nu a putut fi încărcat.");
        setLoading(false);
      });

    return () => controller.abort();
  // A renewed signed token keeps the same previewIdentity, therefore review
  // validation no longer resets pan/zoom just because the URL query changed.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewIdentity, renderMode]);

  useEffect(() => {
    if (initialViewBox && imageLoaded) setLoading(false);
  }, [imageLoaded, initialViewBox]);

  useEffect(() => {
    if (renderMode !== "trace" || loading || error || !selectedReviewId || !selectedReview) return;
    if (lastFocusedReviewIdRef.current === selectedReviewId) return;
    lastFocusedReviewIdRef.current = selectedReviewId;
    focusReview(selectedReview);
  }, [error, focusReview, loading, renderMode, selectedReview, selectedReviewId]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || renderMode !== "trace") return;

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      event.stopPropagation();
      zoomAt(event.deltaY < 0 ? 0.82 : 1.22, event.clientX, event.clientY);
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      if ((event.target as Element | null)?.closest?.("[data-review-id],[data-semantic-hit]")) return;
      const svg = svgRef.current;
      const box = currentViewBoxRef.current;
      const matrix = svg?.getScreenCTM();
      if (!svg || !box || !matrix) return;
      event.preventDefault();
      event.stopPropagation();
      viewport.setPointerCapture?.(event.pointerId);
      dragRef.current = {
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startClientY: event.clientY,
        startViewBox: { ...box },
        inverseScreenMatrix: matrix.inverse(),
      };
    };

    const handlePointerMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      event.preventDefault();
      event.stopPropagation();
      const startPoint = new DOMPoint(drag.startClientX, drag.startClientY).matrixTransform(drag.inverseScreenMatrix);
      const currentPoint = new DOMPoint(event.clientX, event.clientY).matrixTransform(drag.inverseScreenMatrix);
      applyViewBox({
        ...drag.startViewBox,
        x: drag.startViewBox.x - (currentPoint.x - startPoint.x),
        y: drag.startViewBox.y - (currentPoint.y - startPoint.y),
      });
    };

    const finishPointer = (event: PointerEvent) => {
      if (dragRef.current?.pointerId !== event.pointerId) return;
      dragRef.current = null;
      if (viewport.hasPointerCapture?.(event.pointerId)) viewport.releasePointerCapture?.(event.pointerId);
    };

    viewport.addEventListener("wheel", handleWheel, { passive: false });
    viewport.addEventListener("pointerdown", handlePointerDown, { passive: false });
    viewport.addEventListener("pointermove", handlePointerMove, { passive: false });
    viewport.addEventListener("pointerup", finishPointer);
    viewport.addEventListener("pointercancel", finishPointer);
    return () => {
      viewport.removeEventListener("wheel", handleWheel);
      viewport.removeEventListener("pointerdown", handlePointerDown);
      viewport.removeEventListener("pointermove", handlePointerMove);
      viewport.removeEventListener("pointerup", finishPointer);
      viewport.removeEventListener("pointercancel", finishPointer);
    };
  }, [applyViewBox, renderMode, zoomAt]);

  useEffect(() => () => {
    if (zoomFrameRef.current !== null) cancelAnimationFrame(zoomFrameRef.current);
  }, []);

  async function openFullscreen() {
    const node = viewportRef.current;
    if (!node) return;
    if (!document.fullscreenElement) await node.requestFullscreen?.();
    else await document.exitFullscreen?.();
  }

  const markerRadius = initialViewBox ? Math.max(initialViewBox.width, initialViewBox.height) / 1150 : 1;
  const semanticLines = semanticAnalysis?.preview?.centerlines ?? [];
  const semanticFittings = semanticAnalysis?.preview?.fittings ?? [];
  const semanticEquipment = semanticAnalysis?.preview?.equipment ?? [];

  const selectSemanticPoint = useCallback((item: SemanticPoint) => {
    setSemanticSelection({ kind: "point", item });
    if (item.reviewId) {
      lastFocusedReviewIdRef.current = item.reviewId;
      onSelectReview(item.reviewId);
    }
  }, [onSelectReview]);

  const semanticKind = useCallback((item: SemanticPoint) => {
    const text = `${item.type ?? ""} ${item.code ?? ""} ${item.label ?? ""}`.toUpperCase();
    if (/VENTILATOR|FAN/.test(text)) return "VENTILATOR";
    if (/REDUC|\bRR\b/.test(text)) return "REDUCȚIE";
    if (/TEU|TEE|RTR|RTE/.test(text)) return "TEU / RAMIFICAȚIE";
    if (/COT|ELBOW|\bRC\b/.test(text)) return "COT";
    if (/GRIL|DIFUZ|AIR-TERMINAL/.test(text)) return "GRILĂ / TERMINAL";
    if (/CABLU|CABLE/.test(text)) return "CABLU";
    if (/CONDUCT|PIPE|SAN-/.test(text)) return "ȚEAVĂ / CONDUCTĂ";
    return item.type === "fitting" ? "PIESĂ" : "ECHIPAMENT";
  }, []);

  const lineKind = useCallback((item: SemanticLine) => {
    const text = `${item.systemId ?? ""} ${item.section ?? ""}`.toUpperCase();
    if (/SAN-|CM|CB|VM|PLUV|CONDENS|DN\d/.test(text)) return "ȚEAVĂ / CONDUCTĂ";
    if (/CABLU|CABLE|EL-|ELECTRIC/.test(text)) return "CABLU";
    return "CANAL";
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="flex items-center gap-1 rounded-xl bg-slate-950 p-1">
          <span className="px-2 text-[10px] font-black uppercase tracking-[0.14em] text-cyan-300">V-CAD</span>
          {hasCadViewer ? (
            <button type="button" onClick={() => setRenderMode("cad")} className={`inline-flex h-8 items-center rounded-lg px-3 text-xs font-black ${renderMode === "cad" ? "bg-cyan-600 text-white" : "text-slate-300 hover:bg-slate-800"}`}>
              Plan principal · CAD + V-CAD
            </button>
          ) : (
            <button type="button" onClick={() => setRenderMode("trace")} className={`inline-flex h-8 items-center rounded-lg px-3 text-xs font-black ${renderMode === "trace" ? "bg-cyan-600 text-white" : "text-slate-300 hover:bg-slate-800"}`}>
              Plan V-CAD · fallback
            </button>
          )}
          {nativePreviewUrl && (
            <button type="button" onClick={() => setRenderMode("native")} className={`inline-flex h-8 items-center rounded-lg px-3 text-xs font-black ${renderMode === "native" ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-slate-800"}`}>
              PDF original
            </button>
          )}
        </div>

        {renderMode === "trace" && (
          <>
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button type="button" onClick={() => zoomAt(0.82)} className="grid h-8 w-8 place-items-center rounded-lg text-slate-700 hover:bg-white" title="Mărește"><ZoomIn size={16} /></button>
              <button type="button" onClick={() => zoomAt(1.22)} className="grid h-8 w-8 place-items-center rounded-lg text-slate-700 hover:bg-white" title="Micșorează"><ZoomOut size={16} /></button>
              <button type="button" onClick={fitPlan} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-black text-slate-700 hover:bg-white"><Maximize2 size={15} /> Plan complet</button>
              <button type="button" onClick={() => focusReview(selectedReview)} disabled={!selectedReview} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-black text-slate-700 hover:bg-white disabled:opacity-35"><Crosshair size={15} /> Selecție</button>
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button type="button" onClick={() => setShowMarkers((value) => !value)} className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-black ${showMarkers ? "bg-amber-100 text-amber-900" : "text-slate-700 hover:bg-white"}`}>{showMarkers ? <Eye size={15} /> : <EyeOff size={15} />} Poziții review <span className="rounded-md bg-white/80 px-1.5 py-0.5 text-[10px]">{coordinateReview.length}</span></button>
              {showMarkers && <button type="button" onClick={() => setPendingOnly((value) => !value)} className={`inline-flex h-8 items-center rounded-lg px-2.5 text-xs font-black ${pendingOnly ? "bg-amber-500 text-white" : "text-slate-700 hover:bg-white"}`}>{pendingOnly ? "Doar nevalidate" : "Toate"}</button>}
              <button type="button" onClick={() => setHighContrast((value) => !value)} className={`inline-flex h-8 items-center rounded-lg px-2.5 text-xs font-black ${highContrast ? "bg-cyan-100 text-cyan-900" : "text-slate-700 hover:bg-white"}`}>Claritate {highContrast ? "+" : "normală"}</button>
            </div>
          </>
        )}

        <div className="ml-auto flex items-center gap-2">
          {renderMode === "trace" && <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-black text-slate-700">{zoomPercent}%</span>}
          {renderMode !== "cad" && <button type="button" onClick={() => void openFullscreen()} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-950 px-3 text-xs font-black text-white hover:bg-slate-800"><Maximize2 size={15} /> Ecran complet</button>}
        </div>
      </div>

      {renderMode === "cad" && hasCadViewer ? (
        <VcadCadCanvas
          dxfUrl={cadViewerUrl}
          analysisUrl={analysisUrl}
          drawingUnit={drawingUnit}
          artifact={cadViewerArtifact}
          review={review}
          bom={bom}
          selectedReviewId={selectedReviewId}
          correction={correction}
          aiSuggestion={aiSuggestion}
          aiBusyId={aiBusyId}
          onSelectReview={onSelectReview}
          onReviewDecision={onReviewDecision}
          onReviewCorrection={onReviewCorrection}
          onApplyLearningPrediction={onApplyLearningPrediction}
          onRequestAiSuggestion={onRequestAiSuggestion}
          onApplyAiSuggestion={onApplyAiSuggestion}
          onCorrectionChange={onCorrectionChange}
          onBomDecision={onBomDecision}
          onCreateEntityReview={onCreateEntityReview}
        />
      ) : <div
        ref={viewportRef}
        className="relative h-[72vh] min-h-[620px] max-h-[1040px] overflow-hidden rounded-2xl border border-slate-700 bg-[#0a1320] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.03),0_18px_50px_rgba(15,23,42,0.14)] cursor-grab active:cursor-grabbing fullscreen:h-screen fullscreen:max-h-none fullscreen:rounded-none"
        style={{
          overscrollBehavior: "contain",
          touchAction: renderMode === "trace" ? "none" : "auto",
          backgroundImage: renderMode === "trace"
            ? "linear-gradient(rgba(148,163,184,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.025) 1px, transparent 1px)"
            : undefined,
          backgroundSize: renderMode === "trace" ? "32px 32px" : undefined,
        }}
      >
        {renderMode === "native" && nativePreviewUrl ? (
          <object
            data={nativePreviewUrl}
            type="application/pdf"
            className="absolute inset-0 h-full w-full bg-white"
            aria-label="Plan AutoCAD exact"
          >
            <div className="grid h-full place-items-center bg-white p-8 text-center text-sm text-slate-600">
              Browserul nu poate afișa PDF-ul integrat. <a href={nativePreviewUrl} target="_blank" rel="noreferrer" className="font-black text-blue-700 underline">Deschide planul AutoCAD</a>
            </div>
          </object>
        ) : (
          <>
            {initialViewBox && (
              <svg ref={svgRef} viewBox={viewBoxText(initialViewBox)} preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full touch-none select-none" role="img" aria-label="Trasee V-CAD interactive">
                <image href={previewUrl} x={initialViewBox.x} y={initialViewBox.y} width={initialViewBox.width} height={initialViewBox.height} preserveAspectRatio="none" pointerEvents="none" style={{ filter: highContrast ? "contrast(1.16) brightness(1.08) saturate(1.04)" : "none" }} onLoad={() => setImageLoaded(true)} onError={() => { setError("Imaginea vectorială a traseelor nu a putut fi randată."); setLoading(false); }} />

                {semanticLines.map((item) => {
                  const selected = semanticSelection?.kind === "line" && semanticSelection.item.id === item.id;
                  const width = Math.max(12, Math.min(26, (item.widthMm ?? 80) / 50));
                  return (
                    <g key={`semantic-line-${item.id}`} data-semantic-hit="line" className="cursor-pointer" onClick={(event) => {
                      event.stopPropagation();
                      setSemanticSelection({ kind: "line", item });
                      onSelectReview(null);
                    }}>
                      <line x1={item.x1} y1={-item.y1} x2={item.x2} y2={-item.y2} stroke="transparent" strokeWidth={width} vectorEffect="non-scaling-stroke" />
                      {selected && <line x1={item.x1} y1={-item.y1} x2={item.x2} y2={-item.y2} stroke="#22d3ee" strokeWidth={4} vectorEffect="non-scaling-stroke" pointerEvents="none" />}
                      <title>{`${lineKind(item)} · ${item.section ?? item.systemId ?? item.id}`}</title>
                    </g>
                  );
                })}

                {[...semanticFittings, ...semanticEquipment].map((item) => {
                  const selected = semanticSelection?.kind === "point" && semanticSelection.item.id === item.id;
                  const radius = markerRadius * (item.type === "fitting" ? 5.2 : 6.2);
                  return (
                    <g key={`semantic-point-${item.id}`} data-semantic-hit="point" className="cursor-pointer" onClick={(event) => { event.stopPropagation(); selectSemanticPoint(item); }}>
                      <circle cx={item.x} cy={-item.y} r={radius} fill="transparent" stroke="transparent" />
                      {selected && <circle cx={item.x} cy={-item.y} r={radius * 0.72} fill="rgba(34,211,238,0.18)" stroke="#22d3ee" strokeWidth={3} vectorEffect="non-scaling-stroke" pointerEvents="none" />}
                      <title>{`${semanticKind(item)} · ${item.code ? `${item.code} · ` : ""}${item.label ?? item.id}`}</title>
                    </g>
                  );
                })}

                {markersToRender.map((item) => {
                  const selected = item.id === selectedReviewId;
                  const cx = Number(item.x);
                  const cy = -Number(item.y);
                  const color = decisionColor(item.decision);
                  return (
                    <g key={item.id} data-review-id={item.id} className="cursor-pointer" onClick={(event) => { event.stopPropagation(); onSelectReview(item.id); }}>
                      <circle cx={cx} cy={cy} r={markerRadius * (selected ? 2.4 : 1)} fill={selected ? "#ffffff" : color} fillOpacity={selected ? 1 : 0.72} stroke={selected ? "#00c4d8" : "#06182d"} strokeWidth={selected ? 2.6 : 1.2} vectorEffect="non-scaling-stroke" />
                      {item.learning_prediction && <circle cx={cx} cy={cy} r={markerRadius * (selected ? 3.25 : 1.7)} fill="none" stroke={item.learning_prediction.autoEligible ? "#c084fc" : "#818cf8"} strokeWidth={selected ? 2.4 : 1.5} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" pointerEvents="none" />}
                      {selected && item.code && <text x={cx + markerRadius * 3} y={cy + markerRadius * 0.45} fill="#ffffff" stroke="#0a1220" strokeWidth={3} paintOrder="stroke" fontSize={markerRadius * 1.7} fontWeight={800} pointerEvents="none">{item.code}</text>}
                      <title>{`${item.code ? `${item.code} · ` : ""}${item.label}`}</title>
                    </g>
                  );
                })}
              </svg>
            )}
            {semanticSelection && !loading && !error && (
              <div className="absolute right-3 top-3 z-20 w-[360px] max-w-[calc(100%-24px)] rounded-2xl border border-cyan-600/70 bg-slate-950/95 p-4 text-white shadow-2xl backdrop-blur">
                <div className="text-[10px] font-black uppercase tracking-[0.16em] text-cyan-300">Ce ai selectat pe plan</div>
                {semanticSelection.kind === "line" ? (
                  <>
                    <div className="mt-1 text-base font-black">{lineKind(semanticSelection.item)}</div>
                    <div className="mt-1 text-xs font-bold text-cyan-100">{semanticSelection.item.section ?? semanticSelection.item.systemId ?? "Traseu V-CAD"}</div>
                    <dl className="mt-3 grid grid-cols-[70px_1fr] gap-x-3 gap-y-1 text-[11px]">
                      <dt className="text-slate-500">De la</dt><dd className="font-mono text-emerald-300">X {semanticSelection.item.x1.toLocaleString("ro-RO", { maximumFractionDigits: 2 })} · Y {semanticSelection.item.y1.toLocaleString("ro-RO", { maximumFractionDigits: 2 })}</dd>
                      <dt className="text-slate-500">Până la</dt><dd className="font-mono text-emerald-300">X {semanticSelection.item.x2.toLocaleString("ro-RO", { maximumFractionDigits: 2 })} · Y {semanticSelection.item.y2.toLocaleString("ro-RO", { maximumFractionDigits: 2 })}</dd>
                      {semanticSelection.item.widthMm ? <><dt className="text-slate-500">Lățime</dt><dd className="font-black">{Math.round(semanticSelection.item.widthMm)} mm</dd></> : null}
                      {semanticSelection.item.systemId ? <><dt className="text-slate-500">Sistem</dt><dd className="truncate font-mono text-cyan-200">{semanticSelection.item.systemId}</dd></> : null}
                    </dl>
                  </>
                ) : (
                  <>
                    <div className="mt-1 text-base font-black">{semanticKind(semanticSelection.item)}</div>
                    <div className="mt-1 text-xs font-bold text-cyan-100">{semanticSelection.item.code ? `${semanticSelection.item.code} · ` : ""}{semanticSelection.item.label ?? "Element V-CAD"}</div>
                    <div className="mt-3 text-[11px] font-mono text-emerald-300">X {semanticSelection.item.x.toLocaleString("ro-RO", { maximumFractionDigits: 2 })} · Y {semanticSelection.item.y.toLocaleString("ro-RO", { maximumFractionDigits: 2 })}</div>
                    <p className="mt-2 text-[10px] leading-4 text-slate-400">Selecția vine din obiectul semantic V-CAD, nu dintr-un INSERT mare sau dintr-un element apropiat.</p>
                  </>
                )}
                <button type="button" onClick={() => setSemanticSelection(null)} className="mt-3 rounded-lg border border-slate-700 px-3 py-1.5 text-[10px] font-black text-slate-300 hover:bg-slate-800">Închide selecția</button>
              </div>
            )}
            {loading && <div className="absolute inset-0 grid place-items-center bg-[#0a1220]/95 text-sm font-bold text-slate-300">Încarc traseele V-CAD…</div>}
            {error && <div className="absolute inset-0 grid place-items-center bg-[#0a1220] p-8 text-center"><div><p className="font-black text-red-300">Traseele interactive nu au putut fi încărcate.</p><p className="mt-2 text-sm text-slate-400">{error}</p><a href={previewUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex rounded-xl bg-cyan-700 px-4 py-2 text-xs font-black text-white">Deschide SVG</a></div></div>}
            {!loading && !error && <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-lg border border-slate-700/70 bg-[#071526]/90 px-3 py-2 text-[11px] font-bold text-slate-200 shadow-lg backdrop-blur-sm"><Move size={14} /> Rotiță = zoom · click + drag = deplasare · click pe canal/piesă/echipament = selectare</div>}
            {coordinateReview.length > MAX_VISIBLE_MARKERS && showMarkers && <div className="pointer-events-none absolute right-3 top-3 rounded-lg bg-amber-950/85 px-3 py-2 text-[11px] font-bold text-amber-200">{visibleMarkers.length.toLocaleString("ro-RO")} / {coordinateReview.length.toLocaleString("ro-RO")} marcaje afișate pentru performanță</div>}
          </>
        )}
      </div>}

      {(renderMode === "trace" || renderMode === "cad") && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-800 bg-slate-950 p-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-bold text-slate-300">
            {renderMode === "trace" ? (<>
              <span className="text-slate-500">Rețele:</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-5 bg-amber-400" /> CM menajer</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-5 bg-amber-200" /> CB bucătării</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-5 bg-emerald-400" /> VM ventilare</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-5 bg-teal-300" /> CT/CP pluvial</span>
            </>) : <span className="text-slate-400">Plan principal unic · geometrie CAD completă + selecție semantică V-CAD + Control Center</span>}
            <span className="ml-1 text-slate-500">Review:</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" /> Nevalidat</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Aprobat</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-red-500" /> Respins</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={onPrevious} disabled={review.length === 0} className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-black text-white disabled:opacity-40"><ChevronLeft size={15} /> Anterior</button>
            <span className="min-w-[88px] text-center text-xs font-black text-slate-300">{selectedIndex >= 0 ? `${selectedIndex + 1} / ${review.length}` : `— / ${review.length}`}</span>
            <button type="button" onClick={onNext} disabled={review.length === 0} className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs font-black text-white disabled:opacity-40">Următor <ChevronRight size={15} /></button>
          </div>
        </div>
      )}
    </div>
  );
}
