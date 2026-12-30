/**
 * Player context shared by every Lab board (and safe for the admin HQ):
 * availability, real depth-chart role from usage, "starter returning" and
 * positional need. Pure and client-safe — no data loading here.
 */
import type { LabPlayer, LabScoring } from "./lab";

export type Availability = "healthy" | "questionable" | "out" | "long";

/** Long = IR/PUP/NFI/suspended/not active: weeks away, not days. */
export function availability(injury: string | null | undefined): Availability {
  const s = (injury ?? "").toLowerCase().trim();
  if (!s) return "healthy";
  if (s === "ir" || s.includes("injured reserve") || s === "pup" || s === "nfi" || s === "dnr" || s === "na" || s.includes("suspend") || s.includes("season")) return "long";
  if (s === "out" || s === "doubtful" || s === "d" || s === "o") return "out";
  if (s.startsWith("q") || s === "probable" || s === "p") return "questionable";
  return "healthy";
}

export const isLongTerm = (p: { injury: string }) => availability(p.injury) === "long";

/** Usage facts the role logic needs (subset of the Lab usage feed). */
export interface RoleUsageWeek { w: number; tgtShare: number | null; carShare: number | null; car: number; tgt: number | null; ppr: number }

export type DepthRole = "lead" | "backup" | "depth";

export interface RoleInfo {
  role: DepthRole;
  /** Order on the team's depth chart at this position (1 = lead). */
  order: number;
  /** The team's lead at this position (may be the player himself). */
  lead: LabPlayer | null;
  /** The player is only starting because the healthy lead is out short-term. */
  fillIn: boolean;
  /** The lead is on IR/long-term, so this player moved up. */
  leadOnIr: boolean;
  /** Opportunity share in games he played, 0–100 (carries for RB, targets otherwise). */
  share: number | null;
  /** Short reason shown in the UI. */
  note: string | null;
}

const SHARE_POS = ["RB", "WR", "TE"];

function roleScore(p: LabPlayer, u: RoleUsageWeek[] | undefined) {
  const played = (u ?? []).filter((x) => x.car + (x.tgt ?? 0) > 0);
  const recent = [...played].sort((a, b) => b.w - a.w);
  // Recent games count more: weights 1, .85, .7 …
  let ws = 0, sh = 0;
  recent.forEach((x, i) => {
    const w = Math.max(0.3, 1 - i * 0.15);
    const v = p.pos === "RB" ? Math.max(x.carShare ?? 0, (x.tgtShare ?? 0) * 0.6) : x.tgtShare ?? 0;
    ws += w; sh += v * w;
  });
  const share = ws > 0 ? sh / ws : null;
  // Role = how much of the job he holds when he plays, plus production.
  const score = (share ?? 0) * 60 + p.ppg * 0.6 + p.perWeek * 0.4;
  return { score, share: share === null ? null : Math.round(share * 1000) / 10 };
}

/**
 * Depth chart by team and position from real usage. Long-term injured players
 * are dropped from the chart (the next man becomes the lead); a lead who is out
 * short-term keeps his job and his backup is flagged as a fill-in.
 */
export function depthChart(players: LabPlayer[], usage: Record<string, RoleUsageWeek[]> | null | undefined): Map<string, RoleInfo> {
  // (The chart is shared between callers: read it, never change it.)
  // The same list and the same usage give the same chart, and screens ask for it over and over (the pickup grade asked
  // once per player on the list: a quarter of a second on a fast computer, over a second on a phone). Kept per list.
  const byUsage = charts.get(players) ?? charts.set(players, new WeakMap()).get(players)!;
  const hit = byUsage.get(usage ?? NO_USAGE);
  if (hit) return hit;
  const made = buildDepthChart(players, usage);
  byUsage.set(usage ?? NO_USAGE, made);
  return made;
}
const NO_USAGE = {};
const charts = new WeakMap<LabPlayer[], WeakMap<object, Map<string, RoleInfo>>>();

function buildDepthChart(players: LabPlayer[], usage: Record<string, RoleUsageWeek[]> | null | undefined) {
  const out = new Map<string, RoleInfo>();
  const groups = new Map<string, LabPlayer[]>();
  for (const p of players) if (p.team && ["QB", ...SHARE_POS].includes(p.pos)) (groups.get(`${p.team}|${p.pos}`) ?? groups.set(`${p.team}|${p.pos}`, []).get(`${p.team}|${p.pos}`)!).push(p);
  for (const [, list] of groups) {
    const scored = list.map((p) => ({ p, ...roleScore(p, usage?.[p.id]) }));
    const onIr = scored.filter((x) => isLongTerm(x.p)).sort((a, b) => b.score - a.score);
    const active = scored.filter((x) => !isLongTerm(x.p)).sort((a, b) => b.score - a.score);
    const lead = active[0]?.p ?? null;
    const leadOut = lead ? availability(lead.injury) === "out" : false;
    const irLead = onIr[0] && (!active[0] || onIr[0].score > active[0].score) ? onIr[0].p : null;
    // WRs: three real starters; others one.
    const leads = list[0]?.pos === "WR" ? 3 : list[0]?.pos === "TE" || list[0]?.pos === "QB" ? 1 : 1;
    active.forEach((x, i) => {
      const role: DepthRole = i < leads ? "lead" : i < leads + 1 ? "backup" : "depth";
      const fillIn = leadOut && i === 1 && x.p.pos !== "WR";
      const note = fillIn
        ? `Filling in while ${lead!.name} is out — role shrinks when he returns`
        : i === 0 && irLead
          ? `Lead role with ${irLead.name} on IR`
          : null;
      out.set(x.p.id, { role, order: i + 1, lead, fillIn, leadOnIr: i === 0 && Boolean(irLead), share: x.share, note });
    });
    for (const x of onIr) out.set(x.p.id, { role: "depth", order: 99, lead, fillIn: false, leadOnIr: false, share: x.share, note: "On IR — not available for weeks" });
  }
  return out;
}

/** Starting spots at a position for one team. */
export function startersAt(pos: string, s: Pick<LabScoring, "superflex">) {
  if (pos === "QB") return s.superflex ? 2 : 1;
  if (pos === "RB") return 2.5;
  if (pos === "WR") return 3;
  return 1;
}

/**
 * Is this player worth a roster spot at all in this format? A backup QB in a
 * one-QB league isn't, unless he's a startable QB himself.
 */
export function worthRostering(p: LabPlayer, posRank: number, s: Pick<LabScoring, "superflex" | "teams">) {
  if (isLongTerm(p)) return false;
  if (p.pos === "K" || p.pos === "DEF") return false;
  if (p.pos === "QB") return posRank <= Math.round(s.teams * (s.superflex ? 2.2 : 1.25));
  if (p.pos === "TE") return posRank <= Math.round(s.teams * 1.5);
  return posRank <= Math.round(s.teams * startersAt(p.pos, s) * 2.2);
}

/** Position ranks by per-week rate. */
export function positionRanks(players: LabPlayer[]) {
  const m = new Map<string, number>();
  const byPos = new Map<string, LabPlayer[]>();
  for (const p of players) (byPos.get(p.pos) ?? byPos.set(p.pos, []).get(p.pos)!).push(p);
  for (const list of byPos.values()) [...list].sort((a, b) => b.perWeek - a.perWeek).forEach((p, i) => m.set(p.id, i + 1));
  return m;
}
