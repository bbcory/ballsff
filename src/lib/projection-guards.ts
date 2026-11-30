/**
 * Safeguards around the no-Sleeper model (pure, tested). Each one catches a different way a
 * projection goes wrong without anyone noticing, and every time one fires it is recorded for the
 * admin watch list (Nov 30, 2026, Cory: "make sure to have safeguards to prevent bad issues").
 *
 *  - ceiling: nobody is projected far above what he has shown, unless his role really grew;
 *  - jump: a number that moves a lot while nothing it rests on changed is damped and flagged;
 *  - data gate: a rebuild on missing stats is refused, the previous numbers stand;
 *  - market tripwire: a large disagreement with the outside number is flagged, never copied.
 */

export type GuardKind = "ceiling" | "jump" | "market" | "gate";
export interface GuardFlag { id: string; kind: GuardKind; detail: string; ours?: number; other?: number }

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Highest weekly projection any player at the position can get. */
export const POSITION_MAX: Record<string, number> = { QB: 30, RB: 28, WR: 27, TE: 22, K: 14, DEF: 16 };

/**
 * The most a player may be projected: a margin over the better of his season average and his
 * last four games. When his share of the work was scaled up a lot (teammates out) or he is a
 * newly promoted starter, the margin is wider, because a bigger role is a real reason.
 */
export function ceilingFor(position: string, gamePoints: number[], opts: { roleUp?: boolean } = {}): number {
  const max = POSITION_MAX[position] ?? 25;
  const games = gamePoints.filter((x) => Number.isFinite(x));
  if (games.length < 3) return max; // not enough history to judge him against himself
  const avg = games.reduce((a, b) => a + b, 0) / games.length;
  const last = games.slice(-4);
  const recent = last.reduce((a, b) => a + b, 0) / last.length;
  const level = Math.max(avg, recent);
  const own = level * (opts.roleUp ? 1.6 : 1.3) + (opts.roleUp ? 4 : 2.5);
  return Math.min(max, Math.max(own, 4));
}

export function applyCeiling(row: { id: string; position: string; points: number }, gamePoints: number[], roleUp: boolean): { points: number; flag: GuardFlag | null } {
  const cap = ceilingFor(row.position, gamePoints, { roleUp });
  if (row.points <= cap) return { points: row.points, flag: null };
  return { points: r1(cap), flag: { id: row.id, kind: "ceiling", detail: `Capped at ${r1(cap)} (the model said ${r1(row.points)}; well above what he has done)`, ours: r1(row.points), other: r1(cap) } };
}

/** A move this big, with nothing behind it, is treated as a fault. */
export const JUMP = { minPoints: 4, minShare: 0.4 };

/**
 * Compare a fresh number with the last one saved for the same player and week. `sig` says what the
 * number rests on (his games, availability, who else is available, who starts at QB). Same
 * signature and a big move = something upstream is off (a bad line, a feed hiccup): meet halfway
 * and flag it. A changed signature is a reason, so the new number stands.
 */
export function jumpCheck(id: string, prev: { points: number; sig: string } | undefined, next: { points: number; sig: string }): { points: number; flag: GuardFlag | null } {
  if (!prev || prev.sig !== next.sig) return { points: next.points, flag: null };
  const move = next.points - prev.points;
  const base = Math.max(prev.points, next.points);
  if (Math.abs(move) < JUMP.minPoints || base <= 0 || Math.abs(move) / base < JUMP.minShare) return { points: next.points, flag: null };
  const held = r1(prev.points + move / 2);
  return { points: held, flag: { id, kind: "jump", detail: `Moved ${r1(prev.points)} → ${r1(next.points)} with nothing new behind it; held at ${held}`, ours: r1(next.points), other: r1(prev.points) } };
}

/**
 * Is the data good enough to rebuild on? `finalTeams` = teams whose game last week is over;
 * `teamsWithStats` = teams with at least one player line from last week. A rebuild that would
 * read "nobody on these teams played" is refused.
 */
export function dataGate(input: { finalTeams: string[]; teamsWithStats: Set<string>; players: number; previousPlayers: number | null }): { ok: boolean; reason: string | null } {
  const missing = input.finalTeams.filter((t) => !input.teamsWithStats.has(t));
  if (input.finalTeams.length >= 4 && missing.length / input.finalTeams.length > 0.2) {
    return { ok: false, reason: `Last week's stats are missing for ${missing.length} of ${input.finalTeams.length} teams that played (${missing.slice(0, 6).join(", ")}${missing.length > 6 ? "…" : ""})` };
  }
  if (input.previousPlayers != null && input.previousPlayers >= 100 && input.players < input.previousPlayers * 0.6) {
    return { ok: false, reason: `Only ${input.players} players came back, down from ${input.previousPlayers}` };
  }
  if (input.players < 50) return { ok: false, reason: `Only ${input.players} players came back` };
  return { ok: true, reason: null };
}

/** A disagreement with the outside number worth a look: both see a real role, and they are far apart. */
export function marketGap(ours: number, market: number | null | undefined): boolean {
  if (market == null || !Number.isFinite(market)) return false;
  const hi = Math.max(ours, market), lo = Math.min(ours, market);
  if (hi < 8) return false;
  return hi - lo >= 6 && (hi - lo) / hi >= 0.45;
}

/** Keep the watch list readable: worst first within each kind, a fixed number in total. */
export function trimFlags(flags: GuardFlag[], max = 60): GuardFlag[] {
  const order: GuardKind[] = ["gate", "jump", "ceiling", "market"];
  const gap = (f: GuardFlag) => Math.abs((f.ours ?? 0) - (f.other ?? 0));
  return [...flags].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || gap(b) - gap(a)).slice(0, max);
}
