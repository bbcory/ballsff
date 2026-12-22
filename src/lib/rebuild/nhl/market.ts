/**
 * Rebuild NHL — what players are worth and how they decide. Pure, seeded.
 *
 * worth() is the yearly pay a player of a given rating and age commands, scaled with the cap.
 * A player weighs an offer on pay, term, role and whether the team is going anywhere, and
 * says which of those decided it. Restricted free agents, qualifying offers, arbitration,
 * offer sheets, buyouts and entry-level deals follow the rules in rules.ts.
 */
import { capBlock, capHit, capSheet, clauseOf, dailyBooks, lastSeason, salaryOf, yearsLeft } from "./office";
import { hashId } from "./ratings";
import { arbWalkAway, arbYearsNeeded, buyoutShare, capScale, CONTRACT_MAX, elcMax, elcYears, maxSalary, MAX_YEARS_OTHER, MAX_YEARS_OWN, minSalary, offerSheetCost, qualifyingOffer, UFA_AGE, UFA_SEASONS } from "./rules";
import { standings, leagueOrder, type HSave } from "./season";
import { potentialRead } from "./traits";
import { clamp, isF, type Clause, type HContract, type HPlayer, type HPos } from "./types";

// ---------------------------------------------------------------- what a rating is worth

// Fit to what the real league pays by rating (cap hits on opening rosters, 2026-27), as open-market prices.
const WORTH: [number, number][] = [[60, 850], [68, 900], [70, 1100], [72, 1500], [74, 2100], [76, 2800], [78, 3600], [80, 4600], [82, 5700], [84, 6900], [86, 8100], [88, 9400], [90, 10800], [92, 12400], [94, 14200], [96, 16200], [98, 18200], [99, 19200]];
/** Yearly pay a skater of this rating commands on the open market, $K, at a season's cap. */
export function worth(ovr: number, pos: HPos, season: number, heat = 1): number {
  let v = 850;
  for (let i = 1; i < WORTH.length; i++) {
    const [x1, y1] = WORTH[i] as [number, number];
    const [x0, y0] = WORTH[i - 1] as [number, number];
    if (ovr <= x1) {
      v = y0 + ((y1 - y0) * (ovr - x0)) / (x1 - x0);
      break;
    }
    v = y1;
  }
  if (ovr < 60) v = 850;
  const posF = pos === "G" ? 0.82 : pos === "D" ? 0.97 : 1;
  return Math.max(minSalary(season), Math.min(maxSalary(season), Math.round((v * posF * capScale(season) * heat) / 25) * 25));
}

/**
 * How hot the market is (1 = the starting league). Teams spend what the cap lets them: when the
 * league as a whole has room, asks rise until the money is used, and they cool when it's tight.
 * Set once a year from league payroll (offseason.ts).
 */
export const heatOf = (save: HSave) => save.market?.heat ?? 1;

/** What a player is worth to a front office over the next few years: today's rating, pulled toward where he's heading. */
export function outlookOvr(save: HSave, p: HPlayer, yearsAhead = 2): number {
  const read = potentialRead(save, p);
  const peak = p.p === "G" ? 28 : p.p === "D" ? 27 : 26;
  if (p.age < peak) return p.ovr + (read.mid - p.ovr) * clamp((yearsAhead * 1.1) / Math.max(1, peak - p.age + 1), 0, 0.85);
  const decline = p.p === "G" ? 33 : 31;
  return p.ovr - Math.max(0, p.age + yearsAhead - decline) * 1.1;
}

// ---------------------------------------------------------------- free-agent status

/** Age on June 30 of a season (free agency is decided on that date). */
export function ageOnJune30(p: HPlayer, season: number): number {
  if (!p.bd) return p.age + 1;
  const y = Math.floor(p.bd / 10000);
  const md = p.bd % 10000;
  return season - y - (md > 630 ? 1 : 0);
}
/** When his contract ends after `season`, is he unrestricted? */
export function isUfaAfter(p: HPlayer, season: number): boolean {
  return ageOnJune30(p, season) >= UFA_AGE || p.exp + 1 >= UFA_SEASONS;
}
/** Can he ask for arbitration? (Pro years needed depend on how old he was at his first contract.) */
export function arbEligible(p: HPlayer): boolean {
  const signAge = Math.max(18, p.age - p.pro);
  return p.pro + 1 >= arbYearsNeeded(signAge);
}

// ---------------------------------------------------------------- asks

export interface Ask {
  /** Yearly pay ($K) and years he wants. */
  aav: number;
  years: number;
  /** Fewest and most years he'd take. */
  minYears: number;
  maxYears: number;
}

/** What he asks for. `own` = talking to the team that holds him (one more year allowed, and a restricted player asks for less). */
export function askOf(save: HSave, p: HPlayer, season: number, own: boolean, restricted = false): Ask {
  const age = ageOnJune30(p, season - 1);
  const ahead = outlookOvr(save, p, 2);
  // Young players are paid for where they're going; veterans for what they are.
  const basis = age <= 25 ? 0.45 * p.ovr + 0.55 * ahead : age >= 31 ? Math.min(p.ovr, ahead + 1) : p.ovr;
  let aav = worth(Math.round(basis), p.p, season, heatOf(save));
  if (restricted) aav = Math.round(aav * (arbEligible(p) ? 0.88 : 0.74));
  if (own && !restricted) aav = Math.round(aav * 0.96);
  // A fixed quirk per player: some want a little more, some a little less.
  aav = Math.round((aav * (0.94 + (hashId(`${save.seed}:${p.id}:ask`) % 130) / 1000)) / 25) * 25;
  aav = clamp(aav, minSalary(season), maxSalary(season));
  const cap = own ? MAX_YEARS_OWN : MAX_YEARS_OTHER;
  let want: number;
  if (age >= 35) want = 1;
  else if (age >= 32) want = 2;
  else if (age >= 30) want = 3;
  else if (p.ovr >= 86) want = cap;
  else if (p.ovr >= 80) want = age <= 27 ? 6 : 4;
  else if (p.ovr >= 74) want = restricted ? 2 : 3;
  else want = restricted ? 2 : 1;
  want = Math.min(cap, want);
  const minYears = restricted && p.ovr < 84 ? 1 : Math.max(1, want - 2);
  return { aav, years: want, minYears, maxYears: Math.min(cap, want + (p.ovr >= 80 ? 2 : 1)) };
}

/** Clause a player of this standing gets on a new deal. */
function clauseFor(p: HPlayer, aav: number, season: number): Clause {
  const share = aav / maxSalary(season);
  if (p.age < 27) return "";
  if (share >= 0.5) return "NMC";
  if (share >= 0.3) return "M";
  return "";
}

/** Build a contract. Pay is level across the years. */
export function makeContract(p: HPlayer, season: number, aav: number, years: number, opts: { elc?: boolean; ex?: "U" | "R"; clause?: boolean } = {}): HContract {
  const cap = Array.from({ length: years }, () => aav);
  const last = season + years - 1;
  const ex = opts.ex ?? (ageOnJune30(p, last) >= UFA_AGE || p.exp + years >= UFA_SEASONS ? "U" : "R");
  const k: HContract = { s: season, cap, sal: [...cap], ex };
  if (opts.elc) {
    k.k = "elc";
    k.tw = 85;
    if (p.age <= 19) k.slide = 1;
  } else if (aav <= minSalary(season) + 150) k.tw = Math.round(aav * 0.35);
  if (opts.clause) {
    const c = clauseFor(p, aav, season);
    if (c) k.cl = cap.map(() => c);
  }
  if (p.age >= 35 && years >= 2) k.o35 = 1;
  return k;
}

/** Entry-level deal for a drafted player: years by age, pay by draft slot (capped by the rules). */
export function entryDeal(p: HPlayer, season: number): HContract | null {
  const years = elcYears(Math.max(18, p.age));
  if (!years) return null;
  const overall = p.dr?.[2] ?? 300;
  const top = elcMax(season);
  const min = minSalary(season);
  const aav = overall <= 15 ? top : overall <= 32 ? Math.round((min + (top - min) * 0.75) / 5) * 5 : overall <= 64 ? Math.round((min + (top - min) * 0.5) / 5) * 5 : Math.round((min + (top - min) * 0.2) / 5) * 5;
  return makeContract(p, season, aav, years, { elc: true, ex: "R" });
}

// ---------------------------------------------------------------- how a player decides

export interface Verdict {
  ok: boolean;
  /** 0–100: how he feels about the offer. */
  score: number;
  /** The reason he gives, in his words. */
  why: string;
}

/** Is the team going anywhere? 1 = contender, 0 = middle, -1 = out of it (standings + roster). */
export function direction(save: HSave, t: number): number {
  const rows = standings(save);
  const order = leagueOrder(rows).map((r) => r.t);
  const rank = order.indexOf(t);
  const gp = rows[t]?.gp ?? 0;
  const last = save.history[save.history.length - 1];
  const prev = last ? (last.finish[t] ?? 0) : 0;
  if (gp < 15) return prev >= 2 ? 1 : prev === 0 && last ? -1 : 0;
  return rank < 10 ? 1 : rank >= 22 ? -1 : 0;
}

/** What line or pair he would play on for a team, from its current roster (1 = top). */
export function slotOn(save: HSave, t: number, p: HPlayer): number {
  const same = save.players.filter((q) => q.t === t && q.st === "nhl" && q.id !== p.id && (p.p === "G" ? q.p === "G" : p.p === "D" ? q.p === "D" : isF(q.p)));
  const better = same.filter((q) => q.ovr > p.ovr).length;
  if (p.p === "G") return better + 1;
  return Math.floor(better / (p.p === "D" ? 2 : 3)) + 1;
}

/** Judge an offer from a team. */
export function judgeOffer(save: HSave, p: HPlayer, t: number, aav: number, years: number, season: number, own: boolean, restricted = false): Verdict {
  const ask = askOf(save, p, season, own, restricted);
  const pay = aav / ask.aav;
  let score = 50 + (pay - 1) * 160;
  const reasons: [number, string][] = [[(pay - 1) * 160, pay >= 1 ? "The money is right." : `He wants about ${fmt(ask.aav)} a year.`]];
  if (years < ask.minYears) {
    score -= 14 * (ask.minYears - years);
    reasons.push([-14 * (ask.minYears - years), `He wants at least ${ask.minYears} year${ask.minYears === 1 ? "" : "s"}.`]);
  } else if (years > ask.maxYears) {
    score -= 10 * (years - ask.maxYears);
    reasons.push([-10 * (years - ask.maxYears), `He won't sign for more than ${ask.maxYears} years.`]);
  } else if (years === ask.years) {
    score += 3;
  }
  const dir = direction(save, t);
  const wantsWinner = p.age >= 29 ? 9 : p.age >= 26 ? 6 : 4;
  if (dir !== 0) {
    score += dir * wantsWinner;
    reasons.push([dir * wantsWinner, dir > 0 ? "He likes that this team can win." : "He isn't sure this team is going anywhere."]);
  }
  const slot = slotOn(save, t, p);
  const hoped = p.ovr >= 86 ? 1 : p.ovr >= 80 ? 2 : p.ovr >= 75 ? 3 : 4;
  if (p.p !== "G" && slot > hoped) {
    score -= 6 * (slot - hoped);
    reasons.push([-6 * (slot - hoped), `He'd be on the ${["", "first", "second", "third", "fourth"][Math.min(4, slot)]} ${p.p === "D" ? "pair" : "line"} here and wants a bigger role.`]);
  } else if (p.p !== "G" && slot < hoped) {
    score += 4;
    reasons.push([4, "He'd get a bigger role here."]);
  }
  if (own) {
    const mood = p.mo ?? 60;
    score += (mood - 60) / 4;
    if (mood < 45) reasons.push([(mood - 60) / 4, "He hasn't been happy here."]);
    else if (mood > 72) reasons.push([(mood - 60) / 4, "He likes it here."]);
  }
  if (restricted) score += 8;
  const ok = score >= 50;
  const sorted = reasons.sort((a, b) => (ok ? b[0] - a[0] : a[0] - b[0]));
  return { ok, score: Math.round(clamp(score, 0, 100)), why: (sorted[0] as [number, string])[1] };
}
const fmt = (k: number) => (k >= 1000 ? `$${(k / 1000).toFixed(2).replace(/\.?0+$/, "")}M` : `$${Math.round(k)}K`);

// ---------------------------------------------------------------- signing

export type SignResult = { ok: true; note: string } | { ok: false; why: string };

/** Sign a free agent (or re-sign your own player whose deal is up) if he agrees and the books allow it. */
export function signPlayer(save: HSave, id: string, t: number, aav: number, years: number, opts: { force?: boolean; restricted?: boolean } = {}): SignResult {
  const p = save.players.find((q) => q.id === id);
  if (!p) return { ok: false, why: "Player not found." };
  const season = save.phase === "offseason" ? save.season : p.k && lastSeason(p.k) >= save.season ? lastSeason(p.k) + 1 : save.season;
  const own = p.t === t;
  if (aav < minSalary(season)) return { ok: false, why: `The league minimum is ${fmt(minSalary(season))}.` };
  if (aav > maxSalary(season)) return { ok: false, why: `No player can be paid more than ${fmt(maxSalary(season))} a year (20% of the cap).` };
  const maxYears = own ? MAX_YEARS_OWN : MAX_YEARS_OTHER;
  if (years > maxYears) return { ok: false, why: own ? `The longest deal for your own player is ${MAX_YEARS_OWN} years.` : `The longest deal for another team's player is ${MAX_YEARS_OTHER} years.` };
  if (!own && dailyBooks(save, t).contracts >= CONTRACT_MAX) return { ok: false, why: "That would be your 51st contract. The limit is 50." };
  // A forced signing (a computer team that has done its own sums, an arbitration award, a matched offer sheet) is
  // booked even when it puts the team over; the team then has to get legal before opening night.
  if (season === save.season && !opts.force) {
    const block = capBlock(save, t, aav, own ? capHit(p, save.season) : 0);
    if (block && p.st !== "ahl" && p.st !== "out") return { ok: false, why: block };
  }
  if (!opts.force) {
    const v = judgeOffer(save, p, t, aav, years, season, own, opts.restricted);
    if (!v.ok) return { ok: false, why: v.why };
  }
  const deal = makeContract(p, season, aav, years, { clause: true });
  if (p.k && lastSeason(p.k) >= save.season && season > save.season) {
    // An extension: the new years are added behind the ones he has left.
    const keep = yearsLeft(p, save.season);
    const ix = save.season - p.k.s;
    p.k = { ...p.k, s: save.season, cap: [...p.k.cap.slice(ix, ix + keep), ...deal.cap], sal: [...p.k.sal.slice(ix, ix + keep), ...deal.sal], ex: deal.ex, ...(deal.cl || p.k.cl ? { cl: [...(p.k.cl ?? p.k.cap.map(() => "" as Clause)).slice(ix, ix + keep), ...(deal.cl ?? deal.cap.map(() => "" as Clause))] } : {}) };
    delete p.k.slide;
  } else p.k = deal;
  if (!own) {
    p.t = t;
    p.st = save.phase === "offseason" ? "nhl" : p.ovr >= 70 ? "nhl" : "ahl";
    p.at = save.day;
    delete p.rt;
  }
  if (p.st === "fa") p.st = "nhl";
  delete p.xp;
  delete p.qo;
  return { ok: true, note: `${p.n} signs for ${years} year${years === 1 ? "" : "s"} at ${fmt(aav)} a year.` };
}

// ---------------------------------------------------------------- qualifying offers, arbitration, offer sheets

/** The qualifying offer that keeps a restricted free agent's rights. */
export function qualifyingFor(p: HPlayer, season: number): number {
  const last = p.k ? (p.k.sal[p.k.sal.length - 1] as number) : (p.xp?.[0] ?? minSalary(season));
  return qualifyingOffer(last, season);
}

/** What an arbitrator would award: between the qualifying offer and his open-market worth, by how proven he is. */
export function arbAward(save: HSave, p: HPlayer, season: number): { aav: number; years: 1 | 2; walk: boolean } {
  const market = worth(p.ovr, p.p, season, heatOf(save));
  const qo = qualifyingFor(p, season);
  const proven = clamp(p.gpn / 250, 0.4, 1);
  const aav = Math.round(Math.max(qo, market * (0.72 + 0.2 * proven)) / 25) * 25;
  const years: 1 | 2 = isUfaAfter(p, season) ? 1 : 2;
  return { aav, years, walk: aav > arbWalkAway(season) };
}

/** Draft picks an offer sheet costs the signing team (its own picks only). Returns null when it doesn't have them. */
export function sheetPicks(save: HSave, t: number, aav: number, season: number): { picks: { y: number; r: number }[]; text: string } | null {
  const cost = offerSheetCost(aav, season);
  const picks = cost.picks.map(([r, ahead]) => ({ y: season + ahead, r }));
  for (const pk of picks) if (!save.picks.some((x) => x.y === pk.y && x.r === pk.r && x.o === t && x.t === t)) return null;
  return { picks, text: cost.text };
}

// ---------------------------------------------------------------- buyouts

export interface Buyout {
  /** Cap charge by season from this one. */
  amt: number[];
  /** Cap saved this season. */
  saved: number;
  total: number;
}
/** What buying out a contract costs: two-thirds of the pay left (one-third under 26), over twice the years left. */
export function buyoutOf(save: HSave, p: HPlayer): Buyout | null {
  if (!p.k) return null;
  const season = save.season;
  const left = yearsLeft(p, season);
  if (left <= 0) return null;
  let owed = 0;
  for (let i = 0; i < left; i++) owed += salaryOf(p, season + i);
  const cost = owed * buyoutShare(ageOnJune30(p, season - 1));
  const yearly = cost / (left * 2);
  const amt: number[] = [];
  for (let i = 0; i < left * 2; i++) amt.push(Math.round(i < left ? capHit(p, season + i) - salaryOf(p, season + i) + yearly : yearly));
  return { amt, saved: capHit(p, season) - (amt[0] as number), total: Math.round(cost) };
}

export function doBuyout(save: HSave, id: string): SignResult {
  const p = save.players.find((q) => q.id === id);
  const b = p ? buyoutOf(save, p) : null;
  if (!p || !b) return { ok: false, why: "He has no contract to buy out." };
  if (save.phase !== "offseason") return { ok: false, why: "Buyouts are only allowed in the offseason." };
  if (p.inj) return { ok: false, why: "An injured player can't be bought out." };
  save.dead.push({ t: p.t, n: `${p.n} (buyout)`, s: save.season, amt: b.amt });
  delete p.k;
  p.t = -1;
  p.st = "fa";
  return { ok: true, note: `${p.n} is bought out. He counts ${fmt(b.amt[0] as number)} this season and is a free agent.` };
}

// ---------------------------------------------------------------- computer teams signing free agents

/** The best free agents still out there, best first. */
export const freeAgents = (save: HSave) => save.players.filter((p) => p.st === "fa" && p.t === -1).sort((a, b) => b.ovr - a.ovr);

/**
 * One round of the open market for the computer teams: each team with a need and the room
 * makes its best offer; a player takes the offer he likes most. Your own offers are judged the same way
 * (signPlayer), so nobody gets a look you don't.
 */
export function faRound(save: HSave, season: number, round: number, all = false): { id: string; t: number; aav: number; years: number }[] {
  const out: { id: string; t: number; aav: number; years: number }[] = [];
  const pool = freeAgents(save).slice(0, 120);
  const books = save.teams.map((_, t) => ({ sheet: capSheet(save, t), n: dailyBooks(save, t).contracts }));
  const dirs = save.teams.map((_, t) => direction(save, t));
  for (const p of pool) {
    // The best players go first; lesser ones wait a round or two.
    const wait = p.ovr >= 84 ? 0 : p.ovr >= 78 ? 1 : p.ovr >= 72 ? 2 : 3;
    if (round < wait) continue;
    const ask = askOf(save, p, season, false);
    let best = -1;
    let bestScore = 0;
    let bestAav = 0;
    let bestRoom = 0;
    let bidders = 0;
    for (let t = 0; t < save.teams.length; t++) {
      if (t === save.team && !all) continue;
      const b = books[t] as (typeof books)[number];
      if (b.n >= CONTRACT_MAX - 1) continue;
      const slot = slotOn(save, t, p);
      const need = p.p === "G" ? slot <= 2 : p.p === "D" ? slot <= 3 : slot <= 4;
      if (!need) continue;
      const dir = dirs[t] as number;
      // Teams pay more for a player who would play high in their lineup, less as the market drags on.
      // A team under the cap floor has money it has to spend.
      // So does any team with a lot of room: unused cap space wins nothing.
      const roomShare = (b.sheet.cap - b.sheet.total) / b.sheet.cap;
      const low = (b.sheet.total < b.sheet.floor ? 1.08 : 1) * (1 + Math.max(0, Math.min(0.2, roomShare - 0.06)) * 0.7);
      const eager = (slot === 1 ? 1.06 : slot === 2 ? 1.0 : 0.93) * low * (dir > 0 && p.age >= 29 ? 1.03 : 1) * (1 - round * 0.035) * (0.97 + (hashId(`${save.seed}:${p.id}:${t}:fa`) % 70) / 1000);
      const aav = Math.max(minSalary(season), Math.round((ask.aav * eager) / 25) * 25);
      const room = b.sheet.cap + b.sheet.relief - b.sheet.total;
      if (aav > room) continue;
      const v = judgeOffer(save, p, t, aav, ask.years, season, false);
      if (!v.ok) continue;
      bidders++;
      if (v.score > bestScore) {
        bestScore = v.score;
        best = t;
        bestAav = aav;
        bestRoom = room;
      }
    }
    if (best >= 0) {
      // Several teams after the same player bid the price up.
      bestAav = Math.min(bestRoom, maxSalary(season), Math.round((bestAav * (1 + 0.035 * Math.min(6, bidders - 1))) / 25) * 25);
      const r = signPlayer(save, p.id, best, bestAav, ask.years, { force: true });
      if (r.ok) {
        out.push({ id: p.id, t: best, aav: bestAav, years: ask.years });
        const b = books[best] as (typeof books)[number];
        b.sheet = capSheet(save, best);
        b.n++;
      }
    }
  }
  return out;
}

export { clauseOf };
