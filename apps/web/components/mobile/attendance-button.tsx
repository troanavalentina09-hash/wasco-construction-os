"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogIn, LogOut, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Props = {
  companyId: string;
  projectId: string | null;
  userId: string;
  lastEvent: "check_in" | "check_out" | null;
};

function getPosition(): Promise<{ latitude: number | null; longitude: number | null }> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve({ latitude: null, longitude: null });
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => resolve({ latitude: null, longitude: null }),
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 },
    );
  });
}

export default function AttendanceButton({ companyId, projectId, userId, lastEvent }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const checkedIn = lastEvent === "check_in";

  async function toggle() {
    if (!projectId) return alert("Selectează/creează mai întâi un proiect activ.");
    if (!navigator.onLine) return alert("Pontajul necesită conexiune pentru a păstra ora oficială a serverului.");
    setBusy(true);
    const position = await getPosition();
    const supabase = createClient();
    const { error } = await supabase.from("attendance_entries").insert({
      company_id: companyId,
      project_id: projectId,
      user_id: userId,
      event_type: checkedIn ? "check_out" : "check_in",
      latitude: position.latitude,
      longitude: position.longitude,
    });
    setBusy(false);
    if (error) return alert(error.message);
    router.refresh();
  }

  return (
    <button type="button" disabled={busy || !projectId} onClick={() => void toggle()} className={`flex min-h-14 w-full items-center justify-between rounded-2xl px-4 text-left disabled:opacity-50 ${checkedIn ? "bg-emerald-600 text-white" : "bg-slate-950 text-white"}`}>
      <span className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">{checkedIn ? <LogOut size={20}/> : <LogIn size={20}/>}</span>
        <span><span className="block text-sm font-black">{checkedIn ? "Ieșire din șantier" : "Intrare în șantier"}</span><span className="mt-0.5 flex items-center gap-1 text-[11px] text-white/70"><MapPin size={11}/>Poziția este salvată dacă o permiți</span></span>
      </span>
      <span className="text-xs font-black">{busy ? "..." : checkedIn ? "OUT" : "IN"}</span>
    </button>
  );
}
