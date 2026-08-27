import type { LucideIcon } from "lucide-react";

type Props = { icon: LucideIcon; title: string; description: string };
export default function EmptyState({ icon: Icon, title, description }: Props) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <Icon className="mx-auto text-slate-400" size={34} />
      <h3 className="mt-4 font-bold text-slate-900">{title}</h3>
      <p className="mx-auto mt-2 max-w-lg text-sm text-slate-500">{description}</p>
    </div>
  );
}
