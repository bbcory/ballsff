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
  /** Players each team got by trade, commissioner move or draft — never counted as pickups. */
  tradedIn: Map<string, Set<string>>;
  whatIf: { teamId: string; draftedPf: number; movesWins: number; movesPoints: number }[];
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
  };
  const S = new Map<string, T>(teams.map((t) => [t.id, {
    id: t.id, pf: 0, pa: 0, w: 0, l: 0, apW: 0, apL: 0, overProj: 0, bench: 0, actualStart: 0, optimal: 0, costly: 0, costlyWeeks: [],
    toughLosses: 0, luckyWins: 0, streak: 0, bestStreak: 0, scores: [], pickupPts: 0, pickupTop: null, marginSum: 0, closeW: 0, closeL: 0,
  }]));
  const drafted = new Map<string, Set<string>>();
  for (const p of input.draft) if (p.playerId) (drafted.get(p.teamId) ?? drafted.set(p.teamId, new Set()).get(p.teamId)!).add(p.playerId);

  // How each team got each player, from week-to-week roster snapshots:
  // on the roster in the first week = draft; arrived straight from another
  // league team = trade; arrived from nobody's roster = waiver/free agent.
  const ownerAt = new Map<string, Map<string, string>>(); // week -> player -> team
  for (const w of weeks) {
    const m = new Map<string, string>();
    for (const t of teams) { const l = input.lineup(t.id, w); if (l) for (const id of [...l.starters, ...l.bench, ...(l.ir ?? [])]) m.set(id, t.id); }
    ownerAt.set(w, m);
  }
  // A week's snapshot only proves "on nobody's roster" when every team's saved roster is full.
  const complete = new Map<string, boolean>();
  for (const w of weeks) {
    const sizes = teams.map((t) => { const l = input.lineup(t.id, w); return l ? l.starters.length + l.bench.length + (l.ir?.length ?? 0) : 0; });
    const max = Math.max(0, ...sizes);
    complete.set(String(w), max > 0 && sizes.every((n) => n >= max * 0.9));
  }
  const how = new Map<string, "draft" | "trade" | "pickup">(); // `${team}:${player}` for the current stint
  const acquiredHow = (t: string, id: string, w: number): "draft" | "trade" | "pickup" => {
    const i = weeks.indexOf(w);
    const prevW = i > 0 ? weeks[i - 1]! : null;
    const prevOwner = prevW !== null ? ownerAt.get(prevW)?.get(id) : undefined;
    const key = `${t}:${id}`;
    if (prevOwner === t && how.has(key)) return how.get(key)!;
    let v: "draft" | "trade" | "pickup";
    if (drafted.get(t)?.has(id) || input.tradedIn.get(t)?.has(id)) v = drafted.get(t)?.has(id) ? "draft" : "trade";
    else if (prevW === null) v = "draft";
    else if (prevOwner && prevOwner !== t) v = "trade";
    // Only a full roster snapshot the week before proves he came off waivers/free agency.
    else if (!complete.get(String(prevW))) v = "draft";
    // Drafted by someone and never seen on a roster since — the snapshot missed him, not a pickup.
    else if (input.draft.some((d) => d.playerId === id) && !weeks.slice(0, i).some((x) => ownerAt.get(x)?.has(id))) v = "trade";
    else v = "pickup";
    how.set(key, v);
    return v;
  };

  const moments = { boom: [] as AwardRow[], dud: [] as AwardRow[], high: [] as AwardRow[], low: [] as AwardRow[], nail: [] as AwardRow[], beat: [] as AwardRow[], benchBomb: [] as AwardRow[], playerWeek: [] as AwardRow[] };
  const pickupByTeam = new Map<string, Map<string, { name: string; pts: number }>>();

  for (const w of weeks) {
    const wk = teams.map((t) => ({ t: t.id, s: input.score(t.id, w) })).filter((x): x is { t: string; s: { actual: number; projected: number } } => !!x.s);
    const median = [...wk].map((x) => x.s.actual).sort((a, b) => a - b)[Math.floor(wk.length / 2)] ?? 0;
    for (const { t, s } of wk) {
      const st = S.get(t)!;
      const o = opp(t, w);
      const os = o ? input.score(o, w) : null;
      st.pf += s.actual;
      st.scores.push(s.actual);
      if (s.projected > 0) {
        st.overProj += s.actual - s.projected;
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
        for (const id of [...lu.bench, ...(lu.ir ?? [])]) acquiredHow(t, id, w);
        for (const id of lu.starters) {
          const p = input.facts.get(id);
          const v = pts(id, w);
          if (p && v > 0) moments.playerWeek.push({ teamId: t, value: r1(v), display: f1(v), detail: `${p.name} · Wk ${w}` });
          if (acquiredHow(t, id, w) === "pickup" && v > 0) {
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
    awards.push({
      key: "draft-genius", category: "draft", title: "Draft Genius", blurb: "Most points the drafted roster would have scored on its own (projection-set lineups).",
      rows: teams.map((t) => ({ teamId: t.id, value: wi.get(t.id)?.draftedPf ?? 0, display: f1(wi.get(t.id)?.draftedPf ?? 0) })).sort((a, b) => b.value - a.value),
    });
    const playerTotal = (id: string) => weeks.reduce((a, w) => a + pts(id, w), 0);
    const rounds = Math.max(...input.draft.map((p) => p.round));
    const lateFrom = Math.max(2, Math.ceil(rounds * 0.4));
    const late = input.draft.filter((p) => p.playerId && p.round >= lateFrom).map((p) => ({ p, t: playerTotal(p.playerId!) }));
    awards.push(moment("steal", "draft", "Steal of the Draft", `Best season so far from a pick in round ${lateFrom} or later.`,
      late.map(({ p, t }) => ({ teamId: p.teamId, value: r1(t), display: `${f1(t)} pts`, detail: `${input.facts.get(p.playerId!)?.name ?? p.name} · Rd ${p.round} (#${p.overall})` }))));
    const early = input.draft.filter((p) => p.playerId && p.round <= 3).map((p) => ({ p, t: playerTotal(p.playerId!) }));
    awards.push(moment("bust", "draft", "Biggest Bust", "Fewest points from a top-three-round pick.",
      early.map(({ p, t }) => ({ teamId: p.teamId, value: r1(t), display: `${f1(t)} pts`, detail: `${input.facts.get(p.playerId!)?.name ?? p.name} · Rd ${p.round} (#${p.overall})` })), true));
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
  awards.push(team("waiver-wizard", "office", "Waiver Wire Wizard", "Most started points from players picked up off waivers or free agency.",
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

  return awards.filter((a) => a.rows.length > 0);
}
