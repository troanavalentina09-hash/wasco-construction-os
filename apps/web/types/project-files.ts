export type ProjectFileStatus =
  | "uploaded"
  | "processing"
  | "processed"
  | "failed";

export interface ProjectFile {
  id: string;

  company_id: string;
  project_id: string;

  original_name: string;
  file_name: string;

  extension: string;
  mime_type: string | null;

  storage_bucket: string;
  storage_path: string;

  size_bytes: number | null;

  processing_status: ProjectFileStatus;

  uploaded_by: string | null;

  uploaded_at: string;

  file_category: string | null;
}