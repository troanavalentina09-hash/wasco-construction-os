export type ProjectStatus =
  | "draft"
  | "tendering"
  | "preparation"
  | "in_progress"
  | "suspended"
  | "completed"
  | "cancelled"
  | "archived";

export type ProjectPriority =
  | "low"
  | "medium"
  | "high"
  | "urgent";

export type ProjectClient = {
  id?: string;
  name: string;
};

export type Project = {
  id: string;
  companyId: string;
  clientId: string | null;
  code: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  priority: ProjectPriority;
  category: string | null;
  projectManagerId: string | null;
  address: string | null;
  city: string | null;
  county: string | null;
  country: string;
  startDate: string | null;
  deadline: string | null;
  completionDate: string | null;
  contractValue: number;
  estimatedCost: number;
  currency: string;
  progress: number;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  client: ProjectClient | null;
};