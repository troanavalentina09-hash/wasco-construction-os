export type BillingProviderName = "manual" | "smartbill" | "oblio" | "fgo";

export type BillingIntegrationSafe = {
  id?: string;
  provider: BillingProviderName;
  is_enabled: boolean;
  environment: "test" | "production";
  company_vat_code: string;
  series_name: string;
  provider_settings: Record<string, unknown>;
  has_credentials: boolean;
  last_test_at: string | null;
  last_test_success: boolean | null;
  last_test_message: string | null;
  last_sync_at: string | null;
};

export type BillingCredentials = {
  username?: string;
  token?: string;
  email?: string;
  clientSecret?: string;
  privateKey?: string;
};

export type BillingIntegrationResolved = BillingIntegrationSafe & {
  credentials: BillingCredentials;
};

export type InvoiceClient = {
  name: string;
  legalName?: string | null;
  vatCode?: string | null;
  registrationNumber?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  county?: string | null;
  country?: string | null;
};

export type InvoiceLine = {
  id?: string;
  name: string;
  code?: string | null;
  description?: string | null;
  quantity: number;
  unit: string;
  unitPrice: number;
  vatRate: number;
  vatName?: string | null;
};

export type InvoiceForProvider = {
  id: string;
  number: string;
  issueDate: string;
  dueDate?: string | null;
  currency: string;
  notes?: string | null;
  client: InvoiceClient;
  lines: InvoiceLine[];
  total: number;
  paidAmount: number;
  externalSeries?: string | null;
  externalNumber?: string | null;
  externalId?: string | null;
};

export type ProviderInvoiceResult = {
  externalId?: string;
  series: string;
  number: string;
  pdfUrl?: string;
  xmlUrl?: string;
  status?: string;
  efacturaStatus?: string;
  raw?: Record<string, unknown>;
};

export type ProviderInvoiceStatus = {
  status?: string;
  paidAmount?: number;
  pdfUrl?: string;
  xmlUrl?: string;
  efacturaStatus?: string;
  raw?: Record<string, unknown>;
};

export interface BillingProviderAdapter {
  testConnection(): Promise<{ ok: boolean; message: string }>;
  issueInvoice(invoice: InvoiceForProvider): Promise<ProviderInvoiceResult>;
  getInvoiceStatus(invoice: InvoiceForProvider): Promise<ProviderInvoiceStatus>;
  cancelInvoice(invoice: InvoiceForProvider): Promise<{ ok: boolean; message: string }>;
  recordPayment?(invoice: InvoiceForProvider, payment: { amount: number; date: string; method: string; documentNumber?: string }): Promise<{ ok: boolean; message: string; externalId?: string }>;
  downloadPdf?(invoice: InvoiceForProvider): Promise<{ bytes: ArrayBuffer; contentType: string }>;
}
