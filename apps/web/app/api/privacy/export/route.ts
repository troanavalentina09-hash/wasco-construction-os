import { NextResponse } from "next/server";
import { getAppContext } from "@/lib/app-context";
import { createClient } from "@/lib/supabase/server";

const TABLES = ["projects","tasks","project_risks","clients","offers","purchase_orders","invoices","materials","documents","site_reports","quality_inspections","quality_ncrs","subcontractors","subcontractor_contracts","rfis","submittals","change_orders","project_budgets","cost_transactions","audit_logs"] as const;

export async function GET() {
  const context = await getAppContext();
  const supabase = await createClient();
  const exportData: Record<string, unknown> = { exported_at: new Date().toISOString(), company_id: context.companyId, requested_by: context.userId };
  for (const table of TABLES) {
    const { data, error } = await supabase.from(table).select("*").eq("company_id", context.companyId).limit(10000);
    exportData[table] = error ? { error: error.message } : data;
  }
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", context.userId).maybeSingle();
  exportData.profile = profile;
  return new NextResponse(JSON.stringify(exportData, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename=wasco-export-${new Date().toISOString().slice(0,10)}.json` },
  });
}
