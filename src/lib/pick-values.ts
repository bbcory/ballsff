/**
 * What a rookie pick is worth (pure). Replaces the one fixed curve every class shared.
 *
 * Three things set a pick's value, in this order:
 * 1. The market, per class. The dynasty value feed prices picks from real trades, by class
 *    year and by early / mid / late ("2027 1st (Early)", "2028 1st"). That sets how much a
 *    class is worth and how fast it falls off, on the same scale as player values. A strong
 *    class costs more than a weak one because people pay more for it.
 * 2. The class itself, pick by pick. For the class with a mock, the rookie order in the
 *    league's format says where the tiers are. Players who stand above the class's own smooth
 *    fall-off lift their picks; the picks after a cliff drop. Five elite players and then a
 *    gap means 1.06 is worth much less than 1.05, not one step less. This only moves value
 *    around inside a round: the round's average stays what the market says.
 * 3. Shape. Between market points the curve is a ratio per pick (exponential), never a
 *    straight line, so the first picks of a round separate and the back half flattens.
 *
 * With no market prices at all it falls back to the old formula (`legacyPickValue`).
 */

export type PickTier = "early" | "mid" | "late";
export interface MarketPick { season: number; round: number; tier: PickTier | null; slot: number | null; value: number; sf: number }

/** One market row's name into a pick: "2027 1st (Early)", "2028 2nd", "2027 Pick 1.03". */
export function parseMarketPick(name: string, value: number, sf: number): MarketPick | null {
  const n = String(name ?? "").trim();
  if (!(value > 0)) return null;
  const exact = /^(\d{4})\s+Pick\s+(\d)\.(\d{1,2})$/i.exec(n);
  if (exact) return { season: Number(exact[1]), round: Number(exact[2]), tier: null, slot: Number(exact[3]), value, sf: sf > 0 ? sf : value };
  const m = /^(\d{4})\s+(\d)(?:st|nd|rd|th)(?:\s*\((Early|Mid|Late)\))?$/i.exec(n);
  if (!m) return null;
  return { season: Number(m[1]), round: Number(m[2]), tier: m[3] ? (m[3].toLowerCase() as PickTier) : null, slot: null, value, sf: sf > 0 ? sf : value };
}

/** The curve the app used before Dec 2026, kept as the fallback and for old records. */
export function legacyPickValue(round: number, slotPct: number | null, seasonsOut: number) {
  const pct = slotPct === null ? 0.5 : Math.min(1, Math.max(0, slotPct));
  return Math.round(7200 * Math.pow(0.52, round - 1) * (1 - 0.55 * pct) * Math.pow(0.86, Math.max(0, seasonsOut)));
}

export interface ClassCurve {
  season: number;
  teams: number;
  rounds: number;
  /** Value of every pick, first overall first (rounds × teams). */
  values: number[];
  /** market+class: market prices shaped by the mock. market: market prices only. model: no market prices, old formula. */
  source: "market+class" | "market" | "model";
  /** Picks where the class drops hardest, as overall picks (1-based): "the cliff after pick 5". */
  cliffs: number[];
}

const TIER_AT: Record<PickTier, number> = { early: 1 / 6, mid: 1 / 2, late: 5 / 6 };
/** Early and late against mid when a class is only priced by round (typical of the market's own tiers). */
const TIER_RATIO = { early: 1.45, late: 0.8 };
/** One more year out, when the market has no price for that class at all. */
const YEAR_OUT = 0.84;
/** Each round past the last one the market prices. */
const NEXT_ROUND = 0.5;
/** How hard the mock's tiers move value inside a round, and the most one pick can move. */
const CLASS_PULL = 0.85;
const CLASS_MAX = 0.42;

const lerpLog = (x: number, x0: number, v0: number, x1: number, v1: number) => Math.exp(Math.log(v0) + ((x - x0) / (x1 - x0)) * (Math.log(v1) - Math.log(v0)));

/** Market points for one class as (position, value): position = round − 1 + how far through the round. */
function anchorsFor(season: number, superflex: boolean, market: MarketPick[], teams: number, rounds: number): { x: number; v: number }[] | null {
  const val = (p: MarketPick) => (superflex ? p.sf : p.value);
  const tiered = market.filter((p) => p.tier && val(p) > 0);
  // Early/late against mid from whichever class the market does split, for classes priced by round only.
  const ratio = (tier: "early" | "late") => {
    const rs = tiered.filter((p) => p.tier === tier).flatMap((p) => {
      const mid = tiered.find((q) => q.season === p.season && q.round === p.round && q.tier === "mid");
      return mid ? [val(p) / val(mid)] : [];
    });
    return rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : TIER_RATIO[tier];
  };
  const seasons = [...new Set(market.map((p) => p.season))].sort((a, b) => a - b);
  if (!seasons.length) return null;
  // No price for this class: the nearest priced class, a step down (or up) per year apart.
  const from = seasons.includes(season) ? season : seasons.reduce((best, s) => (Math.abs(s - season) < Math.abs(best - season) ? s : best), seasons[0]!);
  const scale = Math.pow(YEAR_OUT, season - from);
  const rows = market.filter((p) => p.season === from);
  const out: { x: number; v: number }[] = [];
  let last: number | null = null;
  for (let r = 1; r <= rounds; r++) {
    const inRound = rows.filter((p) => p.round === r && val(p) > 0);
    const exact = inRound.filter((p) => p.slot != null);
    const tiers = inRound.filter((p) => p.tier);
    const plain = inRound.find((p) => !p.tier && p.slot == null);
    if (exact.length >= 3) for (const p of exact) out.push({ x: r - 1 + (Math.min(teams, p.slot!) - 0.5) / teams, v: val(p) * scale });
    else if (tiers.length) {
      const mid = tiers.find((p) => p.tier === "mid");
      for (const t of ["early", "mid", "late"] as const) {
        const row = tiers.find((p) => p.tier === t);
        const v = row ? val(row) : mid ? val(mid) * (t === "mid" ? 1 : ratio(t)) : null;
        if (v) out.push({ x: r - 1 + TIER_AT[t], v: v * scale });
      }
    } else if (plain) for (const t of ["early", "mid", "late"] as const) out.push({ x: r - 1 + TIER_AT[t], v: val(plain) * (t === "mid" ? 1 : ratio(t)) * scale });
    else if (last != null) for (const t of ["early", "mid", "late"] as const) out.push({ x: r - 1 + TIER_AT[t], v: last * NEXT_ROUND * (t === "mid" ? 1 : ratio(t)) });
    else continue;
    const mids = out.filter((a) => Math.floor(a.x) === r - 1);
    last = mids.reduce((a, b) => a + b.v, 0) / Math.max(1, mids.length);
  }
  if (out.length < 2) return null;
  out.sort((a, b) => a.x - b.x);
  // The market sometimes prices a late pick above the next round's early one; a pick is never worth less than a later pick.
  for (let i = out.length - 2; i >= 0; i--) out[i]!.v = Math.max(out[i]!.v, out[i + 1]!.v);
  return out;
}

/**
 * Every pick of one class. `classScores` is the rookie order's scores for this class in the
 * league's format, best first (from the weekly mock); leave it out for classes with no mock.
 */
export function buildClassCurve(input: { season: number; nextClass: number; teams: number; rounds: number; superflex: boolean; market: MarketPick[]; classScores?: number[] | null }): ClassCurve {
  const teams = Math.max(2, Math.floor(input.teams)), rounds = Math.max(1, Math.floor(input.rounds));
  const n = teams * rounds;
  const anchors = anchorsFor(input.season, input.superflex, input.market, teams, rounds);
  if (!anchors) {
    const out = Math.max(0, input.season - input.nextClass);
    return { season: input.season, teams, rounds, source: "model", cliffs: [], values: Array.from({ length: n }, (_, k) => legacyPickValue(Math.floor(k / teams) + 1, (k % teams) / (teams - 1), out)) };
  }
  // Base: ratio-per-pick between market points. Before the first point the fall is steeper
  // (the first pick is worth clearly more than the average early pick); after the last it keeps its slope.
  const at = (x: number) => {
    const a0 = anchors[0]!, a1 = anchors[1]!, z1 = anchors[anchors.length - 1]!, z0 = anchors[anchors.length - 2]!;
    if (x <= a0.x) return a0.v * Math.pow(a0.v / a1.v, (1.6 * (a0.x - x)) / (a1.x - a0.x));
    if (x >= z1.x) return z1.v * Math.pow(z1.v / z0.v, (x - z1.x) / Math.max(1e-6, z1.x - z0.x));
    const i = anchors.findIndex((a) => a.x >= x);
    const lo = anchors[i - 1]!, hi = anchors[i]!;
    return hi.x === lo.x ? hi.v : lerpLog(x, lo.x, lo.v, hi.x, hi.v);
  };
  const base = Array.from({ length: n }, (_, k) => at(Math.floor(k / teams) + ((k % teams) + 0.5) / teams));
  let values = base.slice();
  let source: ClassCurve["source"] = "market";
  const cliffs: number[] = [];

  const scores = (input.classScores ?? []).filter((s) => s > 0).slice(0, n);
  if (scores.length >= Math.min(n, teams + 2)) {
    // Each player against the class's own smooth fall-off (a straight line through log score).
    const m = scores.length, ys = scores.map((s) => Math.log(s));
    const mx = (m - 1) / 2, my = ys.reduce((a, b) => a + b, 0) / m;
    const slope = ys.reduce((a, y, i) => a + (i - mx) * (y - my), 0) / ys.reduce((a, _y, i) => a + (i - mx) ** 2, 0);
    const lift = ys.map((y, i) => Math.max(-CLASS_MAX, Math.min(CLASS_MAX, CLASS_PULL * (y - (my + slope * (i - mx))))));
    values = base.map((v, k) => v * Math.exp(lift[k] ?? lift[m - 1] ?? 0));
    // Value moves inside a round only: each round keeps the average the market gave it.
    for (let r = 0; r < rounds; r++) {
      const idx = Array.from({ length: teams }, (_, s) => r * teams + s);
      const want = idx.reduce((a, k) => a + base[k]!, 0), got = idx.reduce((a, k) => a + values[k]!, 0);
      for (const k of idx) values[k] = (values[k]! * want) / got;
    }
    source = "market+class";
    // The biggest drops from one rookie to the next, where they are well past the class's usual step.
    const steps = ys.slice(0, Math.min(m - 1, teams * 2)).map((y, i) => ({ after: i + 1, drop: y - ys[i + 1]! }));
    const usual = steps.reduce((a, s) => a + s.drop, 0) / Math.max(1, steps.length);
    cliffs.push(...steps.filter((s) => s.drop > Math.max(0.12, usual * 2.2)).sort((a, b) => b.drop - a.drop).slice(0, 2).map((s) => s.after).sort((a, b) => a - b));
  }
  // A pick is never worth less than the one after it.
  for (let k = n - 2; k >= 0; k--) values[k] = Math.max(values[k]!, values[k + 1]!);
  return { season: input.season, teams, rounds, source, cliffs, values: values.map((v) => Math.round(v)) };
}

/** A pick's value on a class curve. slotPct: 0 = first pick of the round, 1 = last; null = slot unknown (the round's middle). */
export function curveValue(curve: ClassCurve, round: number, slotPct: number | null): number {
  const r = Math.min(curve.rounds, Math.max(1, Math.floor(round)));
  // Rounds past the curve (a league that added rounds): each one a step below the last.
  const past = Math.max(0, Math.floor(round) - curve.rounds);
  const row = curve.values.slice((r - 1) * curve.teams, r * curve.teams);
  const pos = (slotPct === null ? 0.5 : Math.min(1, Math.max(0, slotPct))) * (curve.teams - 1);
  const lo = Math.floor(pos), hi = Math.min(curve.teams - 1, lo + 1);
  const v = row[lo]! + (row[hi]! - row[lo]!) * (pos - lo);
  return Math.round(v * Math.pow(NEXT_ROUND, past));
}

/** The spread shown for a pick whose slot isn't known yet. */
export function curveRange(curve: ClassCurve, round: number, slotPct: number | null) {
  const mid = curveValue(curve, round, slotPct);
  if (slotPct !== null) return { low: mid, mid, high: mid };
  return { low: curveValue(curve, round, 0.95), mid, high: curveValue(curve, round, 0.05) };
}

/** One line on how a class's picks are priced, for the Picks screen. */
export function curveNote(curve: ClassCurve): string {
  const slot = (k: number) => `${Math.floor((k - 1) / curve.teams) + 1}.${String(((k - 1) % curve.teams) + 1).padStart(2, "0")}`;
  if (curve.source === "model") return `${curve.season} picks use the app's standard chart: there are no market prices for this class yet.`;
  const first = curve.values[0]!, last1 = curve.values[curve.teams - 1]!;
  const spread = `In round 1, ${slot(1)} is worth ${(first / Math.max(1, last1)).toFixed(1)}× the ${slot(curve.teams)}.`;
  if (curve.source === "market") return `${curve.season} picks are priced from real dynasty trades for that class. ${spread}`;
  const cliff = curve.cliffs.length ? ` The class drops hardest after ${curve.cliffs.map((k) => slot(k)).join(" and ")}, so picks past there are worth less.` : " This class falls off evenly, with no big gap between tiers.";
  return `${curve.season} picks are priced from real dynasty trades and shaped by this week's rookie order. ${spread}${cliff}`;
}
