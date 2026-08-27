import type { BillingIntegrationResolved, BillingProviderAdapter } from "../types";
import { SmartBillProvider } from "./smartbill";
import { OblioProvider } from "./oblio";
import { FgoProvider } from "./fgo";

export function createBillingProvider(integration: BillingIntegrationResolved): BillingProviderAdapter {
  switch (integration.provider) {
    case "smartbill": return new SmartBillProvider(integration);
    case "oblio": return new OblioProvider(integration);
    case "fgo": return new FgoProvider(integration);
    default: throw new Error("Selectează SmartBill, Oblio sau FGO în Setări → Integrări.");
  }
}
