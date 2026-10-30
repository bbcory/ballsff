/**
 * GOAT Ladder (pure). All-time manager ranking on a 0–100 scale, built only from
 * the shared lore shapes so every league works (ESPN history just adds seasons).
 *
 * GOAT = Hardware (35) + Winning (25) + Scoring (15) + Manager IQ (25) + Longevity (10) − Sacko penalty
 * Rate-based categories are pulled toward half credit by seasons played: n/(n+1)
 * of the gap counts (1 season = 50%, 2 = 67%, 3 = 75%) so short runs can't outrank careers.
 */
import {
  careers, draftGrades, isStarter, optimalScore, seasonTrophies, seasonsOf, tradeValue,
  type LoreGame, type LorePick, type LoreRosterRow, type LoreTrade,
} from "./league-lore";

export const GOAT_WEIGHTS = {
  title: 15, runnerUp: 6, regCrown: 5, playoff: 2.5, sacko: 3, extraRing: 12,
  hardwareMax: 35, winningMax: 25, scoringMax: 15, iqMax: 25,
  boomWeek: 140,
  perSeason: 2.5, longevityMax: 10, unproven: 0.35,
} as const;

export interface GoatLine { label: string; detail: string; pts: number }
export interface GoatCategory { key: "hardware" | "winning" | "scoring" | "iq" | "longevity"; label: string; max: number; pts: number; lines: GoatLine[] }
export interface GoatRow {
  team: string; score: number; tier: string; penalty: number; seasons: number;
  titles: number; finals: number; crowns: number; sackos: number; playoffs: number;
  winPct: number; ppg: number; draft: number | null; coaching: number | null; tradeNet: number | null;
  categories: GoatCategory[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export function goatTier(score: number) {
  if (score >= 85) return "Immortal";
  if (score >= 70) return "Dynasty";
  if (score >= 50) return "Playoff Threat";
  if (score >= 35) return "The Treadmill";
  return "Cellar Dweller";
}

export function goatLadder(games: LoreGame[], rows: LoreRosterRow[], trades: LoreTrade[], picks: LorePick[]): GoatRow[] {
  const W = GOAT_WEIGHTS;
  const cs = careers(games);
  const years = seasonsOf(games);
  const crowns = new Map<string, number>();
  for (const y of years) { const t = seasonTrophies(games, y); if (t.regTop && t.champion) crowns.set(t.regTop, (crowns.get(t.regTop) ?? 0) + 1); }

  // League scoring average (per team-game) and boom weeks
  const sides = games.flatMap((g) => [{ t: g.homeId, p: g.homePts, o: g.awayPts }, { t: g.awayId, p: g.awayPts, o: g.homePts }]).filter((s) => s.p > 0 || s.o > 0);
  const leagueAvg = sides.length ? sides.reduce((s, x) => s + x.p, 0) / sides.length : 0;

  // Draft value per team (avg pick value: draft slot vs finish among that season's picks)
  const draftSum = new Map<string, { v: number; n: number }>();
  for (const y of new Set(picks.map((p) => p.season))) {
    for (const p of draftGrades(picks, rows, y).picks) {
      if (p.skip) continue;
      const d = draftSum.get(p.team) ?? { v: 0, n: 0 };
      d.v += p.value; d.n++; draftSum.set(p.team, d);
    }
  }

  // Coaching: started points ÷ best possible lineup, every team-week with a box score
  const byTW = new Map<string, LoreRosterRow[]>();
  for (const r of rows) { const k = `${r.team}|${r.season}|${r.week}`; (byTW.get(k) ?? (byTW.set(k, []), byTW.get(k)!)).push(r); }
  const coach = new Map<string, { act: number; opt: number }>();
  for (const [k, list] of byTW) {
    const team = k.split("|")[0] ?? "";
    const starters = list.filter((r) => isStarter(r.slot));
    if (!starters.length) continue;
    const act = starters.reduce((s, r) => s + r.pts, 0);
    const opt = optimalScore(starters.map((r) => r.slot), list.map((r) => ({ player: r.player, pos: r.pos, pts: r.pts })));
    if (opt <= 0) continue;
    const c = coach.get(team) ?? { act: 0, opt: 0 };
    c.act += act; c.opt += Math.max(opt, act); coach.set(team, c);
  }

  // Trades: starter points gained minus points given away
  const tradeNet = new Map<string, number>();
  for (const t of trades) {
    const v = tradeValue(t, rows);
    tradeNet.set(t.teamA, (tradeNet.get(t.teamA) ?? 0) + v.a - v.b);
    tradeNet.set(t.teamB, (tradeNet.get(t.teamB) ?? 0) + v.b - v.a);
  }

  const played = new Map<string, Set<number>>();
  for (const g of games) for (const t of [g.homeId, g.awayId]) (played.get(t) ?? (played.set(t, new Set()), played.get(t)!)).add(g.season);

  const out = cs.map((c): GoatRow => {
    const n = played.get(c.team)?.size ?? 0;
    const trust = n / (n + 1);
    const gp = c.w + c.l + c.t;
    const wp = gp ? (c.w + c.t / 2) / gp : 0;
    const ppg = gp ? c.pf / gp : 0;
    const mine = sides.filter((s) => s.t === c.team);
    const booms = mine.filter((s) => s.p >= W.boomWeek).length;
    const crown = crowns.get(c.team) ?? 0;

    // A. Hardware
    const hw: GoatLine[] = [
      { label: "Championships", detail: `${c.titles.length} × ${W.title}`, pts: c.titles.length * W.title },
      { label: "Finals losses", detail: `${c.runnerUps.length} × ${W.runnerUp}`, pts: c.runnerUps.length * W.runnerUp },
      { label: "Regular-season #1", detail: `${crown} × ${W.regCrown}`, pts: crown * W.regCrown },
      { label: "Playoff trips", detail: `${c.playoffs} × ${W.playoff}`, pts: c.playoffs * W.playoff },
    ];
    // Extra rings beyond the first break through the Hardware ceiling so dynasties always separate.
    const extraRings = Math.max(0, c.titles.length - 1);
    const ringBonus = extraRings * W.extraRing;
    const hwBase = hw.reduce((s, l) => s + l.pts, 0) - ringBonus;
    if (extraRings) hw.push({ label: "Dynasty rings", detail: `${extraRings} extra × ${W.extraRing} (not capped)`, pts: ringBonus });
    hw[0] = { ...hw[0]!, pts: W.title * Math.min(1, c.titles.length), detail: `${Math.min(1, c.titles.length)} × ${W.title}` };
    const hwRaw = Math.min(W.hardwareMax, hwBase) + ringBonus;

    // B. Winning
    const wpPts = r1(clamp((wp - 0.3) / 0.4, 0, 1) * 15);
    const poPts = Math.min(6, c.pw * 1.5);
    const margin = gp ? (c.pf - c.pa) / gp : 0;
    const mPts = r1(clamp(margin / 20, 0, 1) * 4);
    const win: GoatLine[] = [
      { label: "Win rate", detail: `${(wp * 100).toFixed(1)}% (30% = 0, 70% = 15)`, pts: wpPts },
      { label: "Playoff wins", detail: `${c.pw} × 1.5 (max 6)`, pts: poPts },
      { label: "Avg margin", detail: `${margin >= 0 ? "+" : ""}${margin.toFixed(1)} per game (+20 = 4)`, pts: mPts },
    ];

    // C. Scoring
    const diff = ppg - leagueAvg;
    const ppgPts = r1(clamp(7.5 + diff / 3, 0, 11));
    const boomPts = Math.min(4, booms);
    const sc: GoatLine[] = [
      { label: "PPG vs league", detail: `${ppg.toFixed(1)} vs ${leagueAvg.toFixed(1)} (7.5 ± 1 per 3 pts)`, pts: ppgPts },
      { label: `${W.boomWeek}+ point weeks`, detail: `${booms} × 1 (max 4)`, pts: boomPts },
    ];

    // D. Manager IQ (neutral half credit when the league has no data for it)
    const d = draftSum.get(c.team);
    const dAvg = d && d.n ? d.v / d.n : null;
    const dPts = dAvg == null ? 5 : r1(clamp(5 + dAvg / 4, 0, 10));
    const co = coach.get(c.team);
    const ratio = co && co.opt ? co.act / co.opt : null;
    const cPts = ratio == null ? 4 : r1(clamp((ratio - 0.8) / 0.2, 0, 1) * 8);
    const tn = tradeNet.get(c.team);
    const tPts = tn == null ? 3.5 : r1(clamp(3.5 + tn / 50, 0, 7));
    const iq: GoatLine[] = [
      { label: "Drafting", detail: dAvg == null ? "No draft data — neutral" : `${dAvg >= 0 ? "+" : ""}${dAvg.toFixed(1)} spots of value per pick`, pts: dPts },
      { label: "Lineup IQ", detail: ratio == null ? "No box scores — neutral" : `${(ratio * 100).toFixed(1)}% of best possible lineup (80% = 0, 100% = 8)`, pts: cPts },
      { label: "Trading", detail: tn == null ? "No trades — neutral" : `${tn >= 0 ? "+" : ""}${tn.toFixed(0)} net starter pts`, pts: tPts },
    ];

    const cat = (key: GoatCategory["key"], label: string, max: number, lines: GoatLine[], raw?: number): GoatCategory =>
      ({ key, label, max, lines, pts: r1(Math.min(max, raw ?? lines.reduce((s, l) => s + l.pts, 0))) });
    /** Pull a rate category toward an "unproven" anchor (35% credit) for short careers, so one season can't outrank staying power. */
    const steady = (c0: GoatCategory): GoatCategory => {
      const anchor = c0.max * W.unproven;
      const adj = r1(anchor + (c0.pts - anchor) * trust - c0.pts);
      if (!adj) return c0;
      return { ...c0, pts: r1(c0.pts + adj), lines: [...c0.lines, { label: "Sample size", detail: `${n} season${n === 1 ? "" : "s"} — ${Math.round(trust * 100)}% counts, rest anchored at ${Math.round(W.unproven * 100)}%`, pts: adj }] };
    };
    const longPts = Math.min(W.longevityMax, n * W.perSeason);
    const categories = [
      cat("hardware", "Hardware", W.hardwareMax, hw, hwRaw),
      steady(cat("winning", "Winning", W.winningMax, win)),
      steady(cat("scoring", "Scoring", W.scoringMax, sc)),
      steady(cat("iq", "Manager IQ", W.iqMax, iq)),
      cat("longevity", "Longevity", W.longevityMax, [{ label: "Seasons played", detail: `${n} × ${W.perSeason} (max ${W.longevityMax})`, pts: longPts }]),
    ];
    const penalty = c.lasts.length * W.sacko;
    const score = r1(clamp(categories.reduce((s, x) => s + x.pts, 0) - penalty, 0, 100));
    return {
      team: c.team, score, tier: goatTier(score), penalty, seasons: n,
      titles: c.titles.length, finals: c.runnerUps.length, crowns: crown, sackos: c.lasts.length, playoffs: c.playoffs,
      winPct: r1(wp * 100), ppg: r1(ppg), draft: dPts, coaching: ratio == null ? null : r1(ratio * 100), tradeNet: tn == null ? null : r1(tn),
      categories,
    };
  });
  return out.sort((a, b) => b.score - a.score || b.titles - a.titles || b.winPct - a.winPct);
}
