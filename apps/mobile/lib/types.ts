export type AppContext = {
  userId: string;
  email: string;
  companyId: string;
  companyName: string;
  role: string;
  firstName: string;
  lastName: string;
  jobTitle: string;
};

export type Project = {
  id: string; code: string; name: string; status: string; progress: number | null;
  deadline: string | null; address?: string | null; city?: string | null;
};

export type Task = {
  id: string; company_id: string; project_id: string | null; title: string; description: string | null;
  status: string; priority: string; progress: number | null; start_date: string | null; due_date: string | null;
  specialty: string | null; phase: string | null; work_package: string | null; assignee_user_id: string | null;
  projects?: { name?: string | null } | { name?: string | null }[] | null;
};

export type ProjectAsset = {
  id: string; project_id: string; qr_code: string; asset_type: string; name: string; manufacturer: string | null;
  model: string | null; serial_number: string | null; location: string | null; status: string; notes: string | null;
};


export type CadJob = {
  id: string; drawing_id: string; status: string; engine?: string | null; vcad_version?: string | null;
  attempt?: number | null; started_at?: string | null; completed_at?: string | null; error_message?: string | null;
  cad_drawings?: { file_name?: string | null; source_format?: string | null; revision?: string | null; status?: string | null } | null;
};
export type CadReviewItem = {
  id: string; code?: string | null; label?: string | null; discipline?: string | null; category?: string | null;
  x?: number | string | null; y?: number | string | null; confidence?: number | string | null; decision?: string | null;
  parameters?: Record<string, unknown> | null; learning_prediction?: { code?:string; label?:string; confidence?:number; support?:number; autoEligible?:boolean } | null;
};
