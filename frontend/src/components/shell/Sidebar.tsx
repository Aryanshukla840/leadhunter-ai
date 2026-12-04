"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarClock,
  Globe2,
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

const RESEARCH_NAV = [
  { href: "/agent-reach", label: "Agent Reach", icon: Globe2 },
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
        <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm lg:hidden" onClick={onClose} />
      ) : null}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col border-r border-[rgba(148,180,220,0.10)] bg-[#070b12]/92 backdrop-blur-xl transition-transform duration-200 lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between px-4 pb-4 pt-5">
          <Link href="/dashboard" className="flex items-center gap-2.5" onClick={onClose}>
            <div className="flex h-8 w-8 items-center justify-center rounded-[10px] border border-[rgba(160,200,255,0.22)] bg-gradient-to-br from-[#5d99ff] to-[#2f74f0] shadow-[0_10px_28px_-12px_rgba(47,116,240,0.9)]">
              <Radar className="h-4 w-4 text-white" />
            </div>
            <span className="font-display text-[13px] font-semibold tracking-[-0.02em] text-white">
              LeadHunter <span className="text-cyan-signal">AI</span>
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
          <p className="px-2 pb-2 pt-3 font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-whisper">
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
                <Icon
                  className={cn(
                    "h-[17px] w-[17px] transition-colors",
                    active ? "text-cyan-signal" : "text-slate-500",
                  )}
                />
                <span className="flex-1">{item.label}</span>
                {item.badgeKey === "followups" && dueCount > 0 ? (
                  <span className="rounded-full bg-amber-400/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold tabular-nums text-amber-300 ring-1 ring-inset ring-amber-400/25">
                    {dueCount}
                  </span>
                ) : null}
              </Link>
            );
          })}
          <p className="px-2 pb-2 pt-4 font-mono text-[9px] font-semibold uppercase tracking-[0.16em] text-whisper">
            Research Engines
          </p>
          {RESEARCH_NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={cn("nav-item", active && "nav-item-active")}
              >
                <Icon
                  className={cn(
                    "h-[17px] w-[17px] transition-colors",
                    active ? "text-cyan-signal" : "text-slate-500",
                  )}
                />
                <span className="flex-1">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[rgba(148,180,220,0.10)] p-3">
          <Link
            href="/discover"
            onClick={onClose}
            className="mb-2 flex items-center justify-between rounded-xl border border-[rgba(76,141,255,0.22)] bg-[linear-gradient(145deg,rgba(76,141,255,0.14),rgba(56,225,255,0.04))] px-3 py-2.5 transition hover:border-[rgba(76,141,255,0.38)] hover:brightness-110"
          >
            <div>
              <p className="text-[11px] font-semibold text-white">New discovery</p>
              <p className="font-mono text-[9px] uppercase tracking-[0.08em] text-slate-400">
                Free OSM search
              </p>
            </div>
            <Radar className="h-4 w-4 text-cyan-signal" />
          </Link>
          <div className="flex items-center gap-2.5 rounded-xl px-2 py-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[rgba(160,200,255,0.18)] bg-[#121b28] font-mono text-[10px] font-semibold text-slate-200">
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
