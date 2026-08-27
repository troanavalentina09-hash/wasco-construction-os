"use client";

import * as tus from "tus-js-client";

export type VcadUploadTicket = {
  bucket: string;
  path: string;
  token: string;
  signedUrl?: string;
  resumableEndpoint: string;
  format: string;
  uploadMode?: string;
  expiresInSeconds?: number;
};

type UploadOptions = {
  ticket: VcadUploadTicket;
  file: File | Blob;
  fileName: string;
  contentType?: string;
  onProgress?: (percent: number) => void;
};

export function uploadVcadArtifactResumable({ ticket, file, fileName, contentType, onProgress }: UploadOptions) {
  return new Promise<void>((resolve, reject) => {
    if (!ticket.resumableEndpoint || !ticket.token) {
      reject(new Error("Ticketul de upload V-CAD nu conține endpointul TUS sau semnătura."));
      return;
    }

    const upload = new tus.Upload(file, {
      endpoint: ticket.resumableEndpoint,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      chunkSize: 6 * 1024 * 1024,
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      headers: { "x-signature": ticket.token },
      metadata: {
        bucketName: ticket.bucket,
        objectName: ticket.path,
        contentType: contentType || "application/octet-stream",
        cacheControl: "3600",
        filename: fileName,
      },
      onProgress(bytesUploaded, bytesTotal) {
        const percent = bytesTotal > 0 ? (bytesUploaded / bytesTotal) * 100 : 0;
        onProgress?.(Math.max(0, Math.min(100, percent)));
      },
      onError(error) {
        reject(error instanceof Error ? error : new Error(String(error)));
      },
      onSuccess() {
        onProgress?.(100);
        resolve();
      },
    });

    upload.findPreviousUploads()
      .then((previous) => {
        if (previous.length) upload.resumeFromPreviousUpload(previous[0]);
        upload.start();
      })
      .catch(reject);
  });
}
