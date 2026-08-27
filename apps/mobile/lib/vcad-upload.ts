import * as tus from "tus-js-client";
import { apiJson } from "@/lib/wasco-api";
import { supabase } from "@/lib/supabase";

export type VcadUploadTicket = {
  bucket: string;
  path: string;
  resumableEndpoint: string;
  format: "dwg" | "dxf" | "zip";
  uploadMode?: string;
  authMode?: string;
};

export type MobileCadFile = {
  uri: string;
  name: string;
  size: number;
  mimeType?: string | null;
};

export type CreateVcadCloudJobInput = {
  projectId: string;
  file: MobileCadFile;
  revision: string;
  drawingUnit: string | null;
  onProgress?: (percent: number) => void;
};

async function uploadToTicket(ticket: VcadUploadTicket, file: MobileCadFile, onProgress?: (percent: number) => void) {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw new Error(`Sesiunea Supabase nu a putut fi citită: ${error.message}`);
  if (!session?.access_token) throw new Error("Sesiunea a expirat. Autentifică-te din nou în WASCO.");

  const publishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!publishableKey) throw new Error("Lipsește EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");

  return new Promise<void>((resolve, reject) => {
    const upload = new tus.Upload(
      { uri: file.uri, name: file.name, type: file.mimeType || "application/octet-stream" } as any,
      {
        endpoint: ticket.resumableEndpoint,
        retryDelays: [0, 3000, 5000, 10000, 20000],
        chunkSize: 6 * 1024 * 1024,
        uploadDataDuringCreation: true,
        removeFingerprintOnSuccess: true,
        headers: {
          authorization: `Bearer ${session.access_token}`,
          apikey: publishableKey,
        },
        metadata: {
          bucketName: ticket.bucket,
          objectName: ticket.path,
          contentType: file.mimeType || "application/octet-stream",
          cacheControl: "3600",
          filename: file.name,
        },
        onProgress(bytesUploaded, bytesTotal) {
          const percent = bytesTotal > 0 ? (bytesUploaded / bytesTotal) * 100 : 0;
          onProgress?.(Math.max(0, Math.min(100, percent)));
        },
        onError(error) { reject(error); },
        onSuccess() { onProgress?.(100); resolve(); },
      },
    );

    upload.findPreviousUploads()
      .then((previous) => {
        if (previous.length > 0) upload.resumeFromPreviousUpload(previous[0]);
        upload.start();
      })
      .catch(reject);
  });
}

export async function createVcadCloudJob({ projectId, file, revision, drawingUnit, onProgress }: CreateVcadCloudJobInput) {
  const ticket = await apiJson<VcadUploadTicket>("/api/vcad/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      projectId,
      fileName: file.name,
      fileSize: file.size,
      contentType: file.mimeType || "application/octet-stream",
    }),
  });

  await uploadToTicket(ticket, file, onProgress);

  return apiJson<{ job: { id: string; status: string } }>("/api/vcad/jobs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      projectId,
      storagePath: ticket.path,
      fileName: file.name,
      fileSize: file.size,
      revision: revision.trim() || "0",
      drawingUnit,
      sourceFormat: ticket.format,
      importEngine: "cloud-libredwg",
    }),
  });
}
