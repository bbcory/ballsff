/**
 * Season-to-date superlatives. Pure: every award is computed from finished
 * weeks only (scores, saved lineups, draft board, trade retros, draft what-if).
 */
import type { RetroPlayerFacts, SlotCount } from "./trade-retro";

export type AwardCategory = "draft" | "office" | "expect" | "coach" | "luck" | "scoring";

export interface AwardRow {
  teamId: string;
  value: number;
  display: string;
  /** Short context, e.g. "Wk 4 vs Team Ben" or a player name. */
  detail?: string | undefined;
}

export interface Award {
  key: string;
  category: AwardCategory;
  title: string;
  blurb: string;
  /** Sorted best-first. One row per team for team awards; top 10 for moment awards. */
  rows: AwardRow[];
  /** Moment awards (single week/player) can repeat a team. */
  moment?: boolean;
  /** One casual line on what this measures. */
  why?: string;
  /** Entertaining award: surfaced first in the default view. */
  fun?: boolean;
  /** Embarrassing award: never pays BB Points or badges. */
  negative?: boolean;
}

export interface SuperlativesInput {
  teams: { id: string; name: string }[];
  weeks: number[];
  games: { week: number; home: string; away: string }[];
  /** Actual / projected team scores per week. */
  score: (teamId: string, week: number) => { actual: number; projected: number } | null;
  /** Saved lineup per team-week: starters and bench player ids. */
  lineup: (teamId: string, week: number) => { starters: string[]; bench: string[]; ir?: string[] } | null;
  facts: Map<string, RetroPlayerFacts>;
  slots: SlotCount[];
  draft: { teamId: string; playerId: string | null; round: number; overall: number; name: string }[];
  /** Net trade value per team (points above waiver level), W/L of trades. */
  trades: { teamId: string; net: number; wins: number; losses: number; count: number }[];
  /**
   * Logged roster moves (waiver/free-agent adds, trades). A started player
   * counts as a pickup only when his latest move onto that team was a logged
   * waiver or free-agent add — no log, no credit.
   */
  acquisitions: { teamId: string; playerId: string; week: number; how: "pickup" | "trade" }[];
  whatIf: { teamId: string; draftedPf: number; movesWins: number; movesPoints: number }[];
  /** Logged drops (app + ESPN). Optional. */
  drops?: { teamId: string; playerId: string; week: number }[];
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const f1 = (n: number) => r1(n).toFixed(1);
const sgn = (n: number) => (n > 0 ? `+${f1(n)}` : f1(n));
const pct = (n: number) => `${Math.round(n * 100)}%`;

const ELIGIBLE: Record<string, string[]> = {
  QB: ["QB"], RB: ["RB"], WR: ["WR"], TE: ["TE"], K: ["K"], DEF: ["DEF"],
  FLEX: ["RB", "WR", "TE"], WRRB: ["WR", "RB"], SUPERFLEX: ["QB", "RB", "WR", "TE"],
};
const FILL_ORDER = ["QB", "RB", "WR", "TE", "K", "DEF", "WRRB", "FLEX", "SUPERFLEX"];

/** Hindsight-perfect lineup from the players on the roster that week. */
export function optimalPoints(players: { position: string; pts: number }[], slots: SlotCount[]) {
  const pool = [...players].sort((a, b) => b.pts - a.pts);
  const used = new Set<number>();
  let total = 0;
  for (const slot of FILL_ORDER) {
    const count = slots.find((s) => s.slot === slot)?.count ?? 0;
    const elig = ELIGIBLE[slot] ?? [];
    for (let i = 0; i < count; i++) {
      const idx = pool.findIndex((p, j) => !used.has(j) && elig.includes(p.position));
      if (idx < 0) continue;
      used.add(idx);
      total += pool[idx]!.pts;
    }
  }
  return r1(total);
}

/** No game logged that week but games logged before and after it: he sat (injury, inactive), not a data gap. */
function missed(p: RetroPlayerFacts, w: number) {
  if (p.pts[w] !== undefined) return false;
  const played = Object.keys(p.pts).map(Number);
  return played.some((x) => x < w) && played.some((x) => x > w);
}

const res = (a: number, b: number) => (a > b ? 1 : a < b ? -1 : 0);

export function computeSuperlatives(input: SuperlativesInput): Award[] {
  const { teams, weeks } = input;
  const name = new Map(teams.map((t) => [t.id, t.name]));
  const opp = (t: string, w: number) => {
    const g = input.games.find((x) => x.week === w && (x.home === t || x.away === t));
    return g ? (g.home === t ? g.away : g.home) : null;
  };
  const pts = (id: string, w: number) => input.facts.get(id)?.pts[w] ?? 0;

  type T = {
    id: string; pf: number; pa: number; w: number; l: number; apW: number; apL: number;
    overProj: number; bench: number; actualStart: number; optimal: number; costly: number; costlyWeeks: number[];
    toughLosses: number; luckyWins: number; streak: number; bestStreak: number; scores: number[]; pickupPts: number; pickupTop: { name: string; pts: number } | null;
    marginSum: number; closeW: number; closeL: number;
    steadyWeeks: number; assassinWeeks: number; results: number[]; ghosts: number; ghostTop: string | null; giantWins: number; giantGames: number; botW: number; botL: number; topW: number; topL: number; qbPts: number; tePts: number; streamPts: number; streamTop: { name: string; pts: number } | null;
  };
  const S = new Map<string, T>(teams.map((t) => [t.id, {
    id: t.id, pf: 0, pa: 0, w: 0, l: 0, apW: 0, apL: 0, overProj: 0, bench: 0, actualStart: 0, optimal: 0, costly: 0, costlyWeeks: [],
    toughLosses: 0, luckyWins: 0, streak: 0, bestStreak: 0, scores: [], pickupPts: 0, pickupTop: null, marginSum: 0, closeW: 0, closeL: 0,
    steadyWeeks: 0, assassinWeeks: 0, results: [], ghosts: 0, ghostTop: null, giantWins: 0, giantGames: 0, botW: 0, botL: 0, topW: 0, topL: 0, qbPts: 0, tePts: 0, streamPts: 0, streamTop: null,
  }]));
  const drafted = new Map<string, Set<string>>();
  for (const p of input.draft) if (p.playerId) (drafted.get(p.teamId) ?? drafted.set(p.teamId, new Set()).get(p.teamId)!).add(p.playerId);

  const acq = new Map<string, { week: number; how: "pickup" | "trade" }[]>();
  for (const x of input.acquisitions) {
    const k = `${x.teamId}:${x.playerId}`;
    acq.set(k, [...(acq.get(k) ?? []), { week: x.week, how: x.how }].sort((p, q) => p.week - q.week));
  }
  const isPickup = (t: string, id: string, w: number) => {
    const ev = (acq.get(`${t}:${id}`) ?? []).filter((e) => e.week <= w).at(-1);
    return ev?.how === "pickup";
  };

  const moments = { boom: [] as AwardRow[], dud: [] as AwardRow[], high: [] as AwardRow[], low: [] as AwardRow[], nail: [] as AwardRow[], beat: [] as AwardRow[], benchBomb: [] as AwardRow[], playerWeek: [] as AwardRow[] };
  const pickupByTeam = new Map<string, Map<string, { name: string; pts: number }>>();

  for (const w of weeks) {
    const wk = teams.map((t) => ({ t: t.id, s: input.score(t.id, w) })).filter((x): x is { t: string; s: { actual: number; projected: number } } => !!x.s);
    const median = [...wk].map((x) => x.s.actual).sort((a, b) => a - b)[Math.floor(wk.length / 2)] ?? 0;
    // Records entering this week, before any of this week's results land.
    const before = new Map([...S.values()].map((x) => [x.id, x.w + x.l ? x.w / (x.w + x.l) : 0.5]));
    const sorted = [...wk].sort((a, b) => b.s.actual - a.s.actual);
    const topHalf = new Set(sorted.slice(0, Math.floor(sorted.length / 2)).map((x) => x.t));
    
    for (const { t, s } of wk) {
      const st = S.get(t)!;
      const o = opp(t, w);
      const os = o ? input.score(o, w) : null;
      st.pf += s.actual;
      st.scores.push(s.actual);
      if (s.projected > 0) {
        st.overProj += s.actual - s.projected;
        if (Math.abs(s.actual - s.projected) <= 10) st.steadyWeeks++;
        if (s.actual - s.projected >= 15) st.assassinWeeks++;
        moments.boom.push({ teamId: t, value: r1(s.actual - s.projected), display: sgn(s.actual - s.projected), detail: `Wk ${w} · ${f1(s.actual)} vs ${f1(s.projected)} proj` });
        moments.dud.push({ teamId: t, value: r1(s.actual - s.projected), display: sgn(s.actual - s.projected), detail: `Wk ${w} · ${f1(s.actual)} vs ${f1(s.projected)} proj` });
      }
      moments.high.push({ teamId: t, value: r1(s.actual), display: f1(s.actual), detail: `Wk ${w}${o ? ` vs ${name.get(o)}` : ""}` });
      moments.low.push({ teamId: t, value: r1(s.actual), display: f1(s.actual), detail: `Wk ${w}${o ? ` vs ${name.get(o)}` : ""}` });
      for (const x of wk) if (x.t !== t) { const c = res(s.actual, x.s.actual); if (c > 0) st.apW++; else if (c < 0) st.apL++; }
      if (os && o) {
        st.pa += os.actual;
        const c = res(s.actual, os.actual);
        const margin = s.actual - os.actual;
        st.marginSum += margin;
        if (w > 1 && (before.get(o) ?? 0.5) > (before.get(t) ?? 0.5)) { st.giantGames++; if (c > 0) st.giantWins++; }
        if (topHalf.has(o)) { if (c > 0) st.topW++; else if (c < 0) st.topL++; } else { if (c > 0) st.botW++; else if (c < 0) st.botL++; }
        st.results.push(c);
        if (c > 0) { st.w++; st.streak = st.streak >= 0 ? st.streak + 1 : 1; if (s.actual < median) st.luckyWins++; if (margin < 10) st.closeW++; }
        if (c < 0) { st.l++; st.streak = st.streak <= 0 ? st.streak - 1 : -1; if (s.actual >= median) st.toughLosses++; if (-margin < 10) st.closeL++; }
        st.bestStreak = Math.max(st.bestStreak, st.streak);
        if (c > 0) {
          moments.nail.push({ teamId: t, value: r1(margin), display: `+${f1(margin)}`, detail: `Wk ${w} · ${f1(s.actual)}–${f1(os.actual)} vs ${name.get(o)}` });
          moments.beat.push({ teamId: t, value: r1(margin), display: `+${f1(margin)}`, detail: `Wk ${w} · ${f1(s.actual)}–${f1(os.actual)} vs ${name.get(o)}` });
        }
      }
      const lu = input.lineup(t, w);
      if (lu) {
        const roster = [...lu.starters, ...lu.bench];
        const startPts = lu.starters.reduce((a, id) => a + pts(id, w), 0);
        const benchPts = lu.bench.reduce((a, id) => a + pts(id, w), 0);
        const best = optimalPoints(roster.map((id) => ({ position: input.facts.get(id)?.position ?? "", pts: pts(id, w) })), input.slots);
        st.bench += benchPts;
        st.actualStart += startPts;
        st.optimal += Math.max(best, startPts);
        const left = Math.max(0, best - startPts);
        if (left > 0) moments.benchBomb.push({ teamId: t, value: r1(left), display: f1(left), detail: `Wk ${w} · left on the bench` });
        if (os && res(s.actual, os.actual) < 0 && s.actual + left > os.actual) { st.costly++; st.costlyWeeks.push(w); }
        for (const id of lu.starters) {
          const p = input.facts.get(id);
          const v = pts(id, w);
          // Started someone who didn't suit up: on bye, or no game logged for him that week.
          if (p && p.position !== "DEF" && (p.bye === w || missed(p, w))) { st.ghosts++; st.ghostTop = `${p.name} · Wk ${w}${p.bye === w ? " (bye)" : ""}`; }
          if (p?.position === "QB") st.qbPts += v;
          if (p?.position === "TE") st.tePts += v;
          const ev = (acq.get(`${t}:${id}`) ?? []).filter((e) => e.week <= w).at(-1);
          if (ev?.how === "pickup" && ev.week === w && v > 0) {
            st.streamPts += v;
            if (!st.streamTop || v > st.streamTop.pts) st.streamTop = { name: p?.name ?? "Player", pts: v };
          }
          if (p && v > 0) moments.playerWeek.push({ teamId: t, value: r1(v), display: f1(v), detail: `${p.name} · Wk ${w}` });
          if (isPickup(t, id, w) && v > 0) {
            st.pickupPts += v;
            const m = pickupByTeam.get(t) ?? new Map();
            const e = m.get(id) ?? { name: p?.name ?? "Player", pts: 0 };
            e.pts += v; m.set(id, e); pickupByTeam.set(t, m);
          }
        }
      }
    }
  }
  for (const [t, m] of pickupByTeam) S.get(t)!.pickupTop = [...m.values()].sort((a, b) => b.pts - a.pts)[0] ?? null;

  const all = [...S.values()];
  const games = (x: T) => x.w + x.l || 1;
  const sd = (xs: number[]) => { if (xs.length < 2) return 0; const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length); };
  const team = (key: string, category: AwardCategory, title: string, blurb: string, val: (x: T) => number, display: (x: T) => string, detail?: (x: T) => string | undefined, asc = false): Award => ({
    key, category, title, blurb,
    rows: all.map((x) => ({ teamId: x.id, value: r1(val(x)), display: display(x), detail: detail?.(x) })).sort((a, b) => (asc ? a.value - b.value : b.value - a.value)),
  });
  const moment = (key: string, category: AwardCategory, title: string, blurb: string, rows: AwardRow[], asc = false): Award => ({
    key, category, title, blurb, moment: true, rows: [...rows].sort((a, b) => (asc ? a.value - b.value : b.value - a.value)).slice(0, 10),
  });

  const awards: Award[] = [];

  // Draft room
  const wi = new Map(input.whatIf.map((x) => [x.teamId, x]));
  if (input.draft.length) {
    const ds = draftScores(input.draft, input.facts, weeks);
    awards.push({
      key: "draft-genius", category: "draft", title: "Draft Genius", blurb: "Most value drafted: every drafted player's points per game above waiver level, whether started or not.",
      rows: teams.map((t) => {
        const x = ds.byTeam.get(t.id);
        return { teamId: t.id, value: r1(x?.value ?? 0), display: f1(x?.value ?? 0), detail: x?.top.length ? x.top.join(", ") : undefined };
      }).sort((a, b) => b.value - a.value),
    });
    awards.push({
      key: "draft-sim", category: "draft", title: "Set It and Forget It", blurb: "Points the drafted roster alone would have scored, starting by projection with no moves.",
      rows: teams.map((t) => ({ teamId: t.id, value: wi.get(t.id)?.draftedPf ?? 0, display: f1(wi.get(t.id)?.draftedPf ?? 0) })).sort((a, b) => b.value - a.value),
    });
    awards.push(moment("steal", "draft", "Steal of the Draft", "Biggest jump from where a player was drafted at his position to his points-per-game rank there (3+ games).",
      ds.picks.filter((x) => x.gp >= 3).map((x) => ({ teamId: x.teamId, value: x.draftRank - x.ppgRank, display: `+${x.draftRank - x.ppgRank}`, detail: `${x.name} · ${x.pos}${x.draftRank} drafted → ${x.pos}${x.ppgRank} in PPG (${f1(x.ppg)}) · Rd ${x.round}` }))));
    awards.push(moment("bust", "draft", "Biggest Bust", "Biggest fall from draft position to points-per-game rank among top-five-round picks (3+ games).",
      ds.picks.filter((x) => x.round <= 5 && x.gp >= 3).map((x) => ({ teamId: x.teamId, value: x.draftRank - x.ppgRank, display: `${x.draftRank - x.ppgRank}`, detail: `${x.name} · ${x.pos}${x.draftRank} drafted → ${x.pos}${x.ppgRank} in PPG (${f1(x.ppg)}) · Rd ${x.round}` })), true));
  }

  // Front office
  const tr = new Map(input.trades.map((x) => [x.teamId, x]));
  if (input.trades.some((x) => x.count > 0)) {
    awards.push({
      key: "fleece", category: "office", title: "The Fleece Award", blurb: "Biggest net gain from trades (points above waiver level, so far plus rest of season).",
      rows: teams.map((t) => { const x = tr.get(t.id); return { teamId: t.id, value: r1(x?.net ?? 0), display: sgn(x?.net ?? 0), detail: x?.count ? `${x.wins}-${x.losses} in ${x.count} trade${x.count === 1 ? "" : "s"}` : "No trades" }; }).sort((a, b) => b.value - a.value),
    });
    awards.push({
      key: "casualty", category: "office", title: "Trade Casualty", blurb: "Lost the most value in trades.",
      rows: teams.map((t) => { const x = tr.get(t.id); return { teamId: t.id, value: r1(x?.net ?? 0), display: sgn(x?.net ?? 0), detail: x?.count ? `${x.wins}-${x.losses} in ${x.count}` : "No trades" }; }).sort((a, b) => a.value - b.value),
    });
  }
  awards.push(team("waiver-wizard", "office", "Waiver Wire Wizard", "Most started points from players added off waivers or free agency (logged adds only).",
    (x) => x.pickupPts, (x) => f1(x.pickupPts), (x) => (x.pickupTop ? `Best: ${x.pickupTop.name} ${f1(x.pickupTop.pts)}` : undefined)));
  if (input.whatIf.length) {
    awards.push({
      key: "moves", category: "office", title: "Moves That Mattered", blurb: "Wins gained versus a draft-only league where nobody made a move.",
      rows: teams.map((t) => { const x = wi.get(t.id); return { teamId: t.id, value: x?.movesWins ?? 0, display: `${(x?.movesWins ?? 0) > 0 ? "+" : ""}${x?.movesWins ?? 0}W`, detail: x ? `${sgn(x.movesPoints)} pts` : undefined }; }).sort((a, b) => b.value - a.value || 0),
    });
  }

  // Expectations
  awards.push(team("overachiever", "expect", "The Overachievers", "Most points scored above weekly projections.", (x) => x.overProj, (x) => sgn(x.overProj), (x) => `${sgn(x.overProj / (x.scores.length || 1))} per week`));
  awards.push(team("disappointment", "expect", "Biggest Disappointment", "Furthest under weekly projections.", (x) => x.overProj, (x) => sgn(x.overProj), (x) => `${sgn(x.overProj / (x.scores.length || 1))} per week`, true));
  awards.push(moment("boom", "expect", "Boom of the Year", "Single week furthest above projection.", moments.boom));
  awards.push(moment("dud", "expect", "Dud of the Year", "Single week furthest below projection.", moments.dud, true));

  // Coaching
  const hasLineups = all.some((x) => x.optimal > 0);
  if (hasLineups) {
    awards.push(team("tactician", "coach", "Master Tactician", "Highest share of the best possible lineup actually started.", (x) => (x.optimal ? (100 * x.actualStart) / x.optimal : 0), (x) => pct(x.optimal ? x.actualStart / x.optimal : 0), (x) => `${f1(x.optimal - x.actualStart)} pts left`));
    awards.push(team("head-in-hands", "coach", "Head in Hands", "Most points left on the bench versus the best possible lineup.", (x) => x.optimal - x.actualStart, (x) => f1(x.optimal - x.actualStart), (x) => `${f1(x.bench)} total bench pts`));
    awards.push(team("costly", "coach", "Costly Benchings", "Losses the best possible lineup would have won.", (x) => x.costly, (x) => `${x.costly}`, (x) => (x.costlyWeeks.length ? `Wk ${x.costlyWeeks.join(", ")}` : "None")));
    awards.push(moment("bench-bomb", "coach", "Bench Bomb", "Most points left on the bench in a single week.", moments.benchBomb));
  }

  // Luck
  awards.push(team("horseshoe", "luck", "The Golden Horseshoe", "Real win % furthest above all-play win % (record better than the scoring).",
    (x) => 100 * (x.w / games(x) - x.apW / (x.apW + x.apL || 1)), (x) => sgn((x.w / games(x) - x.apW / (x.apW + x.apL || 1)) * 100) + "%", (x) => `${x.w}-${x.l} real · ${x.apW}-${x.apL} all-play`));
  awards.push(team("heartbreak", "luck", "The Heartbreak Kid", "Real win % furthest below all-play win %.",
    (x) => 100 * (x.w / games(x) - x.apW / (x.apW + x.apL || 1)), (x) => sgn((x.w / games(x) - x.apW / (x.apW + x.apL || 1)) * 100) + "%", (x) => `${x.w}-${x.l} real · ${x.apW}-${x.apL} all-play`, true));
  awards.push(team("tough-luck", "luck", "Tough-Luck Losses", "Losses while scoring in the top half of the league that week.", (x) => x.toughLosses, (x) => `${x.toughLosses}`));
  awards.push(team("lucky-wins", "luck", "Stole One", "Wins while scoring in the bottom half that week.", (x) => x.luckyWins, (x) => `${x.luckyWins}`));
  awards.push(team("punching-bag", "luck", "Punching Bag", "Most points scored against.", (x) => x.pa, (x) => f1(x.pa), (x) => `${f1(x.pa / games(x))} per game`));
  awards.push(team("clutch", "luck", "Clutch Gene", "Best record in games decided by under 10 points.", (x) => x.closeW - x.closeL + x.closeW * 0.01, (x) => `${x.closeW}-${x.closeL}`));
  awards.push(moment("nailbiter", "luck", "Nailbiter of the Year", "Closest win.", moments.nail, true));
  awards.push(moment("beatdown", "luck", "Beatdown of the Year", "Biggest win.", moments.beat));

  // Scoring
  awards.push(team("juggernaut", "scoring", "Juggernaut", "Most points scored.", (x) => x.pf, (x) => f1(x.pf), (x) => `${f1(x.pf / (x.scores.length || 1))} per week`));
  awards.push(team("steady", "scoring", "Mr. Consistent", "Smallest week-to-week swing in scoring.", (x) => sd(x.scores), (x) => `±${f1(sd(x.scores))}`, undefined, true));
  awards.push(team("chaos", "scoring", "Boom or Bust", "Biggest week-to-week swing in scoring.", (x) => sd(x.scores), (x) => `±${f1(sd(x.scores))}`));
  awards.push(team("heater", "scoring", "Heater", "Longest win streak this season.", (x) => x.bestStreak, (x) => `${x.bestStreak}W`, (x) => (x.streak > 0 ? `On W${x.streak} now` : x.streak < 0 ? `On L${-x.streak} now` : undefined)));
  awards.push(team("dominance", "scoring", "Dominance", "Best average margin per game.", (x) => x.marginSum / games(x), (x) => sgn(x.marginSum / games(x)), (x) => `${x.w}-${x.l}`));
  awards.push(moment("high", "scoring", "Week of the Year", "Highest single-week score.", moments.high));
  awards.push(moment("low", "scoring", "Rock Bottom", "Lowest single-week score.", moments.low, true));
  awards.push(moment("player-week", "scoring", "Player Week of the Year", "Biggest single-week game from a started player.", moments.playerWeek));

  // Roster moves
  const addRows: AwardRow[] = [];
  for (const [t, m] of pickupByTeam) for (const e of m.values()) if (e.pts > 0) addRows.push({ teamId: t, value: r1(e.pts), display: f1(e.pts), detail: `${e.name} · started points since the add` });
  awards.push(moment("best-add", "office", "Best Waiver Add", "Started points from one waiver or free-agent pickup (logged adds only).", addRows));
  const dropRows: AwardRow[] = [];
  for (const d of input.drops ?? []) {
    const f = input.facts.get(d.playerId);
    if (!f) continue;
    const back = (acq.get(`${d.teamId}:${d.playerId}`) ?? []).some((e) => e.week > d.week);
    if (back) continue;
    const after = weeks.filter((w) => w > d.week).reduce((a, w) => a + (f.pts[w] ?? 0), 0);
    if (after > 0) dropRows.push({ teamId: d.teamId, value: r1(after), display: f1(after), detail: `${f.name} · dropped Wk ${d.week}, points since` });
  }
  awards.push(moment("worst-drop", "office", "Worst Drop", "Points a player has scored since this team cut him.", dropRows));
  awards.push(team("streaming", "office", "Streaming King", "Started points from players picked up that same week.", (x) => x.streamPts, (x) => f1(x.streamPts), (x) => (x.streamTop ? `Best: ${x.streamTop.name} ${f1(x.streamTop.pts)}` : undefined)));

  // Matchups
  awards.push(team("giant-killer", "luck", "Giant Killer", "Wins over opponents with a better record entering the week.", (x) => x.giantWins + x.giantWins / (x.giantGames || 1) / 10, (x) => `${x.giantWins}`, (x) => `${x.giantWins}-${x.giantGames - x.giantWins} vs better records`));
  awards.push(team("schedule-winner", "luck", "Schedule Winner", "Best record against opponents who scored in the bottom half that week.", (x) => (x.botW + x.botL ? x.botW / (x.botW + x.botL) : 0) * 100 + x.botW / 100, (x) => `${x.botW}-${x.botL}`));
  awards.push(team("schedule-loser", "luck", "Schedule Loser", "Most losses to opponents who scored in the top half that week.", (x) => x.topL + (x.topW + x.topL ? x.topL / (x.topW + x.topL) : 0) / 10, (x) => `${x.topW}-${x.topL}`, (x) => `${x.topL} losses to hot opponents`));
  const pfRank = new Map([...all].sort((a, b) => b.pf - a.pf).map((x, i) => [x.id, i + 1]));
  const winRank = new Map([...all].sort((a, b) => b.w / games(b) - a.w / games(a) || b.pf - a.pf).map((x, i) => [x.id, i + 1]));
  awards.push(team("empty-calories", "luck", "Empty Calories", "Scoring rank furthest ahead of standings rank.", (x) => (winRank.get(x.id) ?? 0) - (pfRank.get(x.id) ?? 0), (x) => `#${pfRank.get(x.id)} pts`, (x) => `#${winRank.get(x.id)} in the standings · ${x.w}-${x.l}`));

  // Scoring
  awards.push(team("floor", "scoring", "The Floor", "Highest worst week of the season.", (x) => (x.scores.length ? Math.min(...x.scores) : 0), (x) => f1(x.scores.length ? Math.min(...x.scores) : 0)));
  awards.push(team("steady-eddie", "expect", "Steady Eddie", "Weeks within 10 points of the projection.", (x) => x.steadyWeeks, (x) => `${x.steadyWeeks}`, (x) => `of ${x.scores.length} weeks`));
  awards.push(team("assassin", "expect", "Projection Assassin", "Weeks beating the projection by 15 or more.", (x) => x.assassinWeeks, (x) => `${x.assassinWeeks}`, (x) => `of ${x.scores.length} weeks`));
  if (hasLineups) {
    const avg = (f: (x: T) => number) => all.reduce((a, x) => a + f(x), 0) / (all.length || 1);
    const qa = avg((x) => x.qbPts), ta = avg((x) => x.tePts);
    awards.push(team("qb-factory", "scoring", "QB1 Factory", "Most started points from quarterbacks.", (x) => x.qbPts, (x) => f1(x.qbPts), (x) => `${sgn(x.qbPts - qa)} vs league avg`));
    awards.push(team("te-premium", "scoring", "TE Premium", "Started tight end points above the league average.", (x) => x.tePts - ta, (x) => sgn(x.tePts - ta), (x) => `${f1(x.tePts)} TE pts`));
  }

  // Turnarounds and activity
  if (weeks.length >= 6) {
    const half = (x: T) => {
      const mid = Math.floor(x.results.length / 2);
      const rate = (xs: number[]) => (xs.length ? xs.filter((c) => c > 0).length / xs.length : 0);
      const first = x.results.slice(0, mid), second = x.results.slice(mid);
      return { diff: rate(second) - rate(first), a: `${first.filter((c) => c > 0).length}-${first.filter((c) => c < 0).length}`, b: `${second.filter((c) => c > 0).length}-${second.filter((c) => c < 0).length}` };
    };
    awards.push(team("surge", "luck", "Second-Half Surge", "Biggest jump in win rate from the first half of the season to the second.",
      (x) => 100 * half(x).diff, (x) => half(x).b, (x) => `${half(x).a} first half → ${half(x).b} second half`));
  }
  const moveCount = new Map<string, number>();
  for (const a of input.acquisitions) if (a.how === "pickup") moveCount.set(a.teamId, (moveCount.get(a.teamId) ?? 0) + 1);
  for (const t of input.trades) if (t.count) moveCount.set(t.teamId, (moveCount.get(t.teamId) ?? 0) + t.count);
  if (moveCount.size) {
    awards.push({
      key: "tinkerer", category: "office", title: "The Tinkerer", blurb: "Most logged roster moves: waiver and free-agent adds plus trades.",
      rows: teams.map((t) => ({ teamId: t.id, value: moveCount.get(t.id) ?? 0, display: `${moveCount.get(t.id) ?? 0}`, detail: tr.get(t.id)?.count ? `${tr.get(t.id)!.count} trade${tr.get(t.id)!.count === 1 ? "" : "s"}` : undefined })).sort((a, b) => b.value - a.value),
    });
  }
  if (hasLineups) {
    awards.push(team("ghost", "coach", "Ghost Starts", "Starters who didn't play that week (bye or no game logged).", (x) => x.ghosts, (x) => `${x.ghosts}`, (x) => (x.ghostTop ? `Latest: ${x.ghostTop}` : undefined)));
  }

  return awards.map((a) => ({ ...a, ...META[a.key] })).filter(meaningful);
}

/** Awards with nothing behind them (all zeros, all tied) are hidden, never shown as 0.0 winners. */
const NEED_POSITIVE = new Set(["surge", "tinkerer", "ghost", "waiver-wizard", "streaming", "giant-killer", "tough-luck", "lucky-wins", "costly", "assassin", "steady-eddie", "empty-calories", "schedule-loser", "fleece", "moves", "best-add", "worst-drop", "bench-bomb", "head-in-hands"]);
function meaningful(a: Award) {
  if (NEED_POSITIVE.has(a.key)) a = Object.assign(a, { rows: a.rows.filter((r) => r.value > 0) });
  if (a.key === "casualty") a = Object.assign(a, { rows: a.rows.filter((r) => r.value < 0) });
  if (!a.rows.length) return false;
  if (!a.moment && a.rows.length > 1 && a.rows.every((r) => r.value === a.rows[0]!.value)) return false;
  return true;
}

const META: Record<string, Pick<Award, "why" | "fun" | "negative">> = {
  "draft-genius": { why: "Whose draft room is carrying the season.", fun: true },
  "draft-sim": { why: "How good the roster would be if nobody touched it after draft night." },
  steal: { why: "Late pick, early-round production.", fun: true },
  bust: { why: "The pick that cost a high price and paid back nothing.", fun: true, negative: true },
  fleece: { why: "Came out of trades with the most.", fun: true },
  casualty: { why: "Got worked in trade talks.", fun: true, negative: true },
  "waiver-wizard": { why: "Points from the waiver wire that actually made the lineup." },
  "best-add": { why: "The pickup that paid off most.", fun: true },
  "worst-drop": { why: "Cut him, then watched him score.", fun: true, negative: true },
  streaming: { why: "Grabbed someone mid-week and started him right away." },
  moves: { why: "Wins earned by working the wire and trades." },
  overachiever: { why: "Keeps beating what the projections expect.", fun: true },
  disappointment: { why: "Keeps coming up short of the projections.", fun: true, negative: true },
  boom: { why: "Biggest single-week score above projection.", fun: true },
  dud: { why: "Biggest single-week flop against projection.", negative: true },
  "steady-eddie": { why: "Projections basically nail this team." },
  assassin: { why: "Weeks this team blew the projection away." },
  tactician: { why: "Starts the right guys almost every week." },
  "head-in-hands": { why: "Left the most points on the bench this season.", fun: true, negative: true },
  costly: { why: "Losses the bench would have won.", fun: true, negative: true },
  "bench-bomb": { why: "Most points left on the bench in one week.", negative: true },
  horseshoe: { why: "Record is a lot better than the scoring.", fun: true },
  heartbreak: { why: "Scores enough to win more than it does.", fun: true, negative: true },
  "tough-luck": { why: "Put up a good score and still lost.", negative: true },
  "lucky-wins": { why: "Had an off week and won anyway." },
  "punching-bag": { why: "Opponents always seem to have their best week here.", negative: true },
  clutch: { why: "Wins the close ones.", fun: true },
  nailbiter: { why: "The closest finish of the year." , fun: true },
  beatdown: { why: "The most lopsided win of the year.", fun: true },
  "giant-killer": { why: "Beats teams that look better on paper.", fun: true },
  "schedule-winner": { why: "Took care of business against cold opponents." },
  "schedule-loser": { why: "Kept running into the opponent's best week.", negative: true },
  "empty-calories": { why: "Lots of points, not many wins to show for it.", negative: true },
  juggernaut: { why: "Most points scored, full stop.", fun: true },
  steady: { why: "You know what you'll get every week." },
  chaos: { why: "Huge week, tiny week, repeat." },
  heater: { why: "Longest win streak of the season." },
  dominance: { why: "Wins big and loses close." },
  floor: { why: "Even the worst week wasn't bad." },
  high: { why: "Highest single-week team score.", fun: true },
  low: { why: "The week everyone wants to forget.", fun: true, negative: true },
  "player-week": { why: "The best single game from a started player.", fun: true },
  "qb-factory": { why: "Most production from the QB spot." },
  "te-premium": { why: "Actually gets points from tight end." },
  surge: { why: "Started slow, finished strong.", fun: true },
  tinkerer: { why: "Never met a waiver claim he didn't like.", fun: true },
  ghost: { why: "Started guys who weren't playing.", fun: true, negative: true },
};

/** Keys that make sense for a single week, with week-specific titles. */
export const WEEK_AWARDS: Record<string, string> = {
  high: "Top Score of the Week", boom: "Boom of the Week", dud: "Dud of the Week", "player-week": "Player of the Week",
  "best-add": "Best Waiver Add", "bench-bomb": "Bench Bomb", nailbiter: "Closest Win", beatdown: "Biggest Win", low: "Low Score of the Week",
};

/** Single-week awards for week `w`, built from the same engine with only that week in play. */
export function computeWeekAwards(input: SuperlativesInput, w: number): Award[] {
  const one = computeSuperlatives({ ...input, weeks: [w], draft: [], trades: [], whatIf: [] });
  return Object.keys(WEEK_AWARDS).map((k) => one.find((a) => a.key === k)).filter((a): a is Award => !!a)
    .map((a) => ({ ...a, title: WEEK_AWARDS[a.key]!, moment: true, rows: a.rows.slice(0, 5) }));
}

const DRAFT_REPL: Record<string, number> = { QB: 15, RB: 8, WR: 8, TE: 6, K: 7, DEF: 6 };

/**
 * Draft grading from season-to-date per-game production, ranked within each
 * position among drafted players — so QBs' bigger raw totals don't swamp
 * every other position.
 */
export function draftScores(draft: SuperlativesInput["draft"], facts: Map<string, RetroPlayerFacts>, weeks: number[]) {
  const picks = draft.filter((p) => p.playerId && facts.get(p.playerId)).map((p) => {
    const f = facts.get(p.playerId!)!;
    const played = weeks.map((w) => f.pts[w]).filter((v): v is number => typeof v === "number" && v !== 0);
    const total = played.reduce((a, b) => a + b, 0);
    const byeOut = f.bye && weeks.includes(f.bye) ? 1 : 0;
    return { teamId: p.teamId, round: p.round, overall: p.overall, name: f.name || p.name, pos: f.position, gp: played.length, total,
      ppg: played.length ? total / played.length : 0, perWeek: total / Math.max(1, weeks.length - byeOut), draftRank: 0, ppgRank: 0, seasonRank: 0 };
  });
  const byPos = new Map<string, typeof picks>();
  for (const p of picks) byPos.set(p.pos, [...(byPos.get(p.pos) ?? []), p]);
  for (const list of byPos.values()) {
    [...list].sort((a, b) => a.overall - b.overall).forEach((p, i) => { p.draftRank = i + 1; });
    [...list].sort((a, b) => (b.gp >= 3 ? 1 : 0) - (a.gp >= 3 ? 1 : 0) || b.ppg - a.ppg).forEach((p, i) => { p.ppgRank = i + 1; });
    [...list].sort((a, b) => b.perWeek - a.perWeek).forEach((p, i) => { p.seasonRank = i + 1; });
  }
  const byTeam = new Map<string, { value: number; top: string[] }>();
  const teamPicks = new Map<string, typeof picks>();
  for (const p of picks) teamPicks.set(p.teamId, [...(teamPicks.get(p.teamId) ?? []), p]);
  for (const [teamId, list] of teamPicks) {
    const scored = list.map((p) => ({ p, v: Math.max(0, p.ppg - (DRAFT_REPL[p.pos] ?? 0)) * p.gp })).sort((a, b) => b.v - a.v);
    byTeam.set(teamId, { value: scored.reduce((a, x) => a + x.v, 0), top: scored.slice(0, 3).map((x) => x.p.name) });
  }
  return { picks, byTeam };
}
