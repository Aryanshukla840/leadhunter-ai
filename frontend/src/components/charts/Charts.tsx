"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ChartPoint } from "@/lib/types";
import { formatNumber } from "@/lib/utils";

const TOOLTIP_STYLE = {
  background: "#0d141f",
  border: "1px solid rgba(160, 200, 255, 0.18)",
  borderRadius: 10,
  fontSize: 11,
  color: "#eef4fb",
  padding: "6px 10px",
  boxShadow: "0 24px 60px -24px rgba(0, 0, 0, 0.95)",
};

export const CHART_COLORS = [
  "#4c8dff",
  "#38e1ff",
  "#8b7bff",
  "#9fe870",
  "#ff6b81",
  "#e9a94f",
  "#8fa1b8",
  "#3fb6a8",
];

export function DiscoveryAreaChart({ data }: { data: ChartPoint[] }) {
  const formatted = data.map((d) => ({
    ...d,
    short: shortDate(d.label),
  }));
  return (
    <div className="h-[230px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={formatted} margin={{ top: 10, right: 6, left: -22, bottom: 0 }}>
          <defs>
            <linearGradient id="discoveryFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4c8dff" stopOpacity={0.18} />
              <stop offset="100%" stopColor="#4c8dff" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(148,180,220,0.10)" vertical={false} />
          <XAxis
            dataKey="short"
            tick={{ fill: "#5b6b80", fontSize: 9.5 }}
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
            minTickGap={18}
          />
          <YAxis
            tick={{ fill: "#5b6b80", fontSize: 9.5 }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
            width={38}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelStyle={{ color: "#8fa1b8", fontSize: 10 }}
            formatter={(value) => [formatNumber(Number(value)), "Leads"]}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="#4c8dff"
            strokeWidth={2}
            fill="url(#discoveryFill)"
            activeDot={{ r: 3, fill: "#8fc0ff", stroke: "#06090f", strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function WebsiteDonut({ data }: { data: ChartPoint[] }) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const labelMap: Record<string, string> = {
    NO_WEBSITE_LISTED: "No site listed",
    WEBSITE_FOUND: "Site found",
    POSSIBLE_WEBSITE: "Possible site",
    WEBSITE_INACCESSIBLE: "Inaccessible",
    UNKNOWN: "Unverified",
  };
  const colorMap: Record<string, string> = {
    NO_WEBSITE_LISTED: "#e9a94f",
    WEBSITE_FOUND: "#8fa1b8",
    POSSIBLE_WEBSITE: "#38e1ff",
    WEBSITE_INACCESSIBLE: "#ff6b81",
    UNKNOWN: "#55677d",
  };
  const rows = data.map((d, i) => ({
    ...d,
    name: labelMap[d.label] || d.label,
    color: colorMap[d.label] || CHART_COLORS[i % CHART_COLORS.length],
  }));

  if (total === 0) {
    return <div className="flex h-[210px] items-center justify-center text-xs text-slate-500">No leads yet</div>;
  }

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-[190px] w-[190px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={rows}
              dataKey="value"
              nameKey="name"
              innerRadius={56}
              outerRadius={82}
              paddingAngle={2}
              stroke="none"
            >
              {rows.map((row) => (
                <Cell key={row.name} fill={row.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              formatter={(value, name) => [
                `${formatNumber(Number(value))} (${Math.round((Number(value) / total) * 100)}%)`,
                String(name),
              ]}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold tabular-nums text-white">{formatNumber(total)}</span>
          <span className="text-[9px] uppercase tracking-wider text-slate-500">Leads</span>
        </div>
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        {rows.map((row) => (
          <div key={row.name} className="flex items-center gap-2 text-[11px]">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: row.color }} />
            <span className="min-w-0 flex-1 truncate text-slate-400">{row.name}</span>
            <span className="font-semibold tabular-nums text-slate-200">{compact(row.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HorizontalBars({
  data,
  color = "#4c8dff",
  max = 8,
}: {
  data: ChartPoint[];
  color?: string;
  max?: number;
}) {
  const rows = [...data].sort((a, b) => b.value - a.value).slice(0, max);
  if (rows.length === 0) {
    return <div className="flex h-[190px] items-center justify-center text-xs text-slate-500">No data yet</div>;
  }
  const peak = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="space-y-2.5">
      {rows.map((row) => (
        <div key={row.label}>
          <div className="mb-1 flex items-center justify-between gap-2 text-[11px]">
            <span className="truncate text-slate-400">{row.label}</span>
            <span className="font-semibold tabular-nums text-slate-200">{formatNumber(row.value)}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-[rgba(148,180,220,0.08)]">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${Math.max(4, (row.value / peak) * 100)}%`,
                background: `linear-gradient(90deg, ${color}, ${color}99)`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ScoreHistogram({ data }: { data: ChartPoint[] }) {
  const order = ["0-19", "20-39", "40-59", "60-79", "80-100", "Unscored"];
  const rows = order
    .map((label) => data.find((d) => d.label === label) || { label, value: 0 })
    .filter((_, i) => i < 5);
  return (
    <div className="h-[190px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 4, left: -28, bottom: 0 }}>
          <CartesianGrid stroke="rgba(148,180,220,0.10)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: "#5b6b80", fontSize: 9.5 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "#5b6b80", fontSize: 9.5 }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
            width={36}
          />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            cursor={{ fill: "rgba(148,180,220,0.06)" }}
            formatter={(value) => [formatNumber(Number(value)), "Leads"]}
          />
          <Bar dataKey="value" radius={[5, 5, 0, 0]}>
            {rows.map((row, i) => (
              <Cell key={row.label} fill={["#55677d", "#6e8098", "#38e1ff", "#e9a94f", "#9fe870"][i]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function PipelineFunnel({ data }: { data: ChartPoint[] }) {
  const order = ["new", "contacted", "interested", "follow_up", "converted"];
  const labels: Record<string, string> = {
    new: "New",
    contacted: "Contacted",
    interested: "Interested",
    follow_up: "Follow up",
    converted: "Converted",
    not_interested: "Not interested",
  };
  const map = new Map(data.map((d) => [d.label, d.value]));
  const rows = order.map((key) => ({ key, label: labels[key], value: map.get(key) || 0 }));
  const peak = Math.max(...rows.map((r) => r.value), 1);
  const colors = ["#4c8dff", "#8b7bff", "#9fe870", "#e9a94f", "#4cd488"];
  return (
    <div className="space-y-2">
      {rows.map((row, i) => (
        <div key={row.key} className="flex items-center gap-3">
          <span className="w-20 shrink-0 text-[11px] text-slate-400">{row.label}</span>
          <div className="h-6 flex-1 overflow-hidden rounded-md bg-[rgba(148,180,220,0.06)]">
            <div
              className="flex h-full items-center justify-end rounded-md px-2 text-[10px] font-bold text-black/80 transition-all duration-700"
              style={{
                width: `${Math.max(8, (row.value / peak) * 100)}%`,
                background: colors[i],
                opacity: 0.85,
              }}
            >
              {row.value > 0 ? row.value : ""}
            </div>
          </div>
          <span className="w-8 shrink-0 text-right text-[10px] tabular-nums text-slate-500">
            {row.value === 0 ? "0" : ""}
          </span>
        </div>
      ))}
    </div>
  );
}

function shortDate(label: string): string {
  const parts = label.split("-");
  if (parts.length === 3) {
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    }
  }
  return label;
}

function compact(n: number): string {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}
