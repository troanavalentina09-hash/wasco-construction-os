import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Network from "expo-network";
import { Directory, File, Paths } from "expo-file-system";
import { supabase } from "@/lib/supabase";

const KEY = "wasco:offline:v1";

type TaskOp = { id: string; kind: "task"; createdAt: string; payload: { taskId: string; companyId: string; projectId: string | null; userId: string; status: string; progress: number; fromStatus: string } };
type ReportOp = { id: string; kind: "report"; createdAt: string; payload: Record<string, unknown> & { company_id: string; project_id: string } };
type AttendanceOp = { id: string; kind: "attendance"; createdAt: string; payload: Record<string, unknown> & { company_id: string; project_id: string; user_id: string } };
type PhotoOp = { id: string; kind: "photo"; createdAt: string; payload: { companyId: string; projectId: string; taskId: string | null; caption: string | null; latitude: number | null; longitude: number | null; storagePath: string; localUri: string; fileName: string; uploadedBy: string } };
export type OfflineOp = TaskOp | ReportOp | AttendanceOp | PhotoOp;

async function list(): Promise<OfflineOp[]> {
  try { return JSON.parse((await AsyncStorage.getItem(KEY)) ?? "[]") as OfflineOp[]; } catch { return []; }
}
async function save(rows: OfflineOp[]) { await AsyncStorage.setItem(KEY, JSON.stringify(rows)); }
export async function offlineCount() { return (await list()).length; }
export async function isOnline() {
  const s = await Network.getNetworkStateAsync();
  return s.isConnected === true && s.isInternetReachable !== false;
}
async function push(op: OfflineOp) { const rows = await list(); rows.push(op); await save(rows); }
const id = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export async function queueTask(payload: TaskOp["payload"]) { await push({ id: id(), kind: "task", createdAt: new Date().toISOString(), payload }); }
export async function queueReport(payload: ReportOp["payload"]) { await push({ id: id(), kind: "report", createdAt: new Date().toISOString(), payload }); }
export async function queueAttendance(payload: AttendanceOp["payload"]) { await push({ id: id(), kind: "attendance", createdAt: new Date().toISOString(), payload }); }

export async function persistAndQueuePhoto(input: Omit<PhotoOp["payload"], "localUri"> & { sourceUri: string }) {
  const dir = new Directory(Paths.document, "wasco-offline", "photos");
  dir.create({ idempotent: true, intermediates: true });
  const ext = input.fileName.toLowerCase().endsWith(".png") ? ".png" : ".jpg";
  const dest = new File(dir, `${id()}${ext}`);
  await new File(input.sourceUri).copy(dest, { overwrite: true });
  await push({ id: id(), kind: "photo", createdAt: new Date().toISOString(), payload: { ...input, localUri: dest.uri } });
  return dest.uri;
}

async function uploadPhoto(payload: PhotoOp["payload"]) {
  const file = new File(payload.localUri);
  const bytes = await file.arrayBuffer();
  const contentType = payload.fileName.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";
  const { error: up } = await supabase.storage.from("wasco-field-media").upload(payload.storagePath, bytes, { contentType, upsert: false });
  if (up) throw up;
  const { error } = await supabase.from("field_photos").insert({
    company_id: payload.companyId, project_id: payload.projectId, task_id: payload.taskId, storage_path: payload.storagePath,
    file_name: payload.fileName, caption: payload.caption, latitude: payload.latitude, longitude: payload.longitude, uploaded_by: payload.uploadedBy,
  });
  if (error) throw error;
  try { file.delete(); } catch {}
}

export async function syncOffline(): Promise<{ synced: number; remaining: number }> {
  if (!(await isOnline())) return { synced: 0, remaining: await offlineCount() };
  const rows = await list(); const keep: OfflineOp[] = []; let synced = 0;
  for (const row of rows) {
    try {
      if (row.kind === "task") {
        const p = row.payload;
        const { error } = await supabase.from("tasks").update({ status: p.status, progress: p.progress, updated_at: new Date().toISOString() }).eq("id", p.taskId);
        if (error) throw error;
        await supabase.from("task_activity").insert({ company_id: p.companyId, project_id: p.projectId, task_id: p.taskId, user_id: p.userId, action: "status_change", from_status: p.fromStatus, to_status: p.status });
      } else if (row.kind === "report") {
        const { error } = await supabase.from("site_reports").insert(row.payload); if (error) throw error;
      } else if (row.kind === "attendance") {
        const { error } = await supabase.from("attendance_entries").insert(row.payload); if (error) throw error;
      } else await uploadPhoto(row.payload);
      synced += 1;
    } catch { keep.push(row); }
  }
  await save(keep);
  return { synced, remaining: keep.length };
}

export async function uploadOrQueuePhoto(input: Omit<PhotoOp["payload"], "localUri"> & { sourceUri: string }) {
  const localUri = await persistAndQueuePhoto(input);
  if (await isOnline()) await syncOffline();
  return localUri;
}
