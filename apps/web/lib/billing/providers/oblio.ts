import type { BillingIntegrationResolved, BillingProviderAdapter, InvoiceForProvider, ProviderInvoiceResult, ProviderInvoiceStatus } from "../types";
import { normalizeVatCode, parseJsonResponse, vatNameForRate } from "../provider-utils";

const BASE = "https://www.oblio.eu/api";

type OblioResponse = { status?: number; statusMessage?: string; data?: unknown };

export class OblioProvider implements BillingProviderAdapter {
  constructor(private integration: BillingIntegrationResolved) {}

  private async token() {
    const email = this.integration.credentials.email;
    const secret = this.integration.credentials.clientSecret;
    if (!email || !secret) throw new Error("Oblio: completează Email și API secret.");
    const body = new URLSearchParams({ client_id: email, client_secret: secret });
    const res = await fetch(`${BASE}/authorize/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      cache: "no-store",
    });
    const parsed = await parseJsonResponse(res) as { access_token?: string };
    if (!parsed.access_token) throw new Error("Oblio nu a returnat token de acces.");
    return parsed.access_token;
  }

  private async request(path: string, init: RequestInit = {}) {
    const token = await this.token();
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${token}`);
    return parseJsonResponse(await fetch(`${BASE}${path}`, { ...init, headers, cache: "no-store" })) as Promise<OblioResponse>;
  }

  async testConnection() {
    const response = await this.request("/nomenclature/companies");
    const companies = Array.isArray(response.data) ? response.data as { cif?: string; company?: string }[] : [];
    const expected = normalizeVatCode(this.integration.company_vat_code);
    const found = companies.find((company) => normalizeVatCode(company.cif) === expected);
    if (expected && !found) return { ok: false, message: `Conectare Oblio reușită, dar CIF ${expected} nu apare în cont.` };
    return { ok: true, message: `Oblio conectat${found?.company ? ` — ${found.company}` : ""}.` };
  }

  async issueInvoice(invoice: InvoiceForProvider): Promise<ProviderInvoiceResult> {
    const payload = {
      cif: this.integration.company_vat_code,
      client: {
        cif: invoice.client.vatCode || "",
        name: invoice.client.legalName || invoice.client.name,
        rc: invoice.client.registrationNumber || "",
        address: invoice.client.address || "",
        state: invoice.client.county || "",
        city: invoice.client.city || "",
        country: invoice.client.country || "România",
        email: invoice.client.email || "",
        phone: invoice.client.phone || "",
      },
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate || undefined,
      seriesName: this.integration.series_name,
      language: "RO",
      precision: 2,
      currency: invoice.currency,
      mentions: invoice.notes || "",
      products: invoice.lines.map((line) => ({
        name: line.name,
        code: line.code || "",
        description: line.description || "",
        price: line.unitPrice,
        measuringUnit: line.unit || "buc",
        vatName: line.vatName || vatNameForRate(line.vatRate),
        vatPercentage: line.vatRate,
        vatIncluded: 0,
        quantity: line.quantity,
        productType: "Serviciu",
      })),
    };
    const response = await this.request("/docs/invoice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (response.data ?? {}) as { id?: string | number; seriesName?: string; number?: string | number; link?: string };
    if (!data.seriesName || data.number === undefined) throw new Error(response.statusMessage || "Oblio nu a returnat seria/numărul facturii.");
    return {
      externalId: data.id ? String(data.id) : undefined,
      series: data.seriesName,
      number: String(data.number),
      pdfUrl: data.link,
      status: "issued",
      raw: data as unknown as Record<string, unknown>,
    };
  }

  async getInvoiceStatus(invoice: InvoiceForProvider): Promise<ProviderInvoiceStatus> {
    if (!invoice.externalSeries || !invoice.externalNumber) throw new Error("Factura nu are serie/număr Oblio.");
    const qs = new URLSearchParams({ cif: this.integration.company_vat_code, seriesName: invoice.externalSeries, number: invoice.externalNumber });
    const response = await this.request(`/docs/invoice?${qs}`);
    const data = (response.data ?? {}) as {
      link?: string;
      canceled?: string | number | boolean;
      collects?: { value?: string | number }[];
      einvoice?: string;
      einvoiceStatus?: { text?: string; sent?: boolean; code?: number };
    };
    const paidAmount = Array.isArray(data.collects) ? data.collects.reduce((sum, item) => sum + Number(item.value ?? 0), 0) : undefined;
    return {
      status: data.canceled === true || data.canceled === "1" || data.canceled === 1 ? "cancelled" : paidAmount !== undefined && paidAmount >= invoice.total ? "paid" : "issued",
      paidAmount,
      pdfUrl: data.link,
      xmlUrl: data.einvoice,
      efacturaStatus: data.einvoiceStatus?.text,
      raw: data as unknown as Record<string, unknown>,
    };
  }

  async cancelInvoice(invoice: InvoiceForProvider) {
    if (!invoice.externalSeries || !invoice.externalNumber) throw new Error("Factura nu are serie/număr Oblio.");
    const body = new URLSearchParams({ cif: this.integration.company_vat_code, seriesName: invoice.externalSeries, number: invoice.externalNumber });
    const response = await this.request("/docs/invoice/cancel", {
      method: "PUT",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    return { ok: true, message: response.statusMessage || "Factura a fost anulată în Oblio." };
  }

  async recordPayment(invoice: InvoiceForProvider, payment: { amount: number; date: string; method: string; documentNumber?: string }) {
    if (!invoice.externalSeries || !invoice.externalNumber) throw new Error("Factura nu are serie/număr Oblio.");
    const params = new URLSearchParams();
    params.set("cif", this.integration.company_vat_code);
    params.set("seriesName", invoice.externalSeries);
    params.set("number", invoice.externalNumber);
    params.set("collect[type]", payment.method || "Ordin de plata");
    params.set("collect[issueDate]", payment.date);
    params.set("collect[value]", String(payment.amount));
    if (payment.documentNumber) params.set("collect[documentNumber]", payment.documentNumber);
    const response = await this.request("/docs/invoice/collect", {
      method: "PUT",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params,
    });
    return { ok: true, message: response.statusMessage || "Încasarea a fost trimisă în Oblio." };
  }
}
