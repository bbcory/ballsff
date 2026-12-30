/**
 * Pure waiver timing and ordering rules (all clock math in New York time).
 * Shared by the waiver engine and its tests.
 */
const TZ = "America/New_York";

/** Minutes New York is offset from UTC at a given instant (e.g. -240 in EDT). */
function nyOffsetMinutes(at: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return Math.round((asUtc - Math.floor(at.getTime() / 60000) * 60000) / 60000);
}

/** New York calendar date + weekday for an instant. */
export function nyParts(at: Date) {
  const shifted = new Date(at.getTime() + nyOffsetMinutes(at) * 60000);
  return { y: shifted.getUTCFullYear(), m: shifted.getUTCMonth(), d: shifted.getUTCDate(), dow: shifted.getUTCDay() };
}

/** The UTC instant for a New York wall-clock time. */
export function nyInstant(y: number, m: number, d: number, hh: number, mm: number) {
  const guess = new Date(Date.UTC(y, m, d, hh, mm));
  return new Date(guess.getTime() - nyOffsetMinutes(guess) * 60000);
}

function parseTime(time: string | null | undefined) {
  const [h, m] = String(time ?? "06:00").split(":").map(Number);
  return { h: Number.isFinite(h) ? h! : 6, m: Number.isFinite(m) ? m! : 0 };
}

/** First daily process time (NY) at or after `from`. */
export function nextProcessAt(from: Date, processTime: string) {
  const { h, m } = parseTime(processTime);
  const p = nyParts(from);
  for (let i = 0; i < 3; i++) {
    const at = nyInstant(p.y, p.m, p.d + i, h, m);
    if (at.getTime() >= from.getTime()) return at;
  }
  return nyInstant(p.y, p.m, p.d + 1, h, m);
}

/** When a player dropped now clears: waiver days (0–3) later, at the next daily run. */
export function dropClearAt(now: Date, days: number, processTime: string) {
  const d = Math.min(3, Math.max(0, Math.round(days)));
  if (d === 0) return now;
  return nextProcessAt(new Date(now.getTime() + d * 86_400_000), processTime);
}

/**
 * Players whose game kicked off stay on waivers until the league's clear day, 6:00 AM
 * New York: Wednesday by default (a full day after Monday night, like Sleeper/ESPN),
 * or Tuesday when the commissioner picks it.
 */
export function gameLockClearAt(now: Date, day: "tue" | "wed" = "wed") {
  const dow = day === "tue" ? 2 : 3;
  const p = nyParts(now);
  const ahead = (dow - p.dow + 7) % 7;
  const at = nyInstant(p.y, p.m, p.d + ahead, 6, 0);
  return at.getTime() > now.getTime() ? at : nyInstant(p.y, p.m, p.d + ahead + 7, 6, 0);
}

/** True when today's daily run time has passed and the league hasn't run since. */
export function isProcessDue(now: Date, processTime: string, lastProcessedIso: string | null) {
  const { h, m } = parseTime(processTime);
  const p = nyParts(now);
  const todayRun = nyInstant(p.y, p.m, p.d, h, m);
  if (now.getTime() < todayRun.getTime()) return false;
  return !lastProcessedIso || new Date(lastProcessedIso).getTime() < todayRun.getTime();
}

export interface ClaimLike { team_id: string; bid: number | string | null; created_at?: string }

/** Winner first: FAAB by highest bid, ties (and rolling leagues) by waiver priority (1 = best). */
export function orderClaims<T extends ClaimLike>(claims: T[], type: "rolling" | "faab" | "none", priority: Map<string, number>) {
  return [...claims].sort((a, b) => {
    if (type === "faab" && Number(b.bid ?? 0) !== Number(a.bid ?? 0)) return Number(b.bid ?? 0) - Number(a.bid ?? 0);
    const pa = priority.get(a.team_id) ?? 99;
    const pb = priority.get(b.team_id) ?? 99;
    if (pa !== pb) return pa - pb;
    return String(a.created_at ?? "").localeCompare(String(b.created_at ?? ""));
  });
}

/** Rolling order after `winner` claims: winner to the back, everyone behind moves up one. */
export function rotatePriority(priority: Map<string, number>, winner: string) {
  const n = priority.size;
  const old = priority.get(winner) ?? n;
  const next = new Map<string, number>();
  for (const [id, p] of priority) next.set(id, id === winner ? n : p > old ? p - 1 : p);
  return next;
}

/** A FAAB bid is valid when it is a whole number from $0 up to the remaining budget. */
export function validBid(bid: number, budget: number) {
  return Number.isInteger(bid) && bid >= 0 && bid <= budget;
}

export interface RankedClaim extends ClaimLike {
  id: string;
  player_key: string;
  /** The team's own order for its claims (1 = wanted most). Null means "in the order placed". */
  rank?: number | null;
}

/** A team's claims in the order it wants them: its ranking first, then oldest first. */
export function byTeamRank<T extends RankedClaim>(a: T, b: T) {
  const ra = a.rank ?? Number.MAX_SAFE_INTEGER;
  const rb = b.rank ?? Number.MAX_SAFE_INTEGER;
  if (ra !== rb) return ra - rb;
  return String(a.created_at ?? "").localeCompare(String(b.created_at ?? ""));
}

/**
 * One processing round: each team's highest-ranked open claim, grouped by
 * player. Teams claiming the same player in a round are then decided by
 * `orderClaims` (bid, then waiver priority). Working in rounds means a team
 * never spends its budget or its drop on a lower choice before its top
 * choice has been decided.
 */
export function waiverRound<T extends RankedClaim>(open: T[]): Map<string, T[]> {
  const top = new Map<string, T>();
  for (const c of [...open].sort(byTeamRank)) if (!top.has(c.team_id)) top.set(c.team_id, c);
  const byPlayer = new Map<string, T[]>();
  for (const c of top.values()) byPlayer.set(c.player_key, [...(byPlayer.get(c.player_key) ?? []), c]);
  return byPlayer;
}

/**
 * When the next fantasy week starts: Tuesday 12:00 AM ET. (The app holds the old week a little
 * longer if Monday night isn't final; the 15-minute trade job checks again until it is.)
 */
export function nextFantasyWeekStart(now: Date): Date {
  const p = nyParts(now);
  const ahead = (2 - p.dow + 7) % 7;
  const at = nyInstant(p.y, p.m, p.d + ahead, 0, 0);
  return at.getTime() > now.getTime() ? at : nyInstant(p.y, p.m, p.d + ahead + 7, 0, 0);
}

/** Is this waiver time still ahead? A time that has passed, or one that can't be read, is no waiver. */
export function stillOnWaivers(until: string | null | undefined, now: number): boolean {
  if (!until) return false;
  const t = Date.parse(until);
  return Number.isFinite(t) && t > now;
}

/** The soonest waiver time still ahead in a list (ms), or null. Screens re-check their list when it passes. */
export function nextWaiverClear(untils: (string | null | undefined)[], now: number): number | null {
  let best: number | null = null;
  for (const u of untils) {
    if (!stillOnWaivers(u, now)) continue;
    const t = Date.parse(u!);
    if (best === null || t < best) best = t;
  }
  return best;
}
