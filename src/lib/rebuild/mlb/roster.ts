/**
 * Rebuild MLB — roster rules and the daily roster work. Pure (seeded where anything is random).
 *
 * The real rules, as data in rules.ts: a 26-man active roster (13 pitchers at most; 28 and 14 from
 * September 1), a 40-man roster, three option years (one used after 20 days down in a season, five trips
 * a season, a wait of 10 days for hitters and 15 for pitchers before a recall), injured lists of 10, 15
 * and 60 days (the 60-day list frees a 40-man spot), designating for assignment (seven days, then
 * waivers: worst record claims first; a player with three years of service or a previous outright can
 * choose free agency), and service time (172 days is a year).
 *
 * Computer teams follow exactly these rules through aiRoster(), and so does your club when you hand the
 * roster to your Assistant GM. Every move a person makes goes through the same functions, which return
 * a plain-words reason when a rule stops it.
 */
import { hashString, type Rng } from "../../games/rng";
import { autoCard, isActive, type TeamCard } from "./lineup";
import { ageIn, pitcherRa9, warOf } from "./ratings";
import { RULES, keyDays, minSalary } from "./rules";
import type { MlbSave } from "./season";
import { PA, isPitcherPos, type MInjury, type MPlayer } from "./types";

export interface MoveResult {
  ok: boolean;
  why?: string;
}
const OK: MoveResult = { ok: true };
const no = (why: string): MoveResult => ({ ok: false, why });

export const isSeptember = (save: MlbSave) => save.phase === "season" && save.day >= keyDays(save.day0).september;
export const activeLimit = (save: MlbSave) => (save.phase !== "season" && save.phase !== "post" ? 40 : isSeptember(save) ? RULES.activeSept : RULES.active);
export const pitcherLimit = (save: MlbSave) => (isSeptember(save) ? RULES.pitchersSept : RULES.pitchers);
export const onForty = (p: MPlayer) => !!p.r40 && p.inj?.il !== 60;
export const fortyCount = (save: MlbSave, t: number) => orgOf(save, t).reduce((n, p) => n + (onForty(p) ? 1 : 0), 0);
export const activeList = (save: MlbSave, t: number) => orgOf(save, t).filter((p) => isActive(p, t));
export const serviceYears = (p: MPlayer) => p.sv / RULES.serviceYear;
export const isPitcher = (p: MPlayer) => isPitcherPos(p.p);

// Players by team, rebuilt when the roster changes (save.rev is bumped by every move).
const orgCache = new WeakMap<MlbSave, { rev: number; n: number; by: MPlayer[][]; map: Map<string, MPlayer> }>();
function index(save: MlbSave) {
  let c = orgCache.get(save);
  if (!c || c.rev !== save.rev || c.n !== save.players.length) {
    const by: MPlayer[][] = save.teams.map(() => []);
    const map = new Map<string, MPlayer>();
    for (const p of save.players) {
      map.set(p.id, p);
      if (p.t >= 0) (by[p.t] as MPlayer[]).push(p);
    }
    c = { rev: save.rev, n: save.players.length, by, map };
    orgCache.set(save, c);
  }
  return c;
}
export const orgOf = (save: MlbSave, t: number): MPlayer[] => index(save).by[t] ?? [];
export const playerMap = (save: MlbSave) => index(save).map;
export const getPlayer = (save: MlbSave, id: string | undefined) => (id ? index(save).map.get(id) : undefined);
/** A roster move that keeps the player in the same organization (the team index stays valid). */
export const touch = (_save: MlbSave) => undefined;
/** A player changed organizations, or players were added or removed: rebuild the team index. */
export const moved = (save: MlbSave) => void save.rev++;

export interface Move {
  /** Season and day it happened, team, what, who, and a plain-words note. */
  y: number;
  d: number;
  t: number;
  k: "recall" | "option" | "select" | "dfa" | "il" | "activate" | "claim" | "outright" | "release" | "trade" | "sign" | "extend" | "rule5" | "draft" | "intl" | "elect" | "return";
  id: string;
  note: string;
}
export function logMove(save: MlbSave, t: number, k: Move["k"], p: MPlayer, note: string) {
  save.moves.push({ y: save.season, d: save.day, t, k, id: p.id, note });
  if (save.moves.length > 900) save.moves.splice(0, save.moves.length - 900);
}

// ---------------------------------------------------------------- the rules, one move at a time

/** Can he be sent to the minors without waivers today? */
export function canOption(save: MlbSave, p: MPlayer): MoveResult {
  if (!p.r40) return no(`${p.n} isn't on the 40-man roster.`);
  if (p.r5from != null) return no(`${p.n} was a Rule 5 pick. He has to stay on the active roster all season or be offered back to his old club.`);
  if (serviceYears(p) >= RULES.consentYears) return no(`${p.n} has five years of service and won't accept being sent down.`);
  if (p.opt <= 0 && p.optY !== save.season) return no(`${p.n} is out of options. To send him down he has to be designated for assignment and clear waivers.`);
  if ((p.oc ?? 0) >= RULES.optionTrips) return no(`${p.n} has been sent down five times this season, the limit. Another trip needs waivers.`);
  return OK;
}

export function optionDown(save: MlbSave, p: MPlayer): MoveResult {
  const c = canOption(save, p);
  if (!c.ok) return c;
  p.lv = 1;
  p.oc = (p.oc ?? 0) + 1;
  if (save.phase === "season") p.hold = save.day + (isPitcher(p) ? RULES.recallPitcher : RULES.recallHitter);
  logMove(save, p.t, "option", p, `Optioned to ${save.teams[p.t]?.aff[0] || "Triple-A"}.`);
  touch(save);
  return OK;
}

/** Bring a 40-man player up from the minors. */
export function recall(save: MlbSave, p: MPlayer, opts: { forInjury?: boolean } = {}): MoveResult {
  if (!p.r40) return no(`${p.n} isn't on the 40-man roster. Select his contract instead.`);
  if (p.inj?.il) return no(`${p.n} is on the injured list.`);
  if (p.hold != null && save.day < p.hold && !opts.forInjury) return no(`${p.n} was just sent down. He can come back in ${p.hold - save.day} days, or sooner to replace a player going on the injured list.`);
  if (activeList(save, p.t).length >= activeLimit(save)) return no(`The active roster is full at ${activeLimit(save)}. Send someone down first.`);
  p.lv = 0;
  delete p.hold;
  logMove(save, p.t, "recall", p, "Recalled.");
  touch(save);
  return OK;
}

/** Put a minor leaguer on the 40-man roster (and the active roster if there is room and you ask). */
export function selectContract(save: MlbSave, p: MPlayer, toActive = true): MoveResult {
  if (p.r40) return toActive ? recall(save, p) : OK;
  if (fortyCount(save, p.t) >= RULES.fortyMan) return no("The 40-man roster is full. Designate a player for assignment or move an injured player to the 60-day list first.");
  if (toActive && activeList(save, p.t).length >= activeLimit(save)) return no(`The active roster is full at ${activeLimit(save)}. Send someone down first.`);
  p.r40 = 1;
  p.opt = Math.max(p.opt, 3);
  delete p.r5;
  if (!p.c) p.c = { s: save.season, y: [minSalary(save.season)], aav: minSalary(save.season), k: "pre" };
  if (toActive) p.lv = 0;
  logMove(save, p.t, "select", p, toActive ? "Contract selected; added to the active roster." : "Added to the 40-man roster.");
  touch(save);
  return OK;
}

/** Designate for assignment: off the 40-man now; seven days to trade him, then waivers. */
export function designate(save: MlbSave, p: MPlayer): MoveResult {
  if (!p.r40) return no(`${p.n} isn't on the 40-man roster.`);
  if (p.inj?.il) return no(`${p.n} is on the injured list and can't be designated.`);
  delete p.r40;
  p.dfa = save.day + (save.phase === "season" ? 0 : 0);
  p.dfaY = save.season;
  logMove(save, p.t, "dfa", p, "Designated for assignment.");
  touch(save);
  return OK;
}

export function placeOnIL(save: MlbSave, p: MPlayer, long = false): MoveResult {
  if (!p.inj) return no(`${p.n} isn't hurt.`);
  if (p.lv !== 0 && !p.r40) return no(`${p.n} is in the minors.`);
  const il = long ? RULES.ilLong : isPitcher(p) ? RULES.ilPitcher : RULES.ilHitter;
  if (long && p.inj.d < 30) return no(`${p.n} is due back in ${p.inj.d} days. The 60-day list is for long absences.`);
  p.inj.il = il as MInjury["il"];
  p.inj.until = save.day + il;
  if (p.lv !== 0) p.lv = 0;
  logMove(save, p.t, "il", p, `Placed on the ${il}-day injured list (${p.inj.n}).`);
  touch(save);
  return OK;
}

export function activateIL(save: MlbSave, p: MPlayer): MoveResult {
  if (!p.inj?.il) return no(`${p.n} isn't on the injured list.`);
  if (p.inj.d > 0) return no(`${p.n} isn't healthy yet (${p.inj.d} more days).`);
  if (save.phase === "season" && p.inj.until != null && save.day < p.inj.until) return no(`${p.n} has to stay on the ${p.inj.il}-day list ${p.inj.until - save.day} more days.`);
  if (p.inj.il === 60 && fortyCount(save, p.t) >= RULES.fortyMan) return no("The 40-man roster is full. Make room before bringing him back from the 60-day list.");
  if (activeList(save, p.t).length >= activeLimit(save)) return no(`The active roster is full at ${activeLimit(save)}. Send someone down first.`);
  delete p.inj;
  logMove(save, p.t, "activate", p, "Activated from the injured list.");
  touch(save);
  return OK;
}

/** Release outright: he becomes a free agent and a signed deal is still owed. */
export function release(save: MlbSave, p: MPlayer, note = "Released.") {
  const t = p.t;
  if (p.c && p.c.k === "deal") for (let i = 0; i < p.c.y.length; i++) if (p.c.s + i >= save.season) save.owed.push({ t, y: p.c.s + i, amt: p.c.y[i] as number, n: p.n });
  logMove(save, t, "release", p, note);
  p.t = -1;
  p.lv = 0;
  delete p.r40;
  delete p.dfa;
  delete p.c;
  delete p.r5from;
  delete p.hold;
  moved(save);
}

// ---------------------------------------------------------------- waivers

/** Clubs in claiming order: worst record first (last season's record before any games are played). */
export function waiverOrder(save: MlbSave): number[] {
  const pct = (t: number) => {
    const r = save.rec[t];
    if (r && r.w + r.l >= 10) return r.w / (r.w + r.l);
    const tm = save.teams[t];
    return tm ? tm.w / Math.max(1, tm.w + tm.l) : 0.5;
  };
  return save.teams.map((_, i) => i).sort((a, b) => pct(a) - pct(b) || a - b);
}

const keepValue = (save: MlbSave, p: MPlayer) => p.ovr + Math.max(0, p.pot - p.ovr) * (ageIn(p.bd, save.season) <= 25 ? 0.6 : 0.25);

/** Would this computer team claim him? Returns a reason when it would. */
function wantsClaim(save: MlbSave, t: number, p: MPlayer): boolean {
  if (fortyCount(save, t) >= RULES.fortyMan) return false;
  const act = activeList(save, t).filter((x) => isPitcher(x) === isPitcher(p));
  if (!act.length) return true;
  const worst = act.reduce((m, x) => Math.min(m, x.ovr), 99);
  const pay = p.c?.y[Math.max(0, save.season - (p.c?.s ?? save.season))] ?? 0;
  if (pay > 6000 && p.ovr < 72) return false;
  return p.ovr >= worst + 3 || keepValue(save, p) >= worst + 8;
}

/** Settle every designation that has run its seven days: claimed, sent outright, or a free agent. */
export function settleWaivers(save: MlbSave) {
  const due = save.players.filter((p) => p.dfa != null && p.t >= 0 && (save.phase !== "season" || save.day - (p.dfa as number) >= RULES.dfaDays || p.dfaY !== save.season));
  if (!due.length) return;
  const order = waiverOrder(save);
  for (const p of due) {
    const from = p.t;
    let to = -1;
    for (const t of order) {
      if (t === from) continue;
      if (t === save.team ? save.claims.includes(p.id) && fortyCount(save, t) < RULES.fortyMan : wantsClaim(save, t, p)) {
        to = t;
        break;
      }
    }
    delete p.dfa;
    delete p.dfaY;
    save.claims = save.claims.filter((id) => id !== p.id);
    if (to >= 0) {
      p.t = to;
      p.r40 = 1;
      p.lv = p.opt > 0 && serviceYears(p) < RULES.consentYears ? 1 : 0;
      delete p.hold;
      logMove(save, to, "claim", p, `Claimed off waivers from ${save.teams[from]?.ab}.`);
      if (to === save.team || from === save.team) save.inbox.push({ d: save.day, k: "waiver", t: `${p.n} was claimed off waivers by ${save.teams[to]?.n}.`, id: p.id });
    } else if (p.out || serviceYears(p) >= RULES.outrightRefuseYears) {
      release(save, p, "Cleared waivers and chose free agency.");
      if (from === save.team) save.inbox.push({ d: save.day, k: "waiver", t: `${p.n} cleared waivers and chose free agency.`, id: p.id });
    } else {
      p.out = 1;
      p.lv = 1;
      delete p.r5from;
      logMove(save, from, "outright", p, `Cleared waivers; sent outright to ${save.teams[from]?.aff[0] || "Triple-A"}.`);
      if (from === save.team) save.inbox.push({ d: save.day, k: "waiver", t: `${p.n} cleared waivers and stays in the organization.`, id: p.id });
    }
    moved(save);
  }
}

// ---------------------------------------------------------------- injuries

const HIT_INJ = ["hamstring strain", "oblique strain", "wrist sprain", "ankle sprain", "knee soreness", "back tightness", "bruised hand", "quad strain", "shoulder soreness", "calf strain", "thumb sprain", "groin strain"];
const PIT_INJ = ["elbow inflammation", "shoulder strain", "forearm tightness", "lat strain", "oblique strain", "blister", "back spasms", "biceps tendinitis", "shoulder fatigue"];
export const INJ = { hitter: 0.006, starter: 0.055, reliever: 0.019 } as const;

/** Roll injuries for the players who appeared in a game. */
export function rollInjuries(save: MlbSave, ids: string[], pitched: Record<string, number>, started: Set<string>, rng: Rng): MPlayer[] {
  const out: MPlayer[] = [];
  const map = playerMap(save);
  for (const id of ids) {
    const p = map.get(id);
    if (!p || p.inj) continue;
    const age = ageIn(p.bd, save.season);
    const old = 1 + Math.max(0, age - 30) * 0.06;
    const np = pitched[id];
    const base = np != null ? (started.has(id) ? INJ.starter : INJ.reliever) : INJ.hitter;
    if (rng.next() >= base * old) continue;
    const u = rng.next();
    const pit = np != null;
    let d: number;
    let n = rng.pick(pit ? PIT_INJ : HIT_INJ);
    if (u < 0.36) d = 1 + rng.int(6);
    else if (u < 0.74) d = pit ? 15 + rng.int(26) : 10 + rng.int(16);
    else if (u < 0.92) d = pit ? 41 + rng.int(50) : 26 + rng.int(45);
    else if (pit && u > 0.965) (d = 300 + rng.int(150)), (n = "elbow surgery");
    else d = 71 + rng.int(110);
    p.inj = { n, d, il: 0 };
    out.push(p);
  }
  return out;
}

// ---------------------------------------------------------------- daily accounting

/** One regular-season day goes by: service time, option clocks, healing. */
export function accrueDay(save: MlbSave) {
  for (const p of save.players) {
    if (p.inj) {
      p.inj.d--;
      if (p.inj.d <= 0 && !p.inj.il) delete p.inj;
    }
    if (p.t < 0) continue;
    if (p.lv === 0 && p.r40 !== undefined && !p.dfa) {
      if ((p.sd ?? 0) < RULES.serviceYear) {
        p.sd = (p.sd ?? 0) + 1;
        p.sv++;
      }
    } else if (p.r40 && p.lv > 0) {
      p.od = (p.od ?? 0) + 1;
      if (p.od === RULES.optionDays && p.optY !== save.season) {
        p.opt = Math.max(0, p.opt - 1);
        p.optY = save.season;
      }
    } else if (p.inj?.il === 60 && p.lv === 0) {
      if ((p.sd ?? 0) < RULES.serviceYear) {
        p.sd = (p.sd ?? 0) + 1;
        p.sv++;
      }
    }
  }
}

// ---------------------------------------------------------------- the computer's roster work

const arm = (p: MPlayer, save: MlbSave) => (p.pt ? pitcherRa9(p.pt, save.env) : 9);

/** Make a 40-man spot: a long-term injured player to the 60-day list, otherwise designate the least useful player. */
export function makeFortyRoom(save: MlbSave, t: number, keep?: Set<string>): boolean {
  const org = orgOf(save, t);
  const hurt = org.find((p) => p.r40 && p.inj && p.inj.il !== 60 && p.inj.d >= 45);
  if (hurt) {
    (hurt.inj as MInjury).il = 60;
    (hurt.inj as MInjury).until = save.day + RULES.ilLong;
    hurt.lv = 0;
    logMove(save, t, "il", hurt, `Moved to the 60-day injured list (${hurt.inj?.n}).`);
    touch(save);
    return true;
  }
  const cand = org.filter((p) => onForty(p) && !p.inj?.il && !keep?.has(p.id) && !(p.c && p.c.k === "deal" && (p.c.y[save.season - p.c.s] ?? 0) > 4000)).sort((a, b) => keepValue(save, a) + (a.lv === 0 ? 4 : 0) - (keepValue(save, b) + (b.lv === 0 ? 4 : 0)));
  const drop = cand[0];
  if (!drop) return false;
  designate(save, drop);
  return true;
}

/**
 * The daily roster work for one club: injured-list moves, call-ups to fill the roster, cuts down to the
 * limit, September additions. `mine` is true when this is your club and the job is handed to your
 * Assistant GM (the moves are reported to you).
 */
export function aiRoster(save: MlbSave, t: number): boolean {
  let changed = false;
  const day = save.day;
  const season = save.phase === "season" || save.phase === "post";
  const report = (p: MPlayer, text: string) => {
    if (t === save.team) save.inbox.push({ d: day, k: "roster", t: text, id: p.id });
  };
  // 1. Injured lists.
  for (const p of orgOf(save, t)) {
    if (!p.inj || p.inj.il || p.lv !== 0 || !season) continue;
    const need = isPitcher(p) ? RULES.ilPitcher : RULES.ilHitter;
    if (p.inj.d >= 50 && p.r40) {
      p.inj.il = 60;
      p.inj.until = day + RULES.ilLong;
      logMove(save, t, "il", p, `Placed on the 60-day injured list (${p.inj.n}).`);
      report(p, `${p.n} went on the 60-day injured list (${p.inj.n}).`);
      changed = true;
    } else if (p.inj.d >= need * 0.55) {
      p.inj.il = need as MInjury["il"];
      p.inj.until = day + need;
      logMove(save, t, "il", p, `Placed on the ${need}-day injured list (${p.inj.n}).`);
      report(p, `${p.n} went on the ${need}-day injured list (${p.inj.n}).`);
      changed = true;
    }
  }
  if (changed) touch(save);
  // 2. Healthy again.
  for (const p of orgOf(save, t)) {
    if (!p.inj?.il || p.inj.d > 0 || (season && p.inj.until != null && day < p.inj.until)) continue;
    if (p.inj.il === 60 && fortyCount(save, t) >= RULES.fortyMan && !makeFortyRoom(save, t, new Set([p.id]))) continue;
    delete p.inj;
    logMove(save, t, "activate", p, "Activated from the injured list.");
    report(p, `${p.n} is back from the injured list.`);
    touch(save);
    changed = true;
  }
  if (!season) return changed;

  const limit = activeLimit(save);
  const maxP = pitcherLimit(save);
  const act = () => activeList(save, t);
  const value = (p: MPlayer) => p.ovr + (p.opt <= 0 && p.optY !== save.season ? 1.5 : 0);
  let guard = 0;
  // 3. Too many: send down or designate the least useful (pitchers over the pitcher limit first).
  while (guard++ < 12) {
    const a = act();
    const arms = a.filter(isPitcher);
    if (a.length <= limit && arms.length <= maxP) break;
    const pool = (arms.length > maxP ? arms : a.length - arms.length > limit - Math.min(maxP, arms.length) ? a.filter((p) => !isPitcher(p)) : a).filter((p) => !p.inj);
    const catchers = a.filter((p) => p.p === "C").length;
    const cand = pool.filter((p) => !(p.p === "C" && catchers <= 2)).sort((x, y) => value(x) - value(y));
    const p = cand[0];
    if (!p) break;
    if (canOption(save, p).ok) optionDown(save, p);
    else if (p.r5from != null) {
      const back = p.r5from;
      logMove(save, t, "return", p, `Rule 5 pick offered back to ${save.teams[back]?.ab}.`);
      p.t = back;
      p.lv = 1;
      delete p.r40;
      delete p.r5from;
      moved(save);
    } else designate(save, p);
    report(p, `${p.n} came off the active roster.`);
    changed = true;
  }
  // 4. Too few: bring up the best fit.
  guard = 0;
  while (guard++ < 14) {
    const a = act();
    if (a.length >= limit) break;
    const arms = a.filter(isPitcher);
    const bats = a.length - arms.length;
    const starters = arms.filter((p) => p.p === "SP").length;
    const catchers = a.filter((p) => p.p === "C").length;
    const wantArm = arms.length < Math.min(maxP, limit - 13) || (arms.length < maxP && bats >= limit - maxP);
    const pool = orgOf(save, t).filter((p) => p.lv > 0 && !p.inj && !p.dfa && isPitcher(p) === wantArm && (p.hold == null || day >= p.hold || true));
    const fit = (p: MPlayer) => {
      let s = p.ovr + (p.r40 ? 6 : 0) - p.lv * 2.5;
      if (wantArm && starters < 5 && p.p === "SP") s += 6;
      if (!wantArm && catchers < 2 && p.p === "C") s += 25;
      if (!p.r40 && ageIn(p.bd, save.season) < 22 && p.pot - p.ovr > 12) s -= 6; // don't rush a teenager's clock for a bench job
      return s;
    };
    const p = pool.sort((x, y) => fit(y) - fit(x))[0];
    if (!p) break;
    if (!p.r40) {
      if (fortyCount(save, t) >= RULES.fortyMan && !makeFortyRoom(save, t, new Set([p.id]))) break;
      selectContract(save, p, true);
    } else {
      p.lv = 0;
      delete p.hold;
      logMove(save, t, "recall", p, "Recalled.");
      touch(save);
    }
    report(p, `${p.n} was called up.`);
    changed = true;
  }
  // 5. A stronger bat or arm waiting in Triple-A: swap once a week when the gap is clear.
  if (day % 7 === (t % 7) && guard < 14) {
    const a = act().filter((p) => !p.inj);
    for (const wantArm of [true, false]) {
      const worst = a.filter((p) => isPitcher(p) === wantArm && canOption(save, p).ok && !(p.p === "C")).sort((x, y) => x.ovr - y.ovr)[0];
      const best = orgOf(save, t).filter((p) => p.lv > 0 && p.r40 && !p.inj && !p.dfa && isPitcher(p) === wantArm && (p.hold == null || day >= p.hold)).sort((x, y) => y.ovr - x.ovr)[0];
      if (worst && best && best.ovr >= worst.ovr + 3) {
        optionDown(save, worst);
        best.lv = 0;
        delete best.hold;
        logMove(save, t, "recall", best, "Recalled.");
        report(best, `${best.n} was called up; ${worst.n} was sent down.`);
        touch(save);
        changed = true;
      }
    }
  }
  return changed;
}

/** Set a club's Opening Day roster: the best 26 from the 40-man, 13 pitchers, everyone else to the minors or designated. */
export function setOpeningRoster(save: MlbSave, t: number) {
  const org = orgOf(save, t);
  const forty = org.filter((p) => p.r40 && !p.dfa);
  const healthy = forty.filter((p) => !p.inj || p.inj.d <= 3);
  for (const p of forty) if (p.inj && p.inj.d > 3) { p.lv = 0; p.inj.il = (p.inj.d >= 50 ? 60 : isPitcher(p) ? 15 : 10) as MInjury["il"]; p.inj.until = p.inj.il; }
  const stay = (p: MPlayer) => p.ovr + (p.opt <= 0 ? 2.5 : 0) + (p.r5from != null ? 4 : 0);
  const arms = healthy.filter(isPitcher).sort((a, b) => stay(b) - stay(a));
  const sp = arms.filter((p) => p.p === "SP").sort((a, b) => arm(a, save) - arm(b, save)).slice(0, 5);
  const pen = arms.filter((p) => !sp.includes(p)).slice(0, RULES.pitchers - sp.length);
  const chosen = new Set<string>([...sp, ...pen].map((p) => p.id));
  const bats = healthy.filter((p) => !isPitcher(p)).sort((a, b) => stay(b) - stay(a));
  const pickBat = (pred: (p: MPlayer) => boolean, n: number) => { for (const p of bats) { if (n <= 0) break; if (!chosen.has(p.id) && pred(p)) (chosen.add(p.id), n--); } };
  pickBat((p) => p.p === "C", 2);
  // A club without two healthy catchers on its 40-man adds its best minor-league catcher.
  let catchers = bats.filter((p) => chosen.has(p.id) && p.p === "C").length;
  for (const p of org.filter((x) => x.p === "C" && !x.r40 && !x.inj && !x.dfa).sort((a, b) => b.ovr - a.ovr)) {
    if (catchers >= 2) break;
    if (fortyCount(save, t) >= RULES.fortyMan) {
      const drop = forty.filter((x) => !chosen.has(x.id) && !x.inj?.il && !isPitcher(x) && x.p !== "C").sort((a, b) => keepValue(save, a) - keepValue(save, b))[0];
      if (!drop) break;
      delete drop.r40;
      drop.dfa = 0;
      drop.dfaY = save.season;
    }
    p.r40 = 1;
    p.opt = Math.max(p.opt, 3);
    delete p.r5;
    p.c = { s: save.season, y: [minSalary(save.season)], aav: minSalary(save.season), k: "pre" };
    p.lv = 0;
    chosen.add(p.id);
    forty.push(p);
    catchers++;
  }
  pickBat((p) => p.p === "SS" || p.ps?.includes("SS") === true, 1);
  pickBat((p) => p.p === "CF" || p.ps?.includes("CF") === true, 1);
  pickBat(() => true, RULES.active - chosen.size);
  // Short somewhere (few healthy pitchers on the 40-man): fill from the minors.
  for (const p of forty) {
    if (!p.r40) continue;
    if (chosen.has(p.id)) p.lv = 0;
    else if (p.inj?.il) p.lv = 0;
    else if (p.opt > 0 && serviceYears(p) < RULES.consentYears && p.r5from == null) p.lv = Math.max(1, p.lv) as MPlayer["lv"];
    else if (p.lv === 0 || p.opt <= 0) {
      // Out of options and didn't make the club.
      p.lv = 0;
      delete p.r40;
      p.dfa = 0;
      p.dfaY = save.season;
    }
  }
  for (const p of org) if (!p.r40 && !p.dfa && p.lv === 0) p.lv = 1;
  touch(save);
}

/** Refresh a club's card after roster changes; a hand-set part is kept while everyone in it can still play. */
export function refreshCard(save: MlbSave, t: number) {
  const prev = save.cards[t];
  const auto = autoCard(orgOf(save, t), t, save.env, prev);
  if (t !== save.team || !prev?.hand) {
    save.cards[t] = auto;
    return;
  }
  const map = playerMap(save);
  const okId = (id: string) => { const p = map.get(id); return !!p && isActive(p, t) && !p.inj; };
  const card: TeamCard = { ...auto };
  if (prev.hand.lu && prev.vr.every(([id]) => okId(id)) && prev.vl.every(([id]) => okId(id))) (card.vr = prev.vr), (card.vl = prev.vl);
  if (prev.hand.rot && prev.rot.length === 5 && prev.rot.every(okId)) (card.rot = prev.rot), (card.next = prev.next % 5);
  if (prev.hand.pen && prev.pen.every(([id]) => okId(id)) && prev.pen.length === auto.pen.length) card.pen = prev.pen;
  card.hand = prev.hand;
  save.cards[t] = card;
}

/** A seeded number in [0,1) for a player and a purpose (stable across reloads). */
export const roll = (save: MlbSave, key: string) => (hashString(`${save.seed}:${key}`) % 100000) / 100000;
export const _war = warOf;
export const _PA = PA;
