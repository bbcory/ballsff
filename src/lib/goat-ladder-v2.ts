/**
 * GOAT Ladder, new formula (Nov 26, 2026). Every league sees it once the site admin turns it on
 * (goat-formula.functions.ts); until then it's an admin preview next to goat-ladder.ts. Pure: built from the same lore shapes.
 *
 * What's different from the current formula:
 *  A. Only finished seasons count for longevity, Sacko, playoff trips and the regular-season #1
 *     (the season in progress no longer hands out a Sacko or a season played).
 *  B. The title is traced through the winners' bracket, so consolation / 3rd-place games can't
 *     hide a champion or count as playoff trips and wins.
 *  D. Missing draft / lineup / trade data shows as missing (null) but earns average credit: the
 *     average of the managers who do have that grade (half credit when nobody does). Leaving a
 *     part out must never cost or gain places (Dec 22, 2026: teams with no trades were getting 0
 *     of 25, and one small trade was scaled up to the whole 25).
 *  E. Scoring is judged against each season's own league average, and a boom week is a top-5%
 *     week for that season (rule changes like PPR can't inflate one era).
 *  F. Winning blends real win % with the all-play record (vs every team each week): schedule luck
 *     is shown, and half of it is taken out.
 *  G. Playoff trips are worth more when they were harder (more teams per playoff spot), less in
 *     leagues where most teams make it. Rings and finals keep full value (Cory, Dec 22, 2026).
 *  H. The title-game win is part of the ring, not also a "playoff win".
 *  I. Longevity: 1 per finished season, +1.5 more for each winning or playoff season.
 *  J. Short careers are pulled toward the league's AVERAGE for each rate category (not a 35%
 *     floor), so a short bad run stays bad, just less certain.
 *  K. Tiers by place in this league (top 10% Pantheon …), so a young league isn't all Cellar
 *     and an old one isn't all Pantheon. Pantheon, Immortal and Dynasty also need a title;
 *     without one the ceiling is Playoff Threat.
 *  + Prime: best three straight finished seasons, shown next to the career score.
 */
import {
  draftGrades, isStarter, optimalScore, standings, tradeValue,
  type LoreGame, type LorePick, type LoreRosterRow, type LoreTrade,
} from "./league-lore";

/** Raise this when the scoring rules change: saved copies built with an older number aren't shown to leagues. */
export const GOAT2_VERSION = 2;

export const GOAT2 = {
  title: 15, runnerUp: 6, regCrown: 5, playoff: 2.5, sacko: 3,
  playoffWin: 1.5,
  perSeason: 1, goodSeason: 1.5,
  /** Difficulty multiplier bounds for playoff trips (teams per playoff spot ÷ 2). */
  hardMin: 0.75, hardMax: 1.5,
  /** Share of the win-% gap from all-play that counts as luck and is removed. */
  luckOff: 0.5,
  boomTop: 0.05,
  winningMax: 25, scoringMax: 15, iqMax: 25,
} as const;

export interface Goat2Line { label: string; detail: string; pts: number | null }
export interface Goat2Category { key: "hardware" | "winning" | "scoring" | "iq" | "longevity"; label: string; pts: number; lines: Goat2Line[] }
export interface Goat2Row {
  team: string; score: number; rank: number; tier: string; penalty: number;
  seasons: number; finished: number;
  titles: number; finals: number; crowns: number; sackos: number; playoffs: number;
  winPct: number; allPlayPct: number; luckWins: number; ppg: number;
  draft: number | null; coaching: number | null; tradeNet: number | null;
  prime: { score: number; from: number; to: number } | null;
  categories: Goat2Category[];
}

export interface SeasonResult {
  season: number;
  finished: boolean;
  champion: string | null;
  runnerUp: string | null;
  regTop: string | null;
  last: string | null;
  /** Teams in the winners' bracket. */
  bracket: string[];
  /** Winners'-bracket wins per team, not counting the title game. */
  bracketWins: Map<string, number>;
  teams: number;
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/**
 * One season's outcome. Winners' bracket: teams are knocked out when they lose a playoff
 * game; games involving a knocked-out team (consolation, 3rd place) don't count. The title
 * game is the last week's game between two teams still alive; with more than one such game
 * (a separate toilet bowl, or the semifinal week of a season still being played) the
 * best-seeded pair is taken, and an unfinished app season only counts once a single
 * game is left.
 */
export function seasonResult(games: LoreGame[], season: number, inProgress: boolean): SeasonResult {
  const st = standings(games, season);
  const seed = new Map(st.map((r, i) => [r.team, i]));
  const po = games.filter((g) => g.season === season && g.playoff && !g.consolation).sort((a, b) => a.week - b.week);
  const out: SeasonResult = { season, finished: false, champion: null, runnerUp: null, regTop: st[0]?.team ?? null, last: st.at(-1)?.team ?? null, bracket: [], bracketWins: new Map(), teams: st.length };
  if (!po.length) return out;
  const out0 = new Set<string>();
  const inBracket = new Set<string>();
  const weeks = [...new Set(po.map((g) => g.week))];
  const lastWeek = weeks.at(-1)!;
  const wins = new Map<string, number>();
  let finalGame: LoreGame | null = null;
  for (const w of weeks) {
    const live = po.filter((g) => g.week === w && !out0.has(g.homeId) && !out0.has(g.awayId));
    if (w === lastWeek) {
      const ranked = [...live].sort((a, b) => ((seed.get(a.homeId) ?? 99) + (seed.get(a.awayId) ?? 99)) - ((seed.get(b.homeId) ?? 99) + (seed.get(b.awayId) ?? 99)));
      if (ranked.length === 1 || (!inProgress && ranked.length > 1)) finalGame = ranked[0] ?? null;
    }
    for (const g of live) {
      // In the last week only the title game is a bracket game.
      if (w === lastWeek && g !== finalGame) continue;
      inBracket.add(g.homeId); inBracket.add(g.awayId);
      if (g.homePts === g.awayPts) continue;
      const [win, lose] = g.homePts > g.awayPts ? [g.homeId, g.awayId] : [g.awayId, g.homeId];
      out0.add(lose);
      if (g !== finalGame) wins.set(win, (wins.get(win) ?? 0) + 1);
    }
  }
  out.bracket = [...inBracket];
  out.bracketWins = wins;
  if (finalGame && finalGame.homePts !== finalGame.awayPts) {
    out.champion = finalGame.homePts > finalGame.awayPts ? finalGame.homeId : finalGame.awayId;
    out.runnerUp = out.champion === finalGame.homeId ? finalGame.awayId : finalGame.homeId;
    out.finished = true;
  }
  return out;
}

/** Tier by place in the league (share of managers at or above). The top three tiers need a title. */
export function goat2Tier(rank: number, count: number, titles: number) {
  const top = count ? rank / count : 1;
  if (titles > 0) {
    if (rank === 1 || top <= 0.1) return "Pantheon";
    if (top <= 0.25) return "Immortal";
    if (top <= 0.45) return "Dynasty";
  }
  if (top <= 0.65) return "Playoff Threat";
  if (top <= 0.85) return "The Treadmill";
  return "Cellar Dweller";
}

export interface Goat2Input {
  games: LoreGame[];
  rows: LoreRosterRow[];
  trades: LoreTrade[];
  picks: LorePick[];
  /** Weekly points for players in the app's own trades this season (no box scores for it). */
  tradeRows?: LoreRosterRow[] | undefined;
}

export function goatLadder2(input: Goat2Input): Goat2Row[] {
  const W = GOAT2;
  const { games, rows, trades, picks } = input;
  const allSeasons = [...new Set(games.map((g) => g.season))].sort((a, b) => a - b);
  const newest = allSeasons.at(-1);
  // The app's own season (ids "n-…") is in progress until its title game is in.
  const results = new Map(allSeasons.map((s) => {
    const app = games.some((g) => g.season === s && g.id.startsWith("n-"));
    return [s, seasonResult(games, s, app && s === newest)] as const;
  }));

  // Per-team season lines (regular season) and per-week sides.
  type Side = { team: string; season: number; week: number; pts: number; opp: number; playoff: boolean };
  const sides: Side[] = games.flatMap((g) => [
    { team: g.homeId, season: g.season, week: g.week, pts: g.homePts, opp: g.awayPts, playoff: g.playoff },
    { team: g.awayId, season: g.season, week: g.week, pts: g.awayPts, opp: g.homePts, playoff: g.playoff },
  ]).filter((s) => s.pts > 0 || s.opp > 0);
  const reg = sides.filter((s) => !s.playoff);

  // League average and the top-5% cutoff, per season.
  const seasonAvg = new Map<number, number>();
  const boomCut = new Map<number, number>();
  for (const s of allSeasons) {
    const pts = reg.filter((x) => x.season === s).map((x) => x.pts).sort((a, b) => b - a);
    if (!pts.length) continue;
    seasonAvg.set(s, pts.reduce((t, n) => t + n, 0) / pts.length);
    boomCut.set(s, pts[Math.max(0, Math.floor(pts.length * W.boomTop) - 1)] ?? Infinity);
  }

  // All-play: each regular-season week, wins vs every other team.
  const allPlay = new Map<string, { w: number; g: number }>();
  const weekKey = (s: Side) => `${s.season}:${s.week}`;
  const byWeek = new Map<string, Side[]>();
  for (const s of reg) (byWeek.get(weekKey(s)) ?? (byWeek.set(weekKey(s), []), byWeek.get(weekKey(s))!)).push(s);
  for (const list of byWeek.values()) {
    for (const s of list) {
      const a = allPlay.get(s.team) ?? { w: 0, g: 0 };
      for (const o of list) if (o !== s) { a.g += 1; a.w += s.pts > o.pts ? 1 : s.pts === o.pts ? 0.5 : 0; }
      allPlay.set(s.team, a);
    }
  }

  // Manager IQ inputs.
  const draftSum = new Map<string, { v: number; n: number }>();
  for (const y of new Set(picks.map((p) => p.season))) {
    if (!rows.some((r) => r.season === y)) continue; // no box scores that season: can't grade it
    for (const p of draftGrades(picks, rows, y).picks) {
      if (p.skip) continue;
      const d = draftSum.get(p.team) ?? { v: 0, n: 0 };
      d.v += p.value; d.n++; draftSum.set(p.team, d);
    }
  }
  const byTW = new Map<string, LoreRosterRow[]>();
  for (const r of rows) { const k = `${r.team}|${r.season}|${r.period ?? r.week}`; (byTW.get(k) ?? (byTW.set(k, []), byTW.get(k)!)).push(r); }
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
  // Trades: starter points gained minus given away. The app's own season uses its weekly
  // points (tradeRows), so app trades count too.
  const tradeRowsAll = [...rows, ...(input.tradeRows ?? [])];
  const tradeNet = new Map<string, number>();
  for (const t of trades) {
    const v = tradeValue(t, tradeRowsAll);
    if (v.a === 0 && v.b === 0) continue; // no points data for this deal
    tradeNet.set(t.teamA, (tradeNet.get(t.teamA) ?? 0) + v.a - v.b);
    tradeNet.set(t.teamB, (tradeNet.get(t.teamB) ?? 0) + v.b - v.a);
  }

  const teams = [...new Set(sides.map((s) => s.team))];

  // Raw per-team numbers first (rate categories are shrunk toward the league average after).
  const raw = teams.map((team) => {
    const mine = reg.filter((s) => s.team === team);
    const gp = mine.length;
    const w = mine.filter((s) => s.pts > s.opp).length, t = mine.filter((s) => s.pts === s.opp).length;
    const wp = gp ? (w + t / 2) / gp : 0;
    const ap = allPlay.get(team);
    const apPct = ap && ap.g ? ap.w / ap.g : wp;
    const luckWins = (wp - apPct) * gp;
    const pf = mine.reduce((s, x) => s + x.pts, 0), pa = mine.reduce((s, x) => s + x.opp, 0);
    const played = [...new Set(mine.map((s) => s.season))];
    // Season-relative scoring: points over that season's average, per game.
    const rel = gp ? mine.reduce((s, x) => s + (x.pts - (seasonAvg.get(x.season) ?? x.pts)), 0) / gp : 0;
    const booms = mine.filter((s) => s.pts >= (boomCut.get(s.season) ?? Infinity)).length;
    const playoffWins = [...results.values()].reduce((s, r) => s + (r.bracketWins.get(team) ?? 0), 0);
    return { team, gp, w, t, wp, apPct, luckWins, pf, pa, played, rel, booms, playoffWins };
  });

  const rowsOut = raw.map((x) => {
    const fin = x.played.filter((s) => results.get(s)?.finished);
    const n = x.played.length;
    let titles = 0, finals = 0, crowns = 0, trips = 0, sackos = 0, good = 0;
    const hwLines: Goat2Line[] = [];
    let hwPts = 0, tripPts = 0;
    for (const s of fin) {
      const r = results.get(s)!;
      const spots = Math.max(2, r.bracket.length);
      const hard = clamp(r.teams / spots / 2, W.hardMin, W.hardMax);
      if (r.champion === x.team) { titles++; hwPts += W.title; }
      if (r.runnerUp === x.team) { finals++; hwPts += W.runnerUp; }
      if (r.regTop === x.team) { crowns++; hwPts += W.regCrown; }
      if (r.bracket.includes(x.team)) { trips++; hwPts += W.playoff * hard; tripPts += W.playoff * hard; }
      if (r.last === x.team) sackos++;
      const row = standings(games, s).find((q) => q.team === x.team);
      if ((row && row.w > row.l) || r.bracket.includes(x.team)) good++;
    }
    const titleSeasons = fin.filter((s) => results.get(s)!.champion === x.team);
    hwLines.push(
      { label: "Championships", detail: titles ? `${titles} (${titleSeasons.join(", ")}) × ${W.title}` : "None yet", pts: titles * W.title },
      { label: "Finals losses", detail: `${finals} × ${W.runnerUp}`, pts: finals * W.runnerUp },
      { label: "Regular-season #1", detail: `${crowns} × ${W.regCrown}`, pts: crowns * W.regCrown },
      { label: "Playoff trips", detail: `${trips} · ${W.playoff} each, less when most teams make it`, pts: r1(tripPts) },
    );
    const poPts = x.playoffWins * W.playoffWin;
    hwLines.push({ label: "Playoff wins", detail: `${x.playoffWins} × ${W.playoffWin} (title game is part of the ring)`, pts: poPts });
    const hardware = r1(hwPts + poPts);

    // Winning: half the luck taken out.
    const adjWp = x.wp - (x.wp - x.apPct) * W.luckOff;
    const wpPts = clamp((adjWp - 0.3) / 0.4, 0, 1) * 17;
    const margin = x.gp ? (x.pf - x.pa) / x.gp : 0;
    const mPts = clamp(margin / 20, 0, 1) * 8;
    const winningRaw = wpPts + mPts;

    // Scoring vs each season's average.
    const scPts = clamp(7.5 + x.rel / 3, 0, 12) + Math.min(3, x.booms * 0.25);

    // Manager IQ: graded parts here; missing ones get average credit below, once every team is graded.
    const d = draftSum.get(x.team);
    const dAvg = d && d.n ? d.v / d.n : null;
    const co = coach.get(x.team);
    const ratio = co && co.opt ? co.act / co.opt : null;
    const tn = tradeNet.get(x.team) ?? null;
    const parts: { have: boolean; pts: number; max: number }[] = [
      { have: dAvg != null, pts: dAvg == null ? 0 : clamp(5 + dAvg / 4, 0, 10), max: 10 },
      { have: ratio != null, pts: ratio == null ? 0 : clamp((ratio - 0.8) / 0.2, 0, 1) * 8, max: 8 },
      { have: tn != null, pts: tn == null ? 0 : clamp(3.5 + tn / 50, 0, 7), max: 7 },
    ];
    const longevity = fin.length * W.perSeason + good * W.goodSeason;
    return {
      x, n, fin, titles, finals, crowns, trips, sackos, good, hardware, hwLines,
      winningRaw, wpPts, mPts, adjWp, margin, scPts, dAvg, ratio, tn, parts, longevity,
    };
  });

  // League averages for the shrink (short careers lean toward these).
  const avgOf = (vals: (number | null)[]) => { const v = vals.filter((n): n is number => n != null); return v.length ? v.reduce((s, n) => s + n, 0) / v.length : 0; };
  const avgWin = avgOf(rowsOut.map((r) => r.winningRaw));
  const avgSc = avgOf(rowsOut.map((r) => r.scPts));
  // Average credit for each part (drafting, lineups, trading): the graded managers' average, or half when nobody has one.
  const partAvg = [0, 1, 2].map((i) => {
    const graded = rowsOut.map((r) => r.parts[i]!).filter((p) => p.have);
    return graded.length ? avgOf(graded.map((p) => p.pts)) : rowsOut[0] ? rowsOut[0].parts[i]!.max / 2 : 0;
  });
  const iqPart = (r: (typeof rowsOut)[number], i: number) => (r.parts[i]!.have ? r.parts[i]!.pts : partAvg[i]!);
  const iqOf = (r: (typeof rowsOut)[number]) => iqPart(r, 0) + iqPart(r, 1) + iqPart(r, 2);
  const avgIq = avgOf(rowsOut.map(iqOf));
  const shrink = (val: number, avg: number, n: number) => avg + (val - avg) * (n / (n + 1));

  const built = rowsOut.map((r): Omit<Goat2Row, "rank" | "tier"> => {
    const n = r.n;
    const trustPct = Math.round((n / (n + 1)) * 100);
    const win = r1(shrink(r.winningRaw, avgWin, n));
    const sc = r1(shrink(r.scPts, avgSc, n));
    const iqRaw = iqOf(r);
    const iq = r1(shrink(iqRaw, avgIq, n));
    const sampleNote = `${n} season${n === 1 ? "" : "s"}: ${trustPct}% counts, the rest leans to the league average`;
    const categories: Goat2Category[] = [
      { key: "hardware", label: "Hardware", pts: r.hardware, lines: r.hwLines },
      { key: "winning", label: "Winning", pts: win, lines: [
        { label: "Win rate", detail: `${(r.x.wp * 100).toFixed(1)}% real · ${(r.x.apPct * 100).toFixed(1)}% vs whole league each week`, pts: r1(r.wpPts) },
        { label: "Schedule luck", detail: r.x.luckWins >= 0.5 ? `about ${r.x.luckWins.toFixed(1)} wins lucky (half taken out)` : r.x.luckWins <= -0.5 ? `about ${Math.abs(r.x.luckWins).toFixed(1)} wins unlucky (half given back)` : "about even", pts: null },
        { label: "Avg margin", detail: `${r.margin >= 0 ? "+" : ""}${r.margin.toFixed(1)} per game (+20 = 8)`, pts: r1(r.mPts) },
        { label: "Sample size", detail: sampleNote, pts: r1(win - r.winningRaw) },
      ] },
      { key: "scoring", label: "Scoring", pts: sc, lines: [
        { label: "Vs that season's average", detail: `${r.x.rel >= 0 ? "+" : ""}${r.x.rel.toFixed(1)} pts per game`, pts: r1(Math.min(12, Math.max(0, 7.5 + r.x.rel / 3))) },
        { label: "Top-5% weeks", detail: `${r.x.booms} × 0.25 (max 3)`, pts: r1(Math.min(3, r.x.booms * 0.25)) },
        { label: "Sample size", detail: sampleNote, pts: r1(sc - r.scPts) },
      ] },
      { key: "iq", label: "Manager IQ", pts: iq, lines: [
        { label: "Drafting", detail: r.dAvg == null ? "No draft grade yet: average credit" : `${r.dAvg >= 0 ? "+" : ""}${r.dAvg.toFixed(1)} spots of value per pick`, pts: r1(iqPart(r, 0)) },
        { label: "Lineup IQ", detail: r.ratio == null ? "No box scores: average credit" : `${(r.ratio * 100).toFixed(1)}% of best possible lineup`, pts: r1(iqPart(r, 1)) },
        { label: "Trading", detail: r.tn == null ? "No graded trades: average credit" : `${r.tn >= 0 ? "+" : ""}${r.tn.toFixed(0)} net starter pts`, pts: r1(iqPart(r, 2)) },
        { label: "Sample size", detail: sampleNote, pts: r1(iq - iqRaw) },
      ] },
      { key: "longevity", label: "Longevity", pts: r1(r.longevity), lines: [
        { label: "Finished seasons", detail: `${r.fin.length} × ${GOAT2.perSeason}`, pts: r.fin.length * GOAT2.perSeason },
        { label: "Winning or playoff seasons", detail: `${r.good} × ${GOAT2.goodSeason}`, pts: r1(r.good * GOAT2.goodSeason) },
      ] },
    ];
    const penalty = r.sackos * GOAT2.sacko;
    const score = r1(Math.max(0, categories.reduce((s, c) => s + c.pts, 0) - penalty));
    return {
      team: r.x.team, score, penalty, seasons: n, finished: r.fin.length,
      titles: r.titles, finals: r.finals, crowns: r.crowns, sackos: r.sackos, playoffs: r.trips,
      winPct: r1(r.x.wp * 100), allPlayPct: r1(r.x.apPct * 100), luckWins: r1(r.x.luckWins), ppg: r1(r.x.gp ? r.x.pf / r.x.gp : 0),
      draft: r.dAvg == null ? null : r1(r.dAvg), coaching: r.ratio == null ? null : r1(r.ratio * 100), tradeNet: r.tn == null ? null : r1(r.tn),
      prime: null,
      categories,
    };
  });

  // Prime: best three straight finished seasons (titles, finals, playoff trips, win %).
  const finishedSeasons = allSeasons.filter((s) => results.get(s)?.finished);
  for (const b of built) {
    let best: Goat2Row["prime"] = null;
    for (let i = 0; i + 2 < finishedSeasons.length; i++) {
      const span = finishedSeasons.slice(i, i + 3);
      let pts = 0, played = 0;
      for (const s of span) {
        const r = results.get(s)!;
        const row = standings(games, s).find((q) => q.team === b.team);
        if (!row) continue;
        played++;
        const gp = row.w + row.l + row.t;
        pts += (gp ? (row.w + row.t / 2) / gp : 0) * 10 + (r.champion === b.team ? 15 : r.runnerUp === b.team ? 6 : 0) + (r.bracket.includes(b.team) ? 2.5 : 0);
      }
      if (played === 3 && (!best || pts > best.score)) best = { score: r1(pts), from: span[0]!, to: span[2]! };
    }
    b.prime = best;
  }

  const sorted = built.sort((a, b) => b.score - a.score || b.titles - a.titles || b.winPct - a.winPct);
  return sorted.map((b, i) => ({ ...b, rank: i + 1, tier: goat2Tier(i + 1, sorted.length, b.titles) }));
}

export interface GoatCompareRow {
  team: string;
  oldRank: number; newRank: number;
  oldScore: number; newScore: number;
  oldTier: string; newTier: string;
  /** Plain-words reasons the score moved, biggest first. */
  notes: string[];
}

type OldRow = { team: string; score: number; tier: string; titles: number; sackos: number; seasons: number; categories: { key: string; pts: number }[] };

/** Side by side for the preview: who moved, by how much, and why (biggest reasons first). */
export function goatCompare(oldRows: OldRow[], newRows: Goat2Row[]): GoatCompareRow[] {
  const oldRank = new Map(oldRows.map((r, i) => [r.team, i + 1]));
  const LABEL: Record<string, string> = { hardware: "Hardware", winning: "Winning", scoring: "Scoring", iq: "Manager IQ", longevity: "Longevity" };
  const WHY: Record<string, string> = {
    hardware: "playoff wins moved here, trips count less when most teams make it, and the title-game win isn't counted twice",
    winning: "schedule luck is half taken out (all-play record)",
    scoring: "scoring is compared to each season's own average",
    iq: "missing grades get this league's average, and short careers lean to it too",
    longevity: "only finished seasons count, with extra for winning or playoff seasons",
  };
  return newRows.map((n) => {
    const o = oldRows.find((r) => r.team === n.team);
    const notes: { size: number; text: string }[] = [];
    if (o) {
      if (n.titles !== o.titles) notes.push({ size: 99, text: n.titles > o.titles ? `${n.titles - o.titles} title${n.titles - o.titles > 1 ? "s" : ""} now counted: a consolation game was hiding the champion` : `${o.titles - n.titles} title${o.titles - n.titles > 1 ? "s" : ""} removed: it was a consolation game` });
      if (n.sackos < o.sackos) notes.push({ size: 98, text: `Sacko penalty removed (−${(o.sackos - n.sackos) * GOAT2.sacko}): the season isn't over yet` });
      for (const c of n.categories) {
        const before = o.categories.find((x) => x.key === c.key)?.pts ?? 0;
        const diff = r1(c.pts - before);
        if (Math.abs(diff) >= 1) notes.push({ size: Math.abs(diff), text: `${LABEL[c.key]} ${diff > 0 ? "+" : ""}${diff}: ${WHY[c.key]}` });
      }
    }
    if (Math.abs(n.luckWins) >= 1.5) notes.push({ size: 0.5, text: n.luckWins > 0 ? `Lucky schedule: about ${n.luckWins.toFixed(1)} more wins than their scoring earned` : `Unlucky schedule: about ${Math.abs(n.luckWins).toFixed(1)} fewer wins than their scoring earned` });
    return {
      team: n.team,
      oldRank: oldRank.get(n.team) ?? 0, newRank: n.rank,
      oldScore: o?.score ?? 0, newScore: n.score,
      oldTier: o?.tier ?? "", newTier: n.tier,
      notes: notes.sort((a, b) => b.size - a.size).map((x) => x.text),
    };
  });
}
