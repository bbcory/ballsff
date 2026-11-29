/**
 * Game log and schedule for the fantasy player card (Nov 24, 2026).
 * Same look as the live-scores "Recent performances" (bar chart with the season
 * average, one bold row per game), but built on fantasy points in the league's own
 * scoring and on data that arrives with the card, so there's no second load.
 */
import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";

import { gradeLabel } from "@/lib/grade-tone";
import type { MatchupGradeDetail } from "@/lib/matchup-grade.server";
import type { SportKey } from "@/lib/sports-config";
import { MatchupGradeChip } from "./matchup-grade-chip";

export interface LogGame {
  key: string;
  /** "Week 8" or "Nov 12". */
  label: string;
  /** "vs WAS" / "@ DET" ("" when unknown). */
  opponent: string;
  result?: string | undefined;
  score?: string | undefined;
  statLine?: string | undefined;
  points: number;
  /** Live-scores game id, for the box score link. */
  gameId?: string | undefined;
}

const f1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

/** Gold = well above his average, green = above, plain = below. */
function tone(points: number, avg: number) {
  if (avg > 0 && points >= avg * 1.4 && points >= 10) return { bar: "bg-primary", chip: "border-primary/60 bg-primary/15 text-primary" };
  if (avg > 0 && points >= avg) return { bar: "bg-success", chip: "border-success/50 bg-success/15 text-success" };
  if (points > 0) return { bar: "bg-foreground/50", chip: "border-border bg-surface-2 text-foreground" };
  return { bar: "bg-muted-foreground/30", chip: "border-border bg-surface-2 text-muted-foreground" };
}

export function FantasyGameLog({ games, sport, unit = "Week" }: { games: LogGame[]; sport: SportKey; unit?: string }) {
  if (!games.length) return <p className="text-sm text-muted-foreground">No games played yet this season.</p>;
  const pts = games.map((g) => g.points);
  const avg = pts.reduce((t, n) => t + n, 0) / pts.length;
  const best = Math.max(...pts);
  const last3 = pts.slice(-3);
  const recent = last3.reduce((t, n) => t + n, 0) / last3.length;
  const newestFirst = [...games].reverse();
  return (
    <div>
      <div className="grid grid-cols-4 gap-1.5 text-center">
        {([["Avg", f1(avg)], ["Last 3", f1(recent)], ["Best", f1(best)], ["Games", String(games.length)]] as const).map(([label, value]) => (
          <div key={label} className="rounded-lg border border-border bg-surface-2/50 px-1 py-1.5">
            <p className="font-display text-lg leading-none tabular-nums">{value}</p>
            <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>
      <PointsChart games={games} avg={avg} />
      <ul className="mt-2 divide-y divide-border/60 rounded-xl border border-border bg-card">
        {newestFirst.map((g) => {
          const t = tone(g.points, avg);
          const body = (
            <>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-[12px]">
                  <span className="font-semibold">{g.label}</span>
                  {g.opponent ? <span className="text-muted-foreground">{g.opponent}</span> : null}
                  {g.result ? <span className={`font-bold ${g.result === "W" ? "text-success" : g.result === "L" ? "text-destructive" : "text-muted-foreground"}`}>{g.result}</span> : null}
                  {g.score ? <span className="tabular-nums text-muted-foreground">{g.score}</span> : null}
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{g.statLine || "No stats recorded"}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end">
                <span className={`rounded-lg border px-2 py-1 font-display text-lg leading-none tabular-nums ${t.chip}`}>{f1(g.points)}</span>
                <span className={`mt-0.5 text-[9px] font-semibold tabular-nums ${g.points >= avg ? "text-success" : "text-muted-foreground"}`}>{g.points >= avg ? "+" : ""}{f1(g.points - avg)} vs avg</span>
              </span>
            </>
          );
          return (
            <li key={g.key}>
              {g.gameId ? (
                <Link to="/live/$gameId" params={{ gameId: g.gameId }} search={{ sport, date: undefined }} className="flex items-center gap-3 px-3 py-2">{body}</Link>
              ) : (
                <div className="flex items-center gap-3 px-3 py-2">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-1.5 text-center text-[10px] text-muted-foreground">Fantasy points in this league's scoring{games.some((g) => g.gameId) ? ". Tap a game for the box score." : "."}</p>
      <span className="sr-only">{unit} by {unit.toLowerCase()} fantasy points</span>
    </div>
  );
}

/** Fantasy points per game, oldest on the left, with the season average line. */
function PointsChart({ games, avg }: { games: LogGame[]; avg: number }) {
  const max = Math.max(10, ...games.map((g) => g.points));
  const H = 84;
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = scroller.current; if (el) el.scrollLeft = el.scrollWidth; }, [games.length]);
  if (games.length < 2) return null;
  return (
    <div className="mt-2 rounded-xl border border-border bg-surface-2/40 px-2 pb-1.5 pt-2.5">
      <div ref={scroller} className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" data-no-tab-swipe>
        <div className="relative flex items-end gap-1.5 px-1" style={{ minWidth: games.length > 10 ? games.length * 34 : undefined }}>
          {avg > 0 ? (
            <div aria-hidden className="pointer-events-none absolute inset-x-0 border-t border-dashed border-primary/50" style={{ bottom: 16 + (avg / max) * H }}>
              <span className="absolute -top-3.5 right-1 rounded bg-background/80 px-1 text-[9px] font-bold text-primary">AVG</span>
            </div>
          ) : null}
          {games.map((g) => (
            <div key={g.key} className="flex min-w-0 flex-1 flex-col items-center">
              <span className="mb-0.5 text-[10px] font-semibold tabular-nums">{f1(g.points)}</span>
              <div className={`w-full max-w-[30px] rounded-t-md ${tone(g.points, avg).bar}`} style={{ height: Math.max(3, (Math.max(0, g.points) / max) * H) }} />
              <span className="mt-0.5 h-3.5 truncate text-[9px] font-semibold leading-tight text-muted-foreground">{g.label.replace(/^Week /, "W")}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export interface ScheduleGame {
  key: string;
  label: string;
  opponent: string;
  bye?: boolean | undefined;
  /** ISO start time, when known. */
  startsAt?: string | null | undefined;
  projected?: number | null | undefined;
  grade?: number | null | undefined;
  gradeDetail?: MatchupGradeDetail | null | undefined;
  current?: boolean | undefined;
  /** "feed" marks a week our model hasn't built yet (outside projection). */
  source?: "bb" | "feed" | undefined;
}

function when(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  return d.toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function FantasySchedule({ games }: { games: ScheduleGame[] }) {
  if (!games.length) return <p className="text-sm text-muted-foreground">Schedule unavailable right now.</p>;
  const graded = games.filter((g) => !g.bye && g.grade != null);
  // Lower grade = easier matchup.
  const easiest = graded.length > 1 ? graded.reduce((a, b) => (b.grade! < a.grade! ? b : a)) : null;
  const toughest = graded.length > 1 ? graded.reduce((a, b) => (b.grade! > a.grade! ? b : a)) : null;
  const projs = games.filter((g) => !g.bye && typeof g.projected === "number").map((g) => g.projected as number);
  const max = Math.max(1, ...projs);
  const avg = projs.length ? projs.reduce((t, n) => t + n, 0) / projs.length : null;
  return (
    <div>
      {easiest && toughest && easiest.key !== toughest.key ? (
        <div className="mb-2 grid grid-cols-2 gap-1.5 text-[11px]">
          <div className="rounded-lg border border-success/40 bg-success/10 px-2 py-1.5">
            <p className="text-[9px] font-bold uppercase tracking-wide text-success">Best matchup</p>
            <p className="truncate font-semibold">{easiest.label} · {easiest.opponent}</p>
          </div>
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-2 py-1.5">
            <p className="text-[9px] font-bold uppercase tracking-wide text-destructive">Toughest</p>
            <p className="truncate font-semibold">{toughest.label} · {toughest.opponent}</p>
          </div>
        </div>
      ) : null}
      <ul className="divide-y divide-border/60 rounded-xl border border-border bg-card">
        {games.map((g) => (
          <li key={g.key} className={`flex items-center gap-3 px-3 py-2 ${g.current ? "bg-primary/5" : ""}`}>
            <span className="w-11 shrink-0">
              <span className="block text-[12px] font-semibold leading-tight">{g.label.replace(/^Week /, "Wk ")}</span>
              {g.current ? <span className="text-[9px] font-bold uppercase text-primary">Next</span> : null}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{g.bye ? "Bye week" : g.opponent}</span>
              <span className="block truncate text-[11px] text-muted-foreground">
                {g.bye ? "No game" : [when(g.startsAt), g.grade != null ? `${gradeLabel(g.grade)} matchup` : ""].filter(Boolean).join(" · ") || "Time to be set"}
              </span>
              {!g.bye && typeof g.projected === "number" ? (
                <span className="mt-1 block h-1 w-full overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-primary/70" style={{ width: `${Math.max(3, (g.projected / max) * 100)}%` }} /></span>
              ) : null}
            </span>
            {g.bye ? null : (
              <span className="flex shrink-0 items-center gap-2">
                {typeof g.projected === "number" ? (
                  <span className="text-right">
                    <span className="block font-display text-lg leading-none tabular-nums">{f1(g.projected)}</span>
                    <span className="text-[9px] font-bold uppercase text-muted-foreground">{g.source === "feed" ? "Est." : "Proj"}</span>
                  </span>
                ) : null}
                {g.gradeDetail ? <MatchupGradeChip detail={g.gradeDetail} /> : null}
              </span>
            )}
          </li>
        ))}
      </ul>
      {avg != null && projs.length > 1 ? <p className="mt-1.5 text-center text-[10px] text-muted-foreground">Averages {f1(avg)} projected over these {projs.length} games. BB projections, rebuilt every night after midnight from each player's role, targets, volume and matchup.{games.some((g) => g.source === "feed") ? " Est. = not built yet, an outside projection with your scoring." : ""} Tap a grade for rank and trend.</p> : null}
    </div>
  );
}
