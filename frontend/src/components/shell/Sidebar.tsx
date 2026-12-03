"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarClock,
  LayoutDashboard,
  Map,
  Radar,
  Search,
  Settings,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { cn, initials } from "@/lib/utils";
import type { User } from "@/lib/types";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/discover", label: "Discover", icon: Radar },
  { href: "/searches", label: "Searches", icon: Search },
  { href: "/leads", label: "Leads", icon: Users },
  { href: "/map", label: "Map", icon: Map },
  { href: "/follow-ups", label: "Follow-ups", icon: CalendarClock, badgeKey: "followups" as const },
  { href: "/assistant", label: "Assistant", icon: Sparkles },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({
  user,
  dueCount,
  mobileOpen,
  onClose,
}: {
  user: User | null;
  dueCount: number;
  mobileOpen: boolean;
  onClose: () => void;
}) {
  const pathname = usePathname();

  return (
    <>
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden" onClick={onClose} />
      ) : null}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col border-r border-white/8 bg-[#070a12]/95 backdrop-blur-xl transition-transform duration-200 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between px-4 pb-4 pt-5">
          <Link href="/dashboard" className="flex items-center gap-2.5" onClick={onClose}>
            <div className="flex h-8.5 w-8.5 items-center justify-center rounded-[10px] border border-white/15 bg-gradient-to-br from-[#8a76ff] to-[#5a41f0] shadow-lg shadow-[#7058ff]/25">
              <Radar className="h-4 w-4 text-white" />
            </div>
            <span className="text-[13.5px] font-semibold tracking-tight text-white">
              LeadHunter <span className="text-[#a99bff]">AI</span>
            </span>
          </Link>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-2">
          <p className="px-2 pb-1.5 pt-1 text-[9.5px] font-bold uppercase tracking-[0.14em] text-slate-600">
            Workspace
          </p>
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={cn("nav-item", active && "nav-item-active")}
              >
                <Icon className={cn("h-[17px] w-[17px]", active ? "text-[#b9aeff]" : "text-slate-500")} />
                <span className="flex-1">{item.label}</span>
                {item.badgeKey === "followups" && dueCount > 0 ? (
                  <span className="rounded-full bg-amber-400/15 px-1.5 py-0.5 text-[9.5px] font-bold tabular-nums text-amber-300 ring-1 ring-inset ring-amber-400/25">
                    {dueCount}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-white/8 p-3">
          <Link
            href="/discover"
            onClick={onClose}
            className="mb-2 flex items-center justify-between rounded-xl border border-[#7c66ff]/25 bg-gradient-to-br from-[#7c66ff]/15 to-[#35e0f0]/5 px-3 py-2.5 transition hover:border-[#7c66ff]/40"
          >
            <div>
              <p className="text-[11px] font-semibold text-white">New discovery</p>
              <p className="text-[9.5px] text-slate-400">Free OSM search</p>
            </div>
            <Radar className="h-4 w-4 text-[#a99bff]" />
          </Link>
          <div className="flex items-center gap-2.5 rounded-xl px-2 py-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-gradient-to-br from-[#2a3350] to-[#161c2c] text-[10px] font-bold text-slate-200">
              {initials(user?.full_name, user?.email)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11.5px] font-medium text-slate-200">
                {user?.full_name || "Your workspace"}
              </p>
              <p className="truncate text-[10px] text-slate-500">{user?.email}</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
