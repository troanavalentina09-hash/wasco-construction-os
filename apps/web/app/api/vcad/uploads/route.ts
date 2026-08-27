import { NextResponse } from "next/server";
import {
  VCAD_STORAGE_BUCKET,
  cadFormat,
  getVcadRequestContext,
  projectBelongsToCompany,
  safeCadFileName,
  vcadResumableUploadEndpoint,
} from "@/lib/vcad/server";

const MAX_CAD_FILE_SIZE = 250 * 1024 * 1024;

type UploadRequest = {
  projectId?: string;
  fileName?: string;
  fileSize?: number;
  contentType?: string;
};

export async function POST(request: Request) {
  const { supabase, user, companyId } = await getVcadRequestContext(request);
  if (!user) return NextResponse.json({ error: "Neautorizat." }, { status: 401 });
  if (!companyId) return NextResponse.json({ error: "Compania activă nu a fost găsită." }, { status: 403 });

  const body = (await request.json().catch(() => ({}))) as UploadRequest;
  const projectId = String(body.projectId ?? "");
  const fileName = String(body.fileName ?? "");
  const fileSize = Number(body.fileSize ?? 0);
  const format = cadFormat(fileName);

  if (!projectId || !fileName || !format) {
    return NextResponse.json({ error: "Sunt acceptate doar fișiere DWG, DXF sau ZIP." }, { status: 400 });
  }
  if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_CAD_FILE_SIZE) {
    return NextResponse.json({ error: "Fișierul CAD trebuie să aibă maximum 250 MB." }, { status: 413 });
  }
  if (!(await projectBelongsToCompany(supabase, projectId, companyId))) {
    return NextResponse.json({ error: "Proiectul nu aparține companiei active." }, { status: 403 });
  }

  const normalizedName = safeCadFileName(fileName);
  const storagePath = `${companyId}/${projectId}/cad/${new Date().toISOString().slice(0, 10)}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${normalizedName}`;
  const { data, error } = await supabase.storage
    .from(VCAD_STORAGE_BUCKET)
    .createSignedUploadUrl(storagePath);

  if (error || !data) {
    return NextResponse.json({ error: error?.message || "URL-ul de upload nu a putut fi creat." }, { status: 400 });
  }

  return NextResponse.json({
    bucket: VCAD_STORAGE_BUCKET,
    path: storagePath,
    token: data.token,
    resumableEndpoint: vcadResumableUploadEndpoint(),
    format,
    expiresInSeconds: 7200,
  });
}
