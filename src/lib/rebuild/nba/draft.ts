/**
 * Rebuild NBA — the draft: the college season as prospects play it, scouting, the lottery
 * (the 3-2-1 format the league adopted for 2027, or whatever the league has voted in since),
 * protected picks and swap rights, the two rounds, rookie deals, and Summer League.
 * A prospect's true ratings stay hidden: screens show ranges that narrow with scouting.
 */
import { makeRng, mixSeed, type Rng } from "../../games/rng";
import { minSalary, rookieScale, twoWaySalary, TWO_WAY_SLOTS } from "./cba";
import { NGameSim } from "./engine";
import { genPlayer, namePools, prospectOvr, prospectPot, prospectTrait } from "./gen";
import { confOrder, standings } from "./league";
import { buildSide } from "./rotation";
import { fitOverall, overallOf } from "./ratings";
import { handsOff, byId, pushNews, rosterOf, type FutureMan, type NbaSave } from "./save";
import { BX, clamp, NATTRS, zeroStat, type NPick, type NPlayer, type NPos, type NStat } from "./types";

export const SCOUT_COST = 3;
export const SCOUT_WEEKLY = 3;
export const SCOUT_MAX = 30;

export const prospects = (save: NbaSave, year = save.season) => save.players.filter((p) => p.t === -2 && p.pr?.y === year);

/** A college (or club) game's worth of numbers for a prospect, from what he is. */
function collegeGame(p: NPlayer, rng: Rng): Partial<NStat> {
  const big = p.p === "C" ? 1 : p.p === "PF" ? 0.6 : 0.2;
  const min = clamp(24 + (p.ovr - 60) * 0.55 + rng.normal() * 3, 12, 38);
  const k = min / 32;
  const pts = Math.max(0, (7 + (p.ovr - 55) * 0.72 + (p.td.us - 50) * 0.1) * k + rng.normal() * 5);
  const fga = Math.max(2, Math.round(pts / 1.22 + rng.normal()));
  const tpa = Math.round(fga * (p.td.t3 / 100));
  const fg3 = 0.26 + (p.a.tp - 52) / 330;
  const tpm = Math.round(tpa * clamp(fg3 + rng.normal() * 0.12, 0, 0.75));
  const fta = Math.max(0, Math.round(pts * 0.24 * (p.td.fd / 40)));
  const ftm = Math.round(fta * clamp(0.47 + (p.a.ft - 35) * 0.0072, 0.4, 0.95));
  const fgm = clamp(Math.round((pts - ftm - tpm) / 2), tpm, fga);
  return {
    gp: 1,
    gs: 1,
    min: Math.round(min),
    pts: fgm * 2 + tpm + ftm,
    fgm,
    fga,
    tpm,
    tpa,
    ftm,
    fta,
    orb: Math.max(0, Math.round((0.6 + big * 2.2 + (p.a.orb - 55) * 0.03) * k + rng.normal() * 0.8)),
    drb: Math.max(0, Math.round((2.2 + big * 3.6 + (p.a.drb - 55) * 0.06) * k + rng.normal() * 1.3)),
    ast: Math.max(0, Math.round((1 + (p.a.pas - 55) * 0.13) * k + rng.normal() * 1.2)),
    stl: Math.max(0, Math.round((0.6 + (p.a.stl - 55) * 0.03) * k + rng.normal() * 0.6)),
    blk: Math.max(0, Math.round((0.2 + big * 0.9 + (p.a.blk - 55) * 0.035) * k + rng.normal() * 0.5)),
    tov: Math.max(0, Math.round((1.6 + (p.td.us - 50) * 0.03) * k + rng.normal() * 0.8)),
    pf: Math.max(0, Math.round(2.2 * k + rng.normal() * 0.8)),
  };
}

function addLine(into: NStat, g: Partial<NStat>) {
  for (const k of Object.keys(g) as (keyof NStat)[]) into[k] += g[k] ?? 0;
}

/** A real player on draft night in a past era: raw now, with the career he had as his likely ceiling (history can bend a little either way). */
function realProspect(save: NbaSave, f: FutureMan, year: number, rank: number, rng: Rng): NPlayer {
  const [id, n, pos, p2, j, by, ht, wt, , pick, peak, skills, td] = f;
  const age = clamp(year - by, 18, 24);
  const now = clamp(Math.round(prospectOvr(pick || 58) * 0.6 + (peak - 14) * 0.4 + rng.normal() * 1.6 + (age - 19) * 0.6), 48, 82);
  const pot = clamp(Math.round(peak + 1 + rng.normal() * 2.6), now, 99);
  const a = {} as NPlayer["a"];
  NATTRS.forEach((k, i) => (a[k] = skills[i] ?? 60));
  a.iq = clamp(a.iq - 10, 25, 99);
  a.ath = clamp(a.ath + 3, 25, 99);
  const fit = fitOverall(a, pos, now);
  const p: NPlayer = { id, n, p: pos, t: -2, j, bd: by * 10_000 + 701, age, ht, wt, exp: 0, col: "", ovr: overallOf(fit, pos), pot, a: fit, td: { us: clamp(td[0] - 8, 15, 95), t3: td[1], rim: td[2], fd: td[3] }, s: zeroStat(), cs: zeroStat(), dev: (peak >= 93 ? 3 : peak >= 87 ? 2 : peak >= 80 ? 1 : 0) as NPlayer["dev"], bird: 0, mo: 65 };
  if (p2) p.p2 = p2;
  p.pr = { rk: rank, cl: age <= 19 ? "Fr." : age === 20 ? "So." : age === 21 ? "Jr." : "Sr.", kn: clamp(Math.round(24 - rank * 0.12 + rng.next() * 9), 6, 36), line: zeroStat(), y: year };
  return p;
}

/** Make a draft class for a year: about 72 prospects, ranked by a public board that is close to the truth but not the truth. */
export function genClass(save: NbaSave, year: number) {
  const rng = makeRng(mixSeed(save.seed, `class:${year}`));
  const pools = namePools(save.players);
  const strength = rng.normal() * 1.3;
  const POS: NPos[] = ["PG", "SG", "SF", "PF", "C"];
  const made: NPlayer[] = [];
  // Past eras: the real class comes first, and made-up players fill in behind it.
  const real = (save.future ?? []).filter((f) => f[8] === year).sort((a, b) => (a[9] || 99) - (b[9] || 99));
  if (real.length) save.future = save.future!.filter((f) => f[8] !== year);
  real.slice(0, 70).forEach((f, i) => made.push(realProspect(save, f, year, i + 1, rng)));
  for (let i = made.length; i < 74; i++) {
    const trueRank = i + 1;
    const dev = prospectTrait(trueRank, rng);
    const age = rng.next() < 0.5 ? 19 : rng.next() < 0.55 ? 20 : rng.next() < 0.6 ? 21 : 22;
    const intl = rng.next() < 0.1;
    const ovr = clamp(Math.round(prospectOvr(trueRank) + strength + rng.normal() * 2.6 + (age - 19) * 0.7), 46, 82);
    const p = genPlayer(pools, save.seed, { id: `d${year}-${save.nid++}`, pos: POS[rng.int(5)]!, ovr, pot: 0, age: intl ? 19 : age, season: year, dev, ...(intl ? { col: rng.pick(INTL_CLUBS) } : {}) });
    p.pot = prospectPot(trueRank, p.ovr, rng, dev);
    p.t = -2;
    p.pr = { rk: 0, cl: intl ? "Intl" : (["Fr.", "So.", "Jr.", "Sr."][age - 19] ?? "Sr."), kn: clamp(Math.round(26 - trueRank * 0.14 + rng.next() * 9), 6, 38), line: zeroStat(), y: year };
    if (intl) p.pr.intl = 1;
    const fr = rng.next();
    if (fr < 0.07) {
      p.pr.flag = "red";
      p.pot = clamp(p.pot - 5, p.ovr, 99);
    } else if (fr < 0.15 && trueRank > 18) {
      p.pr.flag = "gem";
      p.pot = clamp(p.pot + 6, p.ovr, 99);
    }
    made.push(p);
  }
  // The public board: true quality seen through a fog.
  const fog = made.map((p) => ({ p, v: p.ovr * 0.5 + p.pot * 0.5 + rng.normal() * (p.gen ? 2.4 : 4.2) - (p.pr!.flag === "gem" ? 3.5 : 0) + (p.pr!.flag === "red" ? 3 : 0) }));
  fog.sort((a, b) => b.v - a.v);
  fog.forEach((f, i) => (f.p.pr!.rk = i + 1));
  save.players.push(...made);
}
const INTL_CLUBS = ["Real Madrid", "Barcelona", "Mega Basket", "Paris Basketball", "Ratiopharm Ulm", "Melbourne United", "Perth Wildcats", "Partizan", "Zalgiris", "Cholet", "Joventut", "NBL Next Stars"];

/** Once a day in season: every week, prospects play, the scouts earn points, and the assistant (if scouting is his) spends them. */
export function dailyScouting(save: NbaSave) {
  if (save.day % 7 !== 0) return;
  const year = save.season;
  if (save.day >= 35 && save.day <= 175) {
    const rng = makeRng(mixSeed(save.seed, `cbb:${year}:${save.day}`));
    for (const p of prospects(save, year)) {
      const n = rng.next() < 0.75 ? 2 : 1;
      for (let i = 0; i < n; i++) addLine(p.pr!.line, collegeGame(p, rng));
    }
  }
  seatScouting(save);
}
/** The desk's share of the week: new scouting points, spent if the staff has that job. */
export function seatScouting(save: NbaSave) {
  if (save.day % 7 !== 0) return;
  // Everyone learns a little from the college season itself.
  if (save.day >= 35 && save.day <= 175) for (const p of prospects(save)) p.pr!.kn = clamp(p.pr!.kn + 0.9, 0, 100);
  save.scout = Math.min(SCOUT_MAX, save.scout + SCOUT_WEEKLY);
  if (save.assist.scout) autoScout(save);
}

export function scoutProspect(save: NbaSave, id: string): { ok: boolean; why?: string } {
  const p = byId(save, id);
  if (!p?.pr) return { ok: false, why: "He isn't in this draft." };
  if (p.pr.kn >= 100) return { ok: false, why: "You already know everything there is to know." };
  if (save.scout < SCOUT_COST) return { ok: false, why: "No scouting points left. You get more each week." };
  save.scout -= SCOUT_COST;
  p.pr.kn = clamp(p.pr.kn + 30, 0, 100);
  return { ok: true };
}

/** The assistant spends scouting on the prospects nearest where you're likely to pick. */
export function autoScout(save: NbaSave) {
  const mine = myPicks(save).filter((p) => p.r === 1);
  const list = prospects(save).sort((a, b) => a.pr!.rk - b.pr!.rk);
  const around = mine.length ? list.filter((p) => p.pr!.rk <= 45) : list.slice(20, 60);
  for (const p of around.sort((a, b) => a.pr!.kn - b.pr!.kn)) {
    if (save.scout < SCOUT_COST) break;
    scoutProspect(save, p.id);
  }
}

export const myPicks = (save: NbaSave) => save.picks.filter((p) => p.t === save.team && p.y === save.season && !p.sw);

// ---------------------------------------------------------------- the lottery

export interface LotteryTeam {
  t: number;
  /** Lottery balls (or percent chance at the first pick in the older formats). */
  balls: number;
  /** Chance at the first pick, 0–1. */
  odds: number;
  /** Where the team would pick by record alone (1 = worst record). */
  before: number;
  /** One of the three worst records: can't fall below 12th. */
  floor?: 1;
  why: string;
}

/** Who's in the lottery and with what chance, under the league's current format. */
export function lotteryPool(save: NbaSave): LotteryTeam[] {
  const rows = standings(save);
  const byRecord = [...rows].sort((a, b) => a.pct - b.pct || a.pf - a.pa - (b.pf - b.pa));
  const po = save.po;
  const out: LotteryTeam[] = [];
  const format = save.lg.lottery;
  if (format === "321" && po && po.pi.length === 2) {
    const worst3 = byRecord.slice(0, 3).map((r) => r.t);
    for (const conf of [0, 1]) {
      const order = confOrder(save, conf).map((r) => r.t);
      const pi = po.pi[conf]!;
      for (const t of order.slice(10)) {
        if (worst3.includes(t)) out.push({ t, balls: 2, odds: 0, before: 0, floor: 1, why: "One of the three worst records: two balls, and can pick no lower than 12th" });
        else out.push({ t, balls: 3, odds: 0, before: 0, why: "Missed the play-in: three balls" });
      }
      for (const t of pi.teams.slice(2)) out.push({ t, balls: 2, odds: 0, before: 0, why: "A nine or ten seed in the play-in: two balls" });
      const loser = pi.teams.slice(0, 2).find((t) => t !== pi.seven);
      if (loser !== undefined) out.push({ t: loser, balls: 1, odds: 0, before: 0, why: "Lost the seven-eight play-in game: one ball" });
    }
    // The three worst might include a play-in team in a strange year: make sure each team is listed once.
    const seen = new Set<number>();
    const uniq = out.filter((x) => (seen.has(x.t) ? false : (seen.add(x.t), true)));
    out.length = 0;
    out.push(...uniq);
  } else {
    // Older formats: the fourteen teams that missed the playoffs.
    const inPlayoffs = new Set<number>(po ? po.seeds.flat() : []);
    const pool = byRecord.filter((r) => !inPlayoffs.has(r.t)).slice(0, 14);
    const CLASSIC = [14, 14, 14, 12.5, 10.5, 9, 7.5, 6, 4.5, 3, 2, 1.5, 1, 0.5];
    pool.forEach((r, i) => out.push({ t: r.t, balls: format === "flat" ? 1 : (CLASSIC[i] ?? 0.5), odds: 0, before: 0, why: format === "flat" ? "Every lottery team has the same chance" : `${ordinalText(i + 1)}-worst record` }));
  }
  const total = out.reduce((s, x) => s + x.balls, 0);
  const order = [...out].sort((a, b) => byRecord.findIndex((r) => r.t === a.t) - byRecord.findIndex((r) => r.t === b.t));
  for (const x of out) {
    x.odds = x.balls / total;
    x.before = order.indexOf(x) + 1;
  }
  return out.sort((a, b) => a.before - b.before);
}
const ordinalText = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]}`;

/** Draw the lottery. Returns the order of the lottery picks (team index per pick). */
export function runLottery(save: NbaSave): number[] {
  const pool = lotteryPool(save);
  const rng = makeRng(mixSeed(save.seed, `lottery:${save.season}`));
  const drawn: number[] = [];
  const format = save.lg.lottery;
  const drawCount = format === "321" ? pool.length : Math.min(4, pool.length);
  const prevOne = (save.lg as { lastOne?: number }).lastOne;
  const prevTop5 = (save.lg as { top5?: number[][] }).top5 ?? [];
  for (let slot = 1; slot <= drawCount; slot++) {
    let cands = pool.filter((x) => !drawn.includes(x.t));
    // The three worst records can't fall below 12th.
    const floors = cands.filter((x) => x.floor);
    if (floors.length && 12 - slot + 1 <= floors.length) cands = floors;
    // Nobody picks first two years running, or in the top five three years running.
    if (format === "321") {
      const ok = cands.filter((x) => !(slot === 1 && x.t === prevOne) && !(slot <= 5 && prevTop5.length >= 2 && prevTop5.every((yr) => yr.includes(x.t))));
      if (ok.length) cands = ok;
    }
    const total = cands.reduce((s, x) => s + x.balls, 0);
    let r = rng.next() * total;
    let pick = cands[cands.length - 1]!;
    for (const c of cands) {
      r -= c.balls;
      if (r <= 0) {
        pick = c;
        break;
      }
    }
    drawn.push(pick.t);
  }
  // Anyone not drawn (older formats) picks in order of record.
  for (const x of pool) if (!drawn.includes(x.t)) drawn.push(x.t);
  const lg = save.lg as { lastOne?: number; top5?: number[][] };
  lg.lastOne = drawn[0]!;
  lg.top5 = [...prevTop5.slice(-1), drawn.slice(0, 5)];
  return drawn;
}

export interface Slot {
  /** Overall pick number, round and pick in the round. */
  n: number;
  r: 1 | 2;
  k: number;
  /** Whose record made the pick, and who owns it now. */
  o: number;
  t: number;
  /** How it changed hands, when it did. */
  note?: string;
}

/** The full draft order for this year, with trades, protections and swaps settled. */
export function buildOrder(save: NbaSave, lottery: number[]): Slot[] {
  const rows = standings(save);
  const year = save.season;
  const rest = save.teams
    .map((_, t) => t)
    .filter((t) => !lottery.includes(t))
    .sort((a, b) => rows[a]!.pct - rows[b]!.pct || rows[a]!.pf - rows[a]!.pa - (rows[b]!.pf - rows[b]!.pa));
  const first = [...lottery, ...rest];
  const second = save.teams.map((_, t) => t).sort((a, b) => rows[a]!.pct - rows[b]!.pct || rows[a]!.pf - rows[a]!.pa - (rows[b]!.pf - rows[b]!.pa));
  const pk = (r: 1 | 2, o: number): NPick | undefined => save.picks.find((p) => p.y === year && p.r === r && p.o === o && !p.sw);
  const slots: Slot[] = [];
  first.forEach((o, i) => {
    const p = pk(1, o);
    const s: Slot = { n: i + 1, r: 1, k: i + 1, o, t: p?.t ?? o };
    if (p && p.t !== o && p.pr && i + 1 <= p.pr) {
      // Protected and it landed in the protected range: the original team keeps it and sends its second instead.
      s.t = o;
      s.note = `Top-${p.pr} protected: stays with ${save.teams[o]!.ab}`;
      const sec = pk(2, o);
      if (sec && sec.t === o) sec.t = p.t;
      p.t = o;
    } else if (p && p.t !== o) s.note = `From ${save.teams[o]!.ab}`;
    slots.push(s);
  });
  // Swap rights: the holder takes the better of its own first and the other team's.
  for (const sw of save.picks.filter((p) => p.y === year && p.sw)) {
    const theirs = slots.find((s) => s.r === 1 && s.o === sw.o && s.t === sw.o);
    const mine = slots.find((s) => s.r === 1 && s.o === sw.t && s.t === sw.t);
    if (theirs && mine && theirs.n < mine.n) {
      theirs.t = sw.t;
      mine.t = sw.o;
      const a = pk(1, sw.o);
      const b = pk(1, sw.t);
      if (a && b) {
        a.t = sw.t;
        b.t = sw.o;
      }
      theirs.note = `Swap: ${save.teams[sw.t]!.ab} take ${save.teams[sw.o]!.ab}'s pick`;
      mine.note = `Swap: ${save.teams[sw.o]!.ab} get ${save.teams[sw.t]!.ab}'s pick`;
    }
  }
  second.forEach((o, i) => {
    const p = pk(2, o);
    const s: Slot = { n: first.length + i + 1, r: 2, k: i + 1, o, t: p?.t ?? o };
    if (p && p.t !== o) s.note = `From ${save.teams[o]!.ab}`;
    slots.push(s);
  });
  return slots;
}

// ---------------------------------------------------------------- draft night

/** A team's needs by position: 0 (stacked) … 1 (empty). */
export function needs(save: NbaSave, t: number): Record<NPos, number> {
  const roster = rosterOf(save, t).filter((p) => p.r !== "tw");
  const out = {} as Record<NPos, number>;
  for (const pos of ["PG", "SG", "SF", "PF", "C"] as NPos[]) {
    const here = roster.filter((p) => p.p === pos || p.p2 === pos).sort((a, b) => b.ovr - a.ovr);
    const top = here[0]?.ovr ?? 55;
    const second = here[1]?.ovr ?? 55;
    out[pos] = clamp((82 - top) / 20 + (74 - second) / 40, 0, 1);
  }
  return out;
}

/** How a team rates a prospect: his ceiling and how ready he is, through that team's own eyes, with a nudge for need. */
export function teamView(save: NbaSave, t: number, p: NPlayer, need: Record<NPos, number>): number {
  const noise = (((mixSeed(save.seed, `view:${t}:${p.id}`) >>> 0) % 1000) / 1000 - 0.5) * 5;
  const mode = save.fo[t]!.mode;
  const nudge = noise + need[p.p] * 1.6 + (p.pr?.tv?.[t] ?? 0);
  if (p.pr?.v !== undefined) return p.pr.v + nudge - Math.max(0, p.age - 21) * 0.5;
  const potW = mode === "rebuild" ? 0.62 : mode === "contend" ? 0.45 : 0.55;
  return p.ovr * (1 - potW) + p.pot * potW + nudge - Math.max(0, p.age - 21) * 0.5;
}

/** This year's order once the lottery has run. Owners are read from the picks, so trades made during the draft show. */
export function draftSlots(save: NbaSave): Slot[] {
  const off = save.off;
  if (!off?.slots) return [];
  const year = save.season;
  return off.slots.map(([r, k, o, note], i) => {
    const pk = save.picks.find((p) => p.y === year && p.r === r && p.o === o && !p.sw);
    const s: Slot = { n: i + 1, r: r as 1 | 2, k, o, t: pk?.t ?? o };
    if (note) s.note = note;
    else if (s.t !== o) s.note = `From ${save.teams[o]!.ab}`;
    return s;
  });
}

export function slotNow(save: NbaSave): Slot | null {
  const off = save.off;
  if (!off?.slots) return null;
  return draftSlots(save)[off.picks?.length ?? 0] ?? null;
}

/** Sign a just-drafted player to the deal his pick calls for. */
function rookieDeal(save: NbaSave, p: NPlayer, slot: Slot) {
  const next = save.season + 1;
  const capNext = Math.round(save.cap * 1.07);
  if (slot.r === 1) {
    p.c = { s: next, y: rookieScale(capNext, slot.k), k: "rk", to: [next + 2, next + 3] };
    p.r = "nba";
    return;
  }
  const roster = rosterOf(save, slot.t);
  const tw = roster.filter((x) => x.r === "tw").length;
  if (slot.k > 15 && tw < TWO_WAY_SLOTS) {
    p.c = { s: next, y: [twoWaySalary(capNext)], k: "tw" };
    p.r = "tw";
    p.twg = 0;
  } else {
    p.c = { s: next, y: [minSalary(capNext, 0), minSalary(Math.round(capNext * 1.07), 1)], k: "min", ng: [1] };
    p.r = "nba";
  }
}

/** Make the pick that's on the clock. */
export function makePick(save: NbaSave, id: string): { ok: boolean; why?: string } {
  const off = save.off;
  const slot = slotNow(save);
  const p = byId(save, id);
  if (!off || !slot) return { ok: false, why: "The draft isn't on." };
  if (!p || p.t !== -2 || p.pr?.y !== save.season) return { ok: false, why: "He's already been picked." };
  const team = save.teams[slot.t]!;
  p.t = slot.t;
  p.dr = [save.season, slot.r, slot.k];
  p.dk = clamp(Math.round((p.pr?.kn ?? 30) * 0.55), 10, 70);
  p.exp = 0;
  p.bird = 0;
  const intlStay = p.pr?.intl && slot.n > 22 && ((mixSeed(save.seed, `stash:${p.id}`) >>> 0) % 100) < 55;
  delete p.pr;
  if (intlStay) {
    // He stays overseas for now; the team keeps his rights.
    p.stash = slot.t;
    p.t = -3;
  } else rookieDeal(save, p, slot);
  (off.picks ??= []).push([slot.n, slot.t, p.id]);
  if (slot.n <= 14 || slot.t === save.team) pushNews(save, { k: "draft", t: `Pick ${slot.n}: ${team.n} take ${p.n}`, x: `${p.p}, ${p.col}${intlStay ? ". He'll stay overseas for now." : ""}`, tm: slot.t, p: p.id });
  return { ok: true };
}

/** The computer's choice for whoever is on the clock. */
export function aiChoice(save: NbaSave, t: number): NPlayer | undefined {
  const need = needs(save, t);
  let best: NPlayer | undefined;
  let bv = -1;
  for (const p of save.players) {
    if (p.t !== -2 || p.pr?.y !== save.season) continue;
    const v = teamView(save, t, p, need);
    if (v > bv) {
      bv = v;
      best = p;
    }
  }
  return best;
}

/** The pick your board says to make: your own order where you've set one, otherwise the scouts' ranges. */
export function boardChoice(save: NbaSave): NPlayer | undefined {
  const list = prospects(save);
  const mine = list.filter((p) => p.pr!.my !== undefined).sort((a, b) => a.pr!.my! - b.pr!.my!);
  if (mine[0]) return mine[0];
  const starred = list.filter((p) => p.pr!.star).sort((a, b) => a.pr!.rk - b.pr!.rk);
  if (starred[0]) return starred[0];
  return list.sort((a, b) => a.pr!.rk - b.pr!.rk)[0];
}

/** Run the draft until the user is on the clock (or to the end). Returns how many picks were made. */
export function simDraft(save: NbaSave, opts: { toEnd?: boolean } = {}): number {
  let n = 0;
  for (let guard = 0; guard < 80; guard++) {
    const slot = slotNow(save);
    if (!slot) break;
    if (handsOff(save, slot.t, "draft") && !opts.toEnd) break;
    const pick = slot.t === save.team ? (boardChoice(save) ?? aiChoice(save, slot.t)) : aiChoice(save, slot.t);
    if (!pick) break;
    makePick(save, pick.id);
    n++;
  }
  return n;
}

export const draftDone = (save: NbaSave) => !!save.off?.slots && (save.off.picks?.length ?? 0) >= save.off.slots.length;

/** After the last pick: everyone not taken is a free agent. */
export function closeDraft(save: NbaSave) {
  for (const p of save.players) {
    if (p.t !== -2 || p.pr?.y !== save.season) continue;
    p.t = -1;
    p.dk = clamp(Math.round((p.pr?.kn ?? 20) * 0.4), 5, 50);
    delete p.pr;
    p.exp = 0;
  }
  // This year's picks are spent.
  save.picks = save.picks.filter((p) => p.y > save.season);
}

// ---------------------------------------------------------------- Summer League

/** A team's Summer League roster: its youngest players, filled out with young free agents on a tryout. */
function summerRoster(save: NbaSave, t: number, used: Set<string>): NPlayer[] {
  const own = rosterOf(save, t)
    .filter((p) => p.exp <= 1 && p.age <= 25 && !p.inj)
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 9);
  const fill = save.players.filter((p) => p.t === -1 && p.age <= 24 && p.ovr <= 70 && !used.has(p.id) && !p.inj).sort((a, b) => b.ovr - a.ovr);
  const out = [...own];
  for (const p of fill) {
    if (out.length >= 10) break;
    out.push(p);
    used.add(p.id);
  }
  return out;
}

export function summerLeague(save: NbaSave) {
  const off = save.off;
  if (!off) return;
  const rng = makeRng(mixSeed(save.seed, `sl:${save.season}`));
  const used = new Set<string>();
  const mine = summerRoster(save, save.team, used);
  if (mine.length < 8) return;
  const idx = (p: NPlayer) => save.players.indexOf(p);
  const lines = new Map<string, { id: string; g: number; pts: number; reb: number; ast: number }>();
  let w = 0;
  let l = 0;
  const others = rng.shuffle(save.teams.map((_, t) => t).filter((t) => t !== save.team)).slice(0, 5);
  others.forEach((t, gi) => {
    const opp = summerRoster(save, t, used);
    if (opp.length < 8) return;
    const sim = new NGameSim(buildSide(save.team, mine, idx, null), buildSide(t, opp, idx, null), mixSeed(save.seed, `sl:${save.season}:${gi}`), { neutral: true });
    const res = sim.runAll();
    if (res.hs > res.as) w++;
    else l++;
    for (const ln of res.hl) {
      const p = save.players[ln[BX.i]!];
      if (!p) continue;
      const cur = lines.get(p.id) ?? { id: p.id, g: 0, pts: 0, reb: 0, ast: 0 };
      cur.g++;
      cur.pts += ln[BX.pts]!;
      cur.reb += ln[BX.orb]! + ln[BX.drb]!;
      cur.ast += ln[BX.ast]!;
      lines.set(p.id, cur);
    }
  });
  // A week of watching them up close firms up the read.
  for (const p of mine) if (p.t === save.team) p.dk = clamp((p.dk ?? 30) + 14, 0, 100);
  off.sl = { w, l, lines: [...lines.values()].sort((a, b) => b.pts / b.g - a.pts / a.g) };
  const top = off.sl.lines[0];
  const star = top ? byId(save, top.id) : undefined;
  pushNews(save, { k: "team", t: `Summer League: your team goes ${w}-${l}`, x: star && top ? `${star.n} led the way with ${(top.pts / top.g).toFixed(1)} points a game.` : "", tm: save.team });
}
