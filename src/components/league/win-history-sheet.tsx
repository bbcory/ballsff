import { useQuery } from "@tanstack/react-query";
import { Area, AreaChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { winHistoryQuery } from "@/lib/engine-queries";

const ET = "America/New_York";

function part(d: Date, opts: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-US", { timeZone: ET, ...opts }).format(d);
}

/** "Tue" on quiet days, "Sun 1:15p" once the axis gets down to hours. */
function axisLabel(ms: number, spanHours: number) {
  const d = new Date(ms);
  const day = part(d, { weekday: "short" });
  if (spanHours > 30) return day;
  const time = part(d, { hour: "numeric", minute: "2-digit", hour12: true })
    .replace(" AM", "a")
    .replace(" PM", "p");
  return `${day} ${time}`;
}

function fullLabel(ms: number) {
  const d = new Date(ms);
  return `${part(d, { weekday: "short", month: "numeric", day: "numeric" })} ${part(d, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })}`;
}

/** Eastern-time hour of a moment, used to find kickoff windows. */
function etParts(ms: number) {
  const d = new Date(ms);
  return {
    day: part(d, { weekday: "short" }),
    hour: Number(part(d, { hour: "numeric", hour12: false })) % 24,
  };
}

/** Kickoff markers that fall inside the tracked window. */
function kickoffMarks(from: number, to: number) {
  const marks: { at: number; label: string }[] = [];
  // Walk the range hour by hour and tag the first hour of each window.
  const seen = new Set<string>();
  for (let t = from; t <= to; t += 30 * 60_000) {
    const { day, hour } = etParts(t);
    const key =
      day === "Thu" && hour === 20
        ? "Thu night"
        : day === "Sun" && hour === 13
          ? "Sun early"
          : day === "Sun" && hour === 16
            ? "Sun late"
            : day === "Sun" && hour === 20
              ? "Sun night"
              : day === "Mon" && hour === 20
                ? "Mon night"
                : null;
    if (key && !seen.has(key)) {
      seen.add(key);
      marks.push({ at: t, label: key });
    }
  }
  return marks;
}

/**
 * The story of the matchup: how the win chance and both projected finishes have
 * moved across the whole week, from the week opening through the last snap.
 */
export function WinHistorySheet({
  open,
  onOpenChange,
  leagueId,
  week,
  homeTeamId,
  mineIsHome,
  mineLabel,
  themLabel,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  leagueId: string | null;
  week: number | null;
  homeTeamId: string | null;
  mineIsHome: boolean;
  mineLabel: string;
  themLabel: string;
}) {
  const history = useQuery({ ...winHistoryQuery(leagueId, week, homeTeamId), enabled: open && Boolean(leagueId && week && homeTeamId) });
  const points = (history.data ?? []).map((p) => ({
    t: new Date(p.at).getTime(),
    pct: Math.round(mineIsHome ? p.homePct : 100 - p.homePct),
    edge: Math.round(mineIsHome ? p.homePct : 100 - p.homePct) - 50,
    mineEdge: Math.max(0, Math.round(mineIsHome ? p.homePct : 100 - p.homePct) - 50),
    themEdge: Math.min(0, Math.round(mineIsHome ? p.homePct : 100 - p.homePct) - 50),
    mine: Number((mineIsHome ? p.homeProjected : p.awayProjected).toFixed(1)),
    them: Number((mineIsHome ? p.awayProjected : p.homeProjected).toFixed(1)),
    mineNow: Number((mineIsHome ? p.homeActual : p.awayActual).toFixed(1)),
    themNow: Number((mineIsHome ? p.awayActual : p.homeActual).toFixed(1)),
  }));

  const first = points[0];
  const last = points[points.length - 1];
  const swing = first && last ? last.pct - first.pct : 0;
  const peak = points.reduce((hi, p) => Math.max(hi, p.pct), 0);
  const low = points.reduce((lo, p) => Math.min(lo, p.pct), 100);
  const biggest = points.reduce((big, p, i) => {
    if (i === 0) return big;
    const prev = points[i - 1]!;
    const d = p.pct - prev.pct;
    return Math.abs(d) > Math.abs(big) ? d : big;
  }, 0);

  const from = first?.t ?? 0;
  const to = last?.t ?? 0;
  const spanHours = (to - from) / 3_600_000;
  const marks = points.length > 1 ? kickoffMarks(from, to) : [];
  const domain: [number, number] = [from, to];
  const fmt = (v: number) => axisLabel(v, spanHours);

  const tipStyle = {
    background: "var(--popover)",
    border: "1px solid var(--border)",
    borderRadius: 8,
    fontSize: 11,
  } as const;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[min(92vw,26rem)] p-4">
        <DialogHeader>
          <DialogTitle className="text-sm">How this matchup has moved</DialogTitle>
        </DialogHeader>

        {history.isLoading ? (
          <p className="py-8 text-center text-xs text-muted-foreground">Loading the timeline…</p>
        ) : points.length < 2 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            We only have one reading so far. A new point is saved every hour through the week and every few minutes once games
            are on, so this fills in from here.
          </p>
        ) : (
          <div className="space-y-4">
            <div>
              <div className="mb-1 flex items-center justify-between gap-3 text-[10px] font-bold uppercase tracking-widest">
                <span className="truncate text-chart-1">{mineLabel}</span>
                <span className="shrink-0 text-muted-foreground">Win probability</span>
                <span className="truncate text-right text-chart-5">{themLabel}</span>
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={points} margin={{ top: 16, right: 8, bottom: 0, left: 8 }}>
                    <defs>
                      <linearGradient id="mineWinFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.55} />
                        <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0.08} />
                      </linearGradient>
                      <linearGradient id="themWinFill" x1="0" y1="1" x2="0" y2="0">
                        <stop offset="0%" stopColor="var(--chart-5)" stopOpacity={0.55} />
                        <stop offset="100%" stopColor="var(--chart-5)" stopOpacity={0.08} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis
                      dataKey="t"
                      type="number"
                      scale="time"
                      domain={domain}
                      tickFormatter={fmt}
                      tick={{ fontSize: 9 }}
                      stroke="var(--muted-foreground)"
                      minTickGap={28}
                    />
                    <YAxis
                      domain={[-50, 50]}
                      ticks={[-50, -25, 0, 25, 50]}
                      width={46}
                      tick={{ fontSize: 9 }}
                      stroke="var(--muted-foreground)"
                      tickFormatter={(value) => value === 50 ? "YOU" : value === 0 ? "50/50" : value === -50 ? "THEM" : `${Math.abs(value) + 50}%`}
                    />
                    <ReferenceLine y={0} stroke="var(--foreground)" strokeOpacity={0.65} strokeWidth={1.5} />
                    {marks.map((m) => (
                      <ReferenceLine
                        key={m.label}
                        x={m.at}
                        stroke="var(--muted-foreground)"
                        strokeOpacity={0.4}
                        strokeDasharray="3 3"
                        label={{ value: m.label, position: "insideTopLeft", fontSize: 8, fill: "var(--muted-foreground)" }}
                      />
                    ))}
                    <Tooltip
                      contentStyle={tipStyle}
                      labelFormatter={(v) => fullLabel(Number(v))}
                      formatter={(v: number | string, k) => {
                        const edge = Number(v);
                        const minePct = edge + 50;
                        if (k === "edge") return [`${minePct}% · ${100 - minePct}%`, `${mineLabel} · ${themLabel}`];
                        return [null, null];
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="mineEdge"
                      baseValue={0}
                      stroke="var(--chart-1)"
                      strokeWidth={2.5}
                      fill="url(#mineWinFill)"
                      dot={false}
                      tooltipType="none"
                      activeDot={{ r: 4, fill: "var(--chart-1)", stroke: "var(--foreground)", strokeWidth: 2 }}
                    />
                    <Area
                      type="monotone"
                      dataKey="themEdge"
                      baseValue={0}
                      stroke="var(--chart-5)"
                      strokeWidth={2.5}
                      fill="url(#themWinFill)"
                      dot={false}
                      tooltipType="none"
                      activeDot={{ r: 4, fill: "var(--chart-5)", stroke: "var(--foreground)", strokeWidth: 2 }}
                    />
                    <Area type="monotone" dataKey="edge" stroke="transparent" fill="transparent" activeDot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] font-semibold">
                <span className="text-chart-5">Bottom favors {themLabel}</span>
                <span className="text-chart-1">Top favors {mineLabel}</span>
              </div>
            </div>

            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Projected finish
              </p>
              <div className="h-32">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={points} margin={{ top: 6, right: 6, bottom: 0, left: -18 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis
                      dataKey="t"
                      type="number"
                      scale="time"
                      domain={domain}
                      tickFormatter={fmt}
                      tick={{ fontSize: 9 }}
                      stroke="var(--muted-foreground)"
                      minTickGap={28}
                    />
                    <YAxis tick={{ fontSize: 9 }} stroke="var(--muted-foreground)" />
                    {marks.map((m) => (
                      <ReferenceLine key={m.label} x={m.at} stroke="var(--muted-foreground)" strokeOpacity={0.35} strokeDasharray="3 3" />
                    ))}
                    <Tooltip
                      contentStyle={tipStyle}
                      labelFormatter={(v) => fullLabel(Number(v))}
                      formatter={(v: number | string, k) => [
                        Number(v).toFixed(1),
                        k === "mine" ? `${mineLabel} projected` : k === "them" ? `${themLabel} projected` : k === "mineNow" ? `${mineLabel} now` : `${themLabel} now`,
                      ]}
                    />
                    <Line type="monotone" dataKey="mine" stroke="var(--chart-1)" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="them" stroke="var(--chart-5)" strokeWidth={2} dot={false} />
                    <Line dataKey="mineNow" stroke="none" dot={false} activeDot={false} legendType="none" />
                    <Line dataKey="themNow" stroke="none" dot={false} activeDot={false} legendType="none" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-1 flex items-center justify-center gap-3 text-[10px] text-muted-foreground">
                <span className="flex items-center gap-1">
                  <span className="h-1.5 w-3 rounded-full bg-chart-1" /> {mineLabel}
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-1.5 w-3 rounded-full bg-chart-5" /> {themLabel}
                </span>
              </p>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                { k: "Open", v: `${first?.pct ?? 0}%` },
                { k: "Now", v: `${last?.pct ?? 0}%` },
                { k: "High / low", v: `${peak}/${low}` },
                { k: "Big swing", v: `${biggest >= 0 ? "+" : ""}${biggest}` },
              ].map((s) => (
                <div key={s.k} className="rounded-lg bg-surface-2 px-1 py-2">
                  <p className="font-display text-sm leading-none tabular-nums">{s.v}</p>
                  <p className="mt-1 text-[8px] uppercase tracking-widest text-muted-foreground">{s.k}</p>
                </div>
              ))}
            </div>
            <p className="text-center text-[10px] text-muted-foreground">
              {swing >= 0 ? "Up" : "Down"} {Math.abs(swing)}% since the week opened.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
