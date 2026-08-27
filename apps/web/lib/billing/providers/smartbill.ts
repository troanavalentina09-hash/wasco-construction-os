import type { BillingIntegrationResolved, BillingProviderAdapter, InvoiceForProvider, ProviderInvoiceResult, ProviderInvoiceStatus } from "../types";
import { parseJsonResponse, vatNameForRate } from "../provider-utils";

const BASE = "https://ws.smartbill.ro/SBORO/api";

export class SmartBillProvider implements BillingProviderAdapter {
  constructor(private integration: BillingIntegrationResolved) {}

  private auth() {
    const username = this.integration.credentials.username;
    const token = this.integration.credentials.token;
    if (!username || !token) throw new Error("SmartBill: completează email/username și tokenul API.");
    return `Basic ${Buffer.from(`${username}:${token}`).toString("base64")}`;
  }

  private async request(path: string, init: RequestInit = {}) {
    const headers = new Headers(init.headers);
    headers.set("Authorization", this.auth());
    return fetch(`${BASE}${path}`, { ...init, headers, cache: "no-store" });
  }

  async testConnection() {
    const qs = new URLSearchParams({ cif: this.integration.company_vat_code });
    const response = await this.request(`/series?${qs}`);
    const data = await parseJsonResponse(response) as unknown;
    const text = JSON.stringify(data);
    const series = this.integration.series_name;
    if (series && !text.includes(series)) return { ok: false, message: `SmartBill conectat, dar seria „${series}” nu a fost găsită pentru CIF-ul configurat.` };
    return { ok: true, message: "SmartBill conectat și seria este disponibilă." };
  }

  async issueInvoice(invoice: InvoiceForProvider): Promise<ProviderInvoiceResult> {
    const payload = {
      companyVatCode: this.integration.company_vat_code,
      client: {
        name: invoice.client.legalName || invoice.client.name,
        vatCode: invoice.client.vatCode || "",
        regCom: invoice.client.registrationNumber || "",
        address: invoice.client.address || "-",
        city: invoice.client.city || "-",
        county: invoice.client.county || "-",
        country: invoice.client.country || "Romania",
        email: invoice.client.email || "",
        phone: invoice.client.phone || "",
        isTaxPayer: Boolean(invoice.client.vatCode),
        saveToDb: true,
      },
      issueDate: invoice.issueDate,
      seriesName: this.integration.series_name,
      isDraft: false,
      dueDate: invoice.dueDate || undefined,
      mentions: invoice.notes || "",
      observations: `WASCO ref: ${invoice.number}`,
      precision: 2,
      products: invoice.lines.map((line) => ({
        name: line.name,
        code: line.code || "",
        productDescription: line.description || "",
        isDiscount: false,
        measuringUnitName: line.unit || "buc",
        currency: invoice.currency,
        quantity: line.quantity,
        price: line.unitPrice,
        isTaxIncluded: false,
        taxName: line.vatName || vatNameForRate(line.vatRate),
        taxPercentage: line.vatRate,
        isService: true,
        saveToDb: true,
      })),
    };
    const response = await this.request("/invoice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await parseJsonResponse(response) as Record<string, unknown>;
    const series = String(data.series ?? data.seriesName ?? this.integration.series_name ?? "");
    const number = String(data.number ?? data.invoiceNumber ?? "");
    if (!series || !number) throw new Error(String(data.errorText ?? data.message ?? "SmartBill nu a returnat seria/numărul facturii."));
    return { series, number, status: "issued", raw: data };
  }

  async getInvoiceStatus(invoice: InvoiceForProvider): Promise<ProviderInvoiceStatus> {
    if (!invoice.externalSeries || !invoice.externalNumber) throw new Error("Factura nu are serie/număr SmartBill.");
    const qs = new URLSearchParams({ cif: this.integration.company_vat_code, seriesname: invoice.externalSeries, number: invoice.externalNumber });
    const response = await this.request(`/invoice/pdf?${qs}`);
    if (!response.ok) await parseJsonResponse(response);
    // SmartBill's public API exposes PDF retrieval but not a universal paid-state
    // query. Payments initiated from WASCO remain synchronized locally.
    return { pdfUrl: `/api/billing/invoices/${invoice.id}/pdf` };
  }

  async cancelInvoice(invoice: InvoiceForProvider) {
    if (!invoice.externalSeries || !invoice.externalNumber) throw new Error("Factura nu are serie/număr SmartBill.");
    const qs = new URLSearchParams({ cif: this.integration.company_vat_code, seriesName: invoice.externalSeries, number: invoice.externalNumber });
    const response = await this.request(`/invoice/cancel?${qs}`, { method: "PUT" });
    if (!response.ok) await parseJsonResponse(response);
    return { ok: true, message: "Factura a fost anulată în SmartBill." };
  }

  async downloadPdf(invoice: InvoiceForProvider) {
    if (!invoice.externalSeries || !invoice.externalNumber) throw new Error("Factura nu are serie/număr SmartBill.");
    const qs = new URLSearchParams({ cif: this.integration.company_vat_code, seriesname: invoice.externalSeries, number: invoice.externalNumber });
    const response = await this.request(`/invoice/pdf?${qs}`);
    if (!response.ok) await parseJsonResponse(response);
    return { bytes: await response.arrayBuffer(), contentType: response.headers.get("content-type") || "application/pdf" };
  }
}
