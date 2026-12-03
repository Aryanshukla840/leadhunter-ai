import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { WebsiteStatus } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return new Intl.NumberFormat("en-US").format(n);
}

export function compactNumber(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function relativeTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value).getTime();
  if (Number.isNaN(d)) return "—";
  const diff = d - Date.now();
  const abs = Math.abs(diff);
  const mins = Math.round(abs / 60000);
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });
  if (mins < 60) return rtf.format(Math.round(diff / 60000), "minute");
  const hours = Math.round(diff / 3600000);
  if (Math.abs(hours) < 24) return rtf.format(hours, "hour");
  const days = Math.round(diff / 86400000);
  if (Math.abs(days) < 30) return rtf.format(days, "day");
  const months = Math.round(diff / 2592000000);
  return rtf.format(months, "month");
}

export function initials(name: string | null | undefined, email?: string | null): string {
  const source = (name || email || "?").trim();
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function titleCase(value: string): string {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\w\S*/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
}

export function scoreTone(score: number | null | undefined) {
  if (score === null || score === undefined) {
    return { text: "text-slate-400", bg: "bg-slate-500/10", ring: "ring-slate-500/25", hex: "#7c8aa5" };
  }
  if (score >= 70) return { text: "text-lime-300", bg: "bg-lime-400/10", ring: "ring-lime-400/25", hex: "#b6f24a" };
  if (score >= 50) return { text: "text-amber-300", bg: "bg-amber-400/10", ring: "ring-amber-400/25", hex: "#fbbf24" };
  if (score >= 30) return { text: "text-cyan-300", bg: "bg-cyan-400/10", ring: "ring-cyan-400/25", hex: "#35e0f0" };
  return { text: "text-slate-400", bg: "bg-slate-500/10", ring: "ring-slate-500/25", hex: "#7c8aa5" };
}

export const WEBSITE_META: Record<
  WebsiteStatus,
  { label: string; short: string; tone: string; dot: string; description: string }
> = {
  NO_WEBSITE_LISTED: {
    label: "No website listed",
    short: "No site listed",
    tone: "bg-amber-400/10 text-amber-300 ring-amber-400/25",
    dot: "bg-amber-400",
    description:
      "The data source does not list a website. This is not proof the business has no website — verify before outreach.",
  },
  WEBSITE_FOUND: {
    label: "Website found",
    short: "Site found",
    tone: "bg-slate-400/10 text-slate-300 ring-slate-400/20",
    dot: "bg-slate-400",
    description: "A working website is listed for this business.",
  },
  POSSIBLE_WEBSITE: {
    label: "Possible website",
    short: "Possible site",
    tone: "bg-cyan-400/10 text-cyan-300 ring-cyan-400/25",
    dot: "bg-cyan-400",
    description: "Only a social page, directory listing, or unverified link was found.",
  },
  WEBSITE_INACCESSIBLE: {
    label: "Site inaccessible",
    short: "Inaccessible",
    tone: "bg-rose-400/10 text-rose-300 ring-rose-400/25",
    dot: "bg-rose-400",
    description: "The listed website did not respond or returned an error.",
  },
  UNKNOWN: {
    label: "Unverified",
    short: "Unverified",
    tone: "bg-slate-500/10 text-slate-400 ring-slate-500/20",
    dot: "bg-slate-500",
    description: "Website status has not been checked yet.",
  },
};

export const STATUS_META: Record<string, { label: string; tone: string; dot: string }> = {
  new: { label: "New", tone: "bg-sky-400/10 text-sky-300 ring-sky-400/25", dot: "bg-sky-400" },
  contacted: { label: "Contacted", tone: "bg-violet-400/10 text-violet-300 ring-violet-400/25", dot: "bg-violet-400" },
  interested: { label: "Interested", tone: "bg-lime-400/10 text-lime-300 ring-lime-400/25", dot: "bg-lime-400" },
  not_interested: { label: "Not interested", tone: "bg-slate-500/10 text-slate-400 ring-slate-500/20", dot: "bg-slate-500" },
  converted: { label: "Converted", tone: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/25", dot: "bg-emerald-400" },
  follow_up: { label: "Follow up", tone: "bg-amber-400/10 text-amber-300 ring-amber-400/25", dot: "bg-amber-400" },
  pending: { label: "Pending", tone: "bg-amber-400/10 text-amber-300 ring-amber-400/25", dot: "bg-amber-400" },
  done: { label: "Done", tone: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/25", dot: "bg-emerald-400" },
  cancelled: { label: "Cancelled", tone: "bg-slate-500/10 text-slate-400 ring-slate-500/20", dot: "bg-slate-500" },
  queued: { label: "Queued", tone: "bg-slate-500/10 text-slate-300 ring-slate-500/20", dot: "bg-slate-400" },
  running: { label: "Running", tone: "bg-violet-400/10 text-violet-300 ring-violet-400/25", dot: "bg-violet-400" },
  completed: { label: "Completed", tone: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/25", dot: "bg-emerald-400" },
  failed: { label: "Failed", tone: "bg-rose-400/10 text-rose-300 ring-rose-400/25", dot: "bg-rose-400" },
};

export function whatsappLink(phoneE164: string | null | undefined, message?: string): string | null {
  if (!phoneE164) return null;
  const digits = phoneE164.replace(/\D/g, "");
  if (!digits) return null;
  const text = message ? `?text=${encodeURIComponent(message)}` : "";
  return `https://wa.me/${digits}${text}`;
}

export function telLink(phoneE164: string | null | undefined): string | null {
  if (!phoneE164) return null;
  return `tel:${phoneE164}`;
}

export function csvEscape(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  const guarded = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n]/.test(guarded)) return `"${guarded.replace(/"/g, '""')}"`;
  return guarded;
}

export function downloadText(filename: string, content: string, type = "text/plain") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function toDateTimeLocal(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function futureDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(10, 0, 0, 0);
  return toDateTimeLocal(d);
}

export function truncate(value: string, length = 80): string {
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}
