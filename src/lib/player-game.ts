/**
 * A player's game this week, in the few words a list row has room for (pure, tested).
 * Used by the Players list so the matchup reads at a glance and a finished game looks finished.
 */
export interface RowGame {
  opp: string;
  home: boolean;
  status: "pre" | "in" | "post";
  kickoff: string | null;
  period: number | null;
  clock: string | null;
  teamScore: number;
  oppScore: number;
}

export interface GameTag {
  state: "bye" | "pre" | "live" | "final";
  /** "vs SF" / "@ SF" / "Bye". */
  matchup: string;
  /** Pre: "Sun 1:00 PM". Live: "Q3 4:12 · 14-10". Final: "W 27-20". */
  detail: string;
}

function periodLabel(period: number | null, clock: string | null): string {
  if (!period) return "Live";
  if (period === 2 && (clock === "0:00" || clock === "0.0")) return "Half";
  const q = period > 4 ? (period === 5 ? "OT" : `${period - 4}OT`) : `Q${period}`;
  return clock && clock !== "0:00" ? `${q} ${clock}` : q;
}

export function gameTag(g: RowGame | null | undefined, opts: { timeZone?: string } = {}): GameTag {
  if (!g || !g.opp) return { state: "bye", matchup: "Bye", detail: "" };
  const matchup = `${g.home ? "vs" : "@"} ${g.opp}`;
  if (g.status === "post") {
    const r = g.teamScore > g.oppScore ? "W" : g.teamScore < g.oppScore ? "L" : "T";
    return { state: "final", matchup, detail: `${r} ${g.teamScore}-${g.oppScore}` };
  }
  if (g.status === "in") return { state: "live", matchup, detail: `${periodLabel(g.period, g.clock)} · ${g.teamScore}-${g.oppScore}` };
  const t = g.kickoff ? new Date(g.kickoff) : null;
  if (!t || Number.isNaN(t.getTime())) return { state: "pre", matchup, detail: "" };
  const detail = new Intl.DateTimeFormat("en-US", { weekday: "short", hour: "numeric", minute: "2-digit", ...(opts.timeZone ? { timeZone: opts.timeZone } : {}) })
    .format(t).replace(",", "");
  return { state: "pre", matchup, detail };
}

/** Players whose game hasn't started first, then everyone whose game started or finished. Order inside each group is kept. */
export function splitByPlayed<T extends { played: boolean }>(list: T[]): { upcoming: T[]; played: T[] } {
  const upcoming: T[] = [], played: T[] = [];
  for (const p of list) (p.played ? played : upcoming).push(p);
  return { upcoming, played };
}
