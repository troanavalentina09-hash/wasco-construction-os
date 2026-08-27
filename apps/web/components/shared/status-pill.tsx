const tones: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700",
  tendering: "bg-violet-50 text-violet-700",
  preparation: "bg-amber-50 text-amber-700",
  in_progress: "bg-cyan-50 text-cyan-800",
  completed: "bg-emerald-50 text-emerald-700",
  suspended: "bg-orange-50 text-orange-700",
  cancelled: "bg-red-50 text-red-700",
  sent: "bg-blue-50 text-blue-700",
  accepted: "bg-emerald-50 text-emerald-700",
  rejected: "bg-red-50 text-red-700",
  expired: "bg-orange-50 text-orange-700",
  ordered: "bg-blue-50 text-blue-700",
  partial: "bg-amber-50 text-amber-700",
  received: "bg-emerald-50 text-emerald-700",
  todo: "bg-slate-100 text-slate-700",
  blocked: "bg-red-50 text-red-700",
  done: "bg-emerald-50 text-emerald-700",
  not_applicable: "bg-slate-100 text-slate-500",
  issued: "bg-blue-50 text-blue-700",
  paid: "bg-emerald-50 text-emerald-700",
  overdue: "bg-red-50 text-red-700",
  active: "bg-emerald-50 text-emerald-700",
};

const labels: Record<string, string> = {
  draft: "Ciornă",
  tendering: "Ofertare",
  preparation: "Pregătire",
  in_progress: "În execuție",
  completed: "Finalizat",
  suspended: "Suspendat",
  cancelled: "Anulat",
  archived: "Arhivat",
  sent: "Trimisă",
  accepted: "Acceptată",
  rejected: "Respinsă",
  expired: "Expirată",
  ordered: "Comandată",
  partial: "Parțial recepționată",
  received: "Recepționată",
  todo: "De făcut",
  blocked: "Blocat",
  done: "Finalizat",
  not_applicable: "Nu se aplică",
  issued: "Emisă",
  paid: "Plătită",
  overdue: "Scadentă",
  active: "Activ",
  inactive: "Inactiv",
};

export function statusLabel(status: string) {
  return labels[status] ?? status.replaceAll("_", " ");
}

export default function StatusPill({ status }: { status: string }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${tones[status] ?? "bg-slate-100 text-slate-700"}`}>
      {statusLabel(status)}
    </span>
  );
}
