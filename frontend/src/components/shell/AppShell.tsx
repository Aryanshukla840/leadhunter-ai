"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  Sparkles,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useFetch } from "@/lib/useFetch";
import type { DashboardSummary, Settings as SettingsType } from "@/lib/types";
import { cn, initials } from "@/lib/utils";
import { Sidebar } from "./Sidebar";

const TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/discover": "Discover leads",
  "/searches": "Searches",
  "/leads": "Leads",
  "/map": "Territory map",
  "/follow-ups": "Follow-ups",
  "/assistant": "Sales assistant",
  "/settings": "Settings",
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [search, setSearch] = useState("");

  const { data: summary } = useFetch<DashboardSummary>("/dashboard/summary", {
    refreshInterval: 60000,
    enabled: !!user,
  });
  const { data: settings } = useFetch<SettingsType>("/settings", { enabled: !!user });

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  const title = useMemo(() => {
    if (TITLES[pathname]) return TITLES[pathname];
    if (pathname.startsWith("/leads/")) return "Lead detail";
    if (pathname.startsWith("/searches/")) return "Search results";
    return "Workspace";
  }, [pathname]);

  if (loading || !user) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="relative flex h-11 w-11 items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-[#7c66ff]/20" />
            <span className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-gradient-to-br from-[#8a76ff] to-[#5a41f0]">
              <Sparkles className="h-4 w-4 text-white" />
            </span>
          </div>
          <p className="text-[11px] text-slate-500">Loading your workspace…</p>
        </div>
      </div>
    );
  }

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = search.trim();
    router.push(q ? `/leads?q=${encodeURIComponent(q)}` : "/leads");
    setSearch("");
  };

  return (
    <div className="min-h-dvh">
      <Sidebar
        user={user}
        dueCount={summary?.followups_due ?? 0}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />
      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-30 border-b border-white/8 bg-[#05070d]/80 backdrop-blur-xl">
          <div className="flex h-[58px] items-center gap-3 px-4 sm:px-6">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>

            <div className="hidden items-center gap-1.5 text-[11.5px] text-slate-500 sm:flex">
              <span>Workspace</span>
              <ChevronRight className="h-3 w-3" />
              <span className="font-medium text-slate-200">{title}</span>
            </div>

            <div className="flex-1" />

            <form onSubmit={submitSearch} className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search leads…"
                className="field h-9 w-[210px] pl-8 text-[11.5px] lg:w-[260px]"
              />
              <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-white/10 bg-white/5 px-1 py-0.5 font-mono text-[8.5px] text-slate-500">
                ↵
              </kbd>
            </form>

            <div
              className={cn(
                "hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[9.5px] font-semibold sm:flex",
                settings?.openai_configured
                  ? "border-lime-400/20 bg-lime-400/8 text-lime-300"
                  : "border-white/10 bg-white/[0.03] text-slate-400",
              )}
              title={
                settings?.openai_configured
                  ? "OpenAI is configured on the server"
                  : "OpenAI is not configured — AI modules use deterministic fallbacks"
              }
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  settings?.openai_configured ? "bg-lime-400" : "bg-slate-500",
                )}
              />
              AI {settings?.openai_configured ? "ready" : "fallback"}
            </div>

            <Link
              href="/follow-ups"
              className="relative rounded-lg p-2 text-slate-400 transition hover:bg-white/5 hover:text-white"
              title="Follow-ups due"
            >
              <Bell className="h-4 w-4" />
              {summary && summary.followups_due > 0 ? (
                <span className="absolute right-1 top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-amber-400 px-0.5 text-[8px] font-bold text-black">
                  {summary.followups_due > 9 ? "9+" : summary.followups_due}
                </span>
              ) : null}
            </Link>

            <Link href="/discover" className="btn btn-primary btn-sm hidden sm:inline-flex">
              <Plus className="h-3.5 w-3.5" /> New search
            </Link>

            <div className="relative">
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/12 bg-gradient-to-br from-[#2a3350] to-[#161c2c] text-[10px] font-bold text-slate-200 transition hover:border-white/25"
                aria-label="Account menu"
              >
                {initials(user.full_name, user.email)}
              </button>
              {menuOpen ? (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                  <div className="absolute right-0 top-10 z-50 w-56 overflow-hidden rounded-xl border border-white/12 bg-[#0d1320] p-1.5 shadow-2xl">
                    <div className="border-b border-white/8 px-2.5 pb-2.5 pt-1.5">
                      <p className="truncate text-xs font-semibold text-white">
                        {user.full_name || "Your workspace"}
                      </p>
                      <p className="truncate text-[10px] text-slate-500">{user.email}</p>
                    </div>
                    <Link
                      href="/settings"
                      className="mt-1 flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] text-slate-300 hover:bg-white/5 hover:text-white"
                    >
                      <UserRound className="h-3.5 w-3.5" /> Profile & settings
                    </Link>
                    <Link
                      href="/settings#usage"
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] text-slate-300 hover:bg-white/5 hover:text-white"
                    >
                      <Settings className="h-3.5 w-3.5" /> AI usage
                    </Link>
                    <button
                      onClick={() => void logout()}
                      className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-white/8 px-2.5 py-2 pt-2.5 text-[12px] text-rose-300 hover:bg-rose-400/10"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Sign out
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1480px] px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
