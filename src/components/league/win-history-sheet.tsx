import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from "recharts";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { winHistoryQuery } from "@/lib/engine-queries";
import { LoadingLine } from "@/components/loading";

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

/**
 * One line for the whole matchup: the middle is a coin flip, above the middle
 * the top team is winning the projection, below it the bottom team is.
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
  const points = (history.data ?? []).map((p) => {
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
  });

  const first = points[0];
  const last = points[points.length - 1];
  const [scrub, setScrub] = useState<number | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);

  // Always land on the latest reading when the timeline opens.
  useEffect(() => {
    if (open) setScrub(null);
  }, [open, history.dataUpdatedAt]);

  const activeIndex = scrub == null ? points.length - 1 : Math.min(points.length - 1, Math.max(0, scrub));
  const active = points[activeIndex];

  const prev = activeIndex > 0 ? points[activeIndex - 1] : undefined;
  const changes = active && prev ? [
    ...diffLineups(prev.mineLineup, active.mineLineup, mineLabel, "mine"),
    ...diffLineups(prev.themLineup, active.themLineup, themLabel, "them"),
  ] : [];
  const sideMove = active && prev ? { mine: active.mine - prev.mine, them: active.them - prev.them } : null;

  const swing = first && last ? last.pct - first.pct : 0;
  const peak = points.reduce((hi, p) => Math.max(hi, p.pct), 0);
  const low = points.reduce((lo, p) => Math.min(lo, p.pct), 100);

  const from = first?.t ?? 0;
  const to = last?.t ?? 0;
  const spanHours = (to - from) / 3_600_000;
  const marks = points.length > 1 ? kickoffMarks(from, to) : [];
  const domain: [number, number] = [from, to];

  const pickFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el || points.length < 2) return;
    const box = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
    setScrub(Math.round(ratio * (points.length - 1)));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-[min(92vw,26rem)] p-4"
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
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
            {/* Reading for wherever the slider sits */}
            <div className="rounded-xl bg-surface-2 px-3 py-2">
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{active ? fullLabel(active.t) : ""}</p>
              <div className="mt-1 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-display text-lg leading-none tabular-nums text-chart-1">{active?.pct ?? 0}%</p>
                  <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{mineLabel} · proj {active?.mine ?? 0}</p>
                </div>
                <div className="min-w-0 text-right">
                  <p className="font-display text-lg leading-none tabular-nums text-chart-5">{100 - (active?.pct ?? 0)}%</p>
                  <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{themLabel} · proj {active?.them ?? 0}</p>
                </div>
              </div>
            </div>

            <div>
              <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-widest text-chart-1">{mineLabel} ahead</p>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={points} margin={{ top: 10, right: 8, bottom: 0, left: 8 }}>
                    <defs>
                      {/* One line, coloured blue above the coin flip and red below it. */}
                      <linearGradient id="winSplitFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.5} />
                        <stop offset="50%" stopColor="var(--chart-1)" stopOpacity={0.05} />
                        <stop offset="50%" stopColor="var(--chart-5)" stopOpacity={0.05} />
                        <stop offset="100%" stopColor="var(--chart-5)" stopOpacity={0.5} />
                      </linearGradient>
                      <linearGradient id="winSplitStroke" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--chart-1)" />
                        <stop offset="49.9%" stopColor="var(--chart-1)" />
                        <stop offset="50.1%" stopColor="var(--chart-5)" />
                        <stop offset="100%" stopColor="var(--chart-5)" />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis
                      dataKey="t"
                      type="number"
                      scale="time"
                      domain={domain}
                      tickFormatter={(v) => axisLabel(Number(v), spanHours)}
                      tick={{ fontSize: 9 }}
                      stroke="var(--muted-foreground)"
                      minTickGap={28}
                    />
                    <YAxis
                      domain={[-50, 50]}
                      ticks={[-50, -25, 0, 25, 50]}
                      width={44}
                      tick={{ fontSize: 9 }}
                      stroke="var(--muted-foreground)"
                      tickFormatter={(value) => (value === 0 ? "50/50" : `${Math.abs(Number(value)) + 50}%`)}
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
                    {active && (
                      <ReferenceLine x={active.t} stroke="var(--primary)" strokeOpacity={0.8} strokeWidth={1} />
                    )}
                    <Area
                      type="monotone"
                      dataKey="edge"
                      baseValue={0}
                      stroke="url(#winSplitStroke)"
                      strokeWidth={2.5}
                      fill="url(#winSplitFill)"
                      dot={false}
                      isAnimationActive={false}
                      activeDot={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-1 text-center text-[10px] font-bold uppercase tracking-widest text-chart-5">{themLabel} ahead</p>
            </div>

            {/* Scrubber: drag through the week */}
            <div
              ref={trackRef}
              className="touch-none py-2"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                pickFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (e.buttons > 0) pickFromClientX(e.clientX);
              }}
            >
              <input
                type="range"
                min={0}
                max={Math.max(0, points.length - 1)}
                value={activeIndex}
                onChange={(e) => setScrub(Number(e.target.value))}
                aria-label="Scrub through the week"
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-surface-2 accent-primary"
              />
              <div className="mt-1 flex justify-between text-[9px] uppercase tracking-widest text-muted-foreground">
                <span>{first ? axisLabel(first.t, 999) : ""}</span>
                <button type="button" className="text-primary" onClick={() => setScrub(null)}>
                  Now
                </button>
                <span>{last ? axisLabel(last.t, 999) : ""}</span>
              </div>
            </div>

            {prev && active && (
              <div className="rounded-xl bg-surface-2 px-3 py-2">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  What changed since {axisLabel(prev.t, 0)}
                </p>
                {active.mineLineup == null || prev.mineLineup == null ? (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {sideMove && (Math.abs(sideMove.mine) >= 0.1 || Math.abs(sideMove.them) >= 0.1)
                      ? `${mineLabel} ${fmt(sideMove.mine)} · ${themLabel} ${fmt(sideMove.them)}. Player detail is saved from now on, so newer readings will show who moved.`
                      : "No change in either projection."}
                  </p>
                ) : changes.length === 0 ? (
                  <p className="mt-1 text-[11px] text-muted-foreground">No player projections moved.</p>
                ) : (
                  <ul className="mt-1 space-y-1">
                    {changes.slice(0, 8).map((c) => (
                      <li key={c.side + c.id} className="flex items-baseline justify-between gap-2 text-[11px]">
                        <span className="min-w-0 truncate">
                          <span className={c.side === "mine" ? "font-semibold text-chart-1" : "font-semibold text-chart-5"}>{c.name}</span>
                          <span className="text-muted-foreground"> · {c.reason}</span>
                        </span>
                        {c.delta != null && (
                          <span className={`shrink-0 tabular-nums font-semibold ${c.delta >= 0 ? "text-success" : "text-destructive"}`}>
                            {fmt(c.delta)}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="grid grid-cols-4 gap-2 text-center">
              {[
                { k: "Open", v: `${first?.pct ?? 0}%` },
                { k: "Now", v: `${last?.pct ?? 0}%` },
                { k: "High", v: `${peak}%` },
                { k: "Low", v: `${low}%` },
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
