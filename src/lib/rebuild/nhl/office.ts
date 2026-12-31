/**
 * Rebuild NHL — the front office's books and roster moves. Pure.
 *
 * The cap sheet (payroll, long-term injured relief, dead money, kept salary), roster and
 * contract limits, waivers, call-ups and send-downs, injured lists, and the computer teams'
 * day-to-day roster upkeep. Every refusal comes back as a plain sentence the screen can show.
 */
import { pickName } from "@/lib/names/famous";
import { makeRng, mixSeed } from "../../games/rng";
import { fitAttrs, roleOf, tendFor } from "./ratings";
import { buriedRelief, capFor, CONTRACT_MAX, floorFor, IR_MIN_DAYS, LTIR_MIN_DAYS, minSalary, ROSTER_MAX, SEASON_DAYS, WAIVER_FREE_DAYS, WAIVER_FREE_GAMES } from "./rules";
import type { HSave } from "./season";
import { clamp, isF, type Clause, type HContract, type HPlayer, type HPos } from "./types";

// ---------------------------------------------------------------- contracts

export const yearIx = (k: HContract, season: number) => season - k.s;
/** His cap hit in a season (0 when the deal doesn't cover it). */
export function capHit(p: HPlayer, season: number): number {
  const k = p.k;
  if (!k) return 0;
  const i = yearIx(k, season);
  return i >= 0 && i < k.cap.length ? (k.cap[i] as number) : 0;
}
export function salaryOf(p: HPlayer, season: number): number {
  const k = p.k;
  if (!k) return 0;
  const i = yearIx(k, season);
  return i >= 0 && i < k.sal.length ? (k.sal[i] as number) : 0;
}
/** Seasons left on his deal including this one. */
export const yearsLeft = (p: HPlayer, season: number) => (p.k ? Math.max(0, p.k.cap.length - yearIx(p.k, season)) : 0);
/** Last season his deal covers. */
export const lastSeason = (k: HContract) => k.s + k.cap.length - 1;
export function clauseOf(p: HPlayer, season: number): Clause {
  const k = p.k;
  if (!k?.cl) return "";
  return k.cl[yearIx(k, season)] ?? "";
}
/** Signed players count toward the 50, except a junior-age player sent back whose deal can still slide. A qualified restricted free agent holds his spot. */
export const countsAsContract = (p: HPlayer) => (!!p.k && !(p.st === "out" && p.k.slide)) || (p.qo != null && !p.k && p.t >= 0);

/** League-average salary (long-term injured relief is limited to it): about 4.34% of the cap. */
export const averageSalary = (season: number) => Math.round(capFor(season) * 0.0434);

// ---------------------------------------------------------------- the cap sheet

export interface CapSheet {
  cap: number;
  floor: number;
  /** Cap hits on the 23-man roster and the injured lists. */
  roster: number;
  /** The part of AHL players' deals that still counts. */
  buried: number;
  /** Buyouts, kept salary and the like. */
  dead: number;
  /** Extra room from long-term injured reserve. */
  relief: number;
  /** Today's yearly total (roster + buried + dead). */
  total: number;
  /** Charged so far this season, and what the whole season comes to if nothing changes. */
  paid: number;
  projected: number;
  /** Room left over the full season, and the biggest cap hit you could add today. */
  space: number;
  canAdd: number;
  nhl: number;
  contracts: number;
  inSeason: boolean;
}

export const daysLeft = (save: HSave) => (save.phase === "offseason" ? SEASON_DAYS : clamp(save.end + 1 - save.day, 1, SEASON_DAYS));

/** What a team's yearly charges add up to today. */
export function dailyBooks(save: HSave, t: number, season = save.season): { roster: number; buried: number; dead: number; relief: number; nhl: number; contracts: number } {
  let roster = 0;
  let buried = 0;
  let relief = 0;
  let nhl = 0;
  let contracts = 0;
  const avg = averageSalary(season);
  for (const p of save.players) {
    if (p.t !== t) continue;
    if (countsAsContract(p)) contracts++;
    const hit = capHit(p, season);
    if (p.st === "nhl" || p.st === "ir" || p.st === "ltir") {
      roster += hit;
      if (p.st === "nhl") nhl++;
      if (p.st === "ltir") relief += (p.inj?.d ?? 0) >= 900 ? hit : Math.min(hit, avg);
    } else if (p.st === "ahl") buried += Math.max(0, hit - buriedRelief(season));
  }
  let dead = 0;
  for (const d of save.dead) if (d.t === t) dead += d.amt[season - d.s] ?? 0;
  return { roster, buried, dead, relief, nhl, contracts };
}

export function capSheet(save: HSave, t: number): CapSheet {
  const b = dailyBooks(save, t);
  const cap = save.cap;
  const total = b.roster + b.buried + b.dead;
  const inSeason = save.phase !== "offseason";
  const left = daysLeft(save);
  const paid = inSeason ? (save.paid[t] ?? 0) : 0;
  const projected = inSeason ? Math.round(paid + (total * left) / SEASON_DAYS) : total;
  // In season the room from long-term injuries is what has built up so far plus what today's list adds from here.
  const limit = inSeason ? cap + Math.round((save.lt?.[t] ?? 0) + (b.relief * left) / SEASON_DAYS) : Math.round(cap * 1.1) + b.relief;
  const space = limit - projected;
  return { cap, floor: floorFor(save.season), roster: b.roster, buried: b.buried, dead: b.dead, relief: b.relief, total, paid, projected, space, canAdd: inSeason ? Math.round((space * SEASON_DAYS) / left) : space, nhl: b.nhl, contracts: b.contracts, inSeason };
}

/** Charge one day of the season to every team (called once per day in season). */
export function chargeDay(save: HSave) {
  for (let t = 0; t < save.teams.length; t++) {
    const b = dailyBooks(save, t);
    save.paid[t] = (save.paid[t] ?? 0) + (b.roster + b.buried + b.dead) / SEASON_DAYS;
    const lt = (save.lt ??= save.teams.map(() => 0));
    lt[t] = (lt[t] ?? 0) + b.relief / SEASON_DAYS;
  }
}

/** Would adding this cap hit today (and removing another) fit? Returns the reason when it doesn't. */
export function capBlock(save: HSave, t: number, addHit: number, removeHit = 0): string | null {
  const s = capSheet(save, t);
  const net = addHit - removeHit;
  if (net <= 0) return null;
  if (net > s.canAdd) return `That puts you ${fmtK(net - s.canAdd)} over the cap.`;
  return null;
}
const fmtK = (k: number) => (Math.abs(k) >= 1000 ? `$${(k / 1000).toFixed(2).replace(/\.?0+$/, "")}M` : `$${Math.round(k)}K`);

// ---------------------------------------------------------------- waivers

/** Can he go to the AHL without waivers? */
export function waiverExempt(save: HSave, p: HPlayer): boolean {
  if (p.wy != null && save.season <= p.wy && p.gpn < (p.wg ?? 160)) return true;
  // Cleared recently: free to go up and down for 30 days or 10 games.
  if (p.wc && p.wc[0] === save.season && save.day - p.wc[1] <= WAIVER_FREE_DAYS && p.gpn - p.wc[2] < WAIVER_FREE_GAMES) return true;
  return false;
}

export interface WaiverEntry {
  id: string;
  from: number;
  day: number;
}

/** What a team would pay attention to on the wire: is he better than its worst regular at his position? */
function wantsOnWaivers(save: HSave, t: number, p: HPlayer): boolean {
  const mine = save.players.filter((q) => q.t === t && q.st === "nhl" && (p.p === "G" ? q.p === "G" : p.p === "D" ? q.p === "D" : isF(q.p)));
  if (!mine.length) return true;
  const worst = Math.min(...mine.map((q) => q.ovr));
  const need = p.p === "G" ? mine.length < 2 : false;
  if (!(need || p.ovr >= worst + 3)) return false;
  if (dailyBooks(save, t).contracts >= CONTRACT_MAX) return false;
  return capBlock(save, t, capHit(p, save.season)) === null;
}

/** Settle yesterday's waivers: worst record first. Returns what happened for the news. */
export function settleWaivers(save: HSave, order: number[]): { id: string; from: number; to: number }[] {
  const out: { id: string; from: number; to: number }[] = [];
  const keep: WaiverEntry[] = [];
  for (const w of save.waivers) {
    if (w.day >= save.day) {
      keep.push(w);
      continue;
    }
    const p = save.players.find((q) => q.id === w.id);
    if (!p || p.t !== w.from) continue;
    let claimed = -1;
    for (const t of order) {
      if (t === w.from) continue;
      // Your claims are yours to make (save.claims); computer teams decide for themselves.
      if (t === save.team ? save.claims.includes(p.id) && capBlock(save, t, capHit(p, save.season)) === null : wantsOnWaivers(save, t, p)) {
        claimed = t;
        break;
      }
    }
    if (claimed >= 0) {
      p.t = claimed;
      p.st = "nhl";
      p.at = save.day;
      delete p.wc;
      // The claiming team makes room.
      if (claimed !== save.team) aiUpkeep(save, claimed);
      out.push({ id: p.id, from: w.from, to: claimed });
    } else {
      p.st = "ahl";
      p.wc = [save.season, save.day, p.gpn];
      out.push({ id: p.id, from: w.from, to: -1 });
    }
  }
  save.waivers = keep;
  save.claims = save.claims.filter((id) => keep.some((w) => w.id === id));
  return out;
}

// ---------------------------------------------------------------- roster moves

export const afterDeadline = (save: HSave) => save.phase === "season" && save.day > save.deadline;
export const rosterMax = (save: HSave) => (save.phase === "offseason" || afterDeadline(save) || save.phase === "playoffs" ? 99 : ROSTER_MAX);

export type MoveResult = { ok: true; note?: string } | { ok: false; why: string };
const no = (why: string): MoveResult => ({ ok: false, why });

/** Send a player to the AHL. Goes through waivers unless he is exempt. */
export function sendDown(save: HSave, id: string): MoveResult {
  const p = save.players.find((q) => q.id === id);
  if (!p || p.st !== "nhl") return no("He isn't on the NHL roster.");
  if (p.inj) return no("An injured player can't be sent down. Use injured reserve.");
  if (clauseOf(p, save.season) === "NMC") return no("He has a no-move clause: he can't be sent down.");
  if (waiverExempt(save, p)) {
    p.st = "ahl";
    return { ok: true, note: `${p.n} goes to the AHL. He is exempt from waivers.` };
  }
  if (save.waivers.some((w) => w.id === id)) return no("He is already on waivers.");
  // He sits on the wire for a day; if nobody claims him he reports to the AHL team.
  save.waivers.push({ id, from: p.t, day: save.day });
  p.st = "ahl";
  return { ok: true, note: `${p.n} is on waivers. If nobody claims him by tomorrow he joins the AHL team.` };
}

/** Bring a player up from the AHL. */
export function callUp(save: HSave, id: string): MoveResult {
  const p = save.players.find((q) => q.id === id);
  if (!p || p.st !== "ahl") return no("He isn't with the AHL team.");
  if (!p.k) return no("He needs a contract first.");
  if (save.waivers.some((w) => w.id === id)) return no("He is on waivers until tomorrow.");
  const b = dailyBooks(save, p.t);
  if (b.nhl >= rosterMax(save)) return no(`Your roster is full (${ROSTER_MAX}). Send someone down or use injured reserve first.`);
  const hit = capHit(p, save.season);
  const block = capBlock(save, p.t, hit, Math.max(0, hit - buriedRelief(save.season)));
  if (block) return no(block);
  p.st = "nhl";
  return { ok: true };
}

/** Injured reserve (out a week or more) or long-term injured reserve (out 24 days or more). */
export function placeOnIR(save: HSave, id: string, long: boolean): MoveResult {
  const p = save.players.find((q) => q.id === id);
  if (!p || (p.st !== "nhl" && p.st !== "ir" && p.st !== "ltir")) return no("He isn't on the NHL roster.");
  if (!p.inj) return no("He isn't injured.");
  if (long && p.inj.d < LTIR_MIN_DAYS) return no("Long-term injured reserve is for players out 24 days or more.");
  if (!long && p.inj.d < IR_MIN_DAYS) return no("Injured reserve is for players out a week or more.");
  p.st = long ? "ltir" : "ir";
  return { ok: true };
}

/** Bring a healthy player off an injured list. */
export function activate(save: HSave, id: string): MoveResult {
  const p = save.players.find((q) => q.id === id);
  if (!p || (p.st !== "ir" && p.st !== "ltir")) return no("He isn't on an injured list.");
  if (p.inj) return no(`He is still out (${p.inj.d >= 900 ? "for the season" : `${p.inj.d} more days`}).`);
  const b = dailyBooks(save, p.t);
  if (b.nhl >= rosterMax(save)) return no(`Your roster is full (${ROSTER_MAX}). Make room first.`);
  if (p.st === "ltir") {
    // Coming off long-term injured reserve gives back the extra room.
    const s = capSheet(save, p.t);
    const hit = capHit(p, save.season);
    const lost = Math.min(hit, averageSalary(save.season));
    if (s.space - lost < 0) return no(`Activating him takes away ${fmtK(lost)} of injured-list room and puts you over the cap. Clear space first.`);
  }
  p.st = "nhl";
  return { ok: true };
}

// ---------------------------------------------------------------- depth players the app makes

/** A replacement-level player for an AHL team that has run out at a position (two-way minimum deal). */
export function makeFiller(save: HSave, t: number, pos: HPos): HPlayer {
  const rng = makeRng(mixSeed(save.seed, `filler:${save.season}:${save.day}:${t}:${pos}:${save.players.length}`));
  const nats = Object.keys(save.names);
  const nat = (nats[Math.floor(rng.next() * nats.length)] as string) ?? "CAN";
  const pool = save.names[nat] ?? { f: ["Alex"], l: ["Smith"] };
  const name = pickName(rng, pool.f, pool.l);
  const ovr = Math.round(pos === "G" ? 60 + rng.next() * 6 : 59 + rng.next() * 7);
  const base = pos === "G" ? { gre: ovr, gpo: ovr, grb: ovr, gco: ovr, gst: 60 } : { sht: ovr, pas: ovr, skt: ovr + 2, hnd: ovr, ofs: ovr, dfs: ovr, phy: 66, fo: pos === "C" ? 55 : 42, dis: 70, end: 62 };
  const a = fitAttrs(pos, base, ovr);
  const age = 23 + Math.floor(rng.next() * 6);
  const min = minSalary(save.season);
  const p: HPlayer = {
    id: `g${save.season}${save.day}${t}${Math.floor(rng.next() * 1e6)}`,
    n: name,
    p: pos,
    sh: rng.next() < 0.62 ? "L" : "R",
    t,
    st: "ahl",
    j: String(40 + Math.floor(rng.next() * 55)),
    bd: (save.season - 1 - age) * 10000 + 601,
    age,
    ht: 72 + Math.floor(rng.next() * 4),
    wt: 185 + Math.floor(rng.next() * 30),
    nat: nat === "OTH" ? "" : nat,
    exp: 0,
    pro: age - 21,
    gpn: 0,
    ovr,
    pot: ovr + (age <= 24 ? 3 : 0),
    a,
    td: tendFor(pos, roleOf(pos, a, ovr), a),
    role: roleOf(pos, a, ovr),
    dev: 0,
    arc: 1,
    dk: 100,
    ft: 0,
    h: "",
    k: { s: save.season, cap: [min], sal: [min], ex: "U", tw: 90 },
  };
  save.players.push(p);
  return p;
}

// ---------------------------------------------------------------- computer-team upkeep

const groupFilter = (g: "F" | "D" | "G") => (p: HPlayer) => (g === "G" ? p.p === "G" : g === "D" ? p.p === "D" : isF(p.p));

/**
 * Keep a team able to dress a lineup: injured players to the injured lists, healthy ones back,
 * call-ups to cover, and the extra man sent down (waiver-exempt players first). Returns notes for the log.
 * `only` limits it to the jobs your Assistant GM is allowed to do for you.
 */
export function aiUpkeep(save: HSave, t: number): string[] {
  const notes: string[] = [];
  const mine = save.players.filter((p) => p.t === t);
  const season = save.season;
  for (const p of mine) {
    if ((p.st === "ir" || p.st === "ltir") && !p.inj) {
      p.st = "nhl";
      notes.push(`${p.n} is back from injured reserve.`);
    }
    if (p.st === "nhl" && p.inj && p.inj.d >= IR_MIN_DAYS) {
      p.st = p.inj.d >= LTIR_MIN_DAYS && capHit(p, season) >= 2000 ? "ltir" : "ir";
      notes.push(`${p.n} goes on ${p.st === "ltir" ? "long-term injured reserve" : "injured reserve"} (${p.inj.t.toLowerCase()}).`);
    }
  }
  const healthy = (g: "F" | "D" | "G") => mine.filter((p) => p.st === "nhl" && !p.inj && groupFilter(g)(p));
  const nhlCount = () => mine.filter((p) => p.st === "nhl").length;
  const want: ["F" | "D" | "G", number, number][] = [
    ["G", 2, 2],
    ["D", 6, 7],
    ["F", 12, 13],
  ];
  // Needs first (can't dress a lineup without them), then the spare bodies while there's room.
  for (const pass of [0, 1] as const)
    for (const [g, need, target] of want) {
      const goal = pass === 0 ? need : target;
      let guard = 0;
      while (healthy(g).length < goal && guard++ < 6) {
        if (nhlCount() >= ROSTER_MAX && pass === 1) break;
        // The best man who fits under the cap comes up; if nobody fits, the cheapest does.
        const sheet = capSheet(save, t);
        const room = sheet.inSeason ? sheet.canAdd : sheet.cap + sheet.relief - sheet.total;
        const added = (p: HPlayer) => Math.min(capHit(p, season), buriedRelief(season));
        const pool = mine.filter((p) => p.st === "ahl" && !p.inj && p.k && groupFilter(g)(p) && !save.waivers.some((w) => w.id === p.id));
        let up = pool.filter((p) => added(p) <= room).sort((a, b) => b.ovr - a.ovr)[0] ?? pool.sort((a, b) => added(a) - added(b) || b.ovr - a.ovr)[0];
        if (!up) {
          if (pass === 1) break;
          up = makeFiller(save, t, g === "G" ? "G" : g === "D" ? "D" : (["C", "L", "R"] as HPos[])[healthy("F").length % 3] as HPos);
          mine.push(up);
        }
        up.st = "nhl";
        notes.push(`${up.n} is called up from the AHL.`);
      }
    }
  // Too many: the extra men go down, players who don't need waivers first, then the lowest rated.
  let guard = 0;
  while (nhlCount() > rosterMax(save) && guard++ < 10) {
    const over = (g: "F" | "D" | "G", max: number) => healthy(g).length > max;
    const pool = mine
      .filter((p) => p.st === "nhl" && clauseOf(p, season) !== "NMC" && ((isF(p.p) && over("F", 12)) || (p.p === "D" && over("D", 6)) || (p.p === "G" && over("G", 2))))
      .sort((a, b) => Number(waiverExempt(save, b)) - Number(waiverExempt(save, a)) || a.ovr - b.ovr);
    const down = pool[0] ?? mine.filter((p) => p.st === "nhl" && p.inj)[0];
    if (!down) break;
    if (down.inj) {
      down.st = "ir";
      continue;
    }
    if (waiverExempt(save, down)) down.st = "ahl";
    else {
      save.waivers.push({ id: down.id, from: t, day: save.day });
      down.st = "ahl";
    }
    notes.push(`${down.n} is sent to the AHL.`);
  }
  // Keep the AHL team stocked enough to cover the next injury.
  for (const [g, min] of [["G", 2], ["D", 5], ["F", 9]] as ["F" | "D" | "G", number][]) {
    let have = mine.filter((p) => p.st === "ahl" && groupFilter(g)(p)).length;
    while (have < min && dailyBooks(save, t).contracts < CONTRACT_MAX) {
      mine.push(makeFiller(save, t, g === "G" ? "G" : g === "D" ? "D" : (["C", "L", "R"] as HPos[])[have % 3] as HPos));
      have++;
    }
  }
  return notes;
}
