"use client";

import { useEffect, useState } from "react";
import { Download, RefreshCw, Wifi, WifiOff } from "lucide-react";
import { getOfflineCount, syncOfflineQueue } from "@/lib/offline/field-queue";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export default function PwaRuntime() {
  // Keep the initial SSR and client render identical. Read navigator.onLine only after mount.
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  async function refreshPending() {
    try { setPending(await getOfflineCount()); } catch { setPending(0); }
  }

  async function syncNow() {
    if (!navigator.onLine || syncing) return;
    setSyncing(true);
    try {
      await syncOfflineQueue();
      await refreshPending();
      window.dispatchEvent(new CustomEvent("wasco:sync-complete"));
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    setOnline(navigator.onLine);
    queueMicrotask(() => void refreshPending());
    const handleOnline = () => { setOnline(true); void syncNow(); };
    const handleOffline = () => setOnline(false);
    const handleInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const handleQueued = () => void refreshPending();

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("beforeinstallprompt", handleInstall);
    window.addEventListener("wasco:offline-queued", handleQueued);

    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    if (navigator.onLine) queueMicrotask(() => void syncNow());

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("beforeinstallprompt", handleInstall);
      window.removeEventListener("wasco:offline-queued", handleQueued);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function install() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  }

  return (
    <div className="fixed right-3 top-[4.6rem] z-40 flex items-center gap-2 lg:top-3">
      <button type="button" onClick={() => void syncNow()} disabled={!online || syncing || pending === 0} className={`items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11px] font-black shadow-sm sm:inline-flex ${online ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
        {syncing ? <RefreshCw className="animate-spin" size={13} /> : online ? <Wifi size={13} /> : <WifiOff size={13} />}
        {pending > 0 ? `${pending} de sincronizat` : online ? "Online" : "Offline"}
      </button>
      {installPrompt && (
        <button type="button" onClick={install} className="inline-flex items-center gap-1.5 rounded-full bg-slate-950 px-3 py-1.5 text-[11px] font-black text-white shadow-lg lg:hidden">
          <Download size={13} /> Instalează
        </button>
      )}
    </div>
  );
}
