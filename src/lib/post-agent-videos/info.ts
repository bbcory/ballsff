/**
 * Shared rules for the informative TikToks (Dec 18, 2026; Cory: "make sure these are smart and have context, I don't
 * want any of those stupid little mistakes"): Game Day Breakdown, Intel Report, Start/Sit in 30 Seconds, Waiver
 * Wire Rundown. Pure. Every call one of these videos makes has to clear the checks here first:
 *  - the player is actually playing this week (no injury tag, a real projection, not "not expected to play" or on bye),
 *  - his game hasn't started by the time the post goes out,
 *  - every reason printed is a real number from the data, with the comparison that makes it mean something.
 */
import type { LabPlayer } from "@/lib/lab";
import type { LabIntel } from "@/lib/lab-boards";
import { cleanTag, recentPpg, STARTER_PPG } from "../post-agent-sense";
import { round1 } from "./shared";

/** Lines in a projection's reasons that mean he won't suit up. Some never get an injury tag (Dec 18: Gibbs, Nacua). */
const NOT_PLAYING = /not expected to play|on bye|ruled out|inactive|suspended/i;
/** Reasons that mean his role this week is a backup's, whatever his season says. */
const BACKUP = /backup role|projected as a backup/i;

/** Playing this week: clean tag, a real projection, nothing in his reasons saying otherwise, and (given a post time) his game not started. */
export function playingThisWeek(p: LabPlayer, postAt?: string | null): boolean {
  if (!cleanTag(p.injury)) return false;
  if (!(p.week > 0)) return false;
  if ((p.why ?? []).some((w) => NOT_PLAYING.test(w))) return false;
  if (postAt && p.kickoff && Date.parse(p.kickoff) <= Date.parse(postAt)) return false;
  return true;
}

export const backupRole = (p: LabPlayer) => (p.why ?? []).some((w) => BACKUP.test(w));

/** Why a player is missing, in words people use: his injury tag, else what his projection says. */
export function missingWhy(p: LabPlayer): string | null {
  const tag = (p.injury ?? "").trim();
  if (/^ir$|injured reserve/i.test(tag)) return "on IR";
  if (/^out$|^o$/i.test(tag)) return "out";
  if (/doubtful|^d$/i.test(tag)) return "doubtful";
  if (/suspend/i.test(tag)) return "suspended";
  const why = (p.why ?? []).find((w) => NOT_PLAYING.test(w));
  if (why && /bye/i.test(why)) return null;
  if (why || !(p.week > 0) && p.games > 0 && tag === "") return "not expected to play";
  return null;
}

const TEAM_ALIAS: Record<string, string> = { LAR: "LA", WSH: "WAS", JAC: "JAX" };
export const teamKey = (t: string | null | undefined) => { const u = (t ?? "").toUpperCase(); return TEAM_ALIAS[u] ?? u; };

export interface DefRank { rank: number; ppg: number; teams: number }

/**
 * How easy each defense is for each position: PPR points allowed per game this season, ranked 1 (gives up the
 * most) to N. Only defenses with 4+ games count.
 */
export function defenseRanks(intel: LabIntel): Map<string, DefRank> {
  const out = new Map<string, DefRank>();
  for (const pos of ["QB", "RB", "WR", "TE"]) {
    const rows = (intel.allowed ?? []).filter((a) => a.pos === pos && a.games >= 4 && typeof a.season === "number")
      .sort((a, b) => (b.season as number) - (a.season as number));
    rows.forEach((a, i) => out.set(`${teamKey(a.team)}|${pos}`, { rank: i + 1, ppg: round1(a.season as number), teams: rows.length }));
  }
  return out;
}

/** "3rd-most" / "5th-fewest", from a 1 = most allowed rank. */
export function rankWords(r: DefRank): { text: string; easy: boolean; n: number } | null {
  const fewest = r.teams + 1 - r.rank;
  if (r.rank <= 8) return { text: `${ordinalWord(r.rank)}-most`, easy: true, n: r.rank };
  if (fewest <= 8) return { text: `${ordinalWord(fewest)}-fewest`, easy: false, n: fewest };
  return null;
}

const ordinalWord = (n: number) => (n === 1 ? "" : `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`);

/** "the most" for rank 1, else "the 3rd-most". */
export const theRank = (w: { text: string }) => `the ${w.text.replace(/^-/, "")}`;

/** A share (0-1 or 0-100) as a whole percent. */
const pct = (x: number) => Math.round(x <= 1 ? x * 100 : x);

/** Target or carry share over his last `n` games vs the games before (up to 6). Percent, null without a sample. */
export function shareTrend(intel: LabIntel, id: string, key: "tgtShare" | "carShare", n = 2): { recent: number; before: number } | null {
  const w = (intel.usage?.[id] ?? []).filter((x) => typeof x[key] === "number").sort((a, b) => a.w - b.w);
  if (w.length < n + 3) return null;
  const r = w.slice(-n), b = w.slice(-n - 6, -n);
  const avg = (xs: typeof w) => xs.reduce((s, x) => s + (x[key] as number), 0) / xs.length;
  return { recent: pct(avg(r)), before: pct(avg(b)) };
}

/** Snap share over his last `n` games vs the games before (up to 6). */
export function snapTrend(intel: LabIntel, id: string, n = 2): { recent: number; before: number } | null {
  const snap = intel.extra?.[id]?.snap ?? {};
  const w = Object.entries(snap).map(([k, v]) => [Number(k), v] as const).filter(([, v]) => typeof v === "number").sort((a, b) => a[0] - b[0]);
  if (w.length < n + 3) return null;
  const r = w.slice(-n), b = w.slice(-n - 6, -n);
  const avg = (xs: typeof w) => xs.reduce((s, x) => s + x[1], 0) / xs.length;
  return { recent: Math.round(avg(r)), before: Math.round(avg(b)) };
}

/** Red-zone touches (carries + targets inside the 20) over his last `n` games with a record. */
export function redZone(intel: LabIntel, id: string, n = 3): number | null {
  const rz = intel.extra?.[id]?.rz ?? {};
  const w = Object.entries(rz).map(([k, v]) => [Number(k), v] as const).sort((a, b) => a[0] - b[0]).slice(-n);
  return w.length === n ? w.reduce((s, x) => s + x[1], 0) : null;
}

export const floorOf = (p: LabPlayer) => STARTER_PPG[p.pos] ?? 11;
export const l3Of = (intel: LabIntel, p: LabPlayer) => { const v = recentPpg(intel, p.id); return v == null ? null : round1(v); };
export const rosteredOf = (intel: LabIntel, p: LabPlayer) => { const v = intel.rostered?.[p.id]; return typeof v === "number" ? Math.round(v) : null; };
export const startedOf = (intel: LabIntel, p: LabPlayer) => { const v = intel.started?.[p.id]; return typeof v === "number" ? Math.round(v) : null; };

/** Eastern clock and weekday for a kickoff ("8:20 PM ET", "SAT"). */
export function etClock(iso: string) {
  const d = new Date(iso);
  const t = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit", hour12: true }).format(d);
  const day = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short" }).format(d).toUpperCase();
  return { time: `${t} ET`, day };
}

/** A kickoff with a real time. The schedule feed parks unscheduled games at midnight Eastern. */
export function knownKickoff(iso: string | null | undefined): boolean {
  if (!iso) return false;
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date(iso));
  const h = Number(parts.find((p) => p.type === "hour")?.value) % 24, m = Number(parts.find((p) => p.type === "minute")?.value);
  return !(h === 0 && m === 0);
}

/** "Lamar Jackson" -> "L. Jackson" when space is short. */
export const shortName = (name: string) => {
  const parts = name.replace(/\s+(Jr\.?|Sr\.?|II|III|IV|V)$/i, "").trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]![0]}. ${parts.slice(1).join(" ")}` : name;
};

/**
 * Every-week starters by what they've done this season (top PPG at the position, 4+ games), on top of this
 * week's rank (post-agent-sense isElite). A 19.6 PPG receiver with a quiet projection is still never a "sit".
 */
export function seasonStuds(players: LabPlayer[]): Set<string> {
  const out = new Set<string>();
  for (const [pos, n] of Object.entries(STUD_RANK)) {
    players.filter((p) => p.pos === pos && p.games >= 4).sort((a, b) => b.ppg - a.ppg).slice(0, n).forEach((p) => out.add(p.id));
  }
  return out;
}
const STUD_RANK: Record<string, number> = { QB: 8, RB: 12, WR: 15, TE: 6 };
