/**
 * Version 2 of the no-Sleeper model: built from the team down (pure, tested).
 *
 * Why (Nov 30, 2026, Cory: the first shadow formula "leaves quite a bit of room for error"):
 * version 1 projects each player from his own recent stat line, so nothing makes a team add up, a
 * returning starter is cut to a third of himself while his fill-in keeps an inflated line, and a
 * three-touchdown game carries for weeks. This is the method the published projection systems
 * use (PFF and Draft Sharks describe theirs; ESPN's follows the same idea):
 *
 *   1. Team budget: how many plays the offense runs and how many are passes, from its own pace,
 *      pulled toward the league and moved by the spread and the betting total.
 *   2. Shares: each player's share of his team's targets and carries in the games he played,
 *      shared out among the teammates available THIS week (a returning player takes his share
 *      back; an absent player's share goes to the others).
 *   3. Efficiency: catch rate, yards per target, yards per carry, pulled toward the position's
 *      league rate until he has the volume to trust.
 *   4. Touchdowns from opportunity: his rate per target / carry pulled hard toward the league
 *      rate, then scaled by how many points his team is expected to score.
 *   5. Matchup and weather, capped.
 *   6. Reconcile: the quarterback's completions, yards and touchdowns and his receivers' must agree.
 *
 * Quarterbacks, running backs, receivers and tight ends only; kickers and defenses keep version 1.
 * Graded beside version 1, the live model and Sleeper; never shown to members.
 */
import type { StatLine } from "./scoring";
import { availabilityMultiplier, neutralPoints, type ObservedWeek } from "./projection-model";

/** Bump when the maths changes: replayed weeks from an older version are rebuilt before they're graded. */
export const TOPDOWN_VERSION = "td-2";

export interface TdPlayer {
  id: string;
  position: string;
  team: string;
  injuryStatus: string;
  /** The quarterback starting for his team this week. */
  qbStarter: boolean;
  /** Every game this season he really played (games he left early removed). */
  games: ObservedWeek[];
  /** Opponent's points allowed to his position against the league average (1 = neutral). */
  matchupRatio: number | null;
}

export interface TdTeam {
  /** Weeks this team has played before the projected week. */
  weeks: number[];
  impliedTotal: number | null;
  spread: number | null;
  windMph: number | null;
  precipPct: number | null;
  dome: boolean;
  bye: boolean;
}

export interface TdInput {
  week: number;
  players: TdPlayer[];
  teams: Map<string, TdTeam>;
}

export interface TdRow {
  playerId: string;
  position: string;
  team: string;
  points: number;
  stats: StatLine;
  notes: string[];
  /** How much his usual share of the work was scaled for who is available (1 = everyone as usual). */
  shareScale: number;
  /** What the number rests on: his games, his availability, who else is available, who starts at QB. */
  sig: string;
}

const SKILL = new Set(["QB", "RB", "WR", "TE"]);
const NEUTRAL_TOTAL = 22.5;
/** League fallbacks, used only until the season's own games give real numbers. */
const FALLBACK = { plays: 62, passRate: 0.58, tgtPerAtt: 0.93 };
/**
 * Share of a team's targets / carries that goes to players outside this list (deep backups, trick
 * plays). Small: the shares are already measured against the listed players' own totals, so a
 * bigger number counts the same missing players twice (td-1 used 0.03).
 */
const OTHERS = 0.01;
/** How far the available players' shares may be scaled up or down to fill the team's budget. */
const SCALE_MIN = 0.6;
const SCALE_MAX = 1.35;
/** How far the quarterback's line and his receivers' may each be moved to make them agree. */
const RECONCILE_MAX = 0.15;
/** The most of a team's targets / carries one player can be projected for. */
const MAX_SHARE: [number, number] = [0.36, 0.85];
/** A player missing from his team's last N games (0–3) keeps this much of his share. */
const STALE = [1, 0.95, 0.85, 0.7];
/** A game played while a teammate who is back this week was missing counts this much (his share was inflated then). */
const WITHOUT_WEIGHT = 0.25;
/** A teammate matters for that rule once his usual share is this big: [targets, carries]. */
const KEY_SHARE: [number, number] = [0.12, 0.25];
/**
 * Starting share for a player with almost no games, by position: [targets, carries]. It can only
 * pull a short, big sample DOWN (a one-game fill-in), never lift a depth player up: lifting every
 * WR5 toward a typical receiver's share and then making the team add up took about a fifth of the
 * starters' work away (td-1 projected a 9-target WR1 for 7, Nov 30, 2026).
 */
const ROLE_PRIOR: Record<string, [number, number]> = { QB: [0, 0.08], RB: [0.05, 0.15], WR: [0.08, 0.005], TE: [0.06, 0] };
/** A depth player's share is scaled by how many of the team's last N games he played. */
const PARTICIPATION_GAMES = 4;
const MIN_PARTICIPATION = 0.25;
/** Volume a rate needs before it counts as much as the league's (targets, carries or attempts). */
const TRUST = { catch: 25, ypt: 40, recTd: 90, ypc: 50, rushTd: 90, cmp: 120, ypa: 180, passTd: 300, int: 350 };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const r2 = (v: number) => Math.round(v * 100) / 100;
const n = (s: StatLine, k: string) => { const v = s[k]; return typeof v === "number" && Number.isFinite(v) ? v : 0; };

/** Weight of a game `age` weeks before the projected week (half as much every four weeks). */
const recency = (age: number) => Math.pow(0.5, Math.max(0, age) / 4);

interface Rates { catch: number; ypt: number; recTd: number; ypc: number; rushTd: number; cmp: number; ypa: number; passTd: number; int: number }

/** League rate per opportunity for each position, from this season's games. */
function leagueRates(players: TdPlayer[]): Map<string, Rates> {
  const sum = new Map<string, Record<string, number>>();
  for (const p of players) {
    if (!SKILL.has(p.position)) continue;
    const t = sum.get(p.position) ?? sum.set(p.position, {}).get(p.position)!;
    for (const g of p.games) for (const k of ["rec_tgt", "rec", "rec_yd", "rec_td", "rush_att", "rush_yd", "rush_td", "pass_att", "pass_cmp", "pass_yd", "pass_td", "pass_int"]) t[k] = (t[k] ?? 0) + n(g.stats, k);
  }
  const base: Record<string, Rates> = {
    QB: { catch: 0.7, ypt: 6, recTd: 0.03, ypc: 4.6, rushTd: 0.045, cmp: 0.645, ypa: 7.0, passTd: 0.044, int: 0.022 },
    RB: { catch: 0.77, ypt: 5.8, recTd: 0.03, ypc: 4.3, rushTd: 0.03, cmp: 0.6, ypa: 7, passTd: 0.04, int: 0.03 },
    WR: { catch: 0.63, ypt: 8.0, recTd: 0.048, ypc: 6, rushTd: 0.03, cmp: 0.6, ypa: 7, passTd: 0.04, int: 0.03 },
    TE: { catch: 0.7, ypt: 7.2, recTd: 0.05, ypc: 3, rushTd: 0.03, cmp: 0.6, ypa: 7, passTd: 0.04, int: 0.03 },
  };
  const out = new Map<string, Rates>();
  for (const pos of SKILL) {
    const t = sum.get(pos) ?? {};
    const b = base[pos]!;
    // The season's own rate once there is enough of it; the built-in number before.
    const rate = (num: string, den: string, fallback: number, need: number) => ((t[den] ?? 0) >= need ? (t[num] ?? 0) / t[den]! : fallback);
    out.set(pos, {
      catch: rate("rec", "rec_tgt", b.catch, 300), ypt: rate("rec_yd", "rec_tgt", b.ypt, 300), recTd: rate("rec_td", "rec_tgt", b.recTd, 600),
      ypc: rate("rush_yd", "rush_att", b.ypc, 300), rushTd: rate("rush_td", "rush_att", b.rushTd, 600),
      cmp: rate("pass_cmp", "pass_att", b.cmp, 600), ypa: rate("pass_yd", "pass_att", b.ypa, 600), passTd: rate("pass_td", "pass_att", b.passTd, 1200), int: rate("pass_int", "pass_att", b.int, 1200),
    });
  }
  return out;
}

/** A player's rate, pulled toward the league's by how little volume it rests on. */
function regressed(games: ObservedWeek[], week: number, num: string, den: string, league: number, trust: number): number {
  let a = 0, b = 0;
  for (const g of games) {
    // Older games count a little less, so the sample "shrinks" as it ages.
    const w = Math.pow(0.5, Math.max(0, week - 1 - g.week) / 6);
    a += n(g.stats, num) * w;
    b += n(g.stats, den) * w;
  }
  return (a + league * trust) / (b + trust);
}

interface TeamLog { att: number; rush: number; tgt: number }

/** The whole model for one week. */
export function projectTopDown(input: TdInput): TdRow[] {
  const players = input.players.filter((p) => SKILL.has(p.position));
  const league = leagueRates(players);
  const byTeam = new Map<string, TdPlayer[]>();
  for (const p of players) if (p.team) (byTeam.get(p.team) ?? byTeam.set(p.team, []).get(p.team)!).push(p);

  // What each team did in each game it played (summed from its players' lines).
  const logs = new Map<string, Map<number, TeamLog>>();
  for (const [team, list] of byTeam) {
    const played = new Set(input.teams.get(team)?.weeks ?? []);
    const byWeek = new Map<number, TeamLog>();
    for (const p of list) for (const g of p.games) {
      if (!played.has(g.week)) continue; // a game from before he joined this team
      const t = byWeek.get(g.week) ?? byWeek.set(g.week, { att: 0, rush: 0, tgt: 0 }).get(g.week)!;
      t.att += n(g.stats, "pass_att");
      t.rush += n(g.stats, "rush_att");
      t.tgt += n(g.stats, "rec_tgt");
    }
    logs.set(team, byWeek);
  }
  // League pace, for pulling small samples toward it.
  let lgPlays = 0, lgAtt = 0, lgTgt = 0, lgGames = 0;
  for (const byWeek of logs.values()) for (const t of byWeek.values()) {
    if (t.att + t.rush < 30) continue; // a week with missing lines
    lgPlays += t.att + t.rush; lgAtt += t.att; lgTgt += t.tgt; lgGames += 1;
  }
  const lg = lgGames >= 16
    ? { plays: lgPlays / lgGames, passRate: lgAtt / lgPlays, tgtPerAtt: lgAtt > 0 ? clamp(lgTgt / lgAtt, 0.85, 1) : FALLBACK.tgtPerAtt }
    : FALLBACK;

  const rows: TdRow[] = [];
  for (const [team, list] of byTeam) {
    const ctx = input.teams.get(team);
    const zero = (p: TdPlayer, note: string): TdRow => ({ playerId: p.id, position: p.position, team, points: 0, stats: {}, notes: [note], shareScale: 1, sig: `${p.games.length}|0||` });
    if (!ctx || ctx.bye) { for (const p of list) rows.push(zero(p, "On bye")); continue; }
    const byWeek = logs.get(team) ?? new Map<number, TeamLog>();

    /* 1. Team budget */
    let wSum = 0, plays = 0, att = 0, games = 0;
    for (const [w, t] of byWeek) {
      if (t.att + t.rush < 30) continue;
      const wt = recency(input.week - 1 - w);
      wSum += wt; plays += (t.att + t.rush) * wt; att += t.att * wt; games += 1;
    }
    const trust = games / (games + 3);
    let teamPlays = wSum > 0 ? (plays / wSum) * trust + lg.plays * (1 - trust) : lg.plays;
    let passRate = plays > 0 ? (att / plays) * trust + lg.passRate * (1 - trust) : lg.passRate;
    const favoured = ctx.spread != null && Number.isFinite(ctx.spread) ? -ctx.spread : 0;
    passRate = clamp(passRate * clamp(1 - 0.012 * favoured, 0.88, 1.12), 0.42, 0.72);
    const totalRatio = ctx.impliedTotal != null && ctx.impliedTotal > 0 ? ctx.impliedTotal / NEUTRAL_TOTAL : 1;
    teamPlays = clamp(teamPlays * clamp(1 + 0.25 * (totalRatio - 1), 0.92, 1.1), 52, 74);
    const tdMult = clamp(1 + 0.8 * (totalRatio - 1), 0.8, 1.25);
    const teamAtt = teamPlays * passRate;
    const teamRush = teamPlays - teamAtt;
    const teamTgt = teamAtt * lg.tgtPerAtt;

    /* 2. Shares among the players available this week */
    const lastThree = [...(ctx.weeks ?? [])].sort((a, b) => b - a).slice(0, 3);
    const starter = list.find((p) => p.qbStarter && availabilityMultiplier(p.injuryStatus) > 0) ?? null;
    const share = new Map<string, { tgt: number; rush: number; avail: number }>();
    const availOf = new Map(list.map((p) => [p.id, availabilityMultiplier(p.injuryStatus)]));
    const inPlay = (p: TdPlayer) => (availOf.get(p.id) ?? 0) > 0 && (p.position === "QB" ? p.id === starter?.id : p.games.length > 0);
    /** His share of the team's work in the games he played; `weight` can mark a game as less telling. */
    const rawShare = (p: TdPlayer, weight: (week: number) => number) => {
      let wt = 0, tg = 0, ru = 0, counted = 0;
      for (const g of p.games) {
        const t = byWeek.get(g.week);
        if (!t) continue;
        const w = recency(input.week - 1 - g.week) * weight(g.week);
        wt += w; counted += 1;
        tg += (t.tgt > 0 ? clamp(n(g.stats, "rec_tgt") / t.tgt, 0, 0.5) : 0) * w;
        ru += (t.rush > 0 ? clamp(n(g.stats, "rush_att") / t.rush, 0, 0.9) : 0) * w;
      }
      return { tgt: wt > 0 ? tg / wt : 0, rush: wt > 0 ? ru / wt : 0, counted };
    };
    // First pass: who the key players are. Second pass: a game played while a key teammate who is
    // back this week was missing counts for less, so a fill-in isn't projected at his fill-in share.
    const first = new Map(list.filter(inPlay).map((p) => [p.id, rawShare(p, () => 1)]));
    const keyT = list.filter((p) => (first.get(p.id)?.tgt ?? 0) >= KEY_SHARE[0]);
    const keyR = list.filter((p) => (first.get(p.id)?.rush ?? 0) >= KEY_SHARE[1]);
    const playedIn = new Map(list.map((p) => [p.id, new Set(p.games.map((g) => g.week))]));
    for (const p of list) {
      const avail = availOf.get(p.id) ?? 0;
      // Only the starting quarterback plays; a player with no game this season has no role to project.
      if (!inPlay(p)) { share.set(p.id, { tgt: 0, rush: 0, avail: 0 }); continue; }
      const missing = (keys: TdPlayer[], week: number) => keys.some((q) => q.id !== p.id && !playedIn.get(q.id)!.has(week));
      const t2 = rawShare(p, (w) => (missing(keyT, w) ? WITHOUT_WEIGHT : 1));
      const r2nd = rawShare(p, (w) => (missing(keyR, w) ? WITHOUT_WEIGHT : 1));
      const prior = ROLE_PRIOR[p.position] ?? [0.03, 0.03];
      // Shares are made to add up across the team below, so an established player's own share needs
      // no pulling; only a one- or two-game sample does.
      const k = t2.counted >= 3 ? 1 : t2.counted / (t2.counted + 1.5);
      const missed = lastThree.filter((w) => !playedIn.get(p.id)!.has(w)).length;
      // A key player who sat was most likely hurt: his share waits for him (STALE fades it).
      // A depth player who sat was most likely not needed: his share counts the games he sat as zero.
      const key = (first.get(p.id)?.tgt ?? 0) >= KEY_SHARE[0] || (first.get(p.id)?.rush ?? 0) >= KEY_SHARE[1];
      const recent = [...(ctx.weeks ?? [])].sort((a, b) => b - a).slice(0, PARTICIPATION_GAMES);
      const participation = recent.length ? recent.filter((w) => playedIn.get(p.id)!.has(w)).length / recent.length : 1;
      const stale = p.id === starter?.id ? 1 : key ? STALE[Math.min(missed, STALE.length - 1)]! : Math.max(MIN_PARTICIPATION, participation);
      share.set(p.id, {
        tgt: (t2.tgt * k + Math.min(prior[0], t2.tgt) * (1 - k)) * stale * avail,
        rush: (r2nd.rush * k + Math.min(prior[1], r2nd.rush) * (1 - k)) * stale * avail,
        avail,
      });
    }
    const sumT = [...share.values()].reduce((s, v) => s + v.tgt, 0);
    const sumR = [...share.values()].reduce((s, v) => s + v.rush, 0);
    const scaleT = sumT > 0 ? clamp((1 - OTHERS) / sumT, SCALE_MIN, SCALE_MAX) : 1;
    const scaleR = sumR > 0 ? clamp((1 - OTHERS) / sumR, SCALE_MIN, SCALE_MAX) : 1;
    const roster = [...share.entries()].filter(([, v]) => v.tgt + v.rush > 0.02).map(([id]) => id).sort().join(",");
    let hash = 0;
    for (let i = 0; i < roster.length; i += 1) hash = (hash * 31 + roster.charCodeAt(i)) >>> 0;

    /* 3–5. Each player's line */
    const passWeather = ctx.dome ? 1 : (ctx.windMph ?? 0) > 12 ? Math.max(0.86, 1 - 0.012 * ((ctx.windMph ?? 0) - 12)) : 1;
    const wet = !ctx.dome && (ctx.precipPct ?? 0) >= 50;
    const teamRows: TdRow[] = [];
    for (const p of list) {
      const s = share.get(p.id)!;
      if (s.avail <= 0 || (s.tgt <= 0 && s.rush <= 0 && p.id !== starter?.id)) {
        teamRows.push(zero(p, availabilityMultiplier(p.injuryStatus) <= 0 ? "Not expected to play" : p.position === "QB" ? "Backup quarterback" : "No role yet this season"));
        continue;
      }
      const lr = league.get(p.position)!;
      const match = p.matchupRatio && Number.isFinite(p.matchupRatio) ? clamp(1 + 0.4 * (p.matchupRatio - 1), 0.85, 1.15) : 1;
      const passCtx = match * passWeather * (wet ? 0.97 : 1);
      const rushCtx = match * (wet ? 1.02 : 1);
      const notes: string[] = [];
      const stats: StatLine = {};
      // However thin the roster, nobody gets more of an offense than the heaviest real workloads.
      const targets = teamTgt * Math.min(MAX_SHARE[0], s.tgt * scaleT);
      const carries = teamRush * Math.min(MAX_SHARE[1], s.rush * scaleR);
      if (targets > 0) {
        stats["rec_tgt"] = targets;
        stats["rec"] = targets * regressed(p.games, input.week, "rec", "rec_tgt", lr.catch, TRUST.catch) * (passWeather < 1 ? passWeather : 1);
        stats["rec_yd"] = targets * regressed(p.games, input.week, "rec_yd", "rec_tgt", lr.ypt, TRUST.ypt) * passCtx;
        stats["rec_td"] = targets * regressed(p.games, input.week, "rec_td", "rec_tgt", lr.recTd, TRUST.recTd) * tdMult * passCtx;
      }
      if (carries > 0) {
        stats["rush_att"] = carries;
        stats["rush_yd"] = carries * regressed(p.games, input.week, "rush_yd", "rush_att", lr.ypc, TRUST.ypc) * rushCtx;
        stats["rush_td"] = carries * regressed(p.games, input.week, "rush_td", "rush_att", lr.rushTd, TRUST.rushTd) * tdMult * rushCtx;
      }
      if (p.id === starter?.id) {
        const pa = teamAtt * s.avail;
        stats["pass_att"] = pa;
        stats["pass_cmp"] = pa * regressed(p.games, input.week, "pass_cmp", "pass_att", lr.cmp, TRUST.cmp) * (passWeather < 1 ? passWeather : 1);
        stats["pass_yd"] = pa * regressed(p.games, input.week, "pass_yd", "pass_att", lr.ypa, TRUST.ypa) * passCtx;
        stats["pass_td"] = pa * regressed(p.games, input.week, "pass_td", "pass_att", lr.passTd, TRUST.passTd) * tdMult * passCtx;
        stats["pass_int"] = pa * regressed(p.games, input.week, "pass_int", "pass_att", lr.int, TRUST.int);
      }
      // Everything else a league might score (first downs, fumbles, two-point plays): his own
      // per-game rate, moved with the kind of work it comes from.
      if (p.games.length) {
        const per = (k: string) => p.games.reduce((a, g) => a + n(g.stats, k), 0) / p.games.length;
        const ratio = (now: number, key: string) => { const was = per(key); return was > 0 ? clamp(now / was, 0, 2.5) : 0; };
        const rT = ratio(targets, "rec_tgt"), rC = ratio(carries, "rush_att"), rP = ratio(n(stats, "pass_att"), "pass_att");
        const keys = new Set<string>();
        for (const g of p.games) for (const k of Object.keys(g.stats)) keys.add(k);
        for (const k of keys) {
          if (k in stats || k === "gp" || k.endsWith("_snp") || k.startsWith("pts_") || k.startsWith("pos_rank") || k === "gms_active" || k === "gs") continue;
          const v = per(k);
          if (!(v > 0)) continue;
          const by = k.startsWith("rec") ? rT : k.startsWith("rush") ? rC : k.startsWith("pass") ? rP : Math.max(rT, rC, rP);
          if (by > 0) stats[k] = v * by;
        }
      }
      if (match > 1.04) notes.push("Favourable matchup for the position");
      if (match < 0.96) notes.push("Tough matchup for the position");
      if (scaleT > 1.1 || scaleR > 1.1) notes.push("Bigger share with teammates out");
      if (scaleT < 0.9 || scaleR < 0.9) notes.push("Smaller share with teammates back");
      if (s.avail < 1) notes.push("Injury tag applied");
      teamRows.push({
        playerId: p.id, position: p.position, team, points: 0, stats, notes,
        shareScale: r2(p.position === "RB" ? scaleR : scaleT),
        sig: `${p.games.length}|${s.avail}|${hash}|${starter?.id ?? ""}`,
      });
    }

    /* 6. The quarterback and his receivers must tell the same story */
    const qbRow = starter ? teamRows.find((r) => r.playerId === starter.id) : undefined;
    if (qbRow) {
      for (const [qbKey, recKey] of [["pass_cmp", "rec"], ["pass_yd", "rec_yd"], ["pass_td", "rec_td"]] as const) {
        const caught = teamRows.reduce((a, r) => a + n(r.stats, recKey), 0);
        const thrown = n(qbRow.stats, qbKey);
        if (!(caught > 0) || !(thrown > 0)) continue;
        const avail = share.get(starter!.id)?.avail ?? 1;
        // Meet in the middle: what he throws for and what they catch are two reads of the same plays.
        // Neither side may be moved more than 15% to get there: on a roster missing most of its
        // receivers, "agreeing" would hand one man the whole passing game.
        const agreed = clamp(0.5 * thrown + 0.5 * ((caught / (1 - OTHERS)) * avail), thrown * (1 - RECONCILE_MAX), thrown * (1 + RECONCILE_MAX));
        qbRow.stats[qbKey] = agreed;
        const fix = clamp(((agreed / avail) * (1 - OTHERS)) / caught, 1 - RECONCILE_MAX, 1 + RECONCILE_MAX);
        for (const r of teamRows) if (n(r.stats, recKey) > 0) r.stats[recKey] = n(r.stats, recKey) * fix;
      }
    }
    for (const r of teamRows) {
      const stats: StatLine = {};
      for (const [k, v] of Object.entries(r.stats)) if (typeof v === "number" && Number.isFinite(v) && v !== 0) stats[k] = r2(v);
      r.stats = stats;
      r.points = r2(Math.max(0, neutralPoints(stats, r.position)));
      rows.push(r);
    }
  }
  return rows;
}

/** A team's projected totals, for checking that it adds up (tests and the admin view). */
export function teamTotals(rows: TdRow[]): Map<string, { passAtt: number; targets: number; passYd: number; recYd: number; passTd: number; recTd: number; carries: number }> {
  const out = new Map<string, { passAtt: number; targets: number; passYd: number; recYd: number; passTd: number; recTd: number; carries: number }>();
  for (const r of rows) {
    const t = out.get(r.team) ?? out.set(r.team, { passAtt: 0, targets: 0, passYd: 0, recYd: 0, passTd: 0, recTd: 0, carries: 0 }).get(r.team)!;
    t.passAtt += n(r.stats, "pass_att"); t.targets += n(r.stats, "rec_tgt"); t.passYd += n(r.stats, "pass_yd"); t.recYd += n(r.stats, "rec_yd");
    t.passTd += n(r.stats, "pass_td"); t.recTd += n(r.stats, "rec_td"); t.carries += n(r.stats, "rush_att");
  }
  return out;
}
