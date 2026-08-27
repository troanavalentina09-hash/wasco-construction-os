"use client";

import { useState } from "react";
import { Menu } from "lucide-react";

type DashboardShellProps = {
  sidebar: React.ReactNode;
  children: React.ReactNode;
};

export default function DashboardShell({
  sidebar,
  children,
}: DashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-950">
      {sidebarOpen && sidebar}

      <div className={sidebarOpen ? "lg:pl-72" : ""}>
        <div className="fixed left-4 top-5 z-40">
          <button
            type="button"
            onClick={() => setSidebarOpen((current) => !current)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white shadow-sm"
            aria-label={sidebarOpen ? "Ascunde meniul" : "Arată meniul"}
          >
            <Menu size={20} />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}