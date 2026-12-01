import { memo, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from "recharts";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { winHistoryQuery } from "@/lib/engine-queries";
import { LoadingLine } from "@/components/loading";

const ET = "America/New_York";

function part(d: Date, opts: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("en-US", { timeZone: ET, ...opts }).format(d);
}

/** "Tue" on quiet days, "Sun 1p" once the axis gets down to hours. */
function axisLabel(ms: number, spanHours: number) {
  const d = new Date(ms);
  const day = part(d, { weekday: "short" });
  if (spanHours > 30) return day;
  const time = part(d, { hour: "numeric", minute: "2-digit", hour12: true })
    .replace(":00", "")
    .replace(" AM", "a")
    .replace(" PM", "p");
  return spanHours > 0 ? `${day} ${time}` : time;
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

type Mark = [string, string, number, number, string];

function fmt(n: number) {
  const r = Math.round(n * 10) / 10;
  return `${r >= 0 ? "+" : ""}${r.toFixed(1)}`;
}

/** Who moved between two readings, and the most likely reason. */
function diffLineups(before: Mark[] | null, after: Mark[] | null, team: string, side: "mine" | "them") {
  if (!before || !after) return [];
  const was = new Map(before.map((m) => [m[0], m]));
  const now = new Map(after.map((m) => [m[0], m]));
  const out: { id: string; name: string; reason: string; delta: number | null; side: "mine" | "them"; weight: number }[] = [];
  for (const m of after) {
    const old = was.get(m[0]);
    if (!old) {
      out.push({ id: m[0], name: m[1], reason: `moved into ${team}'s lineup`, delta: m[2], side, weight: 99 });
      continue;
    }
    const delta = m[2] - old[2];
    const scored = m[3] - old[3];
    const injuryChanged = (old[4] || "") !== (m[4] || "");
    if (Math.abs(delta) < 0.2 && !injuryChanged) continue;
    let reason = "projection updated";
    if (injuryChanged) reason = m[4] ? `listed ${m[4]}` : `${old[4]} tag cleared`;
    else if (Math.abs(scored) >= 0.1) reason = `scored ${fmt(scored)} pts in his game`;
    out.push({ id: m[0], name: m[1], reason, delta, side, weight: Math.abs(delta) });
  }
  for (const m of before) {
    if (!now.has(m[0])) out.push({ id: m[0], name: m[1], reason: `taken out of ${team}'s lineup`, delta: -m[2], side, weight: 98 });
  }
  return out.sort((a, b) => b.weight - a.weight);
}

type Point = { t: number; pct: number; edge: number; mine: number; them: number; mineLineup: Mark[] | null; themLineup: Mark[] | null };
type Change = ReturnType<typeof diffLineups>[number];
/** A reading where the matchup actually moved: the win chance changed or a player did. */
type Moment = { index: number; t: number; from: number; to: number; changes: Change[] };

const AXIS_W = 34;
const PAD_R = 8;

/**
 * The line itself. Memoized and given only the data, so dragging through the week never
 * redraws it: the cursor is a plain element laid over the top (see the sheet).
 * The scale zooms to how far the matchup has really swung (never tighter than 40–60%), so a
 * close week isn't a flat line across a 0–100 chart.
 */
const WinChart = memo(function WinChart({ points, reach, spanHours, marks }: { points: Point[]; reach: number; spanHours: number; marks: { at: number; label: string }[] }) {
  const from = points[0]?.t ?? 0;
  const to = points[points.length - 1]?.t ?? 0;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={points} margin={{ top: 8, right: PAD_R, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="winSplitFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.45} />
            <stop offset="50%" stopColor="var(--chart-1)" stopOpacity={0.04} />
            <stop offset="50%" stopColor="var(--chart-5)" stopOpacity={0.04} />
            <stop offset="100%" stopColor="var(--chart-5)" stopOpacity={0.45} />
          </linearGradient>
          <linearGradient id="winSplitStroke" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--chart-1)" />
            <stop offset="49.9%" stopColor="var(--chart-1)" />
            <stop offset="50.1%" stopColor="var(--chart-5)" />
            <stop offset="100%" stopColor="var(--chart-5)" />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="t" type="number" scale="time" domain={[from, to]} tickFormatter={(v) => axisLabel(Number(v), spanHours)} tick={{ fontSize: 10 }} tickCount={4} stroke="var(--muted-foreground)" minTickGap={56} />
        <YAxis domain={[-reach, reach]} ticks={[-reach, 0, reach]} width={AXIS_W} tick={{ fontSize: 10 }} stroke="var(--muted-foreground)" tickFormatter={(v) => `${Number(v) + 50}%`} />
        <ReferenceLine y={0} stroke="var(--foreground)" strokeOpacity={0.5} strokeWidth={1} />
        {marks.map((m) => (
          <ReferenceLine key={m.label} x={m.at} stroke="var(--muted-foreground)" strokeOpacity={0.4} strokeDasharray="3 3" label={{ value: m.label, position: "insideTopLeft", fontSize: 9, fill: "var(--muted-foreground)" }} />
        ))}
        <Area type="stepAfter" dataKey="edge" baseValue={0} stroke="url(#winSplitStroke)" strokeWidth={2.5} fill="url(#winSplitFill)" dot={false} isAnimationActive={false} activeDot={false} />
      </AreaChart>
    </ResponsiveContainer>
  );
});

/**
 * How a matchup's win chance has moved through the week (Dec 1, 2026 rework; same idea as
 * before: one line, drag through the week, see what moved it). What changed:
 * - the chart zooms to the real swing, and you drag on the chart itself;
 * - "what moved it" always has an answer: it shows the last real move at or before the
 *   cursor, not the gap between two identical hourly readings;
 * - the biggest swings are listed, and tapping one jumps there;
 * - nothing changes height while you drag, and dragging doesn't redraw the chart.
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
  note,
}: {
  /** The plain-words read ("Coin flip. Projected to finish +0.2."), shown under the title. */
  note?: string | undefined;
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
  const raw = history.data;
  const points: Point[] = useMemo(() => (raw ?? []).map((p) => {
    const pct = Math.round(mineIsHome ? p.homePct : 100 - p.homePct);
    return {
      t: new Date(p.at).getTime(),
      pct,
      edge: pct - 50,
      mine: Number((mineIsHome ? p.homeProjected : p.awayProjected).toFixed(1)),
      them: Number((mineIsHome ? p.awayProjected : p.homeProjected).toFixed(1)),
      mineLineup: p.lineup ? (mineIsHome ? p.lineup.h : p.lineup.a) : null,
      themLineup: p.lineup ? (mineIsHome ? p.lineup.a : p.lineup.h) : null,
    };
  }), [raw, mineIsHome]);

  const derived = useMemo(() => {
    const first = points[0];
    const last = points[points.length - 1];
    const from = first?.t ?? 0;
    const to = last?.t ?? 0;
    const moments: Moment[] = [];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!, b = points[i]!;
      const changes = [...diffLineups(a.mineLineup, b.mineLineup, mineLabel, "mine"), ...diffLineups(a.themLineup, b.themLineup, themLabel, "them")].sort((x, y) => y.weight - x.weight);
      if (b.pct !== a.pct || changes.length) moments.push({ index: i, t: b.t, from: a.pct, to: b.pct, changes });
    }
    const peak = points.reduce((hi, p) => Math.max(hi, p.pct), 0);
    const low = points.reduce((lo, p) => Math.min(lo, p.pct), 100);
    // Zoom: the farthest the line gets from a coin flip, rounded up to the next 10, at least 40–60%.
    const reach = Math.min(50, Math.max(10, Math.ceil((Math.max(peak - 50, 50 - low) + 2) / 10) * 10));
    const swings = [...moments].filter((m) => m.to !== m.from).sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from)).slice(0, 4).sort((a, b) => b.t - a.t);
    return { first, last, from, to, moments, peak, low, reach, swings, spanHours: (to - from) / 3_600_000, marks: points.length > 1 ? kickoffMarks(from, to) : [] };
  }, [points, mineLabel, themLabel]);
  const { first, last, from, to, moments, peak, low, reach, swings, spanHours, marks } = derived;

  const [scrub, setScrub] = useState<number | null>(null);
  const plotRef = useRef<HTMLDivElement | null>(null);
  // Always land on the latest reading when the timeline opens.
  useEffect(() => { if (open) setScrub(null); }, [open, history.dataUpdatedAt]);

  const activeIndex = scrub == null ? points.length - 1 : Math.min(points.length - 1, Math.max(0, scrub));
  const active = points[activeIndex];
  // The last real move at or before the cursor.
  const moment = [...moments].reverse().find((m) => m.index <= activeIndex) ?? null;
  const cursorPct = active && to > from ? ((active.t - from) / (to - from)) * 100 : 100;

  /** Finger position on the chart → the reading nearest that time. */
  const pickFromClientX = (clientX: number) => {
    const el = plotRef.current;
    if (!el || points.length < 2) return;
    const box = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
    const at = from + ratio * (to - from);
    let best = 0;
    for (let i = 1; i < points.length; i++) if (Math.abs(points[i]!.t - at) < Math.abs(points[best]!.t - at)) best = i;
    setScrub(best === points.length - 1 ? null : best);
  };
  const step = (dir: -1 | 1) => {
    const next = dir < 0 ? [...moments].reverse().find((m) => m.index < activeIndex) : moments.find((m) => m.index > activeIndex);
    if (next) setScrub(next.index === points.length - 1 ? null : next.index);
    else if (dir > 0) setScrub(null);
  };
  const swing = first && last ? last.pct - first.pct : 0;
  const atNow = activeIndex === points.length - 1;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[min(94vw,26rem)] p-4" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle className="text-sm">How this matchup has moved</DialogTitle>
          {note ? <p className="text-[12px] text-muted-foreground">{note}</p> : null}
        </DialogHeader>

        {history.isLoading ? (
          <LoadingLine className="py-8 text-center text-xs text-muted-foreground">Loading the timeline…</LoadingLine>
        ) : points.length < 2 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            We only have one reading so far. A new point is saved every hour through the week and every few minutes once games
            are on, so this fills in from here.
          </p>
        ) : (
          <div className="space-y-3">
            {/* The reading under the cursor */}
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display text-[34px] leading-none tabular-nums text-chart-1">{active?.pct ?? 0}%</p>
                <p className="mt-1 truncate text-[11px] text-muted-foreground">{mineLabel} · proj {active?.mine ?? 0}</p>
              </div>
              <p className="shrink-0 pb-1 text-center text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">{atNow ? "Now" : active ? fullLabel(active.t) : ""}</p>
              <div className="min-w-0 text-right">
                <p className="font-display text-[34px] leading-none tabular-nums text-chart-5">{100 - (active?.pct ?? 0)}%</p>
                <p className="mt-1 truncate text-[11px] text-muted-foreground">{themLabel} · proj {active?.them ?? 0}</p>
              </div>
            </div>

            {/* Chart: drag anywhere on it to move through the week */}
            <div
              className="relative h-44 touch-none select-none"
              role="slider"
              aria-label="Move through the week"
              aria-valuemin={0}
              aria-valuemax={points.length - 1}
              aria-valuenow={activeIndex}
              aria-valuetext={active ? `${fullLabel(active.t)}, ${active.pct}%` : ""}
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); }}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pickFromClientX(e.clientX); }}
              onPointerMove={(e) => { if (e.buttons > 0 || e.pointerType === "touch") pickFromClientX(e.clientX); }}
            >
              <WinChart points={points} reach={reach} spanHours={spanHours} marks={marks} />
              {/* Plot area only (inside the axis), so the cursor lines up with the line. */}
              <div ref={plotRef} className="pointer-events-none absolute bottom-[30px] top-2" style={{ left: AXIS_W, right: PAD_R }}>
                <span className="absolute inset-y-0 w-px bg-primary" style={{ left: `${cursorPct}%` }}>
                  <span className="absolute -left-[5px] -top-1 h-[11px] w-[11px] rounded-full border-2 border-background bg-primary" />
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <button type="button" onClick={() => step(-1)} disabled={!moments.some((m) => m.index < activeIndex)} className="h-9 rounded-lg bg-surface-2 px-3 text-[12px] font-semibold disabled:opacity-40">‹ Earlier move</button>
              <span className="text-[10px] text-muted-foreground">Drag the chart</span>
              <button type="button" onClick={() => (moments.some((m) => m.index > activeIndex) ? step(1) : setScrub(null))} disabled={atNow} className="h-9 rounded-lg bg-surface-2 px-3 text-[12px] font-semibold disabled:opacity-40">{moments.some((m) => m.index > activeIndex) ? "Later move ›" : "Now ›"}</button>
            </div>

            {/* What moved it: fixed height, so nothing jumps while you drag */}
            <div className="h-[104px] overflow-y-auto rounded-xl bg-surface-2 px-3 py-2">
              {!moment ? (
                <p className="text-[11px] text-muted-foreground">Nothing has moved yet at this point in the week.</p>
              ) : (
                <>
                  <p className="flex items-baseline justify-between text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    <span>What moved it · {fullLabel(moment.t)}</span>
                    <span className={`tabular-nums ${moment.to > moment.from ? "text-success" : moment.to < moment.from ? "text-destructive" : ""}`}>{moment.from}% → {moment.to}%</span>
                  </p>
                  {moment.changes.length === 0 ? (
                    <p className="mt-1 text-[11px] text-muted-foreground">The projections shifted, but player detail wasn't saved for this reading.</p>
                  ) : (
                    <ul className="mt-1 space-y-1">
                      {moment.changes.slice(0, 8).map((c) => (
                        <li key={c.side + c.id} className="flex items-baseline justify-between gap-2 text-[12px]">
                          <span className="min-w-0 truncate">
                            <span className={c.side === "mine" ? "font-semibold text-chart-1" : "font-semibold text-chart-5"}>{c.name}</span>
                            <span className="text-muted-foreground"> · {c.reason}</span>
                          </span>
                          {c.delta != null && <span className={`shrink-0 tabular-nums font-semibold ${c.delta >= 0 ? "text-success" : "text-destructive"}`}>{fmt(c.delta)}</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>

            {swings.length > 0 && (
              <div>
                <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Biggest swings</p>
                <ul className="grid grid-cols-2 gap-1.5">
                  {swings.map((m) => {
                    const top = m.changes[0];
                    const d = m.to - m.from;
                    return (
                      <li key={m.index}>
                        <button type="button" onClick={() => setScrub(m.index === points.length - 1 ? null : m.index)} className={`flex w-full flex-col rounded-lg px-2.5 py-1.5 text-left ${moment?.index === m.index ? "bg-primary/15" : "bg-surface-2"}`}>
                          <span className="flex items-baseline justify-between gap-2">
                            <span className={`font-display text-[15px] leading-none tabular-nums ${d > 0 ? "text-success" : "text-destructive"}`}>{d > 0 ? "+" : "−"}{Math.abs(d)}%</span>
                            <span className="text-[10px] text-muted-foreground">{axisLabel(m.t, 1)}</span>
                          </span>
                          <span className="mt-0.5 truncate text-[10px] text-muted-foreground">{top ? `${top.name} · ${top.reason}` : "Projections shifted"}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <p className="text-center text-[11px] text-muted-foreground">
              Opened <span className="font-semibold tabular-nums text-foreground">{first?.pct ?? 0}%</span> · high <span className="font-semibold tabular-nums text-foreground">{peak}%</span> · low <span className="font-semibold tabular-nums text-foreground">{low}%</span> · {swing === 0 ? "level" : `${swing > 0 ? "up" : "down"} ${Math.abs(swing)}%`} on the week
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
