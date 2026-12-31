/**
 * Rebuild NBA — the front office: the cap sheet, and every roster move with the league's money
 * rules applied (signing with cap room or an exception, waiving and stretching, two-way and
 * 10-day deals, G League assignments). Every "can't" comes back with the reason in plain words.
 */
import { arcadeOn } from "../arcade";
import { makeRng, mixSeed } from "../../games/rng";
import {
  DAY,
  levels,
  maxSalary,
  minCapHit,
  minSalary,
  OFFSEASON_MAX,
  RAISE_BIRD,
  RAISE_OTHER,
  ROSTER_MAX,
  ROSTER_MIN,
  salaryRun,
  stretchYears,
  taxBill,
  TWO_WAY_SLOTS,
  twoWaySalary,
  YEARS_BIRD,
  YEARS_OTHER,
  zoneOf,
  type CapZone,
  type Levels,
} from "./cba";
import { wantFor } from "./league";
import { handsOff, isUser, freeAgents, isHurt, pushNews, rosterOf, salaryIn, type NbaSave } from "./save";
import { askOf, playerValue } from "./value";
import { clamp, money, type NContract, type NPlayer } from "./types";

export type Result = { ok: true; note?: string } | { ok: false; why: string };
const no = (why: string): Result => ({ ok: false, why });

// ---------------------------------------------------------------- the cap sheet

/** Dead money on a team's books in a season. */
export function deadIn(save: NbaSave, t: number, season: number): number {
  let s = 0;
  for (const d of save.fo[t]!.dead) {
    const i = season - d.s;
    if (i >= 0 && i < d.y.length) s += d.y[i]!;
  }
  return s;
}

/** Team salary for a season: standard contracts plus dead money (two-way deals don't count). */
export function payroll(save: NbaSave, t: number, season = save.season): number {
  let s = deadIn(save, t, season);
  for (const p of save.players) if (p.t === t && p.r !== "tw") s += salaryIn(p, season);
  return s;
}

export interface CapSheet {
  lv: Levels;
  payroll: number;
  zone: CapZone;
  /** Cap room (negative = over the cap), and room under each line. */
  room: number;
  toTax: number;
  toApron1: number;
  toApron2: number;
  tax: number;
  repeater: boolean;
  hard: 0 | 1 | 2;
  std: number;
  tw: number;
  /** Payroll committed for this season and the next three. */
  years: number[];
  dead: number;
}

export function isRepeater(save: NbaSave, t: number): boolean {
  const s = save.season;
  return save.fo[t]!.taxed.filter((y) => y >= s - 4 && y < s).length >= 3;
}

export function capSheet(save: NbaSave, t: number): CapSheet {
  const lv = levels(save.cap);
  const pay = payroll(save, t);
  const roster = rosterOf(save, t);
  const repeater = isRepeater(save, t);
  return {
    lv,
    payroll: pay,
    zone: zoneOf(pay, lv),
    room: lv.cap - pay,
    toTax: lv.tax - pay,
    toApron1: lv.apron1 - pay,
    toApron2: lv.apron2 - pay,
    tax: taxBill(pay, save.cap, repeater),
    repeater,
    hard: save.fo[t]!.hard,
    std: roster.filter((p) => p.r !== "tw").length,
    tw: roster.filter((p) => p.r === "tw").length,
    years: [0, 1, 2, 3].map((i) => payroll(save, t, save.season + i)),
    dead: deadIn(save, t, save.season),
  };
}

/** Would this payroll break a hard cap the team is under? */
function hardCapBlock(save: NbaSave, t: number, after: number): string | null {
  const lv = levels(save.cap);
  const hard = save.fo[t]!.hard;
  if (hard === 1 && after > lv.apron1) return `You're locked under the first apron this season (${money(lv.apron1)}). This would put you ${money(after - lv.apron1)} over.`;
  if (hard === 2 && after > lv.apron2) return `You're locked under the second apron this season (${money(lv.apron2)}). This would put you ${money(after - lv.apron2)} over.`;
  return null;
}

export const rosterLimit = (save: NbaSave) => (save.phase === "off" ? OFFSEASON_MAX : ROSTER_MAX);
export const seasonShare = (save: NbaSave) => (save.phase === "off" ? 1 : clamp((DAY.close - Math.max(DAY.open, save.day)) / (DAY.close - DAY.open), 0.05, 1));

// ---------------------------------------------------------------- ways to sign

export type SignWay = "room" | "bird" | "mle" | "taxmle" | "roommle" | "bae" | "min" | "rookie" | "tw" | "d10";
export const WAY_NAME: Record<SignWay, string> = {
  room: "Cap room",
  bird: "Bird rights",
  mle: "Mid-level exception",
  taxmle: "Taxpayer mid-level",
  roommle: "Room mid-level",
  bae: "Bi-annual exception",
  min: "Minimum deal",
  rookie: "Rookie deal",
  tw: "Two-way deal",
  d10: "10-day deal",
};

export interface SignOption {
  way: SignWay;
  /** Most the first year can be this way ($K) and the longest the deal can run. */
  max: number;
  years: number;
  raise: number;
  /** Why it isn't available (if it isn't). */
  why?: string;
  /** What using it does to you. */
  cost?: string;
}

/** His own team's rights to go over the cap for him: the most it can pay in year one. */
export function birdMax(save: NbaSave, p: NPlayer, prevSalary: number): { max: number; years: number; label: string } {
  const top = maxSalary(save.cap, p.exp);
  // A restricted free agent coming off a rookie deal has been there three or four years: full rights.
  if (p.bird >= 3 || p.rfa !== undefined) return { max: top, years: YEARS_BIRD, label: "Full Bird rights" };
  if (p.bird === 2) return { max: Math.min(top, Math.max(Math.round(prevSalary * 1.75), Math.round(save.cap * 0.0765))), years: 4, label: "Early Bird rights" };
  return { max: Math.min(top, Math.max(Math.round(prevSalary * 1.2), minSalary(save.cap, p.exp))), years: 4, label: "Non-Bird rights" };
}

/** Every way a team could sign a free agent right now, with the ceiling for each. */
export function signOptions(save: NbaSave, t: number, p: NPlayer, opts: { own?: boolean | undefined; prev?: number | undefined } = {}): SignOption[] {
  const lv = levels(save.cap);
  const fo = save.fo[t]!;
  const pay = payroll(save, t);
  const out: SignOption[] = [];
  const share = seasonShare(save);
  const top = maxSalary(save.cap, p.exp);
  if (opts.own) {
    const b = birdMax(save, p, opts.prev ?? 0);
    out.push({ way: "bird", max: b.max, years: b.years, raise: p.bird >= 2 ? RAISE_BIRD : RAISE_OTHER, cost: `${b.label}: you can go over the cap to keep him.` });
  }
  const room = lv.cap - pay;
  if (room > minSalary(save.cap, p.exp)) out.push({ way: "room", max: Math.min(top, room), years: YEARS_OTHER, raise: RAISE_OTHER });
  const usedRoom = fo.mleKind === "room" || (room > lv.roomMle && !fo.mleKind);
  if (usedRoom) {
    const leftover = lv.roomMle - (fo.mleKind === "room" ? fo.mle : 0);
    if (leftover > 500) out.push({ way: "roommle", max: Math.round(leftover * share), years: 3, raise: RAISE_OTHER, cost: "For teams that used cap room." });
  } else {
    const fullLeft = lv.mle - (fo.mleKind === "full" ? fo.mle : fo.mleKind === "tax" ? lv.mle : 0);
    const taxLeft = lv.taxMle - (fo.mleKind === "tax" ? fo.mle : fo.mleKind === "full" ? fo.mle : 0);
    const mle: SignOption = { way: "mle", max: Math.round(Math.max(0, fullLeft) * share), years: 4, raise: RAISE_OTHER, cost: "Locks you under the first apron for the season." };
    if (fullLeft <= 500) mle.why = fo.mleKind === "tax" ? "You used the taxpayer mid-level this season." : "Already used this season.";
    else if (pay > lv.apron1) mle.why = "Only for teams under the first apron.";
    else if (fo.hard === 0 && pay + minSalary(save.cap, p.exp) > lv.apron1) mle.why = "It would put you over the first apron.";
    out.push(mle);
    const tm: SignOption = { way: "taxmle", max: Math.round(Math.max(0, taxLeft) * share), years: 2, raise: RAISE_OTHER, cost: "Locks you under the second apron for the season." };
    if (taxLeft <= 300) tm.why = "Mid-level money already used this season.";
    else if (pay > lv.apron2) tm.why = "Teams over the second apron lose the mid-level exception.";
    out.push(tm);
    const bae: SignOption = { way: "bae", max: Math.round(lv.bae * share), years: 2, raise: RAISE_OTHER, cost: "Every other season only. Locks you under the first apron." };
    if (fo.bae >= save.season - 1) bae.why = fo.bae === save.season ? "Already used this season." : "Used last season: it's every other year.";
    else if (pay > lv.apron1) bae.why = "Only for teams under the first apron.";
    out.push(bae);
  }
  out.push({ way: "min", max: minSalary(save.cap, p.exp), years: 2, raise: 0, cost: p.exp > 2 ? "A one-year deal only counts as a two-year veteran's minimum on your books." : undefined } as SignOption);
  return out;
}

/** Build a contract from a first-year salary. */
export function makeDeal(save: NbaSave, first: number, years: number, raise: number, extra: Partial<NContract> = {}): NContract {
  return { s: save.season, y: salaryRun(first, clamp(years, 1, 5), raise), at: save.day, ...extra };
}

/** Sign a free agent. `deal.y[0]` is the full-season first-year salary; in season he's paid for what's left. */
export function signPlayer(save: NbaSave, t: number, id: string, deal: NContract, way: SignWay): Result {
  const p = save.players.find((x) => x.id === id);
  if (!p) return no("Player not found.");
  if (p.t !== -1) return no(`${p.n} isn't a free agent.`);
  const fo = save.fo[t]!;
  const lv = levels(save.cap);
  const roster = rosterOf(save, t);
  const sandbox = t === save.team && save.settings.sandbox;
  if (way === "tw") {
    if (roster.filter((x) => x.r === "tw").length >= TWO_WAY_SLOTS) return no("All three two-way slots are full.");
    if (p.exp > 3) return no("Two-way deals are for players with three seasons or fewer.");
    if (save.phase === "po" || save.phase === "playin") return no("Two-way deals can't be signed in the playoffs.");
    p.c = { s: save.season, y: [twoWaySalary(save.cap)], k: "tw", at: save.day };
    p.t = t;
    p.r = "tw";
    p.twg = 0;
    p.bird = 0;
    p.want = 6;
    return { ok: true };
  }
  const std = roster.filter((x) => x.r !== "tw").length;
  if (std >= rosterLimit(save)) return no(`Your roster is full (${std} of ${rosterLimit(save)}). Waive or trade someone first.`);
  const share = way === "d10" ? 10 / 174 : seasonShare(save);
  const c: NContract = { ...deal, y: [...deal.y], s: save.season, at: save.day };
  if (way === "d10") {
    if (save.phase !== "reg" || save.day < DAY.tenDay) return no("10-day deals open on January 5.");
    c.y = [Math.round(minSalary(save.cap, p.exp) * share)];
    c.k = "d10";
    c.end = save.day + 10;
  } else {
    if (way === "min") {
      c.k = "min";
      c.y = c.y.slice(0, 2).map((_, i) => (i === 0 ? minCapHit(save.cap, p.exp, c.y.length) : minSalary(Math.round(save.cap * 1.07), p.exp + 1)));
    }
    c.y[0] = Math.round(c.y[0]! * share);
  }
  const hit = c.y[0]!;
  const pay = payroll(save, t);
  const after = pay + hit;
  if (!sandbox) {
    if (way === "bird" && p.own !== t && p.rfa !== t) return no("You don't hold his Bird rights.");
    const opts = signOptions(save, t, p, { own: way === "bird", prev: p.ls ?? 0 });
    if (way === "bird") {
      const b = opts.find((x) => x.way === "bird");
      if (b && hit > b.max + 5) return no(`With his rights you can go to ${money(b.max)} in the first year, no higher.`);
      if (b && c.y.length > b.years) return no(`The longest deal you can give him is ${b.years} years.`);
    }
    const o = opts.find((x) => x.way === way);
    if (way !== "d10" && way !== "rookie" && way !== "bird") {
      if (!o) return no(`${WAY_NAME[way]} isn't available to you right now.`);
      if (o.why) return no(o.why);
      if (hit > o.max + 5) return no(`${WAY_NAME[way]} tops out at ${money(o.max)} for the first year.`);
      if (c.y.length > o.years) return no(`${WAY_NAME[way]} deals run ${o.years} years at most.`);
    }
    // A computer team short of the league minimum can always add a minimum player.
    const block = way === "min" && !isUser(save, t) && std < ROSTER_MIN ? null : hardCapBlock(save, t, after);
    if (block) return no(block);
    if ((way === "mle" || way === "bae") && after > lv.apron1) return no("That would put you over the first apron, and this exception locks you under it.");
    if (way === "taxmle" && after > lv.apron2) return no("That would put you over the second apron, and this exception locks you under it.");
  }
  if (way === "mle") {
    fo.mle = (fo.mleKind === "full" ? fo.mle : 0) + Math.round(hit / share);
    fo.mleKind = "full";
    fo.hard = fo.hard === 1 ? 1 : 1;
  } else if (way === "taxmle") {
    fo.mle = (fo.mleKind ? fo.mle : 0) + Math.round(hit / share);
    fo.mleKind = fo.mleKind ?? "tax";
    if (fo.hard === 0) fo.hard = 2;
  } else if (way === "roommle") {
    fo.mle = (fo.mleKind === "room" ? fo.mle : 0) + Math.round(hit / share);
    fo.mleKind = "room";
  } else if (way === "bae") {
    fo.bae = save.season;
    fo.hard = 1;
  } else if (way === "room" && !fo.mleKind && save.phase === "off") {
    fo.mleKind = "room";
    fo.mle = 0;
  }
  p.c = c;
  p.t = t;
  p.r = "nba";
  if (way !== "bird") p.bird = 0;
  delete p.own;
  delete p.ls;
  p.want = Math.max(wantFor(p.ovr) - 3, 0);
  p.mo = clamp(p.mo + 8, 0, 100);
  delete p.rfa;
  return { ok: true };
}

// ---------------------------------------------------------------- letting go

export interface WaiveCost {
  /** Dead money by season from this one. */
  now: number[];
  /** The same money stretched. */
  stretched: number[];
  saved: number;
}

/** What waiving a player leaves on the books. */
export function waiveCost(save: NbaSave, p: NPlayer): WaiveCost {
  const c = p.c;
  if (!c || c.k === "tw" || c.k === "d10") return { now: [], stretched: [], saved: 0 };
  const i0 = save.season - c.s;
  const now: number[] = [];
  const beforeGuarantee = save.phase === "off" || save.day < DAY.guarantee;
  for (let i = i0; i < c.y.length; i++) {
    let amt = c.y[i]!;
    const ng = c.ng?.includes(i);
    if (i === i0) {
      // Money not guaranteed for this season comes off if he's waived before January 10 (he keeps what he's been paid).
      if (ng && beforeGuarantee) amt = save.phase === "off" ? 0 : Math.round(amt * (1 - (DAY.close - save.day) / (DAY.close - DAY.open)));
    } else if (ng || (c.opt === "T" && i === c.y.length - 1) || c.to?.includes(c.s + i)) amt = 0;
    now.push(amt);
  }
  const future = now.slice(1).reduce((s, v) => s + v, 0);
  const n = stretchYears(Math.max(1, now.length - 1));
  const stretched = [now[0] ?? 0];
  if (future > 0) for (let i = 0; i < n; i++) stretched.push(Math.round(future / n));
  const total = c.y.slice(i0).reduce((s, v) => s + v, 0);
  return { now, stretched, saved: total - now.reduce((s, v) => s + v, 0) };
}

export function waive(save: NbaSave, id: string, stretch = false): Result {
  const p = save.players.find((x) => x.id === id);
  if (!p || p.t < 0) return no("He isn't on a team.");
  const t = p.t;
  const cost = waiveCost(save, p);
  const y = stretch ? cost.stretched : cost.now;
  if (y.some((v) => v > 0)) save.fo[t]!.dead.push({ n: p.n, s: save.season, y });
  const team = save.teams[t]!;
  release(p);
  // A waived player in the buyout window can still play in the playoffs for someone else.
  if (t === save.team || p.ovr >= 76) pushNews(save, { k: "cut", t: `${team.n} waive ${p.n}`, tm: t, p: p.id });
  return { ok: true, note: y.reduce((s, v) => s + v, 0) > 0 ? `${money(y[0] ?? 0)} stays on this season's books.` : "Nothing stays on the books." };
}

/** Make a player a free agent (no cap effects). */
export function release(p: NPlayer) {
  p.t = -1;
  delete p.c;
  delete p.r;
  delete p.twg;
  delete p.rfa;
  p.bird = 0;
}

/** Turn a two-way player's deal into a standard minimum contract (needed for the playoffs). */
export function convertTwoWay(save: NbaSave, id: string, years = 2): Result {
  const p = save.players.find((x) => x.id === id);
  if (!p || p.r !== "tw") return no("He isn't on a two-way deal.");
  const std = rosterOf(save, p.t).filter((x) => x.r !== "tw").length;
  if (std >= rosterLimit(save)) return no("Your 15-man roster is full. Open a spot first.");
  const first = Math.round(minSalary(save.cap, p.exp) * seasonShare(save));
  const block = hardCapBlock(save, p.t, payroll(save, p.t) + first);
  if (block && !(p.t === save.team && save.settings.sandbox)) return no(block);
  const y = [first];
  if (years > 1) y.push(minSalary(Math.round(save.cap * 1.07), p.exp + 1));
  p.c = { s: save.season, y, k: "min", at: save.day, ...(years > 1 ? { ng: [1] } : {}) };
  p.r = "nba";
  delete p.twg;
  return { ok: true };
}

/** Send a player to the G League affiliate, or call him back up. */
export function assign(save: NbaSave, id: string, to: "gl" | "nba"): Result {
  const p = save.players.find((x) => x.id === id);
  if (!p || p.t < 0) return no("He isn't on your team.");
  if (p.r === "tw") return no("Two-way players already move between the two teams on their own.");
  if (to === "gl" && p.exp > 2) return no("Only players in their first three seasons can be sent down without their say-so.");
  p.r = to;
  return { ok: true };
}

// ---------------------------------------------------------------- computer teams

/** Would this free agent take a minimum deal now? Better players hold out for more early in the year. */
export function takesMinimum(save: NbaSave, p: NPlayer): boolean {
  const ask = askOf(save, p).sal;
  const min = minSalary(save.cap, p.exp);
  if (ask <= min * 1.4) return true;
  // The longer he sits unsigned, the lower he'll go.
  const patience = save.phase === "off" ? 0 : Math.max(0, (save.day - DAY.open) / 120);
  return ask <= min * (1.4 + patience * 3.2);
}

function needScore(roster: NPlayer[], p: NPlayer): number {
  const same = roster.filter((x) => x.p === p.p && x.r !== "tw").length;
  return p.ovr + (same <= 1 ? 4 : same === 2 ? 1.5 : same >= 4 ? -3 : 0) - Math.max(0, p.age - 31) * 0.8;
}

/** Keep a computer team's roster legal and stocked: 14–15 standard players, two-ways filled, a body at every position. */
export function aiUpkeep(save: NbaSave, t: number) {
  if (handsOff(save, t, "roster")) return;
  const lv = levels(save.cap);
  let roster = rosterOf(save, t);
  let std = roster.filter((p) => p.r !== "tw");
  // Too many: waive whoever costs least to lose.
  const limit = save.phase === "off" ? OFFSEASON_MAX : ROSTER_MAX;
  let guard = 0;
  while (std.length > limit && guard++ < 8) {
    const mode = save.fo[t]!.mode;
    const cut = [...std].sort((a, b) => playerValue(save, a, mode) + waiveCost(save, a).now.reduce((s, v) => s + v, 0) / 1500 - (playerValue(save, b, mode) + waiveCost(save, b).now.reduce((s, v) => s + v, 0) / 1500))[0]!;
    waive(save, cut.id);
    roster = rosterOf(save, t);
    std = roster.filter((p) => p.r !== "tw");
  }
  // Too few (or too many hurt to dress eight): sign the best help that will take the minimum.
  const healthy = std.filter((p) => !isHurt(p)).length;
  const want = save.phase === "off" ? ROSTER_MIN : healthy < 10 && std.length < ROSTER_MAX ? std.length + 1 : ROSTER_MIN;
  guard = 0;
  while (std.length < want && guard++ < 6) {
    const pay = payroll(save, t);
    let pool = freeAgents(save).filter((p) => p.id !== save.hold && !isHurt(p) && takesMinimum(save, p));
    // Somebody always takes a roster spot over sitting out.
    if (!pool.length) pool = freeAgents(save).filter((p) => p.id !== save.hold && !isHurt(p) && p.ovr <= 72);
    if (!pool.length) break;
    const pick = pool.sort((a, b) => needScore(std, b) - needScore(std, a))[0]!;
    // A hard-capped team may sit at thirteen for a while during the season, never on opening night (day 0).
    if (save.day > 0 && std.length >= ROSTER_MIN - 1 && save.fo[t]!.hard && pay + minSalary(save.cap, 2) > (save.fo[t]!.hard === 1 ? lv.apron1 : lv.apron2)) break;
    const r = signPlayer(save, t, pick.id, makeDeal(save, minSalary(save.cap, pick.exp), 1, 0), "min");
    if (!r.ok) break;
    if (pick.ovr >= 74) pushNews(save, { k: "sign", t: `${save.teams[t]!.n} sign ${pick.n}`, x: "Minimum deal.", tm: t, p: pick.id });
    std.push(pick);
  }
  // Two-way slots: young players with room to grow.
  const tw = roster.filter((p) => p.r === "tw").length;
  if (tw < TWO_WAY_SLOTS && save.phase !== "po" && save.phase !== "playin" && (save.phase === "off" || save.day < DAY.buyout)) {
    const pool = freeAgents(save)
      .filter((p) => p.id !== save.hold && p.exp <= 3 && p.ovr <= 71 && !isHurt(p))
      .sort((a, b) => b.pot + b.ovr * 0.5 - (a.pot + a.ovr * 0.5));
    for (let i = 0; i < TWO_WAY_SLOTS - tw && i < pool.length; i++) signPlayer(save, t, pool[i]!.id, { s: save.season, y: [0] }, "tw");
  }
}

/** The coach's call on who plays for the affiliate: young players outside the top ten go down for minutes and come back when the team is short. */
export function autoGLeague(save: NbaSave, t: number) {
  const list = rosterOf(save, t)
    .filter((p) => p.r !== "tw")
    .sort((a, b) => b.ovr - a.ovr);
  const up = list.filter((p) => !isHurt(p));
  up.forEach((p, i) => {
    if (p.r === "gl" && (i < 10 || up.length < 11)) p.r = "nba";
    else if (p.r === "nba" && i >= 11 && p.exp <= 2 && p.age <= 24 && p.pot > p.ovr + 2) p.r = "gl";
  });
}

/** His last injury was announced as a few days: nobody needs telling he's back. */
function knockOnly(save: NbaSave, id: string): boolean {
  // The newest story is first.
  const n = save.news.find((x) => x.k === "inj" && x.p === id && x.x);
  return !!n?.x?.includes("a few days");
}

/** Once a day: injuries heal, legs recover, short deals run out, computer teams keep their rosters legal. */
export function dailyOffice(save: NbaSave) {
  for (const p of save.players) {
    if (p.inj) {
      if (p.inj.d < 999) p.inj.d--;
      if (p.inj.d <= 0) {
        delete p.inj;
        if (p.t === save.team && !(arcadeOn() && knockOnly(save, p.id))) pushNews(save, { k: "inj", t: `${p.n} is cleared to play`, tm: p.t, p: p.id });
      }
    }
    if (p.fat) p.fat = Math.max(0, p.fat - 9);
    if (p.c?.k === "d10" && p.c.end !== undefined && save.day >= p.c.end) {
      const t = p.t;
      const mine = t === save.team;
      release(p);
      if (mine) pushNews(save, { k: "cut", t: `${p.n}'s 10-day deal is up`, x: "He's a free agent again. You can sign him to another.", tm: t, p: p.id });
    }
  }
  if (save.phase === "reg" && save.day % 5 === 0) save.teams.forEach((_, t) => !handsOff(save, t, "gleague") && autoGLeague(save, t));
  else if (save.phase !== "reg") for (const p of save.players) if (p.r === "gl") p.r = "nba";
  if (save.phase === "reg" || save.phase === "off") {
    const rng = makeRng(mixSeed(save.seed, `upkeep:${save.season}:${save.day}`));
    // A few teams a day is plenty, plus anyone short-handed.
    save.teams.forEach((_, t) => {
      const std = save.players.filter((p) => p.t === t && p.r !== "tw");
      const short = std.length < ROSTER_MIN || std.length > ROSTER_MAX || std.filter((p) => !isHurt(p)).length < 9;
      if (short || rng.next() < 0.12) aiUpkeep(save, t);
    });
  }
}

/** Longest deal and best raise a team can give its own free agent (shown on the re-sign screen). */
export function ownTerms(p: NPlayer): { years: number; raise: number } {
  return p.bird >= 3 ? { years: YEARS_BIRD, raise: RAISE_BIRD } : { years: YEARS_OTHER, raise: p.bird >= 2 ? RAISE_BIRD : RAISE_OTHER };
}
