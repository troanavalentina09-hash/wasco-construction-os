import QrAssetScanner from "@/components/mobile/qr-asset-scanner";
import { getAppContext } from "@/lib/app-context";

export default async function MobileScanPage() {
  const context = await getAppContext();
  return <main className="mx-auto max-w-3xl p-4 sm:p-6 lg:p-8"><div className="mb-5"><p className="text-xs font-black uppercase tracking-[0.16em] text-cyan-700">Mod șantier</p><h1 className="mt-1 text-2xl font-black">Scanner QR</h1><p className="mt-1 text-sm text-slate-500">Scanează eticheta unui echipament pentru identificare instantă în proiect.</p></div><QrAssetScanner companyId={context.companyId}/></main>;
}
