/**
 * Extra context for the projection engine (pure math, no I/O).
 *
 * 1. Vacated-workload hand-off: when a player is downgraded, his expected
 *    carries and targets are handed to teammates the way THIS team has actually
 *    redistributed work — learned from games he missed, shrunk toward a prior
 *    built from current usage shares and how concentrated the unit is. Never
 *    the depth chart.
 * 2. Player styles (mobile vs pocket QB, workhorse vs receiving back, deep vs
 *    underneath receiver) built only from observed usage.
 * 3. Defense-by-style ratios: how each defense has done against each style,
 *    measured against those same players' own averages (opponent-adjusted),
 *    relative to how it does against the position overall.
 */

import type { StatLine } from "./scoring";

export interface UsageGame {
  playerId: string;
  week: number;
  carries: number;
  targets: number;
  passAttempts: number;
}

export interface UnitMember {
  playerId: string;
  /** Current expected carries / targets per game (projection line). */
  carries: number;
  targets: number;
  /** Share of the player's normal role he is expected to lose this week (0..1). */
  lost: number;
  /** Played at least one of the team's last two games — absence is new. */
  activeRecently: boolean;
  /** Position, so a WR's targets lean to WR/TE and an RB's to RBs. */
  position?: string;
  /** Tagged healthy but not really in the backfield (dormantBack): his workload is zeroed. */
  idle?: boolean;
  /**
   * What he has really been getting a game lately (carries or targets, last three full games).
   * `carries`/`targets` for a healthy player are THIS week's line, which the outside feed may already
   * have raised for a teammate's absence; counting the room from those lines would ask for the
   * missing work twice. The safety net and the watchdog size the room from this.
   */
  recent?: number;
}

/** How naturally a position soaks up another's targets (prior only). */
export function targetAffinity(absentPos?: string, matePos?: string): number {
  if (!absentPos || !matePos) return 1;
  if (absentPos === "RB") return matePos === "RB" ? 2.5 : 0.6;
  if (matePos === "RB") return 0.35;
  return 1;
}

/** A single teammate can't be credited with more than this share from history. */
const MAX_LEARNED_SHARE = 0.75;

export interface Handoff {
  carries: number;
  targets: number;
  from: Array<{ playerId: string; carries: number; targets: number }>;
}

/** Share of vacated work that stays with players we already track. */
const PRIOR_RETAINED = 0.85;
/** Missed games needed before a team's own history outweighs the prior. */
const HISTORY_STRENGTH = 1.5;

/** Herfindahl concentration of a set of shares (1 = one player does it all). */
export function concentration(shares: number[]): number {
  const total = shares.reduce((a, b) => a + b, 0);
  if (total <= 0) return 0;
  return shares.reduce((n, s) => n + (s / total) ** 2, 0);
}

type Kind = "carries" | "targets";

/**
 * Fraction of player `absentId`'s `kind` work each teammate picked up, learned
 * from the team weeks he missed vs the weeks he played. Returns the observed
 * fractions and how many missed weeks backed them.
 */
export function learnedTransfer(
  games: UsageGame[],
  teamWeeks: number[],
  absentId: string,
  teammates: string[],
  kind: Kind,
): { fractions: Map<string, number>; missed: number } {
  const byWeek = new Map<number, Map<string, number>>();
  for (const g of games) {
    const m = byWeek.get(g.week) ?? new Map<string, number>();
    m.set(g.playerId, (m.get(g.playerId) ?? 0) + g[kind]);
    byWeek.set(g.week, m);
  }
  const ids = [absentId, ...teammates];
  const share = (week: number, id: string) => {
    const m = byWeek.get(week);
    if (!m) return 0;
    let total = 0;
    for (const pid of ids) total += m.get(pid) ?? 0;
    return total > 0 ? (m.get(id) ?? 0) / total : 0;
  };
  const played: number[] = [];
  const missed: number[] = [];
  for (const w of teamWeeks) {
    const m = byWeek.get(w);
    if (!m) continue;
    const any = ids.some((id) => (m.get(id) ?? 0) > 0);
    if (!any) continue;
    if ((m.get(absentId) ?? 0) > 0) played.push(w);
    else missed.push(w);
  }
  const fractions = new Map<string, number>();
  if (!played.length || !missed.length) return { fractions, missed: missed.length };
  const avg = (weeks: number[], id: string) => weeks.reduce((n, w) => n + share(w, id), 0) / weeks.length;
  const absentShare = avg(played, absentId);
  if (absentShare <= 0.02) return { fractions, missed: missed.length };
  let sum = 0;
  for (const id of teammates) {
    const gain = Math.max(0, avg(missed, id) - avg(played, id));
    const f = gain / absentShare;
    if (f > 0) {
      fractions.set(id, f);
      sum += f;
    }
  }
  if (sum > 1) for (const [id, f] of fractions) fractions.set(id, f / sum);
  return { fractions, missed: missed.length };
}

/**
 * Prior hand-off from current shares: concentrated units (one lead back) send
 * nearly everything to the leader; committees spread it out evenly.
 */
export function priorTransfer(shares: Map<string, number>): Map<string, number> {
  const values = [...shares.values()].filter((v) => v > 0);
  const out = new Map<string, number>();
  if (!values.length) return out;
  const hhi = concentration(values);
  // Even split (committee) → exponent 1; one dominant player → exponent ~2.5.
  const exponent = 1 + 1.5 * Math.min(1, Math.max(0, (hhi - 0.4) / 0.45));
  let total = 0;
  for (const v of shares.values()) total += v > 0 ? v ** exponent : 0;
  for (const [id, v] of shares) if (v > 0) out.set(id, (PRIOR_RETAINED * v ** exponent) / total);
  return out;
}

/**
 * Hand vacated work to teammates. Only absences that are NEW count — if he
 * already missed the last two games, teammates' recent lines already carry his
 * work and adding it again would double count.
 */
export function vacatedHandoff(
  unit: UnitMember[],
  games: UsageGame[],
  teamWeeks: number[],
): Map<string, Handoff> {
  const out = new Map<string, Handoff>();
  const get = (id: string) => {
    let h = out.get(id);
    if (!h) {
      h = { carries: 0, targets: 0, from: [] };
      out.set(id, h);
    }
    return h;
  };
  for (const absent of unit) {
    if (absent.lost <= 0.05 || !absent.activeRecently) continue;
    const mates = unit.filter((m) => m.playerId !== absent.playerId && m.lost < 0.5);
    if (!mates.length) continue;
    for (const kind of ["carries", "targets"] as const) {
      const volume = absent[kind] * absent.lost;
      if (volume < 0.3) continue;
      const shares = new Map(
        mates.map((m) => [
          m.playerId,
          m[kind] * (1 - m.lost) * (kind === "targets" ? targetAffinity(absent.position, m.position) : 1),
        ]),
      );
      const prior = priorTransfer(shares);
      const learned = learnedTransfer(games, teamWeeks, absent.playerId, mates.map((m) => m.playerId), kind);
      const w = learned.fractions.size && learned.missed >= 2 ? learned.missed / (learned.missed + HISTORY_STRENGTH) : 0;
      for (const m of mates) {
        const seen = Math.min(MAX_LEARNED_SHARE, learned.fractions.get(m.playerId) ?? 0);
        const f = (1 - w) * (prior.get(m.playerId) ?? 0) + w * seen;
        const extra = volume * f;
        if (extra < 0.05) continue;
        const h = get(m.playerId);
        h[kind] += extra;
        const src = h.from.find((s) => s.playerId === absent.playerId);
        if (src) src[kind] += extra;
        else h.from.push({ playerId: absent.playerId, carries: kind === "carries" ? extra : 0, targets: kind === "targets" ? extra : 0 });
      }
    }
  }
  return out;
}

/**
 * Lead backs who are newly out (Dec 11, 2026; Cory: Ollie Gordon doubtful, and the two backs behind him
 * projected 3.3 and 2). A backup's bump is normally capped at +60% of his own work, which is right
 * for a small shuffle and badly wrong when the man who had most of the carries is gone: 60% more of
 * four carries is still nothing, and the team's rushing work simply vanished from the projections.
 * A back counts as the lead when he has at least 8 carries a game and at least 45% of the unit's.
 */
/**
 * A back the tag calls healthy who is not really in the backfield (Dec 13, 2026; Jaylen Wright's
 * next-man-up bump vanished overnight with Ollie Gordon still doubtful). The step fell back to a
 * back's old game log whenever he had no line this week, whatever his tag said. So the moment a
 * long-injured back's tag cleared or changed (De'Von Achane, on IR since September, showing as
 * day-to-day), his September carries were back in the backfield total: the real lead dropped under
 * the 45% line, the rule switched off, and the absent man was handed the work.
 * Dormant = healthy by tag, no game in the team's last two, and the outside weekly projection
 * doesn't expect him either. A dormant back carries no workload in the hand-off maths. A back who
 * IS coming back shows up in the weekly projection and counts as normal.
 */
export function dormantBack(m: { lost: number; activeRecently: boolean; anchorPoints: number | null | undefined; teamGames: number }): boolean {
  return m.teamGames >= 3 && m.lost < 0.5 && !m.activeRecently && (m.anchorPoints ?? 0) < 1;
}

/** A ruled-out back with at least this many carries a game leaves real work behind: it is always handed on. */
export const REAL_WORK_CARRIES = 4;
export const LEAD_MIN_CARRIES = 8;
/**
 * Dec 13, 2026 (Cory, Wright stuck at 4.7 with the card reading "Ollie Gordon II 11 (out), Wright 6,
 * Allen 5, Washington 3 ... had 45% of them, under the 45%"): the old line was 45% of the carries,
 * and Gordon sat at 44%. A hard share line is the wrong test. The lead back is the BUSIEST back in
 * the room; how much of a one-back team it is belongs to the blueprint (topBackShare), which
 * already gives a committee's next man less. The share floor only keeps out a room with no lead at all.
 */
export const LEAD_MIN_SHARE = 0.3;
/**
 * How much of the room a back really accounts for. An out back: his healthy workload. A back who
 * is playing: what he has actually been getting in the team's recent games, NOT this week's line.
 * Dec 13, 2026 (Cory: Lions with Gibbs out, Sione Vaki projected 24.5 and Isiah Pacheco 15.1): the
 * outside feed had already moved Gibbs's work onto their lines (13 and 12 carries), and the step
 * then counted those lines as the room's normal work: a 47-carry backfield for a team that runs
 * about 27 times, with Gibbs's job handed out a second time on top.
 */
const roomLoad = (m: UnitMember, kind: "carries" | "targets" = "carries") => Math.max(0, m.lost >= 0.5 ? m[kind] : (m.recent ?? m[kind]));

/**
 * Extra work that may still be handed out in a room this week. The room has what it has: the
 * out players' work plus what the others have really been getting (with ROOM_SLACK on top).
 * Whatever this week's lines already hold of that has been handed out already, by the outside
 * feed. When the lines already add up to the room, the answer is zero and nothing more is added.
 */
export const ROOM_SLACK = 1.1;
export function workBudget(unit: UnitMember[], kind: "carries" | "targets"): number {
  const out = unit.filter((m) => m.lost >= 0.5 && m.activeRecently);
  const healthy = unit.filter((m) => m.lost < 0.5 && !m.idle);
  const usual = [...out, ...healthy].reduce((n, m) => n + roomLoad(m, kind), 0);
  const lines = healthy.reduce((n, m) => n + Math.max(0, m[kind]), 0);
  return Math.max(0, usual * ROOM_SLACK - lines);
}

export function leadsGone(rushUnit: UnitMember[]): Set<string> {
  // The backfield as it has been lately. A back who was already gone (on IR since September, say)
  // still carries his old workload in this list, and counting it made the current lead look like a
  // committee back: with De'Von Achane's September carries in the total, Ollie Gordon fell under the
  // 45% line and the rule never fired (Dec 12, 2026).
  const playing = rushUnit.filter((m) => m.activeRecently || m.lost < 0.5);
  const total = playing.reduce((n, m) => n + roomLoad(m), 0);
  const out = new Set<string>();
  if (total <= 0) return out;
  for (const m of rushUnit)
    if (m.lost >= 0.5 && m.activeRecently && m.carries >= LEAD_MIN_CARRIES && m.carries / total >= LEAD_MIN_SHARE && playing.every((o) => roomLoad(o) <= m.carries)) out.add(m.playerId);
  return out;
}

/**
 * The backfield blueprint (Dec 12, 2026; Cory: "an offense that uses primarily one back with one
 * coming in to relieve will probably keep that blueprint", so the top backup should get the lead
 * job, not a slice shared with the other backups).
 *
 * Three layers on top of the plain hand-off:
 *  1. How this team runs its backfield: each week's top back's share of the running backs' carries,
 *     averaged over the season (whoever the top back was that week), pulled toward a typical team
 *     (TYPICAL_TOP_SHARE) while there are few games. A one-back team stays a one-back team.
 *  2. Who the next man is: the team's own depth chart order when we have it and it agrees with the
 *     field (he has at least half the recent carries of the busiest backup); otherwise the backup
 *     with the most recent carries.
 *  3. A discount for being the backup (SUCCESSOR_KEEP): he gets most of the lead's share, not all.
 * The other backs split what is left by their own recent work. Returns carries per back, or null
 * when there isn't exactly one lead back newly out.
 */
export const TYPICAL_TOP_SHARE = 0.62;
export const TOP_SHARE_PRIOR_GAMES = 3;
export const SUCCESSOR_KEEP = 0.88;
/** Carries that leave the running back room when the lead is out (quarterback keepers, receivers). */
export const BACKFIELD_LEAK = 0.03;

/** Average weekly share of RB carries taken by that week's busiest back, shrunk toward a typical team. */
export function topBackShare(games: UsageGame[], teamWeeks: number[], rbIds: Set<string>): { share: number; weeks: number } {
  const byWeek = new Map<number, number[]>();
  for (const g of games) {
    if (!rbIds.has(g.playerId) || !(g.carries > 0)) continue;
    (byWeek.get(g.week) ?? byWeek.set(g.week, []).get(g.week)!).push(g.carries);
  }
  let sum = 0, n = 0;
  for (const w of teamWeeks) {
    const list = byWeek.get(w);
    if (!list) continue;
    const total = list.reduce((a, b) => a + b, 0);
    if (total < 8) continue; // a week with almost no running says nothing about the split
    sum += Math.max(...list) / total;
    n += 1;
  }
  const share = (sum + TYPICAL_TOP_SHARE * TOP_SHARE_PRIOR_GAMES) / (n + TOP_SHARE_PRIOR_GAMES);
  return { share: Math.min(0.85, Math.max(0.45, share)), weeks: n };
}

export interface BackfieldPlan {
  leadId: string;
  successorId: string;
  /** The top back's usual share of this team's RB carries. */
  topShare: number;
  /** How the successor was chosen. */
  by: "depth" | "usage";
  /** Carries each playing back should expect. */
  carries: Map<string, number>;
}

export function backfieldPlan(rushUnit: UnitMember[], games: UsageGame[], teamWeeks: number[], depth: string[] = []): BackfieldPlan | null {
  const gone = leadsGone(rushUnit);
  if (gone.size !== 1) return null;
  const leadId = [...gone][0]!;
  const lead = rushUnit.find((m) => m.playerId === leadId)!;
  const playing = rushUnit.filter((m) => m.playerId !== leadId && m.lost < 0.5);
  if (!playing.length) return null;
  const byUsage = [...playing].sort((a, b) => b.carries - a.carries);
  const busiest = byUsage[0]!;
  const listed = depth.map((id) => playing.find((m) => m.playerId === id)).find((m): m is UnitMember => Boolean(m));
  const useDepth = Boolean(listed && listed.carries >= busiest.carries * 0.5);
  const successor = useDepth ? listed! : busiest;
  // The room's real work (roomLoad), not this week's lines, which may already hold the lead's carries.
  const pool = (lead.carries + playing.reduce((n, m) => n + roomLoad(m), 0)) * (1 - BACKFIELD_LEAK);
  const { share } = topBackShare(games, teamWeeks, new Set(rushUnit.map((m) => m.playerId)));
  // Never less than he'd keep of his own work plus the ordinary split; never the whole room.
  const top = Math.min(pool * 0.85, Math.max(successor.carries, pool * share * SUCCESSOR_KEEP));
  const others = playing.filter((m) => m.playerId !== successor.playerId);
  const othersWork = others.reduce((n, m) => n + Math.max(0, m.carries), 0);
  const carries = new Map<string, number>([[successor.playerId, Math.round(top * 10) / 10]]);
  for (const m of others) {
    const part = othersWork > 0 ? Math.max(0, m.carries) / othersWork : 1 / others.length;
    // The relief share this team normally gives its other backs; what's left over stays unassigned
    // (a call-up, a fullback), so a third-stringer isn't handed carries just because they exist.
    carries.set(m.playerId, Math.round(Math.min(pool - top, pool * (1 - share)) * part * 10) / 10);
  }
  return { leadId, successorId: successor.playerId, topShare: Math.round(share * 100) / 100, by: useDepth ? "depth" : "usage", carries };
}

/**
 * What inherited work is worth (Dec 12, 2026; Jaylen Wright's card showed the blueprint giving him
 * 12 carries, up from 6, for only +1.8 points). The extra carries were being valued at the
 * backup's own rate, which comes from a handful of mop-up carries (0.3 points a carry, half of a
 * normal back's). The job he inherits comes with the lead back's blocking, play calls and goal-line
 * work, so the EXTRA work is valued at a blend: his own rate, the lead back's rate in this
 * offense this season, and a typical back's. His own existing work keeps his own rate.
 */
export const INHERIT_WEIGHTS = { own: 0.35, lead: 0.35, typical: 0.3 } as const;
export const TYPICAL_RB_RUSH: Record<string, number> = { rush_yd: 4.2, rush_td: 0.031, rush_fd: 0.23 };
export const TYPICAL_RB_REC: Record<string, number> = { rec: 0.78, rec_yd: 6.0, rec_td: 0.035, rec_fd: 0.3 };
/** The lead needs this much volume this season before his own rate is trusted (else the typical rate stands in). */
export const LEAD_RATE_MIN = { rush_att: 40, rec_tgt: 15 } as const;

/** Per-carry or per-target production from a player's games this season; null when the sample is too small. */
export function seasonRates(lines: StatLine[], volumeKey: "rush_att" | "rec_tgt"): Record<string, number> | null {
  const keys = Object.keys(volumeKey === "rush_att" ? TYPICAL_RB_RUSH : TYPICAL_RB_REC);
  let volume = 0;
  const sums: Record<string, number> = {};
  for (const l of lines) {
    volume += Number(l[volumeKey] ?? 0);
    for (const k of keys) sums[k] = (sums[k] ?? 0) + Number(l[k] ?? 0);
  }
  if (volume < LEAD_RATE_MIN[volumeKey]) return null;
  return Object.fromEntries(keys.map((k) => [k, (sums[k] ?? 0) / volume]));
}

/**
 * Raise a stat line's carries (or targets) from what it has to `target`, valuing only the extra
 * at the blended rate. Never lowers anything; returns the line untouched when target is not higher.
 */
export function inheritWork(stats: StatLine, volumeKey: "rush_att" | "rec_tgt", target: number, leadRates: Record<string, number> | null): StatLine {
  const own = Number(stats[volumeKey] ?? 0);
  if (!(own > 0) || !(target > own)) return stats;
  const typical = volumeKey === "rush_att" ? TYPICAL_RB_RUSH : TYPICAL_RB_REC;
  const extra = target - own;
  const out: StatLine = { ...stats, [volumeKey]: Math.round(target * 100) / 100 };
  for (const [k, typ] of Object.entries(typical)) {
    const mine = Number(stats[k] ?? 0);
    const ownRate = mine / own;
    const rate = INHERIT_WEIGHTS.own * ownRate + INHERIT_WEIGHTS.lead * (leadRates?.[k] ?? typ) + INHERIT_WEIGHTS.typical * typ;
    // Never value the extra below his own rate: a better-than-typical backup keeps his edge.
    out[k] = Math.round((mine + extra * Math.max(rate, ownRate)) * 100) / 100;
  }
  return out;
}

/** The normal ceiling on a bump, and the widest a next-man-up bump can go. */
export const HANDOFF_CAP = 1.6;
export const LEAD_HANDOFF_MAX_SCALE = 8;
/** No back is handed a workload past these, whatever the math says. */
export const LEAD_HANDOFF_CEILING = { carries: 20, targets: 6 } as const;

/**
 * How much to multiply a teammate's line by for the work handed to him.
 *  - `line`: what his projection has now (this already follows the outside weekly number).
 *  - `recent`: what he actually got over his last three games.
 *  - `extra`: the work handed to him; `damp` trims it in the normal case when an outside number is in the line.
 * Normal case: line + extra, capped at +60%.
 * Lead back gone: the cap comes off, with two guards. If the outside number has already moved his
 * line up past his recent work, that part of the news is in already, so he is taken to
 * recent + extra at most (never counted twice, never lowered). And the workload ceiling applies.
 */
export function handoffScale(input: { line: number; recent: number; extra: number; damp: number; leadGone: boolean; kind: "carries" | "targets" }): number {
  const { line, recent, extra, damp, leadGone, kind } = input;
  if (!(line > 0) || !(extra > 0)) return 1;
  const normal = Math.min(HANDOFF_CAP, 1 + (extra * damp) / line);
  if (!leadGone) return normal;
  // No quarter trim here: the recent + extra limit below already stops the news being counted twice.
  const want = Math.min(line + extra, Math.max(0, recent) + extra, LEAD_HANDOFF_CEILING[kind]);
  // Never less than the ordinary bump (Dec 12, 2026: Jaylen Wright went DOWN when this rule first
  // fired, because the outside number had already lifted his line, the "recent + extra" limit
  // came out under the ordinary +60% bump he had before, and nothing held the floor).
  return Math.min(LEAD_HANDOFF_MAX_SCALE, Math.max(normal, want / line));
}

/* ---------------------------------------------------------------- styles */

export type PlayerStyle =
  | "qb_mobile"
  | "qb_pocket"
  | "rb_workhorse"
  | "rb_receiving"
  | "rb_committee"
  | "wr_deep"
  | "wr_underneath"
  | "wr_intermediate"
  | "te_receiving"
  | "te_limited";

/** Per-game averages over games played. */
export function perGame(lines: StatLine[]): Record<string, number> {
  const out: Record<string, number> = {};
  if (!lines.length) return out;
  for (const line of lines)
    for (const [k, v] of Object.entries(line)) if (typeof v === "number" && Number.isFinite(v)) out[k] = (out[k] ?? 0) + v;
  for (const k of Object.keys(out)) out[k] = out[k]! / lines.length;
  return out;
}

/** Style from observed usage only; null when there isn't enough to tell. */
export function playerStyle(position: string, lines: StatLine[]): PlayerStyle | null {
  if (lines.length < 2) return null;
  const g = perGame(lines);
  const n = (k: string) => g[k] ?? 0;
  if (position === "QB") {
    if (n("pass_att") < 15) return null;
    return n("rush_att") >= 5 || n("rush_yd") >= 28 ? "qb_mobile" : "qb_pocket";
  }
  if (position === "RB") {
    if (n("rush_att") + n("rec_tgt") < 6) return null;
    if (n("rec_tgt") >= 4.5 && n("rush_att") < 14) return "rb_receiving";
    if (n("rush_att") >= 15 || n("rush_rz_att") >= 2) return "rb_workhorse";
    return "rb_committee";
  }
  if (position === "WR") {
    if (n("rec_tgt") < 3) return null;
    const adot = n("rec_air_yd") / Math.max(1, n("rec_tgt"));
    if (adot >= 12.5) return "wr_deep";
    if (adot <= 8.5) return "wr_underneath";
    return "wr_intermediate";
  }
  if (position === "TE") {
    return n("rec_tgt") >= 4.5 ? "te_receiving" : n("rec_tgt") >= 1.5 ? "te_limited" : null;
  }
  return null;
}

export const STYLE_LABEL: Record<PlayerStyle, string> = {
  qb_mobile: "running QBs",
  qb_pocket: "pocket QBs",
  rb_workhorse: "workhorse backs",
  rb_receiving: "pass-catching backs",
  rb_committee: "committee backs",
  wr_deep: "deep receivers",
  wr_underneath: "underneath/slot-type receivers",
  wr_intermediate: "intermediate receivers",
  te_receiving: "receiving tight ends",
  te_limited: "part-time tight ends",
};

/* ------------------------------------------------------- defense splits */

export interface AllowedGame {
  defense: string;
  position: string;
  style: PlayerStyle | null;
  /** Points scored in this game (neutral scoring). */
  actual: number;
  /** That player's own average in his other games. */
  baseline: number;
}

/** Games against a split before its own number earns half weight. */
const SPLIT_SHRINK = 8;

function shrunkRatio(actual: number, baseline: number, games: number): number {
  if (baseline <= 0 || games <= 0) return 1;
  const raw = actual / baseline;
  return 1 + (raw - 1) * (games / (games + SPLIT_SHRINK));
}

/**
 * For each defense × style, how much more or less it allows than it does to
 * the position overall. 1 = no style-specific edge. Keyed `${def}|${style}`.
 */
export function defenseStyleEdges(games: AllowedGame[]): Map<string, { edge: number; games: number }> {
  const pos = new Map<string, { a: number; b: number; n: number }>();
  const sty = new Map<string, { a: number; b: number; n: number; position: string; def: string }>();
  for (const g of games) {
    if (g.baseline < 2) continue;
    const pk = `${g.defense}|${g.position}`;
    const p = pos.get(pk) ?? { a: 0, b: 0, n: 0 };
    p.a += g.actual;
    p.b += g.baseline;
    p.n += 1;
    pos.set(pk, p);
    if (!g.style) continue;
    const sk = `${g.defense}|${g.style}`;
    const s = sty.get(sk) ?? { a: 0, b: 0, n: 0, position: g.position, def: g.defense };
    s.a += g.actual;
    s.b += g.baseline;
    s.n += 1;
    sty.set(sk, s);
  }
  const out = new Map<string, { edge: number; games: number }>();
  for (const [key, s] of sty) {
    const p = pos.get(`${s.def}|${s.position}`);
    if (!p) continue;
    const overall = shrunkRatio(p.a, p.b, p.n);
    const style = shrunkRatio(s.a, s.b, s.n);
    const edge = Math.min(1.12, Math.max(0.88, style / Math.max(0.5, overall)));
    out.set(key, { edge, games: s.n });
  }
  return out;
}

// ---------------------------------------------------------------------------
// 4. Quarterback change: when the starter is downgraded, his receivers are
//    re-scaled by how efficient the backup has actually been per throw. A
//    backup with little data is pulled toward a typical backup (≈85%).

/** Adjusted yards per attempt: yards + 20/TD − 45/INT, over attempts. */
export function passEfficiency(lines: StatLine[]): { anya: number; attempts: number } | null {
  let att = 0;
  let value = 0;
  for (const l of lines) {
    const a = Number(l["pass_att"] ?? 0);
    if (a <= 0) continue;
    att += a;
    value += Number(l["pass_yd"] ?? 0) + 20 * Number(l["pass_td"] ?? 0) - 45 * Number(l["pass_int"] ?? 0);
  }
  return att > 0 ? { anya: value / att, attempts: att } : null;
}

export const TYPICAL_BACKUP = 0.85;
const BACKUP_SHRINK = 150;

/**
 * Multiplier on receivers' yards/TDs when `backup` replaces `starter`. Null
 * when the starter has too little passing to compare against.
 */
export function backupQbFactor(starter: StatLine[], backup: StatLine[]): number | null {
  const s = passEfficiency(starter);
  if (!s || s.attempts < 40 || s.anya <= 0) return null;
  const b = passEfficiency(backup);
  const observed = b ? b.anya / s.anya : TYPICAL_BACKUP;
  const w = b ? b.attempts / (b.attempts + BACKUP_SHRINK) : 0;
  const ratio = w * observed + (1 - w) * TYPICAL_BACKUP;
  return Math.max(0.7, Math.min(1.05, ratio));
}

// ---------------------------------------------------------------------------
// 4b. Quarterback switch: a new starter arrives (trade, signing, a starter back
//     from injury). The receivers' recent games came with someone else, so
//     their own history with the new QB, and his offenses vs the old QB's,
//     re-scale their receiving. Works both ways (upgrade or downgrade).

/** Largest move either way, as a share of receiving. */
export const QB_SWITCH_CAP = 0.2;
/** Games together at which his own history counts half. */
export const QB_SWITCH_SHRINK = 4;
/** The market (Sleeper's number) prices big QB news fast; we add half the move on top of it. */
export const QB_SWITCH_MARKET_DAMP = 0.5;

export interface ReceivingRate { games: number; rec: number; recYd: number; recTd: number }

/** PPR receiving points per game — neutral, so league scoring can't tilt the ratio. */
export function receivingValue(r: Pick<ReceivingRate, "rec" | "recYd" | "recTd">): number {
  return r.rec + r.recYd * 0.1 + r.recTd * 6;
}

/**
 * Multiplier on a pass catcher's receiving when `together` (his games with the
 * new starter) replaces `recent` (his games with the QB who has been throwing).
 * `outlookRatio` is the QB-splits outlook (new QB's offenses vs the old one's)
 * as a ratio, used for the part his own history can't cover. Null when there is
 * nothing to go on or the move is too small to matter.
 */
export function qbSwitchMultiplier(input: {
  together: ReceivingRate | null;
  recent: ReceivingRate | null;
  outlookRatio: number | null;
  anchored: boolean;
}): { mult: number; history: number | null; weight: number } | null {
  const { together, recent, outlookRatio, anchored } = input;
  const base = recent && recent.games >= 2 ? receivingValue(recent) : 0;
  const history = together && together.games >= 1 && base > 0 ? receivingValue(together) / base : null;
  const outlook = outlookRatio !== null && Number.isFinite(outlookRatio) && outlookRatio > 0 ? outlookRatio : null;
  if (history === null && outlook === null) return null;
  const weight = history !== null ? together!.games / (together!.games + QB_SWITCH_SHRINK) : 0;
  const raw = weight * (history ?? 1) + (1 - weight) * (outlook ?? 1);
  const move = (raw - 1) * (anchored ? QB_SWITCH_MARKET_DAMP : 1);
  const mult = 1 + Math.max(-QB_SWITCH_CAP, Math.min(QB_SWITCH_CAP, move));
  if (Math.abs(mult - 1) < 0.02) return null;
  return { mult: Math.round(mult * 1000) / 1000, history: history === null ? null : Math.round(history * 100) / 100, weight: Math.round(weight * 100) / 100 };
}

// ---------------------------------------------------------------------------
// 5. Factor check: keep a factor only if it has not made projections worse.

export interface FactorSample {
  actual: number;
  withFactor: number;
  withoutFactor: number;
}

export const FACTOR_MIN_SAMPLE = 30;
/**
 * How much worse the average miss may get before a factor is switched off.
 * Was 0.05 points — larger than any single layer's whole effect, so a layer
 * could never be switched off. 0.01 still lets a season of proven evidence ride
 * out a short slump (see PRIOR_EVIDENCE) but turns off a layer that clearly hurts.
 */
export const FACTOR_TOLERANCE = 0.01;
/** Standard errors of the per-player difference a factor must lose by before it is switched off. */
export const FACTOR_SE = 1.5;

/**
 * Evidence from replaying a full past season (2025, weeks 2-18), pooled with
 * the recent weeks so a small early-season sample can't flip a proven factor.
 */
export const PRIOR_EVIDENCE: Record<string, { n: number; maeWith: number; maeWithout: number }> = {
  routes: { n: 500, maeWith: 5.179, maeWithout: 5.205 },
  trench: { n: 438, maeWith: 5.989, maeWithout: 5.979 },
};

export function judgeFactor(samples: FactorSample[], prior?: { n: number; maeWith: number; maeWithout: number }): {
  sample: number;
  maeWith: number | null;
  maeWithout: number | null;
  keep: boolean;
} {
  const pn = prior?.n ?? 0;
  const n = samples.length + pn;
  if (!n) return { sample: 0, maeWith: null, maeWithout: null, keep: true };
  const sum = (k: "withFactor" | "withoutFactor") => samples.reduce((t, s) => t + Math.abs(s[k] - s.actual), 0);
  const maeWith = Math.round(((sum("withFactor") + pn * (prior?.maeWith ?? 0)) / n) * 1000) / 1000;
  const maeWithout = Math.round(((sum("withoutFactor") + pn * (prior?.maeWithout ?? 0)) / n) * 1000) / 1000;
  // "Worse" has to be more than luck (Dec 12, 2026 audit). Weekly scores swing by 7+ points a player,
  // so with 30–100 samples the two averages differ by a tenth of a point or more from chance alone.
  // The old rule (off when 0.01 worse) switched factors off and on about every other week for no
  // reason. Now a factor goes off only when its extra miss is clearly beyond chance: more than
  // FACTOR_SE standard errors of the per-player difference, and more than the tolerance.
  let noise = 0;
  if (samples.length >= 2) {
    const d = samples.map((s) => Math.abs(s.withFactor - s.actual) - Math.abs(s.withoutFactor - s.actual));
    const mean = d.reduce((a, b) => a + b, 0) / d.length;
    const variance = d.reduce((t, x) => t + (x - mean) ** 2, 0) / (d.length - 1);
    noise = Math.sqrt(variance / d.length) * (samples.length / n);
  }
  const keep = n < FACTOR_MIN_SAMPLE || maeWith - maeWithout <= Math.max(FACTOR_TOLERANCE, FACTOR_SE * noise);
  return { sample: n, maeWith, maeWithout, keep };
}

/** The outside weekly number is this far from his season level, either way: a different job. */
export const ROLE_CHANGE_RATIO = 1.6;
export function roleChanged(anchor: number | null | undefined, seasonRate: number): boolean {
  if (anchor == null || !(anchor > 0) || !(seasonRate > 0)) return false;
  // Small numbers swing by ratio for no reason: both must be a real part of a game.
  if (Math.max(anchor, seasonRate) < 4) return false;
  return anchor / seasonRate >= ROLE_CHANGE_RATIO || seasonRate / anchor >= ROLE_CHANGE_RATIO;
}


/**
 * The safety net under the whole next-man-up step (Dec 13, 2026; Cory: "we need to ensure something
 * like this NEVER happens again"). Jaylen Wright sat at a backup's number three separate times in two
 * days, each for a different reason upstream (an IR back's old carries in the total, a 45% line missed
 * by a point, a switch that turned ordinary hand-offs off). Rules upstream will change again. This
 * check does not care WHY the work went missing. It only looks at the result:
 *
 *   when a back with real work is newly out, the backs who are playing must be projected for at
 *   least ROOM_KEEP of the room's usual carries, and the busiest of them for at least a top back's
 *   share of it (the team's own share, NET_TOP_KEEP of it).
 *
 * `projected` is each playing back's carries AFTER every other step. Returns the carries to raise
 * each back to (never lowers anyone), or null when the room already adds up.
 */
export const ROOM_KEEP = 0.85;
export const NET_TOP_KEEP = 0.8;
export const NET_MAX_CARRIES = 20;
export function backfieldSafetyNet(rushUnit: UnitMember[], projected: Map<string, number>, share: number): Map<string, number> | null {
  const out = rushUnit.filter((m) => m.lost >= 0.5 && m.activeRecently && m.carries >= REAL_WORK_CARRIES);
  if (!out.length) return null;
  const healthy = rushUnit.filter((m) => m.lost < 0.5 && !m.idle);
  const playing = healthy.filter((m) => (projected.get(m.playerId) ?? 0) > 0.5);
  if (!playing.length) return null;
  // The room as it has really been used (recent games), not this week's lines.
  const usual = [...out, ...healthy].reduce((n, m) => n + Math.max(0, m.recent ?? m.carries), 0);
  const target = new Map(playing.map((m) => [m.playerId, projected.get(m.playerId) ?? 0]));
  const top = [...playing].sort((a, b) => (projected.get(b.playerId) ?? 0) - (projected.get(a.playerId) ?? 0) || b.carries - a.carries)[0]!;
  const topFloor = Math.min(NET_MAX_CARRIES, usual * Math.min(0.8, Math.max(0.35, share)) * NET_TOP_KEEP);
  if ((target.get(top.playerId) ?? 0) < topFloor) target.set(top.playerId, topFloor);
  // Whatever is still missing is shared in proportion; a back at a full workload passes his part on.
  for (let pass = 0; pass < 6; pass += 1) {
    const total = [...target.values()].reduce((n, v) => n + v, 0);
    const short = usual * ROOM_KEEP - total;
    const open = [...target].filter(([, v]) => v < NET_MAX_CARRIES);
    const openTotal = open.reduce((n, [, v]) => n + v, 0);
    if (short <= 0.01 || !open.length || openTotal <= 0) break;
    for (const [id, v] of open) target.set(id, Math.min(NET_MAX_CARRIES, v + (short * v) / openTotal));
  }
  const raised = new Map<string, number>();
  for (const [id, v] of target) if (v - (projected.get(id) ?? 0) >= 0.05) raised.set(id, Math.round(v * 100) / 100);
  return raised.size ? raised : null;
}
