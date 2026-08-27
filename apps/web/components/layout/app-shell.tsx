"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  BarChart3,
  Bot,
  BellRing,
  Boxes,
  Mail,
  Building2,
  CalendarDays,
  Camera,
  ClipboardCheck,
  FileText,
  Fingerprint,
  FolderKanban,
  ArrowDownUp,
  Home,
  LayoutDashboard,
  Menu,
  Package,
  QrCode,
  ReceiptText,
  Route,
  ArchiveRestore,
  Settings,
  ShoppingCart,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import LogoutButton from "@/components/layout/logout-button";
import { formatRole, initials } from "@/lib/format";

const navItems = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Mod șantier", href: "/mobil", icon: Home },
  { label: "Proiecte", href: "/proiecte", icon: FolderKanban },
  { label: "Clienți", href: "/clienti", icon: Building2 },
  { label: "Ofertare", href: "/ofertare", icon: FileText },
  { label: "Materiale", href: "/materiale", icon: Package },
  { label: "Achiziții", href: "/achizitii", icon: ShoppingCart },
  { label: "Echipe", href: "/echipe", icon: Users },
  { label: "Planificare", href: "/planificare", icon: CalendarDays },
  { label: "Gantt & Critical Path", href: "/gantt", icon: CalendarDays },
  { label: "Riscuri", href: "/riscuri", icon: ClipboardCheck },
  { label: "QA/QC", href: "/calitate", icon: ClipboardCheck },
  { label: "Dovadă & conformitate", href: "/evidenta-tehnica", icon: Fingerprint },
  { label: "Trasabilitate", href: "/trasabilitate", icon: Route },
  { label: "Recepție & Handover", href: "/receptie", icon: ArchiveRestore },
  { label: "CAD & Cantități", href: "/cad-cantitati", icon: Boxes },
  { label: "Planuri & BIM", href: "/planuri-bim", icon: Boxes },
  { label: "Alerte tehnice", href: "/alerte-tehnice", icon: BellRing },
  { label: "Project Mailbox", href: "/project-mailbox", icon: Mail },
  { label: "Subcontractori", href: "/subcontractori", icon: Users },
  { label: "RFI & Submittals", href: "/rfi-submittals", icon: FileText },
  { label: "Schimbări / Claims", href: "/schimbari", icon: ReceiptText },
  { label: "Cost Control", href: "/cost-control", icon: WalletCards },
  { label: "Execuție", href: "/executie", icon: ClipboardCheck },
  { label: "Documente", href: "/documente", icon: ReceiptText },
  { label: "Facturare", href: "/facturare", icon: WalletCards },
  { label: "Rapoarte", href: "/rapoarte", icon: BarChart3 },
  { label: "WASCO AI", href: "/assistant-ai", icon: Bot },
  { label: "Audit", href: "/audit", icon: ReceiptText },
  { label: "Import & Export", href: "/import-export", icon: ArrowDownUp },
  { label: "Abonament", href: "/abonament", icon: WalletCards },
];

const mobileItems = [
  { label: "Acasă", href: "/mobil", icon: Home },
  { label: "Taskuri", href: "/mobil/taskuri", icon: ClipboardCheck },
  { label: "Foto", href: "/mobil/captura", icon: Camera },
  { label: "Scan", href: "/mobil/scan", icon: QrCode },
];

type Props = {
  children: React.ReactNode;
  user: { firstName: string; lastName: string; email: string; role: string; companyName: string; wascoAdmin?: boolean };
};

export default function AppShell({ children, user }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const displayName = `${user.firstName} ${user.lastName}`.trim() || user.email || "Utilizator";

  const sidebar = (
    <aside className="flex h-full w-72 flex-col bg-slate-950 text-white">
      <div className="border-b border-slate-800 px-5 py-5">
        <div className="flex items-center justify-between gap-3">
          <Link href="/dashboard" className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-400 text-lg font-black text-slate-950">W</span>
            <span className="min-w-0">
              <span className="block text-xl font-black tracking-[0.14em]">WASCO</span>
              <span className="block truncate text-xs text-slate-400">Construction Intelligence</span>
            </span>
          </Link>
          <button type="button" className="rounded-lg p-2 text-slate-400 hover:bg-slate-900 lg:hidden" onClick={() => setOpen(false)} aria-label="Închide meniul"><X size={20} /></button>
        </div>
        <div className="mt-4 truncate rounded-xl bg-slate-900 px-3 py-2 text-xs text-slate-300">{user.companyName}</div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <div className="space-y-1">
          {navItems.map((item) => {
            const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${active ? "bg-cyan-400 text-slate-950" : "text-slate-300 hover:bg-slate-900 hover:text-white"}`}>
                <Icon size={18} strokeWidth={1.9} />{item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="border-t border-slate-800 p-3">
        {user.wascoAdmin && <Link href="/admin" onClick={() => setOpen(false)} className={`mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${pathname.startsWith("/admin") ? "bg-amber-300 text-slate-950" : "text-amber-200 hover:bg-slate-900"}`}><Settings size={18} />WASCO Admin</Link>}
        <Link href="/setari" onClick={() => setOpen(false)} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${pathname.startsWith("/setari") ? "bg-slate-800 text-white" : "text-slate-300 hover:bg-slate-900 hover:text-white"}`}><Settings size={18} />Setări</Link>
        <div className="mt-1"><LogoutButton /></div>
        <div className="mt-3 flex items-center gap-3 rounded-xl bg-slate-900 p-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cyan-400 text-sm font-black text-slate-950">{initials(user.firstName, user.lastName)}</span>
          <span className="min-w-0"><span className="block truncate text-sm font-semibold">{displayName}</span><span className="block truncate text-xs text-slate-400">{formatRole(user.role)}</span></span>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen bg-slate-100 text-slate-950">
      <div className="fixed inset-y-0 left-0 z-40 hidden lg:block">{sidebar}</div>
      {open && (
        <div className="fixed inset-0 z-[80] lg:hidden">
          <button type="button" className="absolute inset-0 bg-slate-950/60" onClick={() => setOpen(false)} aria-label="Închide meniul" />
          <div className="relative h-full">{sidebar}</div>
        </div>
      )}

      <div className="lg:pl-72">
        <header className="mobile-safe-top sticky top-0 z-30 flex min-h-16 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur lg:hidden">
          <button type="button" onClick={() => setOpen(true)} className="touch-target flex items-center justify-center rounded-xl border border-slate-200" aria-label="Deschide meniul"><Menu size={20} /></button>
          <Link href="/mobil" className="font-black tracking-[0.12em]">WASCO</Link>
          <span className="ml-auto max-w-[42vw] truncate text-xs font-bold text-slate-500">{user.companyName}</span>
        </header>
        {children}
      </div>

      <nav className="mobile-safe-bottom fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white/95 px-2 pt-1 backdrop-blur lg:hidden" aria-label="Navigare mobilă">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {mobileItems.map((item) => {
            const active = pathname === item.href || (item.href !== "/mobil" && pathname.startsWith(`${item.href}/`));
            const Icon = item.icon;
            return <Link key={item.href} href={item.href} className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-black ${active ? "text-cyan-700" : "text-slate-500"}`}><Icon size={20} strokeWidth={active ? 2.4 : 1.8}/><span>{item.label}</span></Link>;
          })}
          <button type="button" onClick={() => setOpen(true)} className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-black text-slate-500"><Menu size={20}/><span>Mai mult</span></button>
        </div>
      </nav>
    </div>
  );
}
