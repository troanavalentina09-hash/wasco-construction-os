import crypto from "node:crypto";
import https from "node:https";
import type { BillingIntegrationResolved, BillingProviderAdapter, InvoiceForProvider, ProviderInvoiceResult, ProviderInvoiceStatus } from "../types";
import { parseJsonResponse } from "../provider-utils";

export class FgoProvider implements BillingProviderAdapter {
  private base: string;
  private platformUrl: string;

  constructor(private integration: BillingIntegrationResolved) {
    this.base = integration.environment === "test" ? "https://api-testuat.fgo.ro/v1" : "https://api.fgo.ro/v1";
    this.platformUrl = String(integration.provider_settings.platformUrl || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000");
  }

  private hash(extra = "") {
    const key = this.integration.credentials.privateKey;
    if (!key) throw new Error("FGO: completează cheia privată API.");
    return crypto.createHash("sha1").update(`${this.integration.company_vat_code}${key}${extra}`).digest("hex").toUpperCase();
  }

  private async post(path: string, payload: Record<string, unknown>) {
    const response = await fetch(`${this.base}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      cache: "no-store",
    });
    const parsed = await parseJsonResponse(response) as { Success?: boolean; Message?: string; [key: string]: unknown };
    if (parsed.Success === false) throw new Error(parsed.Message || "FGO a respins cererea.");
    return parsed;
  }

  private getWithJsonBody(path: string, payload: Record<string, unknown>): Promise<{ Success?: boolean; Message?: string }> {
    const url = new URL(`${this.base}${path}`);
    const data = JSON.stringify(payload);
    return new Promise((resolve, reject) => {
      const req = https.request({ hostname: url.hostname, path: url.pathname + url.search, method: "GET", headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(data) }, timeout: 15000 }, (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          try {
            const parsed = text ? JSON.parse(text) : {};
            if ((res.statusCode ?? 500) >= 400) reject(new Error(parsed.Message || `HTTP ${res.statusCode}`)); else resolve(parsed);
          } catch { reject(new Error(text || `HTTP ${res.statusCode}`)); }
        });
      });
      req.on("error", reject); req.on("timeout", () => req.destroy(new Error("Timeout FGO"))); req.write(data); req.end();
    });
  }

  async testConnection() {
    const parsed = await this.getWithJsonBody("/nomenclator/tipfactura", { CodUnic: this.integration.company_vat_code, Hash: this.hash(), PlatformaUrl: this.platformUrl });
    if (parsed.Success === false) return { ok: false, message: parsed.Message || "FGO a respins credentialele." };
    return { ok: true, message: `FGO ${this.integration.environment === "test" ? "UAT" : "producție"} conectat.` };
  }

  async issueInvoice(invoice: InvoiceForProvider): Promise<ProviderInvoiceResult> {
    const clientName = invoice.client.legalName || invoice.client.name;
    const payload = {
      CodUnic: this.integration.company_vat_code,
      Hash: this.hash(clientName),
      Serie: this.integration.series_name,
      Valuta: invoice.currency,
      TipFactura: "Factura",
      DataEmitere: invoice.issueDate,
      DataScadenta: invoice.dueDate || undefined,
      Text: invoice.notes || undefined,
      VerificareDuplicat: true,
      IdExtern: invoice.id,
      Client: {
        Denumire: clientName,
        CodUnic: invoice.client.vatCode || undefined,
        Email: invoice.client.email || undefined,
        Telefon: invoice.client.phone || undefined,
        Tara: "RO",
        Judet: invoice.client.county || "Bucuresti",
        Localitate: invoice.client.city || undefined,
        Adresa: invoice.client.address || undefined,
        Tip: invoice.client.vatCode ? "PJ" : "PF",
        NrRegCom: invoice.client.registrationNumber || undefined,
        PlatitorTVA: Boolean(invoice.client.vatCode),
      },
      Continut: invoice.lines.map((line) => ({
        Denumire: line.name,
        CodArticol: line.code || undefined,
        Descriere: line.description || undefined,
        NrProduse: line.quantity,
        UM: (line.unit || "BUC").slice(0, 5).toUpperCase(),
        CotaTVA: line.vatRate,
        PretUnitar: line.unitPrice,
      })),
      PlatformaUrl: this.platformUrl,
    };
    const response = await this.post("/factura/emitere", payload);
    const factura = (response.Factura ?? {}) as { Numar?: string | number; Serie?: string; Link?: string; LinkPlata?: string };
    if (!factura.Serie || factura.Numar === undefined) throw new Error(response.Message as string || "FGO nu a returnat seria/numărul facturii.");
    return {
      series: factura.Serie,
      number: String(factura.Numar),
      pdfUrl: factura.Link,
      status: "issued",
      raw: response as Record<string, unknown>,
    };
  }

  async getInvoiceStatus(invoice: InvoiceForProvider): Promise<ProviderInvoiceStatus> {
    if (!invoice.externalSeries || !invoice.externalNumber) throw new Error("Factura nu are serie/număr FGO.");
    const response = await this.post("/factura/getstatus", {
      CodUnic: this.integration.company_vat_code,
      Hash: this.hash(invoice.externalNumber),
      Numar: invoice.externalNumber,
      Serie: invoice.externalSeries,
      PlatformaUrl: this.platformUrl,
    });
    const factura = (response.Factura ?? {}) as { Valoare?: string | number; ValoareAchitata?: string | number };
    const paid = Number(factura.ValoareAchitata ?? 0);
    const total = Number(factura.Valoare ?? invoice.total);
    return { status: total > 0 && paid >= total ? "paid" : "issued", paidAmount: paid, raw: response as Record<string, unknown> };
  }

  async cancelInvoice(invoice: InvoiceForProvider) {
    if (!invoice.externalSeries || !invoice.externalNumber) throw new Error("Factura nu are serie/număr FGO.");
    const response = await this.post("/factura/anulare", {
      CodUnic: this.integration.company_vat_code,
      Hash: this.hash(invoice.externalNumber),
      Numar: invoice.externalNumber,
      Serie: invoice.externalSeries,
      PlatformaUrl: this.platformUrl,
    });
    return { ok: true, message: String(response.Message || "Factura a fost anulată în FGO.") };
  }

  async recordPayment(invoice: InvoiceForProvider, payment: { amount: number; date: string; method: string; documentNumber?: string }) {
    if (!invoice.externalSeries || !invoice.externalNumber) throw new Error("Factura nu are serie/număr FGO.");
    const response = await this.post("/factura/incasare", {
      CodUnic: this.integration.company_vat_code,
      Hash: this.hash(invoice.externalNumber),
      NumarFactura: invoice.externalNumber,
      SerieFactura: invoice.externalSeries,
      TipIncasare: payment.method || "Ordin de plata",
      SumaIncasata: payment.amount,
      DataIncasare: `${payment.date} 12:00:00`,
      PlatformaUrl: this.platformUrl,
    });
    return { ok: true, message: String(response.Message || "Încasarea a fost trimisă în FGO.") };
  }
}
