import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TrendingDown, TrendingUp, Minus } from "lucide-react";

import { getUsageTrend, type UsagePoint } from "@/lib/usage-trend.functions";
import { mean } from "@/lib/chart-series";
import { ChartCard } from "./kit";

type Key = "snap" | "tgt" | "carry" | "pts" | "xfp";
const META: Record<Key, { label: string; short: string; color: string; unit: string }> = {
  snap: { label: "Snap %", short: "Snaps", color: "var(--chart-1)", unit: "%" },
  tgt: { label: "Target share", short: "Targets", color: "var(--lab)", unit: "%" },
  carry: { label: "Carry share", short: "Carries", color: "var(--chart-3)", unit: "%" },
  pts: { label: "Fantasy pts", short: "Points", color: "var(--primary)", unit: "" },
  xfp: { label: "Expected pts", short: "Exp pts", color: "var(--chart-4)", unit: "" },
};

function keysFor(pos: string): Key[] {
  if (pos === "RB") return ["snap", "carry", "tgt", "xfp"];
  if (pos === "WR" || pos === "TE") return ["snap", "tgt", "xfp"];
  if (pos === "QB") return ["snap", "carry", "pts"];
  return ["snap", "pts"];
}

/** Last 3 games vs earlier games. Null when there aren't enough games. */
export function usageShift(points: UsagePoint[], k: Key): { last: number; before: number; diff: number } | null {
  const v = points.map((p) => p[k]).filter((x): x is number => x != null);
  if (v.length < 4) return null;
  const last = mean(v.slice(-3))!, before = mean(v.slice(0, -3))!;
  return { last, before, diff: Math.round((last - before) * 10) / 10 };
}

function Tick({ k, points }: { k: Key; points: UsagePoint[] }) {
  const s = usageShift(points, k);
  const m = META[k];
  const big = k === "pts" || k === "xfp" ? 3 : 4;
  const dir = !s ? 0 : s.diff >= big ? 1 : s.diff <= -big ? -1 : 0;
  const Icon = dir > 0 ? TrendingUp : dir < 0 ? TrendingDown : Minus;
  const tone = dir > 0 ? "text-success" : dir < 0 ? "text-destructive" : "text-muted-foreground";
  return (
    <div className="min-w-0 rounded-xl bg-surface-2 px-2 py-1.5">
      <span className="block truncate text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{m.short} · last 3</span>
      <span className="flex items-center gap-1">
        <span className="font-display text-base tabular-nums">{s ? `${s.last}${m.unit}` : "—"}</span>
        {s && <span className={`flex items-center gap-0.5 text-[10px] font-bold tabular-nums ${tone}`}><Icon className="h-3 w-3" />{s.diff > 0 ? "+" : ""}{s.diff}</span>}
      </span>
    </div>
  );
}

/** Usage trend for an NFL player: up/down ticks plus a glowing week-by-week line. */
export function UsageTrend({ espnId }: { espnId: string }) {
  const q = useQuery({ queryKey: ["usage-trend", espnId], queryFn: () => getUsageTrend({ data: { espnId } }), staleTime: 10 * 60_000 });
  const d = q.data;
  const keys = keysFor(d?.position ?? "");
  const [pick, setPick] = useState<Key | null>(null);
  if (!d || d.points.length < 2) return null;
  const active = pick ?? keys[1] ?? "snap";
  const m = META[active];
  const s = usageShift(d.points, active);
  const takeaway = s ? (Math.abs(s.diff) < (active === "pts" || active === "xfp" ? 3 : 4) ? `${m.label} steady around ${s.last}${m.unit}` : `${m.label} ${s.diff > 0 ? "up" : "down"} ${Math.abs(s.diff)}${active === "pts" || active === "xfp" ? " pts" : " pts of share"} last 3 games`) : null;
  const data = d.points.map((p) => ({ label: `W${p.week}`, value: p[active] }));

  return (
    <ChartCard title={`Usage trend · ${d.season}`} takeaway={takeaway}>
      <div className={`mb-2 grid gap-1.5 ${keys.length === 4 ? "grid-cols-4" : "grid-cols-3"}`}>
        {keys.map((k) => <Tick key={k} k={k} points={d.points} />)}
      </div>
      <div className="mb-1 flex gap-1">
        {[...keys, ...(keys.includes("pts") ? [] : (["pts"] as Key[]))].map((k) => (
          <button key={k} type="button" onClick={() => setPick(k)} className={`rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase ${active === k ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}>{META[k].short}</button>
        ))}
      </div>
      <div className="-mx-1 h-[150px]">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeOpacity={0.5} />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} />
            <YAxis tickLine={false} axisLine={false} width={40} tick={{ fontSize: 9, fill: "var(--muted-foreground)" }} />
            <Tooltip formatter={(v) => [v == null ? "—" : `${v}${m.unit}`, m.label]} contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 11 }} />
            <Line type="monotone" dataKey="value" stroke={m.color} strokeWidth={2.5} dot={{ r: 3, fill: m.color }} connectNulls={false} animationDuration={500} style={{ filter: `drop-shadow(0 0 4px ${m.color})` }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
