/**
 * Rebuild — the front office: cap sheet, cuts, waivers, free agents, practice
 * squad, injured reserve and injuries. Pure (works on the save object).
 *
 * Every action returns { ok: true } or { ok: false, why } with a plain reason,
 * so screens can show exactly why a move isn't allowed.
 */
import { pickName } from "@/lib/names/famous";
import { arcadeOn } from "./arcade";
import { aiDepth } from "./youth";
import { bumpsOn, FRANCHISE_NFL } from "@/lib/injuries-more";
import { makeRng, mixSeed } from "../games/rng";
import { afterTrade, capFor, capHit, capScale, CAP_2026, cutCost, fmtMoney, idx, inSeasonAsk, lastSeason, marketApy, minSalary, oneYear, PS_PAY, REGULAR_WEEKS, restructurePlan, applyRestructure, yearsLeft } from "./contracts";
import { cleanDepth } from "./depth";
import { STARTERS } from "./positions";
import { hashId } from "./ratings";
import { inWrapUp, leagueYear, rosterOf, standings, rankTeams, type RebuildSave, type Transaction, type TxKind } from "./season";
import type { Player, Pos } from "./types";

export const ACTIVE_MAX = 53;
/** Offseason roster limit (until cut-down day). */
export const OFFSEASON_MAX = 90;
/** Roster limit right now: 90 in the offseason (week 0), 53 in season. */
export const rosterMax = (save: RebuildSave) => (save.week <= 0 ? OFFSEASON_MAX : ACTIVE_MAX);
/** 16 plus the international-pathway spot most teams use. */
export const PS_MAX = 17;
/** Nobody better than this signs for a practice squad: the middle of a 53 is about 74, and the best on the squads of a fresh league have 75. */
export const PS_TOP = 75;
/** Practice squad spots open to players with any experience. */
export const PS_VETS = 6;
export const IR_MIN_GAMES = 4;
export const IR_RETURNS = 8;
/** Players a team needs at each position to field a game (with backups). */
export const POS_MIN: Record<Pos, number> = { QB: 2, RB: 2, WR: 4, TE: 2, OT: 3, IOL: 4, EDGE: 3, IDL: 3, LB: 3, CB: 4, S: 3, K: 1, P: 1 };

export type Result = { ok: true; note?: string } | { ok: false; why: string };
const no = (why: string): Result => ({ ok: false, why });

export const userTeam = (save: RebuildSave) => save.team;
const byId = (save: RebuildSave, id: string) => save.players.find((p) => p.id === id);

/** Regular-season weeks already paid out (salary is paid weekly over 18 weeks). */
export function weeksPaid(save: RebuildSave): number {
  return Math.max(0, Math.min(REGULAR_WEEKS, save.week - 1));
}

export const capOf = (save: RebuildSave, season = save.season) => (season === save.season ? save.cap : capFor(season, save.cap, save.season, save.seed));

export function log(save: RebuildSave, k: TxKind, teams: number[], txt: string, ids?: string[]) {
  const t: Transaction = { s: save.season, w: save.week, t: teams, k, txt };
  if (ids) t.ids = ids;
  save.tx.push(t);
  // Keep the log to a sensible size on the device.
  if (save.tx.length > 1500) {
    const cut = save.tx.length - 1500;
    save.tx.splice(0, cut);
    if (save.newsTx) save.newsTx = Math.max(0, save.newsTx - cut);
  }
}

// ---------------------------------------------------------------- the cap sheet

export interface CapSheet {
  cap: number;
  carry: number;
  /** Players' cap hits (active, IR, practice squad). */
  payroll: number;
  dead: number;
  space: number;
  active: number;
  ps: number;
  ir: number;
}

export function payroll(save: RebuildSave, t: number, season = save.season): number {
  let sum = 0;
  for (const p of save.players) {
    if (p.t !== t) continue;
    if (p.st === "ps" && !p.k) sum += season === save.season ? PS_PAY : 0;
    else sum += capHit(p.k, season);
  }
  return sum;
}

export function deadMoney(save: RebuildSave, t: number, season = save.season): number {
  return save.dead.reduce((s, d) => s + (d.t === t && d.s === season ? d.amt : 0), 0);
}

export function capSheet(save: RebuildSave, t: number, season = save.season): CapSheet {
  const roster = rosterOf(save, t);
  const cap = capOf(save, season);
  const carry = season === save.season ? (save.carry[t] ?? 0) : 0;
  const pay = payroll(save, t, season);
  const dead = deadMoney(save, t, season);
  return {
    cap,
    carry,
    payroll: pay,
    dead,
    space: cap + carry - pay - dead,
    active: roster.filter((p) => p.st === "act").length,
    ps: roster.filter((p) => p.st === "ps").length,
    ir: roster.filter((p) => p.st === "ir").length,
  };
}

export const capSpace = (save: RebuildSave, t: number, season = save.season) => capSheet(save, t, season).space;

/**
 * The cap sheet the user is managing right now, with the year it belongs to. From the Super Bowl until
 * the league year turns over that's NEXT year's sheet as it will open: next year's cap, the room carried
 * over (today's unused space, capped the way rollYear caps it), next year's cap hits (expired deals drop
 * off; young practice squad players get their futures deals) and next year's dead money.
 */
export function capSheetNow(save: RebuildSave, t: number): CapSheet & { year: number; projected: boolean } {
  const year = leagueYear(save);
  if (!inWrapUp(save)) return { ...capSheet(save, t), year, projected: false };
  const now = capSheet(save, t);
  const next = capSheet(save, t, year);
  const carry = Math.max(0, Math.min(50_000, Math.round(now.space)));
  let futures = 0;
  for (const p of save.players) if (p.t === t && p.st === "ps" && p.exp + 1 <= 3) futures += minSalary(p.exp + 1);
  const pay = next.payroll + futures;
  return { ...next, carry, payroll: pay, space: next.cap + carry - pay - next.dead, year, projected: true };
}

/**
 * What a signing or trade costs against the cap this season: the rest of this
 * season's salary is prorated by weeks left (a mid-season pickup only pays what's left).
 */
export function remainingThisSeason(save: RebuildSave, hit: number): number {
  return Math.round(hit * (1 - weeksPaid(save) / REGULAR_WEEKS));
}

export interface OutlookYear {
  season: number;
  cap: number;
  committed: number;
  dead: number;
  space: number;
  /** Players under contract that season. */
  players: number;
  /** Starters whose deals end after this season. */
  expiring: Player[];
}

/** Five seasons of cap picture (future seasons count only players still under contract). */
export function capOutlook(save: RebuildSave, t: number, years = 5): OutlookYear[] {
  const roster = rosterOf(save, t).filter((p) => p.st !== "ps");
  const out: OutlookYear[] = [];
  // Starts at the year the user is managing (next year once the season is over), with its real carry-over.
  const first = leagueYear(save);
  for (let y = 0; y < years; y++) {
    const season = first + y;
    const sheet = y === 0 ? capSheetNow(save, t) : capSheet(save, t, season);
    out.push({
      season,
      cap: sheet.cap,
      committed: sheet.payroll,
      dead: sheet.dead,
      space: sheet.space,
      players: roster.filter((p) => p.k && lastSeason(p.k) >= season).length,
      expiring: roster.filter((p) => p.k && lastSeason(p.k) === season && p.ovr >= 72).sort((a, b) => b.ovr - a.ovr),
    });
  }
  return out;
}

// ---------------------------------------------------------------- roster rules

function psVets(save: RebuildSave, t: number) {
  return rosterOf(save, t).filter((p) => p.st === "ps" && p.exp > 2).length;
}

export function canAddToPs(save: RebuildSave, t: number, p: Player): Result {
  const sheet = capSheet(save, t);
  if (sheet.ps >= PS_MAX) return no(`The practice squad is full (${PS_MAX}).`);
  if (p.ovr > PS_TOP) return no("He's too good for a practice squad. He only signs for a place on the 53.");
  if (p.exp > 9) return no("Players with 10+ seasons can't go on the practice squad.");
  if (p.exp > 2 && psVets(save, t) >= PS_VETS) return no(`Only ${PS_VETS} practice squad spots can go to players with 3+ seasons, and they're taken.`);
  return { ok: true };
}

/** How many times this team brought a player back from IR this season. */
export function irReturnsUsed(save: RebuildSave, t: number): number {
  return save.tx.filter((x) => x.s === save.season && x.k === "activate" && x.t[0] === t).length;
}

// ---------------------------------------------------------------- cuts and waivers

export interface CutPreview {
  now: number;
  /** Salary already paid this season (part of `now`). */
  paid: number;
  next: number;
  saved: number;
  waivers: boolean;
  june1: boolean;
}

/** Players with 4+ seasons skip waivers before the trade deadline (real NFL rule). */
export function goesOnWaivers(save: RebuildSave, p: Player): boolean {
  return p.exp < 4 || save.week > save.deadline;
}

export function cutPreview(save: RebuildSave, p: Player, june1 = false): CutPreview {
  const paid = weeksPaid(save);
  const cost = cutCost(p.k, save.season, paid, june1);
  // Practice squad players are free to release (no waivers); what they were paid so far stays.
  return { ...cost, waivers: p.st !== "ps" && goesOnWaivers(save, p), june1 };
}

/** June 1 releases happen in the offseason only (two per team a year). */
export const june1Allowed = (save: RebuildSave) => save.week <= 0;

export function releasePlayer(save: RebuildSave, id: string, t = save.team, opts: { june1?: boolean } = {}): Result {
  const p = byId(save, id);
  if (!p || p.t !== t) return no("He isn't on this team.");
  if (opts.june1 && !june1Allowed(save)) return no("June 1 releases only happen in the offseason.");
  const pv = cutPreview(save, p, !!opts.june1);
  const name = p.n;
  if (pv.now) save.dead.push({ t, s: save.season, amt: pv.now, id: p.id, n: name });
  if (pv.next) save.dead.push({ t, s: save.season + 1, amt: pv.next, id: p.id, n: name });
  const team = save.teams[t]?.nick ?? "";
  const deadTxt = pv.now - pv.paid + pv.next > 0 ? ` (${fmtMoney(pv.now - pv.paid + pv.next)} dead money)` : "";
  if (pv.waivers) {
    save.waivers.push({ id: p.id, from: t, w: save.week, dead: pv.paid });
    p.t = -1;
    p.st = "fa";
    delete p.irAt;
    log(save, "waive", [t], `${team} waived ${posName(p)}${deadTxt}.`, [p.id]);
  } else {
    p.t = -1;
    p.st = "fa";
    delete p.k;
    delete p.irAt;
    log(save, "cut", [t], `${team} released ${posName(p)}${deadTxt}.`, [p.id]);
  }
  return { ok: true, note: pv.saved ? `Saves ${fmtMoney(pv.saved)} this season.` : undefined } as Result;
}

const posName = (p: Player) => `${p.p} ${p.n}`;

/** Waiver order: worst record first (ties: fewer points). */
export function waiverOrder(save: RebuildSave): number[] {
  const rows = standings(save);
  const all = save.teams.map((_, t) => t);
  return rankTeams(save, rows, all).reverse();
}

export function toggleClaim(save: RebuildSave, id: string): Result {
  if (!save.waivers.some((w) => w.id === id)) return no("He's no longer on waivers.");
  const i = save.claims.indexOf(id);
  if (i >= 0) save.claims.splice(i, 1);
  else save.claims.push(id);
  return { ok: true };
}

/** Would an AI team put in a claim? Only for a clear upgrade it can afford and fit. */
function aiWantsClaim(save: RebuildSave, t: number, p: Player): boolean {
  const sheet = capSheet(save, t);
  const cost = remainingThisSeason(save, capHit(p.k, save.season));
  if (sheet.space - cost < 1_500) return false;
  const room = rosterOf(save, t).filter((x) => x.st === "act" && x.p === p.p).sort((a, b) => b.ovr - a.ovr);
  const need = STARTERS[p.p] ?? 1;
  const nth = room[need] ?? room[room.length - 1];
  // A starter-level upgrade, or a clearly better backup on a cheap deal.
  return !nth || p.ovr >= nth.ovr + 4 || (p.ovr >= (room[need - 1]?.ovr ?? 0) - 1 && cost < 3_000);
}

/** Settle waiver claims (runs when a week is played). */
export function processWaivers(save: RebuildSave) {
  if (!save.waivers.length) return;
  const order = waiverOrder(save);
  for (const w of [...save.waivers]) {
    const p = byId(save, w.id);
    save.waivers = save.waivers.filter((x) => x !== w);
    if (!p) continue;
    let winner = -1;
    for (const t of order) {
      if (t === w.from) continue;
      const wants = t === save.team ? save.claims.includes(p.id) : aiWantsClaim(save, t, p);
      if (!wants) continue;
      const sheet = capSheet(save, t);
      const cost = remainingThisSeason(save, capHit(p.k, save.season));
      if (sheet.active >= rosterMax(save) && !makeRoom(save, t, p)) continue;
      if (sheet.space < cost) continue;
      winner = t;
      break;
    }
    save.claims = save.claims.filter((x) => x !== p.id);
    if (winner >= 0) {
      // The claiming team takes on the contract; the old team keeps the salary it already paid and the bonus, season by season.
      save.dead = save.dead.filter((d) => !(d.id === p.id && d.t === w.from && d.s >= save.season));
      if (p.k) {
        const c = p.k;
        const i0 = Math.max(0, idx(c, save.season));
        for (let i = i0; i < c.base.length; i++) {
          const amt = (c.pro[i] ?? 0) + (i === i0 ? (w.dead ?? 0) : 0);
          if (amt) save.dead.push({ t: w.from, s: c.s + i, amt: Math.round(amt), id: p.id, n: p.n });
        }
        p.k = afterTrade(c, save.season, weeksPaid(save) / REGULAR_WEEKS);
      }
      p.t = winner;
      p.st = "act";
      log(save, "claim", [winner, w.from], `${save.teams[winner]?.nick} claimed ${posName(p)} off waivers from the ${save.teams[w.from]?.nick}.`, [p.id]);
    } else if (w.ps) {
      p.t = w.from;
      p.st = "ps";
    } else {
      // Unclaimed: a free agent. Whatever was left on his deal stays with the old team (already charged).
      delete p.k;
    }
  }
}

/** AI teams make room for a claim by cutting their lowest-rated healthy backup. */
function makeRoom(save: RebuildSave, t: number, incoming: Player): boolean {
  const cut = cutCandidate(save, t, incoming.ovr);
  if (!cut) return false;
  releasePlayer(save, cut.id, t);
  return true;
}

/** The player an AI team would let go first: low overall, low dead money, not leaving a position short. */
function cutCandidate(save: RebuildSave, t: number, below = 99): Player | undefined {
  const roster = rosterOf(save, t).filter((p) => p.st === "act");
  const count = (pos: Pos) => roster.filter((p) => p.p === pos && !(p.inj && p.inj.w > 0)).length;
  return roster
    .filter((p) => {
      if (p.ovr >= below || count(p.p) <= POS_MIN[p.p]) return false;
      const c = cutCost(p.k, save.season, weeksPaid(save));
      // Never a cut that costs more cap this season than it frees (accelerated bonus money).
      return c.now - c.paid + c.next < 2_000 && c.now <= capHit(p.k, save.season);
    })
    .sort((a, b) => a.ovr - b.ovr || capHit(a.k, save.season) - capHit(b.k, save.season))[0];
}

// ---------------------------------------------------------------- free agents

export function freeAgents(save: RebuildSave): Player[] {
  const waived = new Set(save.waivers.map((w) => w.id));
  return save.players.filter((p) => p.t === -1 && !waived.has(p.id)).sort((a, b) => b.ovr - a.ovr);
}

/** One-year ask for a free agent signed now (base salary for a full season, $K). */
export function askOf(p: Player, save?: RebuildSave): number {
  return inSeasonAsk(p, save ? capScale(save.cap) : 1);
}

export function signFreeAgent(save: RebuildSave, id: string, t = save.team, opts: { ps?: boolean } = {}): Result {
  const p = byId(save, id);
  if (!p || p.t !== -1) return no("He's not a free agent.");
  if (save.off?.stage === "fa" && t === save.team) return no("Free agency is open. Make your offers on the Hub.");
  if (save.waivers.some((w) => w.id === id)) return no("He's on waivers. Put in a claim instead.");
  if (p.inj && p.inj.w >= 99) return no("He's out for the season.");
  const sheet = capSheet(save, t);
  if (opts.ps) {
    const ok = canAddToPs(save, t, p);
    if (!ok.ok) return ok;
    if (sheet.space < remainingThisSeason(save, PS_PAY)) return no("Not enough cap space.");
    p.k = oneYear(save.season, remainingThisSeason(save, PS_PAY));
    p.t = t;
    p.st = "ps";
    log(save, "sign", [t], `${save.teams[t]?.nick} signed ${posName(p)} to the practice squad.`, [p.id]);
    return { ok: true };
  }
  if (sheet.active >= rosterMax(save)) return no(`The roster is full (${rosterMax(save)}). Release or move someone first.`);
  const base = askOf(p, save);
  const cost = remainingThisSeason(save, base);
  if (sheet.space < cost) return no(`Signing him costs ${fmtMoney(cost)} this season; you have ${fmtMoney(Math.max(0, sheet.space))}.`);
  // Mid-season he's paid (and counts on the cap) only for the weeks left.
  p.k = oneYear(save.season, cost);
  p.t = t;
  p.st = "act";
  log(save, "sign", [t], `${save.teams[t]?.nick} signed ${posName(p)} (1 year, ${fmtMoney(cost)} for the rest of the season).`, [p.id]);
  return { ok: true };
}

// ---------------------------------------------------------------- practice squad

export function promote(save: RebuildSave, id: string, t = save.team): Result {
  const p = byId(save, id);
  if (!p || p.t !== t || p.st !== "ps") return no("He isn't on your practice squad.");
  const sheet = capSheet(save, t);
  if (sheet.active >= rosterMax(save)) return no(`The roster is full (${rosterMax(save)}).`);
  // Practice squad pay so far, the active salary for the weeks left.
  const now = capHit(p.k, save.season) || PS_PAY;
  const cost = Math.max(0, remainingThisSeason(save, minSalary(p.exp)) - remainingThisSeason(save, PS_PAY));
  if (sheet.space < cost) return no("Not enough cap space for an active-roster salary.");
  p.k = oneYear(save.season, now + cost);
  p.st = "act";
  log(save, "promote", [t], `${save.teams[t]?.nick} signed ${posName(p)} to the active roster.`, [p.id]);
  return { ok: true };
}

/** Moving an active player to the practice squad means passing through waivers first. */
export function demote(save: RebuildSave, id: string, t = save.team): Result {
  const p = byId(save, id);
  if (!p || p.t !== t || p.st !== "act") return no("He isn't on the active roster.");
  const ok = canAddToPs(save, t, p);
  if (!ok.ok) return ok;
  const pv = cutPreview(save, p);
  if (pv.now - pv.paid > 1_000) return no(`His contract would leave ${fmtMoney(pv.now - pv.paid)} in dead money. Practice squad moves are for minimum deals.`);
  save.waivers.push({ id: p.id, from: t, w: save.week, ps: 1 });
  p.t = -1;
  p.st = "fa";
  p.k = oneYear(save.season, PS_PAY);
  log(save, "demote", [t], `${save.teams[t]?.nick} waived ${posName(p)} to bring him back on the practice squad.`, [p.id]);
  return { ok: true, note: "If nobody claims him this week, he joins your practice squad." };
}

// ---------------------------------------------------------------- injured reserve

export function placeOnIr(save: RebuildSave, id: string, t = save.team): Result {
  const p = byId(save, id);
  if (!p || p.t !== t || p.st !== "act") return no("He isn't on the active roster.");
  if (!p.inj || p.inj.w <= 0) return no("Only injured players can go on IR.");
  p.st = "ir";
  p.irAt = save.week;
  log(save, "ir", [t], `${save.teams[t]?.nick} placed ${posName(p)} on injured reserve (${p.inj.t}).`, [p.id]);
  return {
    ok: true,
    note: p.inj.w < IR_MIN_GAMES ? `He has to sit at least ${IR_MIN_GAMES} games on IR even though he'd be back sooner.` : undefined,
  } as Result;
}

export function irGamesSat(save: RebuildSave, p: Player): number {
  return p.irAt == null ? 0 : Math.max(0, save.week - p.irAt);
}

export function canActivate(save: RebuildSave, p: Player, t = save.team): Result {
  if (p.t !== t || p.st !== "ir") return no("He isn't on injured reserve.");
  if (p.irAt === 0 || (p.inj && p.inj.at === 0 && p.inj.w >= 99)) return no("He started the save on IR for the season.");
  if (p.inj && p.inj.w >= 99) return no("He's out for the season.");
  if (irGamesSat(save, p) < IR_MIN_GAMES) return no(`Players must sit ${IR_MIN_GAMES} games on IR (${irGamesSat(save, p)} so far).`);
  if (p.inj && p.inj.w > 1) return no(`He's still ${p.inj.w} games from returning.`);
  if (irReturnsUsed(save, t) >= IR_RETURNS) return no(`Teams can bring back ${IR_RETURNS} players from IR a season, and you've used them all.`);
  if (capSheet(save, t).active >= rosterMax(save)) return no(`The roster is full (${rosterMax(save)}). Make room first.`);
  return { ok: true };
}

export function activateFromIr(save: RebuildSave, id: string, t = save.team): Result {
  const p = byId(save, id);
  if (!p) return no("Player not found.");
  const ok = canActivate(save, p, t);
  if (!ok.ok) return ok;
  p.st = "act";
  delete p.irAt;
  if (p.inj && p.inj.w <= 1) delete p.inj;
  log(save, "activate", [t], `${save.teams[t]?.nick} activated ${posName(p)} from injured reserve.`, [p.id]);
  return { ok: true };
}

// ---------------------------------------------------------------- restructures

export function restructure(save: RebuildSave, id: string, t = save.team): Result {
  const p = byId(save, id);
  if (!p || p.t !== t) return no("He isn't on this team.");
  if (save.week > REGULAR_WEEKS) return no("Restructures wait until the offseason once the regular season is over.");
  // A mid-season restructure only converts the salary not yet paid.
  const share = 1 - weeksPaid(save) / REGULAR_WEEKS;
  const plan = restructurePlan(p, save.season, share);
  if (!plan) return no(yearsLeft(p.k, save.season) < 2 ? "He needs at least two years left on his deal." : "There isn't enough unpaid base salary left this season to convert.");
  applyRestructure(p, save.season, share);
  log(save, "restructure", [t], `${save.teams[t]?.nick} restructured ${posName(p)}: ${fmtMoney(plan.saved)} of space this season, pushed into later years.`, [p.id]);
  return { ok: true };
}

// ---------------------------------------------------------------- injuries

const INJURIES: { w: [number, number]; names: string[]; p: number }[] = [
  { w: [1, 1], p: 0.42, names: ["Ankle sprain", "Hamstring tightness", "Knee bruise", "Shoulder stinger", "Concussion", "Hip pointer", "Back spasms", "Calf strain"] },
  { w: [2, 3], p: 0.3, names: ["Hamstring strain", "High ankle sprain", "MCL sprain", "Rib injury", "Groin strain", "Turf toe", "Hand fracture", "Quad strain"] },
  { w: [4, 6], p: 0.16, names: ["Grade 2 hamstring strain", "High ankle sprain", "MCL sprain", "Broken hand", "Shoulder sprain", "Fractured fibula"] },
  { w: [7, 12], p: 0.08, names: ["Broken leg", "Shoulder dislocation", "Lisfranc injury", "Knee sprain (multiple ligaments)", "Broken collarbone"] },
  { w: [99, 99], p: 0.04, names: ["Torn ACL", "Torn Achilles", "Torn pectoral", "Season-ending knee injury"] },
];

/** Chance a player who took the field gets hurt badly enough to miss time (per game). */
export const INJURY_RATE = 0.036;

export interface NewInjury {
  id: string;
  t: number;
}

/**
 * Roll injuries for the players who played in a game. Seeded by the game, so
 * a game always hurts the same players. Some players are more durable than others (hidden), and wear grows after 28.
 */
export function rollInjuries(save: RebuildSave, gameId: string, players: Player[]): NewInjury[] {
  const rng = makeRng(mixSeed(save.seed, `${gameId}:inj`));
  const out: NewInjury[] = [];
  for (const p of players) {
    if (p.inj && p.inj.w > 0) continue;
    // Hidden durability (fixed per player) plus wear with age.
    const prone = (0.8 + ((hashId(`${p.id}:dur`) % 1000) / 1000) * 0.45) * (1 + Math.max(0, p.age - 28) * 0.04) * (p.fr ? 1.5 : 1);
    const pos = p.p === "K" || p.p === "P" ? 0.15 : p.p === "QB" ? 0.75 : p.p === "RB" ? 1.2 : 1;
    if (rng.next() >= INJURY_RATE * prone * pos * (bumpsOn(save) ? FRANCHISE_NFL : 1)) continue;
    let r = rng.next();
    let band = INJURIES[0]!;
    for (const b of INJURIES) {
      if (r < b.p) {
        band = b;
        break;
      }
      r -= b.p;
    }
    const w = band.w[0] + Math.floor(rng.next() * (band.w[1] - band.w[0] + 1));
    const t = band.names[Math.floor(rng.next() * band.names.length)] ?? "Injury";
    p.inj = { t, w, at: save.week };
    out.push({ id: p.id, t: p.t });
    if (w >= 4) log(save, "injury", [p.t], `${posName(p)} (${save.teams[p.t]?.ab}) — ${t}, ${w >= 99 ? "out for the season" : `out about ${w} weeks`}.`, [p.id]);
  }
  return out;
}

/** A week passed: everyone injured before this week is one game closer (this week's injuries start counting next week). */
export function healWeek(save: RebuildSave, week = save.week) {
  for (const p of save.players) {
    if (!p.inj || p.inj.w >= 99 || p.inj.at === week) continue;
    p.inj.w -= 1;
    if (p.inj.w <= 0 && p.st !== "ir") delete p.inj;
    else if (p.inj.w <= 0) p.inj.w = 0;
  }
}

export function injuryLabel(p: Player): string | null {
  if (!p.inj) return null;
  if (p.inj.w >= 99) return `${p.inj.t} · out for the season`;
  if (p.inj.w <= 0) return `${p.inj.t} · ready to return`;
  return `${p.inj.t} · out ${p.inj.w} ${p.inj.w === 1 ? "week" : "weeks"}`;
}

// ---------------------------------------------------------------- AI roster upkeep

/**
 * THE SWITCH (Dec 31, 2026; new look). Watched over 60 seasons: another team stood without a healthy punter or kicker in about one team week of 170, some for weeks, because the cap had no room for what a free one asked.
 */
export const STREET = { on: true, who: ["K", "P", "RB", "QB"] as Pos[] };
/** Not one free man at the spot in the whole league (it happens with punters): somebody who was at home. A little worse than the worst who plays, made up, with a made-up name. */
function fromHome(save: RebuildSave, pos: Pos, t: number): Player | undefined {
  const like = save.players.filter((p) => p.p === pos && p.t >= 0 && p.st === "act" && !p.inj).sort((a, b) => a.ovr - b.ovr)[0];
  if (!like) return undefined;
  const rng = makeRng(mixSeed(save.seed, `home:${save.season}:${save.week}:${t}:${pos}`)), names = save.players.filter((p) => p.n.includes(" ")), taken = new Set(save.players.map((p) => p.n));
  const n = pickName(rng, names.map((p) => p.n.split(" ")[0]!), names.map((p) => p.n.split(" ").slice(1).join(" ")), (x) => taken.has(x)), less = 3;
  const man: Player = {
    id: `g-home-${save.season}-${save.week}-${t}-${pos}`, n, p: pos, t: -1, j: like.j, age: 27, ht: like.ht, wt: like.wt, col: "", exp: 3, dy: 0, dr: 0, dp: 0, h: "", e: "",
    ovr: Math.max(40, like.ovr - less), pot: Math.max(40, like.ovr - less), dev: 0, arch: like.arch, a: Object.fromEntries(Object.entries(like.a).map(([k, v]) => [k, Math.max(25, (v ?? 50) - less)])) as Player["a"], st: "act",
  };
  save.players.push(man);
  return man;
}

/**
 * Each week AI teams tidy up: long injuries to IR, healed players back, empty
 * spots filled from the practice squad or free agency, depth chart reset.
 * The user's team is never touched.
 */
export function aiRosterUpkeep(save: RebuildSave, skip = save.team, opts: { only?: number; keepDepth?: boolean } = {}) {
  for (let t = 0; t < save.teams.length; t++) {
    if (opts.only != null ? t !== opts.only : t === skip) continue;
    const roster = () => rosterOf(save, t);
    // Long injuries to IR.
    for (const p of roster()) if (p.st === "act" && p.inj && p.inj.w >= IR_MIN_GAMES) placeOnIr(save, p.id, t);
    // Healed players back when there's a return left.
    for (const p of roster()) {
      if (p.st !== "ir" || !canActivateIgnoringRoom(save, p, t)) continue;
      if (capSheet(save, t).active >= rosterMax(save)) {
        const cut = cutCandidate(save, t, p.ovr);
        if (!cut) continue;
        releasePlayer(save, cut.id, t);
      }
      activateFromIr(save, p.id, t);
    }
    // Fill short positions: practice squad first, then the best affordable free agent.
    for (const pos of Object.keys(POS_MIN) as Pos[]) {
      const healthy = () => roster().filter((p) => p.st === "act" && p.p === pos && !(p.inj && p.inj.w > 0)).length;
      let guard = 3;
      while (healthy() < POS_MIN[pos] && guard-- > 0) {
        if (capSheet(save, t).active >= rosterMax(save)) {
          const cut = cutCandidate(save, t);
          if (!cut) break;
          releasePlayer(save, cut.id, t);
        }
        const ps = roster().filter((p) => p.st === "ps" && p.p === pos).sort((a, b) => b.ovr - a.ovr)[0];
        if (ps && promote(save, ps.id, t).ok) continue;
        const fa = freeAgents(save).find((p) => p.p === pos && !(p.inj && p.inj.w > 0) && remainingThisSeason(save, askOf(p, save)) <= capSpace(save, t) - 500);
        if (!fa || !signFreeAgent(save, fa.id, t).ok) break;
      }
      // (Nobody healthy at all, and no money for what a free agent asks: a man off the street for the least there is, for as long as it takes.)
      if (STREET.on && arcadeOn() && STREET.who.includes(pos) && healthy() === 0) {
        const man = freeAgents(save).filter((p) => p.p === pos && !(p.inj && p.inj.w > 0)).at(-1) ?? fromHome(save, pos, t), cut = capSheet(save, t).active >= rosterMax(save) ? cutCandidate(save, t) : undefined;
        if (man) {
          if (cut) releasePlayer(save, cut.id, t);
          man.k = oneYear(save.season, remainingThisSeason(save, minSalary(man.exp)));
          man.t = t;
          man.st = "act";
          log(save, "sign", [t], `${save.teams[t]?.nick} signed ${posName(man)}. They had nobody left there.`, [man.id]);
        }
      }
    }
    // Practice squad stays stocked.
    let guard = 4;
    while (capSheet(save, t).ps < 12 && guard-- > 0) {
      const fa = freeAgents(save).find((p) => p.exp <= 2 && !p.inj && canAddToPs(save, t, p).ok);
      if (!fa || !signFreeAgent(save, fa.id, t, { ps: true }).ok) break;
    }
    save.depth[t] = opts.keepDepth ? cleanDepth(save.depth[t], roster()) : aiDepth(save, t, roster());
  }
}

function canActivateIgnoringRoom(save: RebuildSave, p: Player, t: number): boolean {
  const r = canActivate(save, p, t);
  return r.ok || /roster is full/.test(r.why);
}

// ---------------------------------------------------------------- Cap Doctor

export interface CapTip {
  kind: "restructure" | "cut" | "space" | "expiring" | "dead" | "over";
  title: string;
  detail: string;
  /** Player the tip is about (opens his card). */
  id?: string;
  /** Cap space it frees this season ($K, positive = more room). */
  saves?: number;
}

/** Plain-language cap advice for a team, best ideas first. */
export function capDoctor(save: RebuildSave, t = save.team): CapTip[] {
  const tips: CapTip[] = [];
  // Money talk always names the year (phase.ts): in the wrap-up "this season" is over and the sheet is next year's.
  const sheet = capSheetNow(save, t);
  const yr = sheet.year;
  const wrap = inWrapUp(save);
  const next = capSheet(save, t, yr + 1);
  const roster = rosterOf(save, t);
  if (sheet.space < 0) tips.push({ kind: "over", title: `Over the cap by ${fmtMoney(-sheet.space)}`, detail: "You can't sign anyone or take on salary in a trade until you're back under. Restructures and cuts below free space now." });
  else tips.push({ kind: "space", title: `${fmtMoney(sheet.space)} of space for ${yr}`, detail: `${fmtMoney(next.space)} in ${yr + 1} with the deals you have now${next.space > 40_000 ? " — room to chase a big free agent." : next.space < 10_000 ? " — tight, so plan ahead." : "."}` });

  const restructures = roster
    .map((p) => ({ p, plan: restructurePlan(p, save.season, 1 - weeksPaid(save) / REGULAR_WEEKS) }))
    // Only players worth their deal: restructuring an overpaid player makes the problem bigger.
    .filter((x) => x.plan && x.plan.saved >= 3_000 && x.p.ovr >= 78 && x.p.age <= 31 && capHit(x.p.k, save.season) - marketApy(x.p.p, x.p.ovr, x.p.age, x.p.exp, capScale(save.cap)) < 8_000)
    .sort((a, b) => (b.plan?.saved ?? 0) - (a.plan?.saved ?? 0))
    .slice(0, 3);
  for (const { p, plan } of restructures) {
    if (!plan) continue;
    const later = plan.later.reduce((a, b) => a + b, 0);
    tips.push({ kind: "restructure", id: p.id, saves: plan.saved, title: `Restructure ${p.n}`, detail: `Turns ${fmtMoney(plan.amount)} of salary into bonus: ${fmtMoney(plan.saved)} of room now, ${fmtMoney(later)} added over the next ${plan.later.length} ${plan.later.length === 1 ? "season" : "seasons"}. Best on a player you're keeping.` });
  }

  const starters = new Set<string>();
  for (const pos of Object.keys(STARTERS) as Pos[]) {
    roster
      .filter((p) => p.p === pos && p.st !== "ps")
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, STARTERS[pos])
      .forEach((p) => starters.add(p.id));
  }
  const cuts = roster
    .filter((p) => p.st !== "ps" && !starters.has(p.id))
    .map((p) => ({ p, pv: cutPreview(save, p) }))
    .filter((x) => x.pv.saved >= 2_000 && x.pv.saved > x.pv.now - x.pv.paid)
    .sort((a, b) => b.pv.saved - a.pv.saved)
    .slice(0, 3);
  for (const { p, pv } of cuts) tips.push({ kind: "cut", id: p.id, saves: pv.saved, title: `Release ${p.n}?`, detail: `A ${p.ovr}-rated backup costing ${fmtMoney(capHit(p.k, save.season))}. Releasing him saves ${fmtMoney(pv.saved)} in ${save.season}${pv.now - pv.paid + pv.next > 0 ? ` and leaves ${fmtMoney(pv.now - pv.paid + pv.next)} in dead money` : " with no dead money"}.` });

  const overpaid = roster
    .filter((p) => p.st !== "ps" && p.k && yearsLeft(p.k, save.season) >= 2)
    .map((p) => ({ p, gap: capHit(p.k, save.season) - marketApy(p.p, p.ovr, p.age, p.exp, capScale(save.cap)) }))
    .filter((x) => x.gap > 8_000)
    .sort((a, b) => b.gap - a.gap)[0];
  if (overpaid) tips.push({ kind: "cut", id: overpaid.p.id, title: `${overpaid.p.n} is paid well above his level`, detail: `${fmtMoney(capHit(overpaid.p.k, wrap ? yr : save.season))} in ${wrap ? yr : save.season}, about ${fmtMoney(overpaid.gap)} more than a ${overpaid.p.ovr}-rated ${overpaid.p.p} gets on the market. ${wrap ? "Trading him once the league year opens" : save.week <= 0 ? "Moving him in a trade now" : "Moving him in a trade or after the season"} frees the most room.` });

  const expiring = roster.filter((p) => p.k && lastSeason(p.k) === save.season && p.ovr >= 80 && p.st !== "ps").sort((a, b) => b.ovr - a.ovr);
  if (expiring.length) tips.push({ kind: "expiring", title: wrap ? `${expiring.length} key ${expiring.length === 1 ? "player's deal" : "players' deals"} ended with the ${save.season} season` : `${expiring.length} key ${expiring.length === 1 ? "player's deal ends" : "players' deals end"} after ${save.season}`, detail: `${expiring.slice(0, 5).map((p) => `${p.n} (${p.ovr})`).join(", ")}. ${wrap ? "They aren't in the numbers above. The re-sign window opens when the league year starts" : save.week <= 0 ? `Extend them now or they reach the ${save.season + 1} re-sign window` : "Re-signing opens in the offseason"}; budget ${fmtMoney(expiring.reduce((s, p) => s + marketApy(p.p, p.ovr, p.age, p.exp, capScale(save.cap)), 0))} a year to keep them all.` });

  const dead = deadMoney(save, t, yr);
  if (dead > 10_000) tips.push({ kind: "dead", title: `${fmtMoney(dead)} in ${yr} dead money`, detail: `Money for players no longer on the team. It comes off the books after ${yr} unless a release was split over two years.` });
  return tips;
}

// ---------------------------------------------------------------- season pass-through

/** Charges kept from the starting cap number for display: the 2026 cap. */
export const START_CAP = CAP_2026;
