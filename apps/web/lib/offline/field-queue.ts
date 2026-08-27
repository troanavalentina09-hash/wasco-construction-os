"use client";

import { createClient } from "@/lib/supabase/client";

type TaskUpdatePayload = {
  taskId: string;
  companyId: string;
  projectId?: string | null;
  userId: string;
  status: string;
  progress: number;
  fromStatus?: string | null;
  note?: string | null;
};

type ReportPayload = Record<string, unknown> & { company_id: string; project_id: string };
type PhotoPayload = {
  companyId: string;
  projectId: string;
  taskId?: string | null;
  caption?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  fileName: string;
  mimeType: string;
  storagePath: string;
  uploadedBy: string;
  locationId?: string | null;
  assetId?: string | null;
  requirementId?: string | null;
  evidenceTitle?: string | null;
  sha256?: string | null;
};

type QueueRecord =
  | { id: string; kind: "task_update"; createdAt: string; payload: TaskUpdatePayload }
  | { id: string; kind: "site_report_insert"; createdAt: string; payload: ReportPayload }
  | { id: string; kind: "field_photo"; createdAt: string; payload: PhotoPayload; blob: Blob };

const DB_NAME = "wasco-offline";
const STORE = "operations";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function put(record: QueueRecord) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function remove(id: string) {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function getOfflineCount(): Promise<number> {
  if (typeof indexedDB === "undefined") return 0;
  const db = await openDb();
  const count = await new Promise<number>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).count();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return count;
}

async function allRecords(): Promise<QueueRecord[]> {
  const db = await openDb();
  const rows = await new Promise<QueueRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result as QueueRecord[]);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function queueTaskUpdate(payload: TaskUpdatePayload) {
  await put({ id: crypto.randomUUID(), kind: "task_update", createdAt: new Date().toISOString(), payload });
}

export async function queueSiteReport(payload: ReportPayload) {
  await put({ id: crypto.randomUUID(), kind: "site_report_insert", createdAt: new Date().toISOString(), payload });
}

export async function queueFieldPhoto(payload: PhotoPayload, blob: Blob) {
  await put({ id: crypto.randomUUID(), kind: "field_photo", createdAt: new Date().toISOString(), payload, blob });
}

export async function syncOfflineQueue(): Promise<{ synced: number; remaining: number }> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return { synced: 0, remaining: await getOfflineCount() };
  const supabase = createClient();
  const records = await allRecords();
  let synced = 0;

  for (const record of records) {
    try {
      if (record.kind === "task_update") {
        const p = record.payload;
        const { error } = await supabase.from("tasks").update({ status: p.status, progress: p.progress, updated_at: new Date().toISOString() }).eq("id", p.taskId);
        if (error) throw error;
        await supabase.from("task_activity").insert({ company_id: p.companyId, project_id: p.projectId ?? null, task_id: p.taskId, user_id: p.userId, action: "status_change", note: p.note ?? null, from_status: p.fromStatus ?? null, to_status: p.status });
      } else if (record.kind === "site_report_insert") {
        const { error } = await supabase.from("site_reports").insert(record.payload);
        if (error) throw error;
      } else {
        const p = record.payload;
        // Idempotent retry: the same queued operation may reach storage/database more than once.
        const { error: uploadError } = await supabase.storage.from("wasco-field-media").upload(p.storagePath, record.blob, { contentType: p.mimeType, upsert: true });
        if (uploadError) throw uploadError;

        let photoId: string | null = null;
        const { data: existingPhoto, error: photoLookupError } = await supabase
          .from("field_photos")
          .select("id")
          .eq("company_id", p.companyId)
          .eq("project_id", p.projectId)
          .eq("storage_path", p.storagePath)
          .maybeSingle();
        if (photoLookupError) throw photoLookupError;
        if (existingPhoto?.id) {
          photoId = existingPhoto.id;
        } else {
          const { data: photo, error: insertError } = await supabase.from("field_photos").insert({ company_id: p.companyId, project_id: p.projectId, task_id: p.taskId ?? null, storage_path: p.storagePath, file_name: p.fileName, caption: p.caption ?? null, latitude: p.latitude ?? null, longitude: p.longitude ?? null, uploaded_by: p.uploadedBy }).select("id").single();
          if (insertError || !photo) throw insertError ?? new Error("Fotografia nu a putut fi înregistrată.");
          photoId = photo.id;
        }

        if ((p.locationId || p.assetId || p.requirementId) && photoId) {
          let evidenceId: string | null = null;
          const { data: existingEvidence, error: evidenceLookupError } = await supabase
            .from("technical_evidence")
            .select("id")
            .eq("company_id", p.companyId)
            .eq("project_id", p.projectId)
            .eq("field_photo_id", photoId)
            .maybeSingle();
          if (evidenceLookupError) throw evidenceLookupError;
          if (existingEvidence?.id) {
            evidenceId = existingEvidence.id;
          } else {
            const { data: evidence, error: evidenceError } = await supabase.from("technical_evidence").insert({ company_id: p.companyId, project_id: p.projectId, evidence_type: "photo", title: p.evidenceTitle || p.caption || p.fileName, field_photo_id: photoId, task_id: p.taskId ?? null, asset_id: p.assetId ?? null, location_id: p.locationId ?? null, source_sha256: p.sha256 ?? null, original_file_name: p.fileName, captured_at: new Date().toISOString(), verification_status: "pending", created_by: p.uploadedBy }).select("id").single();
            if (evidenceError || !evidence) throw evidenceError ?? new Error("Dovada foto nu a putut fi înregistrată.");
            evidenceId = evidence.id;
          }
          if (p.requirementId && evidenceId) {
            const { data: existingLink, error: linkLookupError } = await supabase
              .from("technical_requirement_evidence")
              .select("id")
              .eq("requirement_id", p.requirementId)
              .eq("evidence_id", evidenceId)
              .maybeSingle();
            if (linkLookupError) throw linkLookupError;
            if (!existingLink) {
              const { error: linkError } = await supabase.from("technical_requirement_evidence").insert({ requirement_id: p.requirementId, evidence_id: evidenceId, relation_type: "supports", accepted: false });
              if (linkError) throw linkError;
            }
          }
        }
      }
      await remove(record.id);
      synced += 1;
    } catch {
      // Leave the operation in the queue for the next retry.
    }
  }

  return { synced, remaining: await getOfflineCount() };
}
