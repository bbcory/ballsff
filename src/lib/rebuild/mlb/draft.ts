/**
 * Rebuild MLB — the amateur draft, the lottery, and the players both bring in. Pure and seeded.
 *
 * The real shape: 20 rounds in July at the All-Star break. The 18 clubs that missed the playoffs are in a
 * lottery for the first six picks (worst three records 16.5% each for the first pick); the rest go in
 * reverse order of record, playoff clubs last by how far they went. Draft picks can't be traded.
 *
 * Money: every pick in the first ten rounds has a slot value, and a club's slots add up to its bonus
 * pool. A player has an asking price. High-school players with a college offer ask for more than their
 * slot; college seniors take less. A club can go up to 5% over its pool (it pays a tax on the extra);
 * past that it loses future first-round picks, so nobody does. From round 11 on, the first $150K of a
 * bonus doesn't count.
 *
 * A club that signs a player who turned down a qualifying offer loses a pick, and his old club gains one
 * (offseason.ts records both; the order here applies them).
 */
import { pickName } from "@/lib/names/famous";
import { whole } from "../portions";
import { makeRng, mixSeed, type Rng } from "../../games/rng";
import { setOverall } from "./develop";
import { clampR } from "./ratings";
import { moved, orgOf } from "./roster";
import { RULES } from "./rules";
import { finishOf, type MlbSave } from "./season";
import { amateurTrait } from "./traits";
import { isPitcherPos, type HitAttrs, type MPlayer, type MPos, type PitAttrs } from "./types";

export interface DraftPick {
  /** Overall number, round (0 = a compensation pick between rounds), and the club. */
  n: number;
  rd: number;
  t: number;
  slot: number;
  /** Player taken and what he signed for ($K). */
  id?: string;
  paid?: number;
  /** Why the club has this pick, when it isn't its own. */
  note?: string;
}
export interface DraftState {
  y: number;
  /** Clubs in first-round order, and the six lottery winners. */
  order: number[];
  top: number[];
  picks: DraftPick[];
  /** Index of the next pick to be made; `done` once the last one is in. */
  at: number;
  done?: boolean;
  /** Bonus pool by club ($K) and what each has spent against it. */
  pool: number[];
  spent: number[];
}

// ---------------------------------------------------------------- slot values

const SLOT_POINTS: [number, number][] = [[1, 11100], [5, 7400], [10, 6100], [20, 4300], [30, 3100], [45, 2100], [60, 1500], [80, 1000], [100, 760], [150, 450], [200, 310], [315, 190], [316, 150], [700, 150]];
/** The slot value of a pick ($K), from the real 2026 values, growing 3% a year. */
export function slotValue(n: number, season = 2026): number {
  let v = 150;
  for (let i = 0; i < SLOT_POINTS.length - 1; i++) {
    const [a, va] = SLOT_POINTS[i] as [number, number];
    const [b, vb] = SLOT_POINTS[i + 1] as [number, number];
    if (n >= a && n <= b) { v = va * Math.pow(vb / va, (n - a) / Math.max(1, b - a)); break; }
  }
  return Math.round((v * Math.pow(1.03, Math.max(0, season - 2026))) / 5) * 5;
}

// ---------------------------------------------------------------- the lottery

/** Non-playoff clubs, worst record first. */
function lotteryField(save: MlbSave): number[] {
  return save.teams.map((_, t) => t).filter((t) => (save.teams[t]?.po ?? 0) === 0).sort((a, b) => {
    const A = save.teams[a], B = save.teams[b];
    return (A ? A.w / Math.max(1, A.w + A.l) : 0) - (B ? B.w / Math.max(1, B.w + B.l) : 0) || a - b;
  });
}

/** May this club win a lottery pick this year? Clubs that pay into revenue sharing can't two years running; the others can't three years running. */
export function lotteryEligible(save: MlbSave, t: number, year: number): boolean {
  const won = (y: number) => !!save.lotto?.find((l) => l.y === y)?.top.includes(t);
  const payor = save.teams[t]?.rev === 1;
  if (payor) return !won(year - 1);
  return !(won(year - 1) && won(year - 2));
}

/** Draw the lottery and lay out the whole first-round order for this year's draft. */
export function runLottery(save: MlbSave): { order: number[]; top: number[]; odds: { t: number; pct: number }[] } {
  const year = save.season;
  const field = lotteryField(save);
  const odds = field.map((t, i) => ({ t, pct: (RULES.lotteryOdds[i] ?? 0.2) as number }));
  const rng = makeRng(mixSeed(save.seed, `lottery:${year}`));
  const top: number[] = [];
  const pool = odds.filter((o) => lotteryEligible(save, o.t, year));
  while (top.length < RULES.lotteryPicks && pool.length) {
    const total = pool.reduce((n, o) => n + o.pct, 0);
    let u = rng.next() * total;
    let k = 0;
    for (; k < pool.length - 1; k++) { u -= (pool[k] as { pct: number }).pct; if (u <= 0) break; }
    top.push((pool[k] as { t: number }).t);
    pool.splice(k, 1);
  }
  // Everyone else who missed the playoffs, worst record first. A club barred from the lottery can't pick higher than tenth.
  const rest = field.filter((t) => !top.includes(t));
  const barred = rest.filter((t) => !lotteryEligible(save, t, year));
  const open = rest.filter((t) => !barred.includes(t));
  const nonPlayoff = [...top, ...open];
  for (const t of barred) nonPlayoff.splice(Math.max(9, Math.min(nonPlayoff.length, 9 + barred.indexOf(t))), 0, t);
  // Playoff clubs: by the round they went out in, then by record.
  const playoff = save.teams.map((_, t) => t).filter((t) => !field.includes(t)).sort((a, b) => {
    const A = save.teams[a], B = save.teams[b];
    return (A?.po ?? 0) - (B?.po ?? 0) || (A ? A.w : 0) - (B ? B.w : 0) || a - b;
  });
  const order = [...nonPlayoff, ...playoff];
  (save.lotto ??= []).push({ y: year, top });
  if (save.lotto.length > 4) save.lotto.shift();
  return { order, top, odds };
}

// ---------------------------------------------------------------- generating players

const HIT_POS: [MPos, number][] = [["C", 0.1], ["SS", 0.2], ["CF", 0.14], ["2B", 0.07], ["3B", 0.12], ["RF", 0.13], ["LF", 0.1], ["1B", 0.14]];
const COLLEGES = ["LSU", "Texas", "Florida", "Vanderbilt", "Arkansas", "Tennessee", "Stanford", "Oregon State", "Wake Forest", "Virginia", "North Carolina", "Texas A&M", "UCLA", "Clemson", "Georgia", "Ole Miss", "TCU", "Louisville", "Florida State", "Arizona", "Coastal Carolina", "East Carolina", "Oklahoma State", "Miami", "Mississippi State", "Auburn", "Kentucky", "Duke", "NC State", "Dallas Baptist"];
const HS_STATES = ["California", "Texas", "Florida", "Georgia", "Arizona", "North Carolina", "Tennessee", "Illinois", "New Jersey", "Ohio", "Alabama", "Washington", "Louisiana", "Virginia", "Oklahoma", "Puerto Rico"];
const INTL = ["Dominican Republic", "Dominican Republic", "Dominican Republic", "Venezuela", "Venezuela", "Cuba", "Mexico", "Colombia", "Panama", "Curaçao", "Nicaragua", "Bahamas"];

/** How good a draft class is: the ceiling of the best prospect, how fast it falls with rank, and the luck around it. */
export const CLASS = { top: 86, slope: 5.5, sd: 5 };

export type AmateurKind = "hs" | "col" | "intl";

/** A new amateur: a talent level and a shape of his own, with ratings tuned to hit his overall. */
export function makeAmateur(save: MlbSave, rng: Rng, kind: AmateurKind, pot: number, year: number): MPlayer {
  const pitcher = rng.next() < (kind === "intl" ? 0.38 : 0.52);
  let pos: MPos = "SP";
  if (pitcher) pos = kind === "col" && rng.next() < 0.14 ? "RP" : "SP";
  else {
    let u = rng.next();
    for (const [p, share] of HIT_POS) { pos = p; u -= share; if (u <= 0) break; }
    if (kind === "intl" && rng.next() < 0.35) pos = "SS";
  }
  const age = kind === "hs" ? 18 : kind === "intl" ? 17 : rng.next() < 0.2 ? 22 : 21;
  const born = year - age - (rng.next() < 0.45 ? 1 : 0);
  const bd = born * 10000 + (1 + rng.int(12)) * 100 + 1 + rng.int(28);
  const gap = kind === "col" ? 19 + rng.int(12) : kind === "hs" ? 28 + rng.int(12) : 32 + rng.int(12);
  const ovr = Math.max(30, Math.round(pot - gap));
  const left = rng.next() < (pitcher ? 0.28 : 0.1);
  const n = pickName(rng, save.names.f, save.names.l);
  const base = 34 + rng.int(6);
  // Tools vary as much from player to player as they do in the majors: that is what makes sluggers, burners and strikeout arms.
  const r = () => clampR(base + rng.normal() * 13);
  const p: MPlayer = {
    id: `g${save.nextId++}`,
    n,
    p: pos,
    t: -3,
    lv: kind === "col" ? 4 : 5,
    bd,
    b: pitcher ? (left ? "L" : "R") : rng.next() < 0.1 ? "S" : rng.next() < 0.32 ? "L" : "R",
    th: left ? "L" : "R",
    ht: 70 + rng.int(8) + (pitcher ? 1 : 0),
    wt: 175 + rng.int(50),
    from: kind === "col" ? rng.pick(COLLEGES) : kind === "hs" ? `${rng.pick(HS_STATES)} (HS)` : rng.pick(INTL),
    ovr,
    pot: Math.min(95, Math.max(ovr + 2, Math.round(pot))),
    dev: 0,
    sv: 0,
    opt: 3,
    rk: 1,
  };
  if (pitcher) {
    const pt: PitAttrs = [r(), r(), r(), clampR(56 + rng.normal() * 13), pos === "SP" ? clampR(48 + rng.normal() * 9) : clampR(26 + rng.normal() * 5), clampR(48 + rng.normal() * 11)];
    p.pt = pt;
  } else {
    const speed = pos === "CF" || pos === "SS" || pos === "2B" ? 72 : pos === "C" || pos === "1B" ? 50 : 63;
    const glove = pos === "SS" || pos === "CF" || pos === "C" ? 50 : 44;
    const h: HitAttrs = [r(), r(), r(), r(), r(), clampR(speed + rng.normal() * 9), clampR(speed - 4 + rng.normal() * 10), clampR(glove + rng.normal() * 8), clampR(50 + rng.normal() * 10)];
    p.h = h;
    if (pos === "SS") p.ps = ["2B", "3B"];
    else if (pos === "CF") p.ps = ["LF", "RF"];
    else if (pos === "2B") p.ps = ["3B"];
    else if (pos === "3B") p.ps = ["1B"];
    else if (pos === "RF") p.ps = ["LF"];
    else if (pos === "LF") p.ps = ["RF"];
  }
  setOverall(save, p, ovr);
  p.pot = Math.max(p.pot, p.ovr + 2);
  return p;
}

/** The asking price of a draft prospect ($K) at the pick he is expected to go. */
function askOf(p: MPlayer, rank: number, season: number, rng: Rng): number {
  const slot = slotValue(rank, season);
  const hs = p.from?.endsWith("(HS)");
  const senior = !hs && Math.floor((season * 10000 + 700 - p.bd) / 10000) >= 22;
  const f = hs ? 0.95 + rng.next() * 0.6 : senior ? 0.3 + rng.next() * 0.35 : 0.8 + rng.next() * 0.3;
  return Math.max(25, Math.round((slot * f) / 5) * 5);
}

/** Build this year's draft class (unsigned amateurs, t = -3) with their asking prices. */
export function makeDraftClass(save: MlbSave, size: number): MPlayer[] {
  const year = save.season;
  const rng = makeRng(mixSeed(save.seed, `class:${year}`));
  const out: MPlayer[] = [];
  for (let i = 1; i <= size; i++) {
    const pot = CLASS.top - CLASS.slope * Math.log(i) + rng.normal() * CLASS.sd + (i <= 3 ? 2 : 0);
    const kind: AmateurKind = rng.next() < 0.36 ? "hs" : "col";
    const p = makeAmateur(save, rng, kind, Math.max(40, pot + (kind === "hs" ? 1.5 : 0)), year);
    p.dy = year;
    p.bonus = askOf(p, i, year, rng);
    out.push(p);
  }
  return out;
}

/** How a club's scouts rank a prospect: ceiling first, how close he is second. */
export const boardValue = (p: MPlayer) => p.pot * 0.68 + p.ovr * 0.32;

/** Lay out every pick of this year's draft from the first-round order, with compensation and lost picks applied. */
export function openDraft(save: MlbSave, order: number[], top: number[]): DraftState {
  const y = save.season;
  const picks: DraftPick[] = [];
  let n = 1;
  const lost = (save.lost ?? []).filter((l) => l.y === y);
  const made = save.teams.map(() => 0);
  const skip = (t: number) => {
    made[t] = (made[t] as number) + 1;
    return lost.some((l) => l.t === t && l.n === made[t]);
  };
  for (let rd = 1; rd <= RULES.draftRounds; rd++) {
    for (const t of order) {
      if (skip(t)) continue;
      picks.push({ n, rd, t, slot: slotValue(n, y) });
      n++;
    }
    for (const c of (save.comp ?? []).filter((x) => x.y === y && x.after === rd)) {
      picks.push({ n, rd: 0, t: c.t, slot: slotValue(n, y), note: "For a free agent who turned down a qualifying offer" });
      n++;
    }
  }
  const pool = save.teams.map((_, t) => picks.filter((p) => p.t === t && (p.rd === 0 || p.rd <= 10)).reduce((s, p) => s + p.slot, 0));
  const state: DraftState = { y, order, top, picks, at: 0, pool, spent: save.teams.map(() => 0) };
  save.draft = state;
  // The class: a few more players than there are picks.
  if (!save.players.some((p) => p.t === -3 && p.dy === y)) for (const p of makeDraftClass(save, picks.length + 40)) save.players.push(p);
  moved(save);
  return state;
}

export const draftClass = (save: MlbSave) => save.players.filter((p) => p.t === -3 && p.dy === save.draft?.y);
export const onTheClock = (save: MlbSave) => (save.draft && !save.draft.done ? save.draft.picks[save.draft.at] : undefined);
export const myNextPick = (save: MlbSave) => save.draft?.picks.find((p, i) => i >= (save.draft?.at ?? 0) && p.t === save.team && !p.id);

/** What a bonus costs against the pool: all of it in the first ten rounds, only the part over $150K after that. */
const poolCost = (pick: DraftPick, bonus: number) => (pick.rd === 0 || pick.rd <= 10 ? bonus : Math.max(0, bonus - 150));

/** Can this club afford this player with this pick? Returns a plain reason when it can't. */
export function canDraft(save: MlbSave, pick: DraftPick, p: MPlayer): { ok: boolean; why?: string } {
  const d = save.draft;
  if (!d) return { ok: false, why: "The draft isn't open." };
  if (p.t !== -3) return { ok: false, why: `${p.n} has already been taken.` };
  const ask = p.bonus ?? 0;
  const left = (d.pool[pick.t] as number) * 1.05 - (d.spent[pick.t] as number);
  // Money still needed for the club's later picks in the first ten rounds, at about 70% of slot.
  const later = d.picks.filter((x) => x.t === pick.t && x.n > pick.n && (x.rd === 0 || x.rd <= 10)).reduce((s, x) => s + x.slot * 0.55, 0);
  if (poolCost(pick, ask) > left - later) return { ok: false, why: `${p.n} wants $${(ask / 1000).toFixed(2)}M to sign. That doesn't fit what's left of your bonus pool.` };
  return { ok: true };
}

/** Make a pick: the player signs for his asking price and joins the club's lowest affiliates. */
export function draftPlayer(save: MlbSave, id: string): { ok: boolean; why?: string } {
  const d = save.draft;
  const pick = onTheClock(save);
  const p = save.players.find((x) => x.id === id);
  if (!d || !pick || !p) return { ok: false, why: "The draft isn't open." };
  const can = canDraft(save, pick, p);
  if (!can.ok) return can;
  const bonus = p.bonus ?? 0;
  pick.id = p.id;
  pick.paid = bonus;
  d.spent[pick.t] = (d.spent[pick.t] as number) + poolCost(pick, bonus);
  p.t = pick.t;
  p.dp = pick.n;
  p.jy = d.y;
  const age = Math.floor((d.y * 10000 + 700 - p.bd) / 10000);
  p.r5 = d.y + (age <= 18 ? 4 : 3);
  p.dev = amateurTrait(save.seed, p.id, pick.n, bonus);
  p.lv = age <= 19 ? 5 : pick.n <= 40 ? 3 : 4;
  d.at++;
  if (d.at >= d.picks.length) finishDraft(save);
  moved(save);
  return { ok: true };
}

/** The pick a computer club makes: the best player on its board it can pay, with a lean toward what its farm is short of. */
export function aiChoice(save: MlbSave, pick: DraftPick): MPlayer | undefined {
  const cls = draftClass(save);
  const org = orgOf(save, pick.t);
  const arms = org.filter((p) => !p.r40 && isPitcherPos(p.p)).length / Math.max(1, org.filter((p) => !p.r40).length);
  const rng = makeRng(mixSeed(save.seed, `pick:${save.draft?.y}:${pick.n}`));
  let best: MPlayer | undefined;
  let bestV = -1;
  for (const p of cls) {
    if (!canDraft(save, pick, p).ok) continue;
    // Later in the draft a high asking price is a reason to pass.
    const pricey = pick.rd > 10 && (p.bonus ?? 0) > 400;
    if (pricey) continue;
    const v = boardValue(p) + rng.normal() * 2.2 + (isPitcherPos(p.p) ? (arms < 0.45 ? 1.2 : arms > 0.56 ? -1.2 : 0) : 0);
    if (v > bestV) (bestV = v), (best = p);
  }
  return best;
}

/** Run the draft forward: computer clubs pick until it is your turn (or to the end when `auto` is on). */
export function runDraft(save: MlbSave, opts: { auto?: boolean } = {}) {
  whole(draftSteps(save, opts));
}

/** The same picks with a stop after each one, for a screen that has to go on painting. */
export function* draftSteps(save: MlbSave, opts: { auto?: boolean } = {}): Generator<void, void> {
  const d = save.draft;
  if (!d || d.done) return;
  let guard = 0;
  while (!d.done && guard++ < 2000) {
    const pick = onTheClock(save);
    if (!pick) break;
    if (pick.t === save.team && !opts.auto) break;
    const p = aiChoice(save, pick);
    if (!p) { d.at++; if (d.at >= d.picks.length) finishDraft(save); continue; }
    draftPlayer(save, p.id);
    yield;
  }
}

function finishDraft(save: MlbSave) {
  const d = save.draft;
  if (!d) return;
  d.done = true;
  // Players nobody took go to college or sign elsewhere: they leave the game.
  save.players = save.players.filter((p) => !(p.t === -3 && p.dy === d.y));
  save.comp = (save.comp ?? []).filter((c) => c.y > d.y);
  save.lost = (save.lost ?? []).filter((c) => c.y > d.y);
  const first = d.picks[0];
  const name = first?.id ? save.players.find((p) => p.id === first.id)?.n : undefined;
  if (first && name) save.news.push({ y: d.y, d: save.day, k: "draft", t: `${save.teams[first.t]?.nick} take ${name} with the first pick of the draft.` });
  moved(save);
}

// ---------------------------------------------------------------- international signing day

/** This winter's international class: unsigned 16- and 17-year-olds with bonus demands. */
export function makeIntlClass(save: MlbSave, size = 48): MPlayer[] {
  const year = save.season;
  const rng = makeRng(mixSeed(save.seed, `intl:${year}`));
  const out: MPlayer[] = [];
  for (let i = 1; i <= size; i++) {
    const pot = CLASS.top - 3 - CLASS.slope * 1.1 * Math.log(i) + rng.normal() * (CLASS.sd + 1);
    const p = makeAmateur(save, rng, "intl", Math.max(42, pot), year);
    p.dy = year;
    p.dp = 0;
    p.bonus = Math.max(10, Math.round((4800 * Math.pow(i, -0.95) * (0.75 + rng.next() * 0.5)) / 5) * 5);
    out.push(p);
  }
  return out;
}
export const intlPool = (save: MlbSave, t: number) => Math.round((RULES.intlPools[Math.max(0, Math.min(4, (save.teams[t]?.mkt ?? 3) - 1))] as number) * Math.pow(1.02, Math.max(0, save.season - 2027)));

/** Sign an international amateur to a club. */
export function signIntl(save: MlbSave, p: MPlayer, t: number) {
  p.t = t;
  p.lv = 5;
  p.jy = save.season;
  p.r5 = save.season + 4;
  p.dev = amateurTrait(save.seed, p.id, 0, p.bonus ?? 0);
  moved(save);
}

export const _finish = finishOf;
