"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Building2,
  CalendarDays,
  ClipboardList,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Menu,
  Package,
  Settings,
  ShoppingCart,
  Users,
  Wrench,
  X,
} from "lucide-react";

import LogoutButton from "@/components/layout/logout-button";

type MobileMenuProps = {
  displayName: string;
  initials: string;
  roleLabel: string;
};

const menuItems = [
  {
    name: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "Proiecte",
    href: "/proiecte",
    icon: FolderKanban,
  },
  {
    name: "Clienți",
    href: "#",
    icon: Building2,
  },
  {
    name: "Ofertare",
    href: "#",
    icon: FileText,
  },
  {
    name: "Achiziții",
    href: "#",
    icon: ShoppingCart,
  },
  {
    name: "Materiale",
    href: "#",
    icon: Package,
  },
  {
    name: "Echipe",
    href: "#",
    icon: Users,
  },
  {
    name: "Planificare",
    href: "#",
    icon: CalendarDays,
  },
  {
    name: "Execuție",
    href: "#",
    icon: Wrench,
  },
  {
    name: "Documente",
    href: "#",
    icon: ClipboardList,
  },
];

export default function MobileMenu({
  displayName,
  initials,
  roleLabel,
}: MobileMenuProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 lg:"
        aria-label="Deschide meniul"
      >
        <Menu size={20} />
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 lg:">
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="absolute inset-0 bg-slate-950/60"
            aria-label="Închide meniul"
          />

          <aside className="relative flex h-full w-72 flex-col bg-slate-950 text-white shadow-2xl">
            <div className="flex h-20 items-center justify-between border-b border-slate-800 px-5">
              <div className="flex items-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-400 font-black text-slate-950">
                  W
                </div>

                <div className="ml-3">
                  <p className="text-xl font-black tracking-[0.12em]">
                    WASCO
                  </p>

                  <p className="text-xs text-slate-400">
                    Construction Intelligence
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-300 hover:bg-slate-900"
                aria-label="Închide meniul"
              >
                <X size={21} />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-4 py-6">
              <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                Meniu principal
              </p>

              <div className="space-y-1">
                {menuItems.map((item) => {
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setIsOpen(false)}
                      className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-300 transition hover:bg-slate-900 hover:text-white"
                    >
                      <Icon size={19} strokeWidth={1.8} />
                      {item.name}
                    </Link>
                  );
                })}
              </div>
            </nav>

            <div className="border-t border-slate-800 p-4">
              <Link
                href="/setari"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-300 transition hover:bg-slate-900 hover:text-white"
              >
                <Settings size={19} strokeWidth={1.8} />
                Setări
              </Link>

              <div className="mt-2">
                <LogoutButton />
              </div>

              <div className="mt-4 flex items-center rounded-2xl bg-slate-900 p-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-400 text-sm font-bold text-slate-950">
                  {initials}
                </div>

                <div className="ml-3 min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {displayName}
                  </p>

                  <p className="truncate text-xs text-slate-400">
                    {roleLabel}
                  </p>
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}