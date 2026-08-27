import { NextResponse } from "next/server";
import { loadCompanyPatterns, predictFromPatterns } from "@/lib/vcad/learning";
import { VCAD_STORAGE_BUCKET, getVcadRequestContext } from "@/lib/vcad/server";


export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { supabase, user, companyId } = await getVcadRequestContext(request);
  if (!user) return NextResponse.json({ error: "Neautorizat." }, { status: 401 });
  if (!companyId) return NextResponse.json({ error: "Compania activă nu a fost găsită." }, { status: 403 });
  const { id } = await context.params;

  const { data: job, error: jobError } = await supabase
    .from("cad_analysis_jobs")
    .select("*,cad_drawings(*)")
    .eq("id", id)
    .eq("company_id", companyId)
    .maybeSingle();
  if (jobError) return NextResponse.json({ error: jobError.message }, { status: 400 });
  if (!job) return NextResponse.json({ error: "Jobul V-CAD nu există." }, { status: 404 });

  // A dedicated external V-CAD worker owns heavy processing.
  if (job.status === "processing") {
    const heartbeatMs = job.heartbeat_at ? Date.parse(job.heartbeat_at) : 0;
    const stale = !heartbeatMs || Date.now() - heartbeatMs > 10 * 60 * 1000;
    if (stale) {
      const exhausted = Number(job.attempt ?? 0) >= Number(job.max_attempts ?? 3);
      if (exhausted) {
        const message = `Workerul V-CAD a fost întrerupt în etapa ${job.options?.runtimeStage ?? "necunoscută"}.`;
        await supabase.from("cad_analysis_jobs").update({ status: "failed", claimed_by: null, claimed_at: null, completed_at: new Date().toISOString(), error_message: message, updated_at: new Date().toISOString() }).eq("id", id).eq("company_id", companyId).eq("status", "processing");
        await supabase.from("cad_drawings").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", job.drawing_id);
        job.status = "failed"; job.error_message = message;
      } else {
        const { data: recovered } = await supabase.from("cad_analysis_jobs").update({ status: "queued", claimed_by: null, claimed_at: null, heartbeat_at: null, updated_at: new Date().toISOString() }).eq("id", id).eq("company_id", companyId).eq("status", "processing").select("id").maybeSingle();
        if (recovered) job.status = "queued";
      }
    }
  }

  const { data: result, error: resultError } = await supabase
    .from("cad_analysis_results")
    .select("*")
    .eq("job_id", id)
    .eq("company_id", companyId)
    .maybeSingle();
  if (resultError) return NextResponse.json({ error: resultError.message }, { status: 400 });

  let previewUrl: string | null = null;
  let analysisUrl: string | null = null;
  let nativePreviewUrl: string | null = null;
  let cadViewerUrl: string | null = null;
  let cadViewerArtifact: null | { format: string; urls: string[]; originalBytes?: number; compressedBytes?: number; partCount?: number } = null;
  let bom: unknown[] = [];
  let review: unknown[] = [];
  let unresolved: unknown[] = [];
  let learningStats = { examples: 0, patterns: 0, trustedPatterns: 0, predictions: 0, autoEligible: 0 };
  if (result) {
    const [bomRes, reviewRes, unresolvedRes] = await Promise.all([
      supabase.from("cad_bom_items").select("*").eq("result_id", result.id).order("discipline").order("category").order("description"),
      supabase.from("cad_review_items").select("*").eq("result_id", result.id).order("confidence", { ascending: true }),
      supabase.from("cad_unresolved_items").select("*").eq("result_id", result.id).order("created_at"),
    ]);
    if (bomRes.error) return NextResponse.json({ error: bomRes.error.message }, { status: 400 });
    if (reviewRes.error) return NextResponse.json({ error: reviewRes.error.message }, { status: 400 });
    if (unresolvedRes.error) return NextResponse.json({ error: unresolvedRes.error.message }, { status: 400 });
    bom = bomRes.data ?? [];
    const rawReview = reviewRes.data ?? [];
    unresolved = unresolvedRes.data ?? [];

    try {
      const [patterns, examplesCount] = await Promise.all([
        loadCompanyPatterns(supabase, companyId),
        supabase.from("cad_learning_examples").select("id", { count: "exact", head: true }).eq("company_id", companyId),
      ]);
      review = rawReview.map((item) => ({ ...item, learning_prediction: predictFromPatterns(item, patterns) }));
      const predictions = review.filter((item: any) => Boolean(item.learning_prediction));
      learningStats = {
        examples: examplesCount.count ?? 0,
        patterns: patterns.length,
        trustedPatterns: patterns.filter((pattern) => pattern.status === "trusted").length,
        predictions: predictions.length,
        autoEligible: predictions.filter((item: any) => Boolean(item.learning_prediction?.autoEligible)).length,
      };
    } catch {
      review = rawReview;
    }

    if (result.preview_storage_path) {
      const signed = await supabase.storage.from(VCAD_STORAGE_BUCKET).createSignedUrl(result.preview_storage_path, 3600);
      previewUrl = signed.data?.signedUrl ?? null;
    }
    if (result.analysis_storage_path) {
      const signed = await supabase.storage.from(VCAD_STORAGE_BUCKET).createSignedUrl(result.analysis_storage_path, 3600);
      analysisUrl = signed.data?.signedUrl ?? null;
    }
  }

  const drawing = Array.isArray(job.cad_drawings) ? job.cad_drawings[0] : job.cad_drawings;
  const nativePreviewStoragePath = drawing?.metadata?.nativePreviewStoragePath;
  if (typeof nativePreviewStoragePath === "string" && nativePreviewStoragePath) {
    const signed = await supabase.storage.from(VCAD_STORAGE_BUCKET).createSignedUrl(nativePreviewStoragePath, 3600);
    nativePreviewUrl = signed.data?.signedUrl ?? null;
  }
  const rawCadViewerArtifact = drawing?.metadata?.cadViewerArtifact;
  if (rawCadViewerArtifact && typeof rawCadViewerArtifact === "object" && Array.isArray(rawCadViewerArtifact.paths)) {
    const paths = rawCadViewerArtifact.paths.filter((path: unknown): path is string => typeof path === "string" && path.length > 0);
    if (paths.length) {
      const signed = await Promise.all(paths.map((path: string) =>
        supabase.storage.from(VCAD_STORAGE_BUCKET).createSignedUrl(path, 3600)
      ));
      const urls = signed.map((item) => item.data?.signedUrl ?? null).filter((url): url is string => Boolean(url));
      if (urls.length === paths.length) {
        cadViewerArtifact = {
          format: String(rawCadViewerArtifact.format ?? "dxf-gzip-chunks-v1"),
          urls,
          originalBytes: Number(rawCadViewerArtifact.originalBytes) || undefined,
          compressedBytes: Number(rawCadViewerArtifact.compressedBytes) || undefined,
          partCount: Number(rawCadViewerArtifact.partCount) || urls.length,
        };
      }
    }
  }

  // Recovery path for cloud jobs whose viewer chunks were uploaded successfully
  // but the legacy worker did not persist cadViewerArtifact into cad_drawings.metadata.
  // The storage location is deterministic per job, so recover the exact viewer
  // belonging to this job instead of falling back to the sparse SVG trace.
  if (!cadViewerArtifact && !cadViewerUrl && drawing && result) {
    const viewerFolder = `${drawing.company_id}/${drawing.project_id}/cad-results/${drawing.id}/${job.id}`;
    const listed = await supabase.storage.from(VCAD_STORAGE_BUCKET).list(viewerFolder, {
      limit: 100,
      sortBy: { column: "name", order: "asc" },
      search: "viewer.dxf.gz.part-",
    });
    const partNames = (listed.data ?? [])
      .map((item: { name?: string | null }) => item.name ?? "")
      .filter((name: string) => /^viewer\.dxf\.gz\.part-\d+$/.test(name))
      .sort();
    if (partNames.length) {
      const partPaths = partNames.map((name: string) => `${viewerFolder}/${name}`);
      const signed = await Promise.all(partPaths.map((path: string) =>
        supabase.storage.from(VCAD_STORAGE_BUCKET).createSignedUrl(path, 3600)
      ));
      const urls = signed.map((item) => item.data?.signedUrl ?? null).filter((url): url is string => Boolean(url));
      if (urls.length === partPaths.length) {
        cadViewerArtifact = {
          format: "dxf-gzip-chunks-v1",
          urls,
          partCount: urls.length,
        };
      }
    }
  }

  // Backward compatibility with 3.5.0 jobs that stored a single viewer.dxf.
  const cadViewerStoragePath = drawing?.metadata?.cadViewerStoragePath;
  if (!cadViewerArtifact && typeof cadViewerStoragePath === "string" && cadViewerStoragePath) {
    const signed = await supabase.storage.from(VCAD_STORAGE_BUCKET).createSignedUrl(cadViewerStoragePath, 3600);
    cadViewerUrl = signed.data?.signedUrl ?? null;
  }

  return NextResponse.json({ job, result, previewUrl, analysisUrl, nativePreviewUrl, cadViewerUrl, cadViewerArtifact, bom, review, unresolved, learningStats });
}
