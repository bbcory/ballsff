/**
 * Rebuild — the player market in the offseason: asking prices, re-signing
 * talks, tags and tenders, fifth-year options, extensions, the free-agency
 * rush and undrafted signings. Pure, seeded by the save.
 *
 * A player weighs an offer on money against his ask, guarantees, years, his
 * own team (a small hometown pull), and — for veterans — whether the team can
 * win. Talks have patience: lowball him too often and he walks to free agency.
 */
import { turnPro } from "./traits";
import { personalityScore } from "./people";
import { assistLog, skipped, type Skip } from "./assist-core";
import { makeRng, mixSeed } from "../games/rng";
import { applyRestructure, buildDeal, capHit, capScale, cutCost, fmtMoney, lastSeason, marketApy, minSalary, oneYear, PS_PAY, restructurePlan } from "./contracts";
import { ACTIVE_MAX, capSpace, cutPreview, freeAgents, log, PS_MAX, PS_TOP, releasePlayer, rosterMax, capSheet, type Result } from "./office";
import { STARTERS } from "./positions";
import { hashId } from "./ratings";
import { rosterOf, type FaOffer, type FaState, type OfferSheet, type RebuildSave } from "./season";
import { needAt, teamMode } from "./trade";
import type { Player, Pos } from "./types";

const no = (why: string): Result => ({ ok: false, why });

export interface Ask {
  apy: number;
  years: number;
  /** Share of the total he wants guaranteed. */
  gtd: number;
}

export interface Terms {
  apy: number;
  years: number;
  /** Total guaranteed ($K). */
  gtd: number;
}

/** A player's own read of his worth, fixed per player (some think highly of themselves). */
const mood = (p: Player) => 0.92 + ((hashId(`${p.id}:mood`) % 1000) / 1000) * 0.2;

/** Some good players want to see what's out there before re-signing. */
export const testsMarket = (p: Player) => p.ovr >= 80 && hashId(`${p.id}:test`) % 100 < 18;

export function marketAsk(save: RebuildSave, p: Player): Ask {
  const mult = save.off?.fa?.ask[p.id] ?? 1;
  let apy = marketApy(p.p, p.ovr, p.age, p.exp, capScale(save.cap)) * mood(p) * (1 + Math.max(0, p.pot - p.ovr) * 0.008) * mult;
  apy = Math.max(minSalary(p.exp), Math.round(apy / 10) * 10);
  const years = apy < 2_000 ? (p.age <= 27 ? 2 : 1) : p.age <= 28 ? 4 : p.age <= 30 ? 3 : p.age <= 31 ? 2 : 1;
  const gtd = apy >= 20_000 ? 0.6 : apy >= 8_000 ? 0.45 : apy >= 3_000 ? 0.25 : 0.05;
  return { apy, years, gtd };
}

export const defaultTerms = (a: Ask): Terms => ({ apy: a.apy, years: a.years, gtd: Math.round(a.apy * a.years * a.gtd) });

/** How a player rates an offer from team `t` (1.0 = exactly what he asked for). */
export function offerScore(save: RebuildSave, p: Player, t: number, o: Terms, own = false, need?: (t: number, pos: Pos) => number): number {
  const a = marketAsk(save, p);
  const money = Math.max(0.5, Math.min(1.35, o.apy / Math.max(1, a.apy)));
  const gtdShare = o.gtd / Math.max(1, o.apy * o.years);
  let s = money + (gtdShare - a.gtd) * 0.4 - 0.03 * Math.abs(o.years - a.years);
  if (own) s += 0.04;
  const mode = teamMode(save, t);
  if (p.age >= 28) s += mode === "contend" ? 0.04 : mode === "rebuild" ? -0.03 : 0;
  if ((need ? need(t, p.p) : needAt(save, t, p.p)) > 1.05) s += 0.02;
  if (save.job) s += personalityScore(save, p, t, own && t === save.team);
  return s;
}

/** 0–100 for the interest meter. */
export const interest = (score: number, bar = 1) => Math.max(0, Math.min(100, Math.round(((score - (bar - 0.2)) / 0.25) * 100)));

// ---------------------------------------------------------------- re-signing your own

/** Players on a team whose contracts ended (league year already rolled over). */
export function expiring(save: RebuildSave, t: number): Player[] {
  return rosterOf(save, t)
    .filter((p) => p.k && lastSeason(p.k) < save.season)
    .sort((a, b) => b.ovr - a.ovr);
}

/** Players entering the final year of their deal (extension candidates). */
export function finalYear(save: RebuildSave, t: number): Player[] {
  return rosterOf(save, t)
    .filter((p) => p.k && lastSeason(p.k) === save.season && !p.k.tag && p.st !== "ps")
    .sort((a, b) => b.ovr - a.ovr);
}

export type ResignKind = "erfa" | "rfa" | "ufa";

/** Restricted status by experience: under 3 seasons exclusive rights, 3 seasons restricted, else unrestricted. */
export const resignKind = (p: Player): ResignKind => (p.exp < 3 ? "erfa" : p.exp === 3 ? "rfa" : "ufa");

export function rfaTender(save: RebuildSave): number {
  return Math.round(5_300 * (save.cap / 301_200));
}

export type ChanceLabel = "Likely" | "Unsure" | "Unlikely";

export function resignChance(save: RebuildSave, p: Player): ChanceLabel {
  if (resignKind(p) !== "ufa") return "Likely";
  if (testsMarket(p)) return "Unlikely";
  const mode = teamMode(save, p.t);
  return p.age >= 29 && mode === "rebuild" ? "Unsure" : "Likely";
}

const PATIENCE = 3;

/** Make an offer to one of your expiring (or final-year) players. */
export function offerResign(save: RebuildSave, id: string, o: Terms): Result & { score?: number } {
  const off = save.off;
  if (!off || off.stage !== "resign") return no("Re-signing happens in the re-sign window.");
  const p = save.players.find((x) => x.id === id);
  if (!p || p.t !== save.team) return no("He isn't on your team.");
  const ext = !!p.k && lastSeason(p.k) === save.season;
  if (!ext && !(p.k && lastSeason(p.k) < save.season)) return no("His contract isn't up.");
  const talk = (off.talks[id] ??= { pat: PATIENCE });
  if (talk.done === "walked") return no(`${p.n} is done talking. He's heading to free agency.`);
  if (o.years < 1 || o.years > 5) return no("Contracts run 1 to 5 years.");
  if (o.apy < minSalary(p.exp)) return no(`That's below the league minimum (${fmtMoney(minSalary(p.exp))}).`);
  const room = capSpace(save, save.team) + (ext ? 0 : 0);
  const firstYear = o.apy;
  if (!ext && firstYear > room) return no(`That deal needs about ${fmtMoney(firstYear)} of space this year; you have ${fmtMoney(Math.max(0, room))}.`);
  const score = offerScore(save, p, save.team, o, true);
  const bar = testsMarket(p) && !ext ? 1.08 : 1.0;
  talk.last = score;
  if (score >= bar) {
    signTo(save, p, save.team, o, ext);
    talk.done = "signed";
    log(save, "sign", [save.team], `${save.teams[save.team]?.nick} ${ext ? "extended" : "re-signed"} ${p.p} ${p.n} (${o.years} yr, ${fmtMoney(o.apy * o.years)}, ${fmtMoney(o.gtd)} guaranteed).`, [p.id]);
    return { ok: true, note: `${p.n} signed.`, score };
  }
  if (score < bar - 0.1) talk.pat -= 1;
  if (talk.pat <= 0) {
    talk.done = "walked";
    return { ok: false, why: `${p.n} felt lowballed and broke off talks. He'll test free agency.`, score };
  }
  const miss = score < bar - 0.1 ? "That's well short of what he wants." : "Close. He wants a little more.";
  return { ok: false, why: `${miss} (${talk.pat} ${talk.pat === 1 ? "try" : "tries"} left before he walks.)`, score };
}

/** Put a player on a new deal (or extend the current one past this season). */
export function signTo(save: RebuildSave, p: Player, t: number, o: Terms, extension = false) {
  const minBase = minSalary(p.exp);
  if (extension && p.k) {
    const next = buildDeal({ apy: o.apy, years: o.years, guaranteed: o.gtd, signedSeason: save.season + 1, fromSeason: save.season + 1, minBase });
    const i = save.season - p.k.s;
    p.k = { s: save.season, base: [p.k.base[i] ?? 0, ...next.base], pro: [p.k.pro[i] ?? 0, ...next.pro], gtd: [p.k.gtd[i] ?? 0, ...next.gtd] };
  } else {
    p.k = buildDeal({ apy: o.apy, years: o.years, guaranteed: o.gtd, signedSeason: save.season, fromSeason: save.season, minBase });
  }
  p.t = t;
  if (p.st === "fa" || p.st === "ps") p.st = "act";
}

// ---------------------------------------------------------------- tags, tenders, options

function topHits(save: RebuildSave, pos: Pos, n: number): number {
  const hits = save.players
    .filter((p) => p.p === pos && p.t >= 0 && p.k)
    .map((p) => capHit(p.k, save.season))
    .sort((a, b) => b - a)
    .slice(0, n);
  return hits.length ? Math.round(hits.reduce((a, b) => a + b, 0) / hits.length) : minSalary(4);
}

/** The real 2026 tags by position, [franchise, transition] in thousands, against a cap of $301.2M. */
const REAL_TAGS: Record<Pos, [number, number]> = {
  QB: [43_895, 37_833], RB: [14_293, 11_323], WR: [27_298, 23_852], TE: [15_045, 12_687], OT: [25_773, 23_392], IOL: [25_773, 23_392],
  EDGE: [24_434, 21_512], IDL: [27_127, 22_521], LB: [26_865, 21_925], CB: [21_161, 18_119], S: [20_149, 16_012], K: [6_649, 6_005], P: [6_649, 6_005],
};
const REAL_TAG_CAP = 301_200;
const realTag = (save: RebuildSave, pos: Pos, i: 0 | 1) => Math.round((REAL_TAGS[pos][i] * save.cap) / REAL_TAG_CAP);

export const franchiseCost = (save: RebuildSave, pos: Pos) => realTag(save, pos, 0);
export const transitionCost = (save: RebuildSave, pos: Pos) => realTag(save, pos, 1);
export const optionCost = (save: RebuildSave, pos: Pos) => Math.round(topHits(save, pos, 10) * 0.85);

export type TagKind = "F" | "T" | "R" | "E";

export const TAG_LABEL: Record<TagKind, string> = { F: "Franchise tag", T: "Transition tag", R: "RFA tender", E: "Exclusive rights tender" };

export function tagCost(save: RebuildSave, p: Player, kind: TagKind): number {
  return kind === "F" ? franchiseCost(save, p.p) : kind === "T" ? transitionCost(save, p.p) : kind === "R" ? Math.max(rfaTender(save), minSalary(p.exp)) : minSalary(p.exp);
}

/**
 * Franchise tag: one year, fully guaranteed, he can't leave. Transition tag:
 * one year, other teams can offer him a deal and you can match. RFA tender
 * (3-season players): one year, you can match offers or take a 2nd-round pick.
 * Exclusive rights (under 3 seasons): minimum, he can't negotiate elsewhere.
 * One franchise or transition tag a team a year.
 */
export function applyTag(save: RebuildSave, id: string, kind: TagKind, t = save.team): Result {
  const off = save.off;
  if (!off || off.stage !== "resign") return no("Tags and tenders happen in the re-sign window.");
  const p = save.players.find((x) => x.id === id);
  if (!p || p.t !== t || !p.k || lastSeason(p.k) >= save.season) return no("Only players whose contracts are up can be tagged.");
  const k = resignKind(p);
  if ((kind === "F" || kind === "T") && off.tags[String(t)]) return no("Each team gets one franchise or transition tag a year, and you've used it.");
  if (kind === "R" && k !== "rfa") return no("RFA tenders are for players finishing their third season.");
  if (kind === "E" && k !== "erfa") return no("Exclusive rights tenders are for players with fewer than 3 seasons.");
  const cost = tagCost(save, p, kind);
  if (capSpace(save, t) < cost) return no(`The ${TAG_LABEL[kind].toLowerCase()} costs ${fmtMoney(cost)}; you have ${fmtMoney(Math.max(0, capSpace(save, t)))}.`);
  p.k = { ...oneYear(save.season, cost, kind === "F" || kind === "E" ? cost : 0), ...(kind === "E" ? {} : { tag: kind === "F" ? ("F" as const) : kind === "T" ? ("T" as const) : ("R" as const) }) };
  if (kind === "F" || kind === "T") off.tags[String(t)] = p.id;
  const talk = (off.talks[p.id] ??= { pat: PATIENCE });
  talk.done = "signed";
  log(save, "sign", [t], `${save.teams[t]?.nick} placed the ${TAG_LABEL[kind].toLowerCase()} on ${p.p} ${p.n} (${fmtMoney(cost)}).`, [p.id]);
  return { ok: true };
}

/** Fifth-year option for first-round picks entering year four. */
export function canOption(save: RebuildSave, p: Player): boolean {
  return !!p.k?.rk && p.dr === 1 && !p.k.opt && lastSeason(p.k) === save.season && p.exp >= 3;
}

export function exerciseOption(save: RebuildSave, id: string, t = save.team): Result {
  const p = save.players.find((x) => x.id === id);
  if (!p || p.t !== t || !p.k || !canOption(save, p)) return no("Fifth-year options are for first-round picks heading into the last year of their rookie deal.");
  const cost = optionCost(save, p.p);
  const k = p.k;
  p.k = { ...k, base: [...k.base, cost], pro: [...k.pro, 0], gtd: [...k.gtd, cost], opt: 1 };
  log(save, "sign", [t], `${save.teams[t]?.nick} picked up ${p.n}'s fifth-year option (${fmtMoney(cost)} in ${save.season + 1}).`, [p.id]);
  return { ok: true };
}

// ---------------------------------------------------------------- AI teams in the re-sign window

/** Rookie money a team should keep free for its draft class. */
export function rookieReserve(save: RebuildSave, t: number): number {
  const y = save.draft?.y ?? save.season;
  const picks = save.picks.filter((p) => p.own === t && p.s === y);
  return picks.reduce((s, p) => s + (p.r === 1 ? 6_000 : p.r === 2 ? 2_000 : 1_000), 0);
}

/** AI teams re-sign the players they want, tag a star now and then, and clear cap trouble. */
export function aiResign(save: RebuildSave, skip: Skip = save.team) {
  const rng = makeRng(mixSeed(save.seed, `ai-resign:${save.season}`));
  for (let t = 0; t < save.teams.length; t++) {
    if (skipped(skip, t)) continue;
    for (const p of expiring(save, t)) {
      if (p.id === save.own) continue;
      if (t === save.team && save.off?.talks[p.id]?.done === "walked") continue;
      const kind = resignKind(p);
      const starterBar = 72 + (needAt(save, t, p.p) < 1 ? 4 : 0);
      const wanted = p.ovr >= starterBar || (p.age <= 25 && p.pot >= 76) || (kind !== "ufa" && p.ovr >= 62);
      if (!wanted) continue;
      if (kind === "erfa") {
        if (capSpace(save, t) > minSalary(p.exp)) applyTag(save, p.id, "E", t);
        continue;
      }
      if (kind === "rfa" && p.ovr < 76) {
        if (capSpace(save, t) - rookieReserve(save, t) > rfaTender(save)) applyTag(save, p.id, "R", t);
        continue;
      }
      const a = marketAsk(save, p);
      const o = defaultTerms(a);
      const room = capSpace(save, t) - rookieReserve(save, t);
      if (o.apy > room) continue;
      if (testsMarket(p) && rng.next() < 0.6) {
        // A team will tag a star it can't lose.
        if (p.ovr >= 88 && !save.off?.tags[String(t)] && franchiseCost(save, p.p) < room) applyTag(save, p.id, "F", t);
        continue;
      }
      if (rng.next() < (p.age >= 30 ? 0.65 : 0.85)) {
        signTo(save, p, t, { ...o, apy: Math.round(o.apy * (0.96 + rng.next() * 0.08)) });
        log(save, "sign", [t], `${save.teams[t]?.nick} re-signed ${p.p} ${p.n} (${o.years} yr, ${fmtMoney(o.apy * o.years)}).`, [p.id]);
      }
    }
  }
}

/** AI teams extend good young players entering the last year of their deals. */
export function aiExtend(save: RebuildSave, skip: Skip = save.team) {
  const rng = makeRng(mixSeed(save.seed, `ai-extend:${save.season}`));
  for (let t = 0; t < save.teams.length; t++) {
    if (skipped(skip, t)) continue;
    for (const p of finalYear(save, t)) {
      if (p.id === save.own || p.ovr < 78 || p.age > 29 || rng.next() > 0.55) continue;
      if (canOption(save, p) && p.ovr < 84) {
        exerciseOption(save, p.id, t);
        continue;
      }
      const o = defaultTerms(marketAsk(save, p));
      if (o.apy > capSpace(save, t) + capHit(p.k, save.season) * 2) continue;
      signTo(save, p, t, o, true);
      log(save, "sign", [t], `${save.teams[t]?.nick} extended ${p.p} ${p.n} (${o.years} yr, ${fmtMoney(o.apy * o.years)}).`, [p.id]);
    }
  }
}

/** Everyone whose deal ended and wasn't re-signed becomes a free agent. */
export function releaseExpired(save: RebuildSave) {
  for (const p of save.players) {
    if (p.t < 0 || !p.k || lastSeason(p.k) >= save.season) continue;
    p.t = -1;
    p.st = "fa";
    delete p.k;
  }
}

/** AI teams over the cap release expensive backups until they're under. */
export function aiCapFix(save: RebuildSave, skip = save.team) {
  for (let t = 0; t < save.teams.length; t++) {
    if (skipped(skip, t)) continue;
    // Room needed to field a full 53 and practice squad on minimum deals.
    const sheet = capSheet(save, t);
    const need = Math.max(0, 53 - sheet.active) * minSalary(2) + Math.max(0, 16 - sheet.ps) * 260 + 1_000;
    const short = () => capSpace(save, t) < need;
    // Restructure the best players first (what real teams do), then cut.
    if (short()) {
      const big = rosterOf(save, t)
        .filter((x) => x.ovr >= 80 && x.age <= 31)
        .map((x) => ({ x, plan: restructurePlan(x, save.season) }))
        .filter((r) => r.plan)
        .sort((a, b) => (b.plan?.saved ?? 0) - (a.plan?.saved ?? 0));
      for (const r of big) {
        if (!short()) break;
        applyRestructure(r.x, save.season);
      }
    }
    let guard = 12;
    while (short() && guard-- > 0) {
      const p = rosterOf(save, t)
        // (Only somebody whose leaving frees money: a team in trouble fired the ones it still owed most, and had 280 million and more for nobody.)
        .filter((x) => x.k && capHit(x.k, save.season) > 1_500 && cutCost(x.k, save.season, 0).saved > 0)
        .sort((a, b) => a.ovr / Math.max(1, capHit(a.k, save.season)) - b.ovr / Math.max(1, capHit(b.k, save.season)))[0];
      if (!p) break;
      p.t = -1;
      p.st = "fa";
      const c = p.k;
      if (c) {
        const i = save.season - c.s;
        let dead = 0;
        for (let j = Math.max(0, i); j < c.base.length; j++) dead += (c.pro[j] ?? 0) + (c.gtd[j] ?? 0);
        if (dead) save.dead.push({ t, s: save.season, amt: Math.round(dead), id: p.id, n: p.n });
      }
      delete p.k;
      log(save, "cut", [t], `${save.teams[t]?.nick} released ${p.p} ${p.n} to clear cap space.`, [p.id]);
    }
  }
}

// ---------------------------------------------------------------- free agency

export const FA_ROUNDS = 8;
export const FA_LATE = 2;

export function startFreeAgency(save: RebuildSave) {
  if (!save.off) return;
  save.off.fa = { round: 1, offers: [], ask: {}, signed: [] };
}

/** Top free agents by overall. */
export const marketList = (save: RebuildSave): Player[] => freeAgents(save).filter((p) => !p.pr);

function committed(save: RebuildSave, t: number): number {
  return (save.off?.fa?.offers ?? []).filter((o) => o.t === t).reduce((s, o) => s + o.apy, 0);
}

/** Place (or replace) your offer to a free agent. */
export function placeOffer(save: RebuildSave, id: string, o: Terms): Result {
  const fa = save.off?.fa;
  if (!fa || save.off?.stage !== "fa") return no("Free agency isn't open.");
  const p = save.players.find((x) => x.id === id);
  if (!p || p.t !== -1) return no("He already signed.");
  if (o.years < 1 || o.years > 5) return no("Contracts run 1 to 5 years.");
  if (o.apy < minSalary(p.exp)) return no(`That's below the league minimum (${fmtMoney(minSalary(p.exp))}).`);
  const others = fa.offers.filter((x) => !(x.t === save.team && x.id === id));
  const used = others.filter((x) => x.t === save.team).reduce((s, x) => s + x.apy, 0);
  const space = capSpace(save, save.team);
  if (used + o.apy > space) return no(`Your open offers would add up to ${fmtMoney(used + o.apy)} against ${fmtMoney(Math.max(0, space))} of space. Pull an offer or offer less.`);
  const open = others.filter((x) => x.t === save.team).length;
  if (capSheet(save, save.team).active + open + 1 > rosterMax(save)) return no(`You'd be over ${rosterMax(save)} players if every offer were accepted.`);
  fa.offers = [...others, { id, t: save.team, apy: Math.round(o.apy), years: o.years, gtd: Math.round(Math.min(o.gtd, o.apy * o.years)), r: fa.round }];
  return { ok: true };
}

export function pullOffer(save: RebuildSave, id: string) {
  const fa = save.off?.fa;
  if (fa) fa.offers = fa.offers.filter((x) => !(x.t === save.team && x.id === id));
}

/** Your chance he signs with you right now (0–100), against the best other offer. */
export function userChance(save: RebuildSave, id: string): number | null {
  const fa = save.off?.fa;
  const mine = fa?.offers.find((o) => o.t === save.team && o.id === id);
  const p = save.players.find((x) => x.id === id);
  if (!fa || !mine || !p) return null;
  const myScore = offerScore(save, p, save.team, mine);
  const best = fa.offers.filter((o) => o.id === id && o.t !== save.team).reduce((m, o) => Math.max(m, offerScore(save, p, o.t, o)), 0);
  const bar = 1 - 0.03 * (fa.round - 1);
  const vsOthers = best ? 1 / (1 + Math.exp(-(myScore - best) / 0.03)) : 1;
  const vsAsk = 1 / (1 + Math.exp(-(myScore - bar + 0.02) / 0.03));
  return Math.round(Math.min(vsOthers, vsAsk) * 100);
}

export const leadingOffer = (save: RebuildSave, id: string): FaOffer | undefined => {
  const p = save.players.find((x) => x.id === id);
  if (!p) return undefined;
  return (save.off?.fa?.offers ?? []).filter((o) => o.id === id).sort((a, b) => offerScore(save, p, b.t, b) - offerScore(save, p, a.t, a))[0];
};

/** Rosters by team and position (overalls, best first) and needs, worked out once per round. */
function rosterIndex(save: RebuildSave) {
  const rooms = new Map<string, number[]>();
  for (const p of save.players) {
    if (p.t < 0 || p.st === "ps") continue;
    const k = `${p.t}:${p.p}`;
    const list = rooms.get(k);
    if (list) list.push(p.ovr);
    else rooms.set(k, [p.ovr]);
  }
  for (const list of rooms.values()) list.sort((a, b) => b - a);
  const needs = new Map<string, number>();
  const need = (t: number, pos: Pos) => {
    const k = `${t}:${pos}`;
    let v = needs.get(k);
    if (v == null) {
      v = needAt(save, t, pos);
      needs.set(k, v);
    }
    return v;
  };
  const add = (t: number, p: Player) => {
    const k = `${t}:${p.p}`;
    rooms.set(k, [...(rooms.get(k) ?? []), p.ovr].sort((a, b) => b - a));
  };
  return { room: (t: number, pos: Pos) => rooms.get(`${t}:${pos}`) ?? [], need, add };
}

/** AI teams place offers for the round. */
function aiOffers(save: RebuildSave, fa: FaState, skip: Skip) {
  const idx = rosterIndex(save);
  const rng = makeRng(mixSeed(save.seed, `fa-ai:${save.season}:${fa.round}`));
  const pool = marketList(save).filter((p) => !(p.inj && p.inj.w >= 99));
  const teams = rng.shuffle(save.teams.map((_, t) => t).filter((t) => !skipped(skip, t)));
  for (const t of teams) {
    const budget = capSpace(save, t) - rookieReserve(save, t) - committed(save, t) - 2_000;
    if (budget < minSalary(1)) continue;
    const roster = capSheet(save, t).active + fa.offers.filter((o) => o.t === t).length;
    if (roster >= rosterMax(save) - 4) continue;
    const per = fa.round <= 3 ? 2 : 3;
    let made = 0;
    let left = budget;
    const room = (pos: Pos) => idx.room(t, pos);
    const style = hashId(`${save.seed}:gm:${t}`) % 5;
    const cands = pool
      .filter((p) => !fa.offers.some((o) => o.t === t && o.id === p.id))
      .map((p) => {
        const r = room(p.p);
        const need = idx.need(t, p.p);
        const starter = r[0] ?? 50;
        const depth = r.length;
        const fit = (p.ovr - (r[Math.max(0, Math.min(r.length - 1, 1))] ?? 50)) * need + (depth < 3 ? 6 : 0) + (p.ovr > starter ? 4 : 0);
        return { p, fit };
      })
      .filter((x) => x.fit > 0)
      .sort((a, b) => b.fit - a.fit)
      .slice(0, 12);
    for (const { p } of cands) {
      if (made >= per) break;
      const a = marketAsk(save, p);
      const lean = style === 0 ? 1.06 : style === 2 ? 0.95 : 1;
      const apy = Math.max(minSalary(p.exp), Math.round(a.apy * (0.9 + rng.next() * 0.2) * lean));
      if (apy > left) continue;
      fa.offers.push({ id: p.id, t, apy, years: a.years, gtd: Math.round(apy * a.years * a.gtd), r: fa.round });
      left -= apy;
      made++;
    }
  }
}

/** Players decide: the best offer wins once it's good enough or he's waited long enough. */
function decide(save: RebuildSave, fa: FaState) {
  const idx = rosterIndex(save);
  const rng = makeRng(mixSeed(save.seed, `fa-decide:${save.season}:${fa.round}`));
  const byPlayer = new Map<string, FaOffer[]>();
  for (const o of fa.offers) byPlayer.set(o.id, [...(byPlayer.get(o.id) ?? []), o]);
  const bar = 1 - 0.03 * (fa.round - 1);
  const space = new Map<number, number>();
  const size = new Map<number, number>();
  const spaceOf = (t: number) => {
    if (!space.has(t)) space.set(t, capSpace(save, t));
    return space.get(t) as number;
  };
  const sizeOf = (t: number) => {
    if (!size.has(t)) size.set(t, capSheet(save, t).active);
    return size.get(t) as number;
  };
  const byId = new Map(save.players.map((x) => [x.id, x]));
  for (const [id, offers] of byPlayer) {
    const p = byId.get(id);
    if (!p || p.t !== -1) continue;
    const scored = offers
      .filter((o) => spaceOf(o.t) >= o.apy && sizeOf(o.t) < rosterMax(save))
      .map((o) => ({ o, s: offerScore(save, p, o.t, o, false, idx.need) }))
      .sort((a, b) => b.s - a.s);
    const best = scored[0];
    if (!best) continue;
    const readiness = (p.ovr >= 85 ? 0.35 : 0.25) + 0.18 * (fa.round - 1);
    const ready = best.s >= bar + 0.06 || rng.next() < readiness || fa.round >= FA_ROUNDS;
    if (!ready || best.s < bar - 0.12) continue;
    signTo(save, p, best.o.t, best.o);
    space.set(best.o.t, spaceOf(best.o.t) - best.o.apy);
    size.set(best.o.t, sizeOf(best.o.t) + 1);
    fa.signed.push({ id, t: best.o.t, apy: best.o.apy, years: best.o.years, r: fa.round, from: -1 });
    log(save, "sign", [best.o.t], `${save.teams[best.o.t]?.nick} signed ${p.p} ${p.n} (${best.o.years} yr, ${fmtMoney(best.o.apy * best.o.years)}).`, [id]);
    fa.offers = fa.offers.filter((o) => o.id !== id);
  }
}

/** Offer sheets: AI teams going after your transition-tagged or tendered players (round 1 only). */
function offerSheets(save: RebuildSave) {
  const off = save.off;
  if (!off) return;
  const rng = makeRng(mixSeed(save.seed, `sheets:${save.season}`));
  for (const p of rosterOf(save, save.team)) {
    const tag = p.k?.tag;
    if (tag !== "T" && tag !== "R") continue;
    const a = marketAsk(save, p);
    const tender = capHit(p.k, save.season);
    if (a.apy < tender * (tag === "T" ? 1.05 : 1.4) || rng.next() > 0.5) continue;
    const t = rng.pick(save.teams.map((_, i) => i).filter((i) => i !== save.team && capSpace(save, i) > a.apy * 1.2));
    if (t == null) continue;
    const sheet: OfferSheet = { id: p.id, t, apy: Math.round(a.apy * 1.05), years: Math.max(2, a.years), gtd: Math.round(a.apy * Math.max(2, a.years) * a.gtd), comp: tag === "R" ? 2 : 0 };
    off.sheets.push(sheet);
  }
}

/** Match an offer sheet (he stays on those terms) or let him go (with the pick if there is one). */
export function answerSheet(save: RebuildSave, id: string, match: boolean): Result {
  const off = save.off;
  const sheet = off?.sheets.find((s) => s.id === id);
  const p = save.players.find((x) => x.id === id);
  if (!off || !sheet || !p) return no("That offer sheet is gone.");
  if (match) {
    const tender = capHit(p.k, save.season);
    if (capSpace(save, save.team) + tender < sheet.apy) return no(`Matching needs ${fmtMoney(sheet.apy)} of space.`);
    signTo(save, p, save.team, sheet);
    log(save, "sign", [save.team], `${save.teams[save.team]?.nick} matched the ${save.teams[sheet.t]?.nick}' offer sheet for ${p.n}.`, [id]);
  } else {
    signTo(save, p, sheet.t, sheet);
    if (sheet.comp) {
      const pick = save.picks.find((k) => k.s === (save.draft?.y ?? save.season) && k.r === sheet.comp && k.own === sheet.t);
      if (pick) pick.own = save.team;
    }
    log(save, "sign", [sheet.t, save.team], `${save.teams[sheet.t]?.nick} signed ${p.n} away from the ${save.teams[save.team]?.nick}${sheet.comp ? ` (they get a ${sheet.comp === 2 ? "2nd" : "1st"}-round pick back)` : ""}.`, [id]);
  }
  off.sheets = off.sheets.filter((s) => s.id !== id);
  return { ok: true };
}

/** Run one round: AI offers, players decide, prices cool. Rounds 9–10 are the slower weeks. */
export function nextFaRound(save: RebuildSave, skip: Skip = save.assist?.on.fa ? -1 : save.team) {
  const fa = save.off?.fa;
  if (!fa) return;
  const mark = save.tx.length;
  nextFaRoundInner(save, fa, skip);
  if (save.assist?.on.fa) for (const x of save.tx.slice(mark)) if (x.t.includes(save.team)) assistLog(save, "fa", x.txt);
}

function nextFaRoundInner(save: RebuildSave, fa: FaState, skip: Skip) {
  if (fa.round === 1) {
    offerSheets(save);
    // The assistant answers offer sheets on your players: match good players you can afford.
    if (save.assist?.on.fa)
      for (const sh of [...(save.off?.sheets ?? [])]) {
        const p = save.players.find((x) => x.id === sh.id);
        answerSheet(save, sh.id, !!p && p.ovr >= 74 && capSpace(save, save.team) + capHit(p.k, save.season) >= sh.apy);
      }
  }
  if (fa.round <= FA_ROUNDS) {
    aiOffers(save, fa, skip);
    decide(save, fa);
    if (fa.round >= 3) for (const p of marketList(save)) fa.ask[p.id] = Math.max(0.55, (fa.ask[p.id] ?? 1) * 0.96);
  } else {
    // Slower weeks: prices drop and teams fill out their 90 with cheap one-year deals.
    for (const p of marketList(save)) fa.ask[p.id] = Math.max(0.4, (fa.ask[p.id] ?? 1) * 0.85);
    aiFill(save, fa, skip);
    decide(save, fa);
    if (fa.round === FA_ROUNDS + FA_LATE) lastSignings(save, skip);
  }
  fa.round++;
}

/** Never spent on them: what a team needs through a season, and what its rookies cost beyond the usual reserve ($K). */
const SEASON_MONEY = 3_000, SPRING_MONEY = 8_000;
/** How the price falls, step by step, and where it stops: a twentieth of what he is worth. */
const FALL = 0.92, LOWEST = 0.05;
/** The least a good player comes for: that twentieth, and from 80 on clearly more than the minimum. */
export const leastFor = (save: RebuildSave, p: Player): number =>
  p.ovr > PS_TOP ? Math.max(Math.round(marketApy(p.p, p.ovr, p.age, p.exp, capScale(save.cap)) * LOWEST), p.ovr >= 80 ? Math.round(minSalary(p.exp) * 1.5) : 0) : 0;
/**
 * Good players nobody can pay lower their price, all of them together, until a team that needs them can: for one year. At every step the best man
 * first; of the teams where he would play, the one with the most money left gets him. (The price used to stop at 57 percent. By the second summer
 * no team had that much, and players of 90 and more ended up on practice squads for the minimum.)
 */
export function lastSignings(save: RebuildSave, skip: Skip = save.team) {
  const fa = save.off?.fa, pool = marketList(save).filter((p) => p.ovr > PS_TOP && p.id !== save.own && !(p.inj && p.inj.w >= 99) && !fa?.offers.some((o) => o.id === p.id)).sort((a, b) => b.ovr - a.ovr || (a.id < b.id ? -1 : 1));
  if (!fa || !pool.length) return;
  // (After the cuts a team has its 53: the last man at his spot makes room.)
  const cuts = save.off?.stage !== "fa", idx = rosterIndex(save);
  const sheets = save.teams.map((_, t) => capSheet(save, t)), size = sheets.map((x) => x.active);
  // (What a team keeps back: for its rookies in spring; for its last men, its practice squad and the season's injuries after the cuts.)
  const back = (t: number) => (cuts ? Math.max(0, ACTIVE_MAX - size[t]!) * minSalary(2) + Math.max(0, PS_MAX - sheets[t]!.ps) * PS_PAY + SEASON_MONEY : rookieReserve(save, t) + SPRING_MONEY);
  const left = save.teams.map((_, t) => (skipped(skip, t) ? 0 : sheets[t]!.space - committed(save, t) - back(t)));
  // (In spring half the way down: the cuts free money again.)
  const low = cuts ? LOWEST : LOWEST * 4, falls = () => pool.some((p) => p.t === -1 && (fa.ask[p.id] ?? 1) > low);
  // (And once more when everybody has reached the lowest price.)
  for (let more = 1; more >= 0; more = falls() ? 1 : more - 1) {
    for (const p of pool) {
      if (p.t !== -1) continue;
      const apy = Math.max(marketAsk(save, p).apy, leastFor(save, p)), spots = STARTERS[p.p] ?? 1;
      let best = -1;
      for (let t = 0; t < left.length; t++) if (left[t]! >= apy && (cuts || size[t]! < rosterMax(save)) && (idx.room(t, p.p)[cuts ? spots : spots - 1] ?? 0) < p.ovr && (best < 0 || left[t]! > left[best]!)) best = t;
      if (best < 0) {
        fa.ask[p.id] = Math.max(low, (fa.ask[p.id] ?? 1) * FALL);
        continue;
      }
      if (cuts && size[best]! >= ACTIVE_MAX) {
        // (Somebody who can go without costing more than he does: guarantees stay on the cap.)
        const last = rosterOf(save, best).filter((x) => x.st === "act" && x.p === p.p && x.ovr < p.ovr && x.id !== save.own && cutPreview(save, x).now <= capHit(x.k, save.season)).sort((a, b) => a.ovr - b.ovr)[0];
        if (!last || !releasePlayer(save, last.id, best).ok) {
          fa.ask[p.id] = Math.max(low, (fa.ask[p.id] ?? 1) * FALL);
          continue;
        }
        size[best]!--;
      }
      signTo(save, p, best, { apy, years: 1, gtd: 0 });
      fa.signed.push({ id: p.id, t: best, apy, years: 1, r: fa.round, from: -1 });
      left[best]! -= apy;
      size[best]!++;
      idx.add(best, p);
    }
  }
}

/** AI teams bring their offseason roster up toward 80 with bargain signings. */
function aiFill(save: RebuildSave, fa: FaState, skip: Skip) {
  const idx = rosterIndex(save);
  const pool = marketList(save).filter((p) => !(p.inj && p.inj.w >= 99));
  for (let t = 0; t < save.teams.length; t++) {
    if (skipped(skip, t)) continue;
    let size = capSheet(save, t).active;
    let room = capSpace(save, t) - rookieReserve(save, t) - 1_000;
    for (const p of pool) {
      if (size >= 78) break;
      if (p.t !== -1 || idx.need(t, p.p) < 1) continue;
      const apy = Math.max(minSalary(p.exp), Math.round(marketAsk(save, p).apy));
      if (apy > room) continue;
      room -= apy;
      signTo(save, p, t, { apy, years: 1, gtd: 0 });
      fa.signed.push({ id: p.id, t, apy, years: 1, r: fa.round, from: -1 });
      size++;
    }
  }
}

export const faDone = (save: RebuildSave) => (save.off?.fa?.round ?? 0) > FA_ROUNDS + FA_LATE;

export interface FaRecap {
  biggest: { id: string; t: number; total: number }[];
  bargains: { id: string; t: number; value: number }[];
  /** Overall added per team, best first. */
  teams: { t: number; added: number; spent: number; signed: number }[];
}

export function faRecap(save: RebuildSave): FaRecap {
  const fa = save.off?.fa;
  const signed = fa?.signed ?? [];
  const byId = new Map(save.players.map((p) => [p.id, p]));
  const biggest = signed
    .map((s) => ({ id: s.id, t: s.t, total: s.apy * s.years }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8);
  const bargains = signed
    .map((s) => {
      const p = byId.get(s.id);
      return { id: s.id, t: s.t, value: p ? marketApy(p.p, p.ovr, p.age, p.exp, capScale(save.cap)) - s.apy : 0 };
    })
    .filter((x) => x.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 6);
  const teams = save.teams
    .map((_, t) => {
      const mine = signed.filter((s) => s.t === t);
      return { t, added: mine.reduce((a, s) => a + Math.max(0, (byId.get(s.id)?.ovr ?? 60) - 60), 0), spent: mine.reduce((a, s) => a + s.apy, 0), signed: mine.length };
    })
    .sort((a, b) => b.added - a.added);
  return { biggest, bargains, teams };
}

// ---------------------------------------------------------------- undrafted free agents

export const UDFA_LIMIT = 12;

/** Sign an undrafted rookie (three-year minimum deal). */
export function signUdfa(save: RebuildSave, id: string, t = save.team): Result {
  const p = save.prospects.find((x) => x.id === id);
  if (!p || save.off?.stage !== "udfa") return no("He's no longer available.");
  if (t === save.team && (save.off.udfa ?? 0) >= UDFA_LIMIT) return no(`You can sign up to ${UDFA_LIMIT} undrafted rookies.`);
  if (capSheet(save, t).active >= rosterMax(save)) return no(`Your roster is full (${rosterMax(save)}).`);
  if (capSpace(save, t) < minSalary(0)) return no("Not enough cap space.");
  save.prospects = save.prospects.filter((x) => x.id !== id);
  turnPro(p);
  delete p.pr;
  p.t = t;
  p.st = "act";
  p.dy = save.draft?.y ?? save.season;
  p.k = { s: save.season, base: [minSalary(0), minSalary(1), minSalary(2)], pro: [0, 0, 0], gtd: [0, 0, 0], rk: 1 };
  save.players.push(p);
  if (t === save.team) save.off.udfa = (save.off.udfa ?? 0) + 1;
  log(save, "sign", [t], `${save.teams[t]?.nick} signed undrafted ${p.p} ${p.n}.`, [p.id]);
  return { ok: true };
}

/** AI teams sign undrafted rookies by need until about 88 players. */
export function aiUdfa(save: RebuildSave, skip: Skip = save.team) {
  const order = [...save.prospects].sort((a, b) => (a.pr?.rk ?? 999) - (b.pr?.rk ?? 999));
  for (let pass = 0; pass < 4; pass++) {
    for (let t = 0; t < save.teams.length; t++) {
      if (skipped(skip, t) || capSheet(save, t).active >= 88) continue;
      const pick = order.find((p) => save.prospects.includes(p) && needAt(save, t, p.p) >= 1);
      if (pick) signUdfa(save, pick.id, t);
    }
  }
}
