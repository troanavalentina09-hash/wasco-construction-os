import type { SupabaseClient } from "@supabase/supabase-js";
import type { InvoiceForProvider } from "./types";

export async function loadInvoiceForProvider(supabase: SupabaseClient, companyId: string, invoiceId: string): Promise<InvoiceForProvider> {
  const [{ data: invoice, error: invoiceError }, { data: lines, error: lineError }] = await Promise.all([
    supabase.from("invoices").select("*,clients(*)").eq("company_id", companyId).eq("id", invoiceId).maybeSingle(),
    supabase.from("invoice_items").select("*").eq("company_id", companyId).eq("invoice_id", invoiceId).order("position"),
  ]);
  if (invoiceError) throw invoiceError;
  if (lineError) throw lineError;
  if (!invoice) throw new Error("Factura nu a fost găsită.");
  const clientRelation = invoice.clients as Record<string, unknown> | Record<string, unknown>[] | null;
  const client = Array.isArray(clientRelation) ? clientRelation[0] : clientRelation;
  if (!client) throw new Error("Factura nu are client valid.");
  if (!lines?.length) throw new Error("Factura nu are poziții. Adaugă cel puțin o poziție înainte de emitere.");

  return {
    id: invoice.id,
    number: invoice.number,
    issueDate: invoice.issue_date,
    dueDate: invoice.due_date,
    currency: invoice.currency,
    notes: invoice.notes,
    total: Number(invoice.total ?? 0),
    paidAmount: Number(invoice.paid_amount ?? 0),
    externalSeries: invoice.external_series,
    externalNumber: invoice.external_number,
    externalId: invoice.external_id,
    client: {
      name: String(client.name ?? ""),
      legalName: client.legal_name ? String(client.legal_name) : null,
      vatCode: client.cui ? String(client.cui) : null,
      registrationNumber: client.registration_number ? String(client.registration_number) : null,
      email: client.email ? String(client.email) : null,
      phone: client.phone ? String(client.phone) : null,
      address: client.address ? String(client.address) : null,
      city: client.city ? String(client.city) : null,
      county: client.county ? String(client.county) : null,
      country: "România",
    },
    lines: lines.map((line) => ({
      id: line.id,
      name: line.name,
      code: line.code,
      description: line.description,
      quantity: Number(line.quantity ?? 0),
      unit: line.unit || "buc",
      unitPrice: Number(line.unit_price ?? 0),
      vatRate: Number(line.vat_rate ?? 0),
      vatName: line.vat_name,
    })),
  };
}
