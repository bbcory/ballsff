/**
 * Rebuild MLB — money. Pure.
 *
 * Baseball has no salary cap. What limits a club is its owner's budget and the luxury tax: a tax on
 * payroll over a line ($244M in 2026), counted on each contract's average yearly value, rising with
 * every season in a row a club stays over (rules.ts has the real rates).
 *
 * A player's pay follows his service time: the minimum until he has three years (or is a Super Two),
 * then arbitration for up to three or four winters, then free agency after six. Contracts are
 * guaranteed. Values here use one scale for everything: wins above replacement, priced at what a win
 * costs on the open market.
 */
import { ageIn, ovrFromWar, warOf } from "./ratings";
import { fortyCount, orgOf, serviceYears } from "./roster";
import { RULES, minSalary, taxLine, taxOwed } from "./rules";
import type { MlbSave } from "./season";
import { CEILING_BONUS, peakAge, traitOf } from "./traits";
import { isPitcherPos, type MContract, type MPlayer } from "./types";

/** What a win costs on the open market ($K), growing about 4% a year from 2027. */
export const winPrice = (season: number) => Math.round(9500 * Math.pow(1.04, Math.max(0, season - 2027)));
/** Player benefits and the rest of the 40-man that count toward the tax ($K). */
export const TAX_EXTRAS = 19500;

/** Wins above replacement an overall is worth over a full season in his role. */
export function warFromOvr(ovr: number, p: Pick<MPlayer, "p">): number {
  return p.p === "RP" ? (ovr - 60) / 15 : (ovr - 60) / 6;
}

/** His salary in a season ($K): a guaranteed year, an option year (assumed picked up), or 0. */
export function salaryIn(p: MPlayer, season: number): number {
  const c = p.c;
  if (!c) return 0;
  const i = season - c.s;
  if (i < 0) return 0;
  if (i < c.y.length) return c.y[i] as number;
  const o = c.o?.find((x) => x.y === season);
  return o ? o.sal : 0;
}
/** Seasons left on his deal after this one (guaranteed only). */
export const yearsLeft = (p: MPlayer, season: number) => (p.c && p.c.k === "deal" ? Math.max(0, p.c.s + p.c.y.length - 1 - season) : 0);
/** The last season his club controls him: his contract's end or his sixth year of service, whichever is later. */
export function controlThrough(p: MPlayer, season: number): number {
  const byService = season + Math.max(0, Math.ceil((RULES.freeAgencyYears * RULES.serviceYear - p.sv) / RULES.serviceYear) - 1);
  const byDeal = p.c && p.c.k === "deal" ? p.c.s + p.c.y.length - 1 + (p.c.o?.filter((o) => o.k === "club").length ?? 0) : season;
  if (!p.r40 && p.sv === 0) return season + 6 + Math.max(0, p.lv - 1);
  return Math.max(byService, byDeal);
}

export interface Payroll {
  /** This season's salaries for the 40-man, and money owed to players who are gone. */
  salaries: number;
  owed: number;
  total: number;
  /** What counts toward the tax (average yearly values plus benefits), the line, and the bill. */
  taxable: number;
  line: number;
  tax: number;
  budget: number;
  room: number;
}

export function payrollOf(save: MlbSave, t: number, season = save.season): Payroll {
  let salaries = 0;
  let aav = 0;
  for (const p of orgOf(save, t)) {
    if (!p.r40 || !p.c) continue;
    const s = salaryIn(p, season);
    if (!s) continue;
    salaries += s;
    aav += p.c.k === "deal" ? p.c.aav : s;
  }
  const owed = save.owed.filter((o) => o.t === t && o.y === season).reduce((n, o) => n + o.amt, 0);
  const taxable = aav + owed + TAX_EXTRAS;
  const team = save.teams[t];
  const tax = taxOwed(taxable, season, team?.taxYrs ?? 0);
  const budget = team?.budget ?? 0;
  return { salaries, owed, total: salaries + owed, taxable, line: taxLine(season), tax, budget, room: budget - salaries - owed - tax };
}

/** Committed money by season for the payroll bar: guaranteed deals, likely arbitration raises, minimum-salary players. */
export function commitments(save: MlbSave, t: number, years = 4): { y: number; deals: number; arb: number; min: number; owed: number; line: number }[] {
  const out: { y: number; deals: number; arb: number; min: number; owed: number; line: number }[] = [];
  for (let k = 0; k < years; k++) {
    const y = save.season + k;
    let deals = 0, arb = 0, min = 0;
    for (const p of orgOf(save, t)) {
      if (!p.r40) continue;
      if (p.c?.k === "deal" && y - p.c.s < p.c.y.length) deals += p.c.y[y - p.c.s] as number;
      else if (k === 0) { if (p.c?.k === "arb") arb += salaryIn(p, y); else min += salaryIn(p, y); }
      else if (controlThrough(p, save.season) >= y) {
        const sy = serviceYears(p) + k;
        if (sy >= RULES.arbitrationYears) arb += arbSalary(save, p, Math.min(4, Math.floor(sy) - 2), y);
        else min += minSalary(y);
      }
    }
    out.push({ y, deals, arb, min, owed: save.owed.filter((o) => o.t === t && o.y === y).reduce((n, o) => n + o.amt, 0), line: taxLine(y) });
  }
  return out;
}

// ---------------------------------------------------------------- what a player will be

/** His expected overall `k` seasons from now: rising toward his ceiling until his peak, falling after it. */
export function ovrIn(save: MlbSave, p: MPlayer, k: number): number {
  const age = ageIn(p.bd, save.season);
  const peak = peakAge(save.seed, p);
  if (k <= 0) return p.ovr;
  const then = age + k;
  let ovr = p.ovr;
  if (age < peak) {
    const share = Math.min(1, k / Math.max(1, peak - age));
    ovr = p.ovr + (p.pot - p.ovr) * share * 0.85;
  }
  const fallFrom = Math.max(peak + 2, age, 30);
  if (then > fallFrom) {
    const yrs = then - fallFrom;
    ovr -= yrs * (isPitcherPos(p.p) ? 1.5 : 1.3) + Math.max(0, then - 34) * 0.9;
  }
  return ovr;
}

/** The pay a free agent asks for: years and average yearly value ($K), from what he should produce over the deal. */
export function marketAsk(save: MlbSave, p: MPlayer): { years: number; aav: number } {
  const age = ageIn(p.bd, save.season);
  const war0 = Math.max(0, warFromOvr(p.ovr, p));
  const years = Math.max(1, Math.min(war0 >= 5 ? 10 : war0 >= 3.5 ? 7 : war0 >= 2.5 ? 5 : war0 >= 1.5 ? 3 : war0 >= 0.8 ? 2 : 1, Math.round(36 - age)));
  let total = 0;
  // Clubs pay less per win for players in their mid-thirties: they miss more time.
  const durable = age >= 36 ? 0.7 : age >= 34 ? 0.85 : 1;
  for (let k = 0; k < years; k++) total += Math.max(0.1, warFromOvr(ovrIn(save, p, k), p)) * durable * winPrice(save.season + k);
  // Stars are paid above the straight rate; bench players and relievers below it.
  const premium = war0 >= 4.5 ? 1.12 : war0 >= 2 ? 1 : 0.8;
  const aav = Math.max(minSalary(save.season), Math.round(((total / years) * premium * (save.price ?? 1)) / 50) * 50);
  return { years, aav };
}

/** An arbitration salary ($K): a rising share of what his production is worth, never less than a raise on last year. */
export function arbSalary(save: MlbSave, p: MPlayer, arbYear: number, season = save.season): number {
  const war = Math.max(0, warOf(p, save.env));
  const share = [0, 0.25, 0.4, 0.6, 0.72][Math.max(1, Math.min(4, arbYear))] as number;
  const prev = salaryIn(p, season - 1);
  const raw = minSalary(season) + war * winPrice(season) * share;
  return Math.round(Math.min(34000, Math.max(raw, prev * 1.12, minSalary(season) + 200)) / 25) * 25;
}

/** Which arbitration year he is in this winter (0 = not eligible): three to six years of service, or a Super Two. */
export function arbYearOf(save: MlbSave, p: MPlayer): number {
  const y = serviceYears(p);
  if (y >= RULES.freeAgencyYears) return 0;
  if (y >= RULES.arbitrationYears) return Math.min(4, Math.floor(y) - 2 + (p.s2 ? 1 : 0));
  return p.s2 ? 1 : 0;
}

/** Mark this winter's Super Twos: the top 22% by service of the players with two to three years and 86 days last season. */
export function markSuperTwos(save: MlbSave) {
  const group = save.players.filter((p) => p.t >= 0 && p.r40 && p.sv >= 2 * RULES.serviceYear && p.sv < 3 * RULES.serviceYear && (p.sd ?? RULES.serviceYear) >= RULES.superTwoDays).sort((a, b) => b.sv - a.sv);
  const n = Math.round(group.length * RULES.superTwoShare);
  group.slice(0, n).forEach((p) => (p.s2 = 1));
}

// ---------------------------------------------------------------- trade value

/**
 * What a player is worth to a club in a trade ($K): everything he should produce while they control him,
 * priced at the market rate, less what he will be paid. A star on a cheap deal is worth a fortune, an
 * overpaid veteran is worth less than nothing, and a prospect is worth his chance of becoming a regular.
 */
export function surplusValue(save: MlbSave, p: MPlayer): number {
  const season = save.season;
  const through = controlThrough(p, season);
  const age = ageIn(p.bd, season);
  const inMinors = !p.r40 || (p.lv > 0 && p.sv < RULES.serviceYear);
  // Prospects: years until he arrives, then six seasons of control, weighted by the chance he makes it.
  if (inMinors && p.sv < RULES.serviceYear) {
    const eta = Math.max(0, Math.min(5, Math.round((p.lv === 0 ? 0 : p.lv) * 1.05 - Math.max(0, age - 22) * 0.4)));
    const ceiling = p.pot + CEILING_BONUS[traitOf(p)] * 0;
    const peakWar = Math.max(0, warFromOvr(ceiling, p));
    const nowWar = warFromOvr(p.ovr, p);
    // The further his ceiling is from what he is today, the less often he gets there.
    const gap = Math.max(0, ceiling - p.ovr);
    const odds = Math.max(0.08, Math.min(0.92, 0.95 - gap * 0.021 - Math.max(0, age - 24) * 0.05));
    let v = 0;
    for (let k = 0; k < 6; k++) {
      const war = Math.max(0, nowWar + (peakWar - nowWar) * Math.min(1, (k + 1) / 3)) * odds + Math.max(0, nowWar) * (1 - odds) * 0.3;
      const pay = k < 3 ? minSalary(season + eta + k) : war * winPrice(season + eta + k) * ([0.25, 0.4, 0.6][k - 3] as number);
      v += (war * winPrice(season + eta + k) - pay) * Math.pow(0.92, eta + k);
    }
    // A minor leaguer costs nothing to keep, so he is never worth less than nothing.
    return Math.max(0, Math.round(v));
  }
  let v = 0;
  // A player at the top of the scale (a two-way star) produces more than a 99 can show.
  const beyond = p.ovr >= 99 ? Math.max(0, warOf(p, save.env) - warFromOvr(99, p)) : 0;
  // Deferred money: when a deal's listed salaries run well above its tax value, the tax value is the real yearly cost.
  const deferred = p.c?.k === "deal" && p.c.y.length > 0 && p.c.y.reduce((a, b) => a + b, 0) / p.c.y.length > p.c.aav * 1.2;
  for (let y = season; y <= through; y++) {
    const k = y - season;
    // Below replacement level he simply doesn't play: the floor is zero, not negative.
    const war = Math.max(0, warFromOvr(ovrIn(save, p, k), p)) + beyond * Math.pow(0.85, k);
    let pay = deferred && p.c && y - p.c.s < p.c.y.length ? p.c.aav : salaryIn(p, y);
    if (!pay) {
      const sy = serviceYears(p) + k;
      pay = sy >= RULES.arbitrationYears ? Math.max(0, war) * winPrice(y) * ([0.25, 0.4, 0.6, 0.72][Math.min(3, Math.floor(sy) - 3)] as number) + minSalary(y) : minSalary(y);
    }
    // A guaranteed deal has to be paid whatever he does; a year-to-year player can simply be let go.
    const guaranteed = p.c?.k === "deal" && y - p.c.s < p.c.y.length;
    const worth = war * winPrice(y) - pay;
    v += (guaranteed ? worth : Math.max(0, worth)) * Math.pow(0.94, k);
  }
  return Math.round(v);
}

// ---------------------------------------------------------------- signing

export interface Offer {
  years: number;
  aav: number;
}
export const offerTotal = (o: Offer) => o.years * o.aav;
export function makeContract(season: number, o: Offer): MContract {
  return { s: season, y: Array.from({ length: o.years }, () => o.aav), aav: o.aav, k: "deal" };
}

/** How a free agent scores an offer from a club (higher is better), and the least he would take right now. */
export function offerScore(save: MlbSave, p: MPlayer, t: number, o: Offer): number {
  const ask = marketAsk(save, p);
  const team = save.teams[t];
  const r = save.rec[t];
  const pct = r && r.w + r.l > 20 ? r.w / (r.w + r.l) : team ? team.w / Math.max(1, team.w + team.l) : 0.5;
  // Money first: total dollars, with long deals discounted a little. Then winning and the size of the market.
  const money = (o.aav * (1 + 0.82 * (Math.min(o.years, ask.years + 2) - 1))) / (ask.aav * (1 + 0.82 * (ask.years - 1)));
  return money * (1 + (pct - 0.5) * 0.35 + ((team?.mkt ?? 3) - 3) * 0.012);
}

/** Sign a free agent to a deal. Returns a plain reason when it can't be done. */
export function signPlayer(save: MlbSave, p: MPlayer, t: number, o: Offer): { ok: boolean; why?: string } {
  if (p.t !== -1) return { ok: false, why: `${p.n} isn't a free agent.` };
  if (fortyCount(save, t) >= RULES.fortyMan) return { ok: false, why: "The 40-man roster is full. Make room first." };
  p.t = t;
  p.r40 = 1;
  p.lv = 0;
  p.c = makeContract(save.season, o);
  p.opt = serviceYears(p) >= RULES.consentYears ? 0 : p.opt;
  delete p.out;
  save.rev++;
  save.moves.push({ y: save.season, d: save.day, t, k: "sign", id: p.id, note: `Signed for ${o.years} year${o.years === 1 ? "" : "s"}, ${fmtMoney(o.aav)} a year.` });
  return { ok: true };
}

/** "$12.5M", "$800K". */
export function fmtMoney(k: number): string {
  const a = Math.abs(k);
  const sign = k < 0 ? "-" : "";
  if (a >= 1000) return `${sign}$${(a / 1000).toFixed(a >= 100000 ? 0 : 1).replace(/\.0$/, "")}M`;
  return `${sign}$${Math.round(a)}K`;
}
export const _ovrFromWar = ovrFromWar;
