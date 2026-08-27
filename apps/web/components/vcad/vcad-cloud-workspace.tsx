"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Brain, Check, CloudUpload, Download, Eye, FileSearch, RefreshCw, X, ZoomIn } from "lucide-react";
import VcadInteractivePlan from "@/components/vcad/vcad-interactive-plan";
import type { CadControlCorrection, CadEntityFeedbackDraft } from "@/components/vcad/vcad-cad-canvas";
import { uploadVcadArtifactResumable, type VcadUploadTicket } from "@/lib/vcad/resumable-upload";
import { createClient as createSupabaseBrowserClient } from "@/lib/supabase/client";

type Project = { id: string; name: string; code?: string | null; status?: string | null };
type Job = {
  id: string;
  drawing_id: string;
  status: "queued" | "processing" | "completed" | "failed" | "cancelled";
  engine?: string | null;
  engine_version?: string | null;
  vcad_version?: string | null;
  attempt?: number;
  created_at: string;
  started_at?: string | null;
  completed_at?: string | null;
  error_message?: string | null;
  options?: { drawingUnit?: string | null; unitSource?: string | null; [key: string]: unknown } | null;
  cad_drawings?: { file_name?: string; source_format?: string; revision?: string; status?: string } | { file_name?: string; source_format?: string; revision?: string; status?: string }[] | null;
};
type BomItem = {
  id: string;
  discipline?: string | null;
  category: string;
  code: string;
  description: string;
  parameters_text?: string | null;
  quantity: number;
  unit: string;
  confidence?: number | null;
  resolution_status?: string | null;
  decision: "pending" | "approved" | "rejected" | "modified";
  source_ids?: string[] | null;
  review_item_ids?: string[] | null;
};
type LearningPrediction = {
  patternId: string;
  code: string;
  label: string;
  discipline: string;
  category: string;
  similarity: number;
  confidence: number;
  support: number;
  negative: number;
  status: string;
  autoEligible: boolean;
  source: string;
};
type AiSuggestion = {
  reviewId: string;
  suggestionId?: string | null;
  code: string;
  label: string;
  discipline: string;
  category: string;
  confidence: number;
  reason?: string;
  source?: string;
};
type ReviewItem = {
  id: string;
  category: string;
  discipline?: string | null;
  code?: string | null;
  label: string;
  confidence?: number | null;
  resolution_status?: string | null;
  decision: "pending" | "approved" | "rejected" | "modified";
  evidence?: string[];
  x?: number | string | null;
  y?: number | string | null;
  learning_prediction?: LearningPrediction | null;
  source_ids?: string[] | null;
  parameters?: Record<string, unknown> | null;
};
type Detail = {
  job: Job;
  result: null | {
    id: string;
    summary?: Record<string, unknown>;
    warnings?: string[];
    bom_count?: number;
    review_count?: number;
    unresolved_count?: number;
    engine?: string;
    parser_version?: string | null;
    vcad_version?: string;
  };
  previewUrl?: string | null;
  analysisUrl?: string | null;
  nativePreviewUrl?: string | null;
  cadViewerUrl?: string | null;
  cadViewerArtifact?: { format: string; urls: string[]; originalBytes?: number; compressedBytes?: number; partCount?: number } | null;
  bom: BomItem[];
  review: ReviewItem[];
  unresolved: Array<{ id: string; category: string; description: string; status: string }>;
  learningStats?: { examples: number; patterns: number; trustedPatterns: number; predictions: number; autoEligible: number };
};

const statusLabel: Record<string, string> = {
  queued: "În coadă",
  processing: "Se analizează",
  completed: "Finalizat",
  failed: "Eroare",
  cancelled: "Anulat",
};

function confidenceLabel(value?: number | null) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "—";
  const n = Number(value);
  return `${Math.round((n <= 1 ? n * 100 : n) * 10) / 10}%`;
}

function drawingOf(job: Job) {
  return Array.isArray(job.cad_drawings) ? job.cad_drawings[0] : job.cad_drawings;
}

export default function VcadCloudWorkspace({ projects }: { projects: Project[] }) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [revision, setRevision] = useState("0");
  const [unit, setUnit] = useState("auto");
  const [analysisMode, setAnalysisMode] = useState<"exact" | "cloud">("cloud");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [selectedReviewId, setSelectedReviewId] = useState<string | null>(null);
  const [aiBusyId, setAiBusyId] = useState<string | null>(null);
  const [aiSuggestion, setAiSuggestion] = useState<AiSuggestion | null>(null);
  const [correction, setCorrection] = useState<CadControlCorrection>({ code: "", label: "", discipline: "", category: "" });
  const fileInput = useRef<HTMLInputElement>(null);
  const planSectionRef = useRef<HTMLElement>(null);
  const bomSectionRef = useRef<HTMLElement>(null);

  const loadJobs = useCallback(async (selectNewest = false) => {
    if (!projectId) return;
    setLoadingJobs(true);
    try {
      const response = await fetch(`/api/vcad/jobs?projectId=${encodeURIComponent(projectId)}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Joburile V-CAD nu au putut fi încărcate.");
      const rows = (data.jobs ?? []) as Job[];
      setJobs(rows);
      if (selectNewest && rows[0]) setSelectedJobId(rows[0].id);
      if (!selectedJobId && rows[0]) setSelectedJobId(rows[0].id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Eroare la încărcarea joburilor.");
    } finally {
      setLoadingJobs(false);
    }
  }, [projectId, selectedJobId]);

  const loadDetail = useCallback(async (jobId: string) => {
    const response = await fetch(`/api/vcad/jobs/${encodeURIComponent(jobId)}`, { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Rezultatul V-CAD nu a putut fi încărcat.");
    const next = data as Detail;
    setDetail((current) => current?.job.id === next.job.id
      ? {
          ...next,
          // URL-urile semnate se pot schimba la fiecare refresh. Păstrăm URL-urile
          // deja randate pentru ca viewer-ul să nu se remonteze/reinițializeze după
          // fiecare validare sau invalidare.
          previewUrl: current.previewUrl ?? next.previewUrl,
          analysisUrl: current.analysisUrl ?? next.analysisUrl,
          nativePreviewUrl: current.nativePreviewUrl ?? next.nativePreviewUrl,
          cadViewerUrl: current.cadViewerUrl ?? next.cadViewerUrl,
          cadViewerArtifact: current.cadViewerArtifact ?? next.cadViewerArtifact,
        }
      : next);
  }, []);

  useEffect(() => {
    setSelectedJobId(null);
    setSelectedReviewId(null);
    setDetail(null);
    void loadJobs();
  }, [projectId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setSelectedReviewId(null);
  }, [selectedJobId]);

  useEffect(() => {
    if (!selectedJobId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      try {
        const response = await fetch(`/api/vcad/jobs/${encodeURIComponent(selectedJobId)}`, { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Rezultatul V-CAD nu a putut fi încărcat.");
        if (cancelled) return;
        const next = data as Detail;
        setDetail(next);
        setJobs((current) => current.map((job) => job.id === next.job.id ? { ...job, ...next.job } : job));
        if (next.job.status === "queued" || next.job.status === "processing") timer = setTimeout(tick, 2500);
      } catch (error) {
        if (!cancelled) setMessage(error instanceof Error ? error.message : "Eroare la actualizarea analizei.");
      }
    };
    void tick();
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [selectedJobId]);

  async function startAnalysis() {
    if (!projectId || !file) return setMessage("Selectează proiectul și un fișier DWG, DXF sau ZIP.");
    if (analysisMode === "exact" && !file.name.toLowerCase().endsWith(".dwg")) {
      return setMessage("Modul Exact 2.3.8.5 este opțional și funcționează doar pentru DWG pe un PC Windows cu bridge-ul local pornit. Pentru DXF/ZIP folosește modul Cloud.");
    }

    setBusy(true);
    setSelectedReviewId(null);
    setAiSuggestion(null);
    setSelectedJobId(null);
    setDetail(null);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

    const uploadArtifact = async (artifact: Blob, artifactName: string, contentType: string) => {
      setUploadProgress(0);
      const init = await fetch("/api/vcad/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, fileName: artifactName, fileSize: artifact.size, contentType }),
      });
      const upload = await init.json();
      if (!init.ok) throw new Error(upload.error || `Uploadul pentru ${artifactName} nu a putut fi inițializat.`);
            const ticket = upload as VcadUploadTicket;
      const supabaseBrowser = createSupabaseBrowserClient();
      const { data: sessionData } = await supabaseBrowser.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) throw new Error("Sesiunea a expirat - reautentifica-te si incearca din nou.");
      await uploadVcadArtifactResumable({
        ticket,
        file: artifact,
        fileName: artifactName,
        contentType,
        accessToken,
        onProgress: (percent) => setUploadProgress(percent),
      });
      return ticket;
    };

    try {
      if (analysisMode === "exact") {
        const localBase = "http://127.0.0.1:4190";
        setMessage("Conectez WASCO la V-CAD Exact 2.3.8.5 de pe acest PC…");
        let statusResponse: Response;
        try {
          statusResponse = await fetch(`${localBase}/api/autocad/status`, { cache: "no-store" });
        } catch {
          throw new Error("V-CAD Exact nu este pornit pe acest PC. Rulează START-WASCO-VCAD-EXACT.bat și lasă fereastra deschisă, apoi încearcă din nou.");
        }
        const status = await statusResponse.json().catch(() => ({}));
        if (!statusResponse.ok || !status?.available) {
          throw new Error(status?.error || "AutoCAD Core Console nu a fost detectat de V-CAD Exact pe acest PC.");
        }

        setMessage("V-CAD Exact citește DWG-ul prin bridge-ul original AutoCAD Core Console…");
        const bridgeResponse = await fetch(`${localBase}/api/autocad/import`, {
          method: "POST",
          headers: {
            "Content-Type": "application/octet-stream",
            "X-VCAD-Filename": encodeURIComponent(file.name),
          },
          body: file,
        });
        if (!bridgeResponse.ok) {
          const bridgeError = await bridgeResponse.json().catch(() => ({}));
          throw new Error(bridgeError?.error || `V-CAD Exact a eșuat la citirea DWG (HTTP ${bridgeResponse.status}).`);
        }

        const exactJsonText = await bridgeResponse.text();
        const exactJsonBlob = new Blob([exactJsonText], { type: "application/json" });
        const baseName = file.name.replace(/\.dwg$/i, "") || "drawing";
        setMessage("Încarc rezultatul V-CAD Exact în proiect…");
        const exactUpload = await uploadArtifact(exactJsonBlob, `${baseName}.vcad.json`, "application/json");

        let nativePreviewStoragePath: string | null = null;
        const nativePreviewHeader = bridgeResponse.headers.get("X-VCAD-Native-Preview");
        if (nativePreviewHeader) {
          try {
            const nativeUrl = new URL(nativePreviewHeader, localBase).toString();
            const nativeResponse = await fetch(nativeUrl, { cache: "no-store" });
            if (nativeResponse.ok) {
              const nativePdf = await nativeResponse.blob();
              const previewUpload = await uploadArtifact(nativePdf, `${baseName}.vcad-preview.pdf`, "application/pdf");
              nativePreviewStoragePath = previewUpload.path;
            }
          } catch {
            // Cantitățile exacte rămân valide chiar dacă browserul nu poate copia PDF-ul nativ.
          }
        }

        setMessage("Creez analiza cu motorul V-CAD original 2.3.8.5…");
        const queued = await fetch("/api/vcad/jobs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId,
            storagePath: exactUpload.path,
            fileName: `${baseName}.vcad.json`,
            originalFileName: file.name,
            fileSize: exactJsonBlob.size,
            revision,
            sourceFormat: "vcad-json",
            importEngine: "autocad-exact-2.3.8.5",
            nativePreviewStoragePath,
          }),
        });
        const jobData = await queued.json();
        if (!queued.ok) throw new Error(jobData.error || "Jobul V-CAD Exact nu a putut fi creat.");
        setSelectedJobId(jobData.job.id);
        setMessage("V-CAD Exact 2.3.8.5: DWG citit prin bridge-ul original. Procesez țevile, fitingurile, obiectele sanitare și BOM-ul fără filtrarea LibreDWG.");
      } else {
        setMessage("Încarc planul securizat în V-CAD Cloud…");
        const upload = await uploadArtifact(file, file.name, file.type || "application/octet-stream");
        const queued = await fetch("/api/vcad/jobs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId,
            storagePath: upload.path,
            fileName: file.name,
            fileSize: file.size,
            revision,
            drawingUnit: unit === "auto" ? null : unit,
            importEngine: "cloud-libredwg",
          }),
        });
        const jobData = await queued.json();
        if (!queued.ok) throw new Error(jobData.error || "Jobul V-CAD Cloud nu a putut fi creat.");
        setSelectedJobId(jobData.job.id);
        setMessage("Analiza V-CAD rulează în cloud. Poți închide această pagină și reveni ulterior; jobul continuă pe workerul V-CAD.");
      }

      setUploadProgress(100);
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      await loadJobs();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Analiza nu a putut fi pornită.");
    } finally {
      setBusy(false);
    }
  }

  async function patchBom(item: BomItem, decision: BomItem["decision"]) {
    const response = await fetch(`/api/vcad/bom/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    const data = await response.json();
    if (!response.ok) return setMessage(data.error || "BOM-ul nu a putut fi actualizat.");
    if (selectedJobId) await loadDetail(selectedJobId);
  }

  async function patchReview(
    item: ReviewItem,
    decision: ReviewItem["decision"],
    options: { correctedCode?: string; correctedLabel?: string; correctedDiscipline?: string; correctedCategory?: string; origin?: string; aiSuggestionId?: string | null } = {},
  ) {
    const rowsBefore = detail?.review ?? [];
    const currentIndex = rowsBefore.findIndex((row) => row.id === item.id);
    const nextPending = decision === "pending"
      ? null
      : [
          ...rowsBefore.slice(Math.max(0, currentIndex + 1)),
          ...rowsBefore.slice(0, Math.max(0, currentIndex)),
        ].find((row) => row.id !== item.id && row.decision === "pending") ?? null;

    const response = await fetch(`/api/vcad/review/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, ...options }),
    });
    const data = await response.json();
    if (!response.ok) return setMessage(data.error || "Review-ul nu a putut fi actualizat.");

    // Actualizare optimistă: contorul de poziții rămase se schimbă imediat, fără
    // flash de UI și fără să pierdem poziția curentă în viewer.
    setDetail((current) => current ? {
      ...current,
      review: current.review.map((row) => row.id === item.id ? { ...row, decision } : row),
    } : current);

    if (nextPending) setSelectedReviewId(nextPending.id);
    if (data.warning) setMessage(data.warning);
    else if (decision !== "pending") {
      const remaining = Math.max(0, rowsBefore.filter((row) => row.decision === "pending").length - (item.decision === "pending" ? 1 : 0));
      setMessage(remaining > 0
        ? `Decizia a fost salvată. Mai ai ${remaining} ${remaining === 1 ? "poziție" : "poziții"} de verificat.`
        : "Decizia a fost salvată. Toate pozițiile de review sunt verificate.");
    }
    if (selectedJobId) await loadDetail(selectedJobId);
    if (nextPending) setSelectedReviewId(nextPending.id);
  }

  async function requestAiSuggestion(item: ReviewItem) {
    setAiBusyId(item.id);
    setAiSuggestion(null);
    try {
      const response = await fetch("/api/vcad/learning/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewId: item.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "AI-ul V-CAD nu a putut genera o sugestie.");
      if (!data.suggestion) {
        setMessage(data.warning || "Nu există încă suficiente exemple confirmate pentru o sugestie.");
        return;
      }
      const suggestion = data.suggestion as Record<string, unknown>;
      setAiSuggestion({
        reviewId: item.id,
        suggestionId: data.suggestionId ?? null,
        code: String(suggestion.code ?? item.code ?? "UNKNOWN"),
        label: String(suggestion.label ?? item.label),
        discipline: String(suggestion.discipline ?? item.discipline ?? ""),
        category: String(suggestion.category ?? item.category ?? ""),
        confidence: Number(suggestion.confidence ?? 0),
        reason: String(suggestion.reason ?? data.warning ?? ""),
        source: String(suggestion.source ?? data.mode ?? "learning-memory"),
      });
      if (data.warning) setMessage(data.warning);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "AI-ul V-CAD nu a putut genera o sugestie.");
    } finally {
      setAiBusyId(null);
    }
  }

  function reviewById(id: string) {
    return detail?.review.find((item) => item.id === id) ?? null;
  }

  function bomById(id: string) {
    return detail?.bom.find((item) => item.id === id) ?? null;
  }

  function reviewDecisionById(id: string, decision: ReviewItem["decision"]) {
    const item = reviewById(id);
    if (item) void patchReview(item, decision);
  }

  function reviewCorrectionById(id: string, next: CadControlCorrection) {
    const item = reviewById(id);
    if (!item) return;
    void patchReview(item, "modified", {
      correctedCode: next.code,
      correctedLabel: next.label,
      correctedDiscipline: next.discipline,
      correctedCategory: next.category,
      origin: "cad-control-center",
    });
  }

  function applyLearningPredictionById(id: string) {
    const item = reviewById(id);
    const prediction = item?.learning_prediction;
    if (!item || !prediction) return;
    void patchReview(item, "modified", {
      correctedCode: prediction.code,
      correctedLabel: prediction.label,
      correctedDiscipline: prediction.discipline,
      correctedCategory: prediction.category,
      origin: "learning-memory",
    });
  }

  function requestAiSuggestionById(id: string) {
    const item = reviewById(id);
    if (item) void requestAiSuggestion(item);
  }

  function applyAiSuggestionById(id: string) {
    const item = reviewById(id);
    if (!item || !aiSuggestion || aiSuggestion.reviewId !== id) return;
    void patchReview(item, "modified", {
      correctedCode: aiSuggestion.code,
      correctedLabel: aiSuggestion.label,
      correctedDiscipline: aiSuggestion.discipline,
      correctedCategory: aiSuggestion.category,
      origin: "ai-semantic",
      aiSuggestionId: aiSuggestion.suggestionId,
    });
  }

  function bomDecisionById(id: string, decision: BomItem["decision"]) {
    const item = bomById(id);
    if (item) void patchBom(item, decision);
  }

  async function createEntityReview(draft: CadEntityFeedbackDraft) {
    if (!selectedJobId) return;
    try {
      const response = await fetch("/api/vcad/entities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: selectedJobId, ...draft }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Entitatea CAD nu a putut fi salvată în Control V-CAD.");
      if (data.warning) setMessage(data.warning);
      else setMessage(draft.decision === "rejected"
        ? "Entitatea a fost exclusă și decizia a fost salvată în Control V-CAD."
        : draft.decision === "pending"
          ? "Entitatea a fost adăugată la review."
          : "Entitatea a fost păstrată în modelul de control V-CAD.");
      await loadDetail(selectedJobId);
      if (data.item?.id) setSelectedReviewId(String(data.item.id));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Entitatea CAD nu a putut fi salvată.");
    }
  }

  async function approveReliable() {
    if (!selectedJobId) return;
    const response = await fetch(`/api/vcad/jobs/${selectedJobId}/approve`, { method: "POST" });
    const data = await response.json();
    if (!response.ok) return setMessage(data.error || "Aprobarea automată a eșuat.");
    setMessage(`Au fost aprobate ${data.approved ?? 0} poziții cu încredere ≥ 90%.`);
    await loadDetail(selectedJobId);
  }

  const activeJob = detail?.job;

  const exportBomCsv = useCallback(() => {
    const rows = detail?.bom ?? [];
    if (rows.length === 0) {
      setMessage("Nu există încă poziții de cantități de exportat pentru analiza selectată.");
      return;
    }
    const quote = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const lines = [
      ["Disciplina", "Categorie", "Cod", "Descriere", "Parametri", "Cantitate", "UM", "Incredere", "Decizie"],
      ...rows.map((item) => [
        item.discipline ?? "",
        item.category,
        item.code,
        item.description,
        item.parameters_text ?? "",
        Number(item.quantity).toLocaleString("ro-RO", { useGrouping: false, maximumFractionDigits: 6 }),
        item.unit,
        confidenceLabel(item.confidence),
        item.decision,
      ]),
    ];
    const csv = `\uFEFF${lines.map((line) => line.map(quote).join(";")).join("\r\n")}`;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    const drawing = activeJob ? drawingOf(activeJob) : null;
    const baseName = (drawing?.file_name || "vcad-cantitati").replace(/\.[^.]+$/, "");
    anchor.href = url;
    anchor.download = `${baseName}-cantitati.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }, [detail?.bom, activeJob]);

  const groupedBom = useMemo(() => {
    const map = new Map<string, BomItem[]>();
    for (const item of detail?.bom ?? []) {
      const key = item.discipline || item.category || "other";
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return [...map.entries()];
  }, [detail?.bom]);

  const selectedReviewIndex = detail?.review.findIndex((item) => item.id === selectedReviewId) ?? -1;
  const selectedReview = selectedReviewIndex >= 0 ? detail?.review[selectedReviewIndex] ?? null : null;

  useEffect(() => {
    if (!selectedReview) {
      setCorrection({ code: "", label: "", discipline: "", category: "" });
      setAiSuggestion(null);
      return;
    }
    setCorrection({
      code: selectedReview.code ?? "",
      label: selectedReview.label ?? "",
      discipline: selectedReview.discipline ?? "",
      category: selectedReview.category ?? "",
    });
    setAiSuggestion((current) => current?.reviewId === selectedReview.id ? current : null);
  }, [selectedReview?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectReviewOnPlan = useCallback((reviewId: string | null, scroll = true) => {
    setSelectedReviewId(reviewId);
    if (scroll && reviewId) requestAnimationFrame(() => planSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, []);

  const previousReview = useCallback(() => {
    const rows = detail?.review ?? [];
    if (rows.length === 0) return;
    const current = rows.findIndex((item) => item.id === selectedReviewId);
    const next = current < 0 ? 0 : current === 0 ? rows.length - 1 : current - 1;
    setSelectedReviewId(rows[next].id);
  }, [detail?.review, selectedReviewId]);

  const nextReview = useCallback(() => {
    const rows = detail?.review ?? [];
    if (rows.length === 0) return;
    const current = rows.findIndex((item) => item.id === selectedReviewId);
    const next = current < 0 || current >= rows.length - 1 ? 0 : current + 1;
    setSelectedReviewId(rows[next].id);
  }, [detail?.review, selectedReviewId]);

  const pendingReview = detail?.review.filter((item) => item.decision === "pending").length ?? 0;
  const totalReview = detail?.review.length ?? 0;
  const completedReview = Math.max(0, totalReview - pendingReview);
  const reviewProgress = totalReview > 0 ? Math.round((completedReview / totalReview) * 100) : 100;
  const pendingBom = detail?.bom.filter((item) => item.decision === "pending").length ?? 0;
  const quantitySummary = useMemo(() => {
    let pipeMetres = 0;
    let sanitaryFixtures = 0;
    let sanitaryFittings = 0;
    for (const item of detail?.bom ?? []) {
      const unitName = String(item.unit ?? "").trim().toLowerCase();
      const discipline = String(item.discipline ?? "").toLowerCase();
      const haystack = `${item.category ?? ""} ${item.code ?? ""} ${item.description ?? ""}`.toLowerCase();
      const quantity = Number(item.quantity ?? 0);
      if (unitName === "m" || unitName === "ml") pipeMetres += Number.isFinite(quantity) ? quantity : 0;
      if (discipline === "sanitary" && (unitName === "buc" || unitName === "pcs" || unitName === "piece")) {
        if (/(cot|elbow|teu|tee|reduc|muf|fiting|fitting|ramific|y-piece|wye|flan|racord)/i.test(haystack)) sanitaryFittings += Number.isFinite(quantity) ? quantity : 0;
        else sanitaryFixtures += Number.isFinite(quantity) ? quantity : 0;
      }
    }
    return { pipeMetres, sanitaryFixtures, sanitaryFittings };
  }, [detail?.bom]);

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl bg-slate-50 p-2">
          <button type="button" onClick={() => setAnalysisMode("cloud")} disabled={busy} className={`rounded-xl px-4 py-2.5 text-xs font-black transition ${analysisMode === "cloud" ? "bg-blue-700 text-white shadow" : "bg-white text-slate-700 hover:bg-slate-100"}`}>V-CAD Cloud · recomandat</button>
          <button type="button" onClick={() => setAnalysisMode("exact")} disabled={busy} className={`rounded-xl px-4 py-2.5 text-xs font-black transition ${analysisMode === "exact" ? "bg-slate-950 text-white shadow" : "bg-white text-slate-700 hover:bg-slate-100"}`}>Exact · PC Windows</button>
          <div className="ml-auto flex max-w-3xl flex-wrap items-center justify-end gap-2 text-[11px] font-semibold text-slate-600">
            <span>{analysisMode === "exact"
              ? "Mod avansat opțional: DWG citit local prin AutoCAD Core Console, apoi rezultatul este trimis în aceeași coadă cloud WASCO."
              : "Mod standard: funcționează de pe telefon, tabletă și PC fără AutoCAD instalat. DWG/DXF este procesat de workerul V-CAD din cloud."}</span>
            {analysisMode === "exact" && <a href="http://127.0.0.1:4190" target="_blank" rel="noreferrer" className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-black text-slate-800 hover:bg-slate-100">Deschide V-CAD original</a>}
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr_0.6fr_0.55fr_auto] lg:items-end">
          <label className="space-y-1.5 text-sm font-bold text-slate-700">
            <span>Proiect</span>
            <select value={projectId} onChange={(event) => setProjectId(event.target.value)} className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-950">
              {projects.length === 0 && <option value="">Nu există proiecte active</option>}
              {projects.map((project) => <option key={project.id} value={project.id}>{[project.code, project.name].filter(Boolean).join(" · ")}</option>)}
            </select>
          </label>
          <label className="space-y-1.5 text-sm font-bold text-slate-700">
            <span>DWG / DXF / ZIP</span>
            <input ref={fileInput} type="file" accept=".dwg,.dxf,.zip" disabled={busy} onChange={(event) => setFile(event.target.files?.[0] ?? null)} className="block h-12 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:font-bold" />
          </label>
          <label className="space-y-1.5 text-sm font-bold text-slate-700">
            <span>Revizie</span>
            <input value={revision} onChange={(event) => setRevision(event.target.value)} className="h-12 w-full rounded-xl border border-slate-300 px-3 text-sm" placeholder="0 / R1 / PTh" />
          </label>
          <label className="space-y-1.5 text-sm font-bold text-slate-700">
            <span>Unitate</span>
            <select value={unit} onChange={(event) => setUnit(event.target.value)} className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm">
              <option value="auto">Automat</option><option value="mm">mm</option><option value="cm">cm</option><option value="m">m</option><option value="in">inch</option><option value="ft">ft</option>
            </select>
          </label>
          <button onClick={() => void startAnalysis()} disabled={busy || !projectId || !file} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-40">
            <CloudUpload size={18} />{busy ? (analysisMode === "cloud" ? `Upload ${Math.round(uploadProgress)}%` : "Procesez Exact…") : (analysisMode === "cloud" ? "Analizează în cloud" : "Analizează Exact")}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {analysisMode === "exact" ? <>
            <span className="rounded-full bg-emerald-50 px-3 py-1 font-bold text-emerald-700">AutoCAD Core Console Bridge original</span>
            <span className="rounded-full bg-slate-950 px-3 py-1 font-bold text-white">Motor V-CAD 2.3.8.5</span>
            <span className="rounded-full bg-cyan-50 px-3 py-1 font-bold text-cyan-800">PC / Windows</span>
          </> : <>
            <span className="rounded-full bg-blue-50 px-3 py-1 font-bold text-blue-700">V-CAD Worker Cloud</span>
            <span className="rounded-full bg-emerald-50 px-3 py-1 font-bold text-emerald-700">Fără AutoCAD pe dispozitiv</span>
            <span className="rounded-full bg-slate-100 px-3 py-1 font-bold">Mobil / tabletă / PC</span>
          </>}
          {file && <span className="font-semibold">{file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</span>}
        </div>
        {message && <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-700">{message}</p>}
      </section>

      <div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between gap-2"><div><h2 className="font-black">Analize V-CAD</h2><p className="text-xs text-slate-500">Istoric pe proiect</p></div><button onClick={() => void loadJobs()} className="rounded-xl border p-2 text-slate-600" aria-label="Reîncarcă"><RefreshCw size={17} className={loadingJobs ? "animate-spin" : ""} /></button></div>
          <div className="max-h-[720px] space-y-2 overflow-y-auto pr-1">
            {jobs.length === 0 && <div className="rounded-2xl border border-dashed p-5 text-center text-sm text-slate-500">Nu există încă analize CAD pentru proiect.</div>}
            {jobs.map((job) => {
              const drawing = drawingOf(job);
              const active = job.id === selectedJobId;
              return <button key={job.id} onClick={() => setSelectedJobId(job.id)} className={`w-full rounded-2xl border p-3 text-left transition ${active ? "border-blue-500 bg-blue-50" : "border-slate-200 hover:bg-slate-50"}`}>
                <div className="flex items-start justify-between gap-2"><span className="min-w-0 truncate text-sm font-black">{drawing?.file_name || "Desen CAD"}</span><span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-black ${job.status === "completed" ? "bg-emerald-100 text-emerald-800" : job.status === "failed" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-800"}`}>{statusLabel[job.status] || job.status}</span></div>
                <div className="mt-1 text-[11px] text-slate-500">Rev. {drawing?.revision || "0"} · V-CAD {job.vcad_version || "—"}</div>
                <div className="mt-1 text-[11px] text-slate-400">{new Date(job.created_at).toLocaleString("ro-RO")}</div>
              </button>;
            })}
          </div>
        </section>

        <section className="min-w-0 space-y-6">
          {!selectedJobId && <div className="rounded-3xl border border-dashed bg-white p-10 text-center text-slate-500"><FileSearch className="mx-auto mb-3" /><p className="font-bold">Selectează o analiză sau încarcă primul DWG.</p></div>}
          {selectedJobId && !detail && <div className="rounded-3xl border bg-white p-8 text-center font-bold text-slate-500">Încarc analiza…</div>}
          {activeJob && (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Metric label="Status" value={statusLabel[activeJob.status] || activeJob.status} />
                <Metric label="BOM" value={String(detail?.result?.bom_count ?? detail?.bom.length ?? 0)} />
                <Metric label="Rămase de verificat" value={`${pendingReview} / ${totalReview}`} />
                <Metric label="Nerezolvate" value={String(detail?.result?.unresolved_count ?? detail?.unresolved.length ?? 0)} />
              </div>

              {detail?.result && <div className="grid gap-3 sm:grid-cols-3">
                <Metric label="Țevi / trasee" value={`${quantitySummary.pipeMetres.toLocaleString("ro-RO", { maximumFractionDigits: 3 })} m`} />
                <Metric label="Obiecte sanitare" value={`${quantitySummary.sanitaryFixtures.toLocaleString("ro-RO", { maximumFractionDigits: 0 })} buc`} />
                <Metric label="Fitinguri sanitare" value={`${quantitySummary.sanitaryFittings.toLocaleString("ro-RO", { maximumFractionDigits: 0 })} buc`} />
              </div>}

              {detail?.result && <section className={`rounded-3xl border p-4 shadow-sm sm:p-5 ${detail.bom.length > 0 ? "border-emerald-200 bg-emerald-50" : activeJob.status === "completed" ? "border-red-200 bg-red-50" : "border-slate-200 bg-white"}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-black uppercase tracking-wide text-slate-500">Cantități</div>
                    <h2 className="mt-1 text-lg font-black text-slate-950">{detail.bom.length > 0 ? `${detail.bom.length} poziții extrase` : "Nicio cantitate extrasă"}</h2>
                    <p className={`mt-1 text-xs font-semibold ${detail.bom.length > 0 ? "text-emerald-800" : "text-red-700"}`}>
                      {detail.bom.length > 0 ? "Lista de cantități este disponibilă imediat mai jos și poate fi exportată CSV." : "Analiza este finalizată, dar motorul nu a identificat poziții de cantități. Nu folosi acest rezultat pentru deviz până la corectarea citirii planului."}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => bomSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })} className="rounded-xl bg-slate-950 px-4 py-2 text-xs font-black text-white">Vezi cantitățile</button>
                    <button type="button" onClick={exportBomCsv} disabled={detail.bom.length === 0} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-black text-slate-700 disabled:opacity-40"><Download size={14}/>Export CSV</button>
                  </div>
                </div>
              </section>}

              {detail?.result && <section className="rounded-3xl border border-indigo-200 bg-gradient-to-r from-indigo-50 via-white to-blue-50 p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-indigo-700 text-white"><Brain size={20}/></span>
                    <div><h2 className="font-black text-slate-950">Învățare V-CAD activă</h2><p className="text-xs text-slate-600">Acceptările, respingerile și corecțiile tale devin memorie de companie. Tiparele confirmate sunt refolosite pe planurile următoare; AI-ul semantic este folosit numai pentru cazurile ambigue.</p></div>
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px] font-black">
                    <span className="rounded-full bg-white px-3 py-1.5 text-indigo-700 shadow-sm">{detail.learningStats?.examples ?? 0} exemple</span>
                    <span className="rounded-full bg-white px-3 py-1.5 text-indigo-700 shadow-sm">{detail.learningStats?.patterns ?? 0} tipare</span>
                    <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-emerald-800">{detail.learningStats?.trustedPatterns ?? 0} de încredere</span>
                    <span className="rounded-full bg-blue-100 px-3 py-1.5 text-blue-800">{detail.learningStats?.predictions ?? 0} potriviri pe plan</span>
                  </div>
                </div>
              </section>}

              {activeJob.status === "failed" && <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm font-bold text-red-700">{activeJob.error_message || "Analiza V-CAD a eșuat."}</div>}
              {(activeJob.status === "queued" || activeJob.status === "processing") && <div className="rounded-3xl border bg-white p-6"><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full w-2/3 animate-pulse rounded-full bg-blue-600" /></div><p className="mt-3 text-sm font-bold text-slate-700">{activeJob.status === "queued" ? "Jobul este în coadă și va fi preluat automat de motorul V-CAD Cloud." : "DWG-ul este procesat de motorul V-CAD Cloud dedicat."}</p></div>}

              {detail?.result && (
                <>
                  <section ref={planSectionRef} className="scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                    <div className="mb-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h2 className="font-black">Plan verificabil</h2>
                          <p className="text-xs text-slate-500">Rămâi în planul interactiv pe tot parcursul verificării. PDF-ul original se deschide numai dacă îl alegi tu.</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`rounded-xl px-3 py-2 text-xs font-black ${pendingReview > 0 ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>
                            {pendingReview > 0 ? `${pendingReview} ${pendingReview === 1 ? "poziție rămasă" : "poziții rămase"}` : "Review finalizat"}
                          </span>
                          {detail.previewUrl && <a href={detail.previewUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-black text-blue-700"><ZoomIn size={15}/>SVG original</a>}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-emerald-500 transition-[width] duration-300" style={{ width: `${reviewProgress}%` }} />
                        </div>
                        <span className="min-w-[112px] text-right text-[11px] font-black text-slate-500">{completedReview} / {totalReview} verificate</span>
                      </div>
                    </div>
                    {selectedReview && (
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-2">
                        <div><span className="text-[10px] font-black uppercase tracking-wide text-cyan-700">Selecție activă</span><div className="text-xs font-black text-slate-900">{selectedReview.code ? `${selectedReview.code} · ` : ""}{selectedReview.label}</div></div>
                        <span className="text-[11px] font-bold text-slate-600">Toate acțiunile sunt acum în panoul <strong>Control V-CAD</strong> din plan.</span>
                      </div>
                    )}
                    {detail.previewUrl ? (
                      <VcadInteractivePlan
                        previewUrl={detail.previewUrl}
                        analysisUrl={detail.analysisUrl}
                        drawingUnit={detail.job.options?.drawingUnit ?? null}
                        nativePreviewUrl={detail.nativePreviewUrl}
                        cadViewerUrl={detail.cadViewerUrl}
                        cadViewerArtifact={detail.cadViewerArtifact}
                        review={detail.review}
                        bom={detail.bom}
                        selectedReviewId={selectedReviewId}
                        correction={correction}
                        aiSuggestion={aiSuggestion}
                        aiBusyId={aiBusyId}
                        onSelectReview={(id) => selectReviewOnPlan(id, false)}
                        onReviewDecision={reviewDecisionById}
                        onReviewCorrection={reviewCorrectionById}
                        onApplyLearningPrediction={applyLearningPredictionById}
                        onRequestAiSuggestion={requestAiSuggestionById}
                        onApplyAiSuggestion={applyAiSuggestionById}
                        onCorrectionChange={setCorrection}
                        onBomDecision={bomDecisionById}
                        onCreateEntityReview={(draft) => void createEntityReview(draft)}
                        onPrevious={previousReview}
                        onNext={nextReview}
                        selectedIndex={selectedReviewIndex}
                      />
                    ) : <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-slate-500">Preview-ul vectorial nu este disponibil pentru acest rezultat.</div>}
                  </section>

                  {Array.isArray(detail.result.warnings) && detail.result.warnings.length > 0 && <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4"><h3 className="text-sm font-black text-amber-900">Avertismente import</h3><ul className="mt-2 space-y-1 text-xs font-semibold text-amber-800">{detail.result.warnings.slice(0, 20).map((warning, index) => <li key={`${warning}-${index}`}>• {warning}</li>)}</ul></section>}

                  <section ref={bomSectionRef} className="scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-black">Cantități / BOM V-CAD</h2><p className="text-xs text-slate-500">{detail.bom.length} poziții · {pendingBom} încă neaprobate. Cantitățile nu intră automat în achiziții.</p></div><div className="flex flex-wrap gap-2"><button type="button" onClick={exportBomCsv} disabled={detail.bom.length === 0} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-xs font-black text-slate-700 disabled:opacity-40"><Download size={14}/>CSV</button><button onClick={() => void approveReliable()} disabled={pendingBom === 0} className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-black text-white disabled:opacity-40">Aprobă ≥ 90%</button></div></div>
                    <div className="mt-5 space-y-6">
                      {groupedBom.length === 0 && <div className="rounded-2xl border border-red-200 bg-red-50 p-5"><div className="font-black text-red-800">Nu există cantități extrase pentru această analiză.</div><p className="mt-1 text-xs font-semibold text-red-700">Acesta este un rezultat de analiză incomplet, nu o listă goală validă. Reanalizează planul după corectarea parserului sau verifică avertismentele de import.</p></div>}
                      {groupedBom.map(([discipline, items]) => <div key={discipline}><h3 className="mb-2 text-sm font-black uppercase tracking-wide text-slate-600">{discipline}</h3><div className="hidden overflow-x-auto rounded-xl border md:block"><table className="min-w-full text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2 text-left">Cod</th><th className="px-3 py-2 text-left">Descriere</th><th className="px-3 py-2 text-right">Cant.</th><th className="px-3 py-2 text-left">UM</th><th className="px-3 py-2 text-right">Încredere</th><th className="px-3 py-2 text-center">Decizie</th></tr></thead><tbody>{items.map((item) => <tr key={item.id} className="border-t"><td className="px-3 py-2 font-mono text-xs">{item.code}</td><td className="px-3 py-2"><div className="font-bold">{item.description}</div>{item.parameters_text && <div className="text-xs text-slate-500">{item.parameters_text}</div>}</td><td className="px-3 py-2 text-right font-black">{Number(item.quantity).toLocaleString("ro-RO", { maximumFractionDigits: 3 })}</td><td className="px-3 py-2">{item.unit}</td><td className="px-3 py-2 text-right">{confidenceLabel(item.confidence)}</td><td className="px-3 py-2"><DecisionButtons decision={item.decision} onApprove={() => void patchBom(item, "approved")} onReject={() => void patchBom(item, "rejected")} /></td></tr>)}</tbody></table></div><div className="space-y-2 md:hidden">{items.map((item) => <div key={item.id} className="rounded-2xl border p-3"><div className="flex items-start justify-between gap-2"><div><div className="text-[11px] font-mono text-slate-500">{item.code}</div><div className="font-black">{item.description}</div></div><span className="shrink-0 rounded-lg bg-slate-100 px-2 py-1 text-xs font-black">{Number(item.quantity).toLocaleString("ro-RO", { maximumFractionDigits: 3 })} {item.unit}</span></div>{item.parameters_text && <p className="mt-1 text-xs text-slate-500">{item.parameters_text}</p>}<div className="mt-3 flex items-center justify-between"><span className="text-xs font-bold text-slate-500">Încredere {confidenceLabel(item.confidence)}</span><DecisionButtons decision={item.decision} onApprove={() => void patchBom(item, "approved")} onReject={() => void patchBom(item, "rejected")} /></div></div>)}</div></div>)}
                    </div>
                  </section>

                  <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-black">Verificare umană</h2><p className="mt-1 text-xs text-slate-500">{pendingReview} din {totalReview} poziții mai necesită o decizie. După Acceptă/Respinge treci automat la următoarea poziție în așteptare, fără schimbarea planului.</p></div><span className="rounded-xl bg-slate-950 px-3 py-2 text-xs font-black text-white">{reviewProgress}% verificat</span></div>
                    <div className="mt-4 grid gap-3 lg:grid-cols-2">{detail.review.length === 0 ? <div className="rounded-2xl bg-emerald-50 p-4 text-sm font-bold text-emerald-700">Nu există elemente separate de review.</div> : detail.review.map((item) => {
                      const selected = item.id === selectedReviewId;
                      const hasCoordinates = Number.isFinite(Number(item.x)) && Number.isFinite(Number(item.y));
                      return <div key={item.id} className={`rounded-2xl border p-4 transition ${selected ? "border-blue-500 bg-blue-50 ring-2 ring-blue-100" : "border-slate-200"}`}>
                        <div className="flex items-start justify-between gap-3"><div><div className="text-[11px] font-black uppercase text-slate-400">{item.discipline || item.category}</div><div className="font-black">{item.code ? `${item.code} · ` : ""}{item.label}</div></div><span className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-black">{confidenceLabel(item.confidence)}</span></div>
                        {Array.isArray(item.evidence) && item.evidence.length > 0 && <p className="mt-2 line-clamp-3 text-xs text-slate-500">{item.evidence.join(" · ")}</p>}
                        {item.learning_prediction && <div className="mt-2 rounded-xl bg-indigo-50 px-3 py-2 text-xs text-indigo-900"><span className="font-black">Învățat:</span> {item.learning_prediction.code} · {item.learning_prediction.label} <span className="text-indigo-600">({confidenceLabel(item.learning_prediction.confidence)}, {item.learning_prediction.support} confirmări)</span></div>}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                          <button type="button" onClick={() => hasCoordinates && selectReviewOnPlan(item.id)} disabled={!hasCoordinates} className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-black text-blue-700 hover:bg-blue-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400">
                            <Eye size={14} /> {hasCoordinates ? "Vezi pe plan" : "Fără coordonate"}
                          </button>
                          <DecisionButtons decision={item.decision} onApprove={() => void patchReview(item, "approved")} onReject={() => void patchReview(item, "rejected")} />
                        </div>
                      </div>;
                    })}</div>
                  </section>

                  {detail.unresolved.length > 0 && <section className="rounded-3xl border border-amber-200 bg-white p-4 sm:p-5"><h2 className="font-black">Nerezolvate</h2><div className="mt-3 space-y-2">{detail.unresolved.map((item) => <div key={item.id} className="rounded-xl bg-amber-50 p-3 text-sm"><span className="mr-2 text-xs font-black uppercase text-amber-700">{item.category}</span>{item.description}</div>)}</div></section>}
                </>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><div className="text-[11px] font-black uppercase tracking-wide text-slate-400">{label}</div><div className="mt-1 text-xl font-black text-slate-950">{value}</div></div>;
}

function DecisionButtons({ decision, onApprove, onReject }: { decision: string; onApprove: () => void; onReject: () => void }) {
  return <div className="flex justify-end gap-1"><button onClick={onApprove} title="Acceptă" className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${decision === "approved" ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-200 text-emerald-700 hover:bg-emerald-50"}`}><Check size={15}/></button><button onClick={onReject} title="Respinge" className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${decision === "rejected" ? "border-red-600 bg-red-600 text-white" : "border-slate-200 text-red-700 hover:bg-red-50"}`}><X size={15}/></button></div>;
}
