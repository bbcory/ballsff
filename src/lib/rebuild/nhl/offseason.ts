/**
 * Rebuild NHL — the offseason, one stage at a time. Pure, seeded.
 *
 *   review  → the season goes in the books, players retire
 *   lottery → the draft order is drawn
 *   resign  → your expiring deals: re-sign, qualify, arbitration, buyouts
 *   draft   → seven rounds
 *   market  → free agency opens (offer sheets live here)
 *   camp    → first contracts, a summer of development, set the roster
 *
 * The computer teams do each stage's work as the stage opens, by the same rules you play under.
 * assistStage() does your team's work for the stage the same way (the Assistant GM), and
 * autoOffseason() runs the whole thing for a league nobody is steering (tests, long sims).
 */
import { whole } from "../portions";
import { hashId, roleOf } from "./ratings";
import { addFuturePicks, draftOf, makeClass, setDraftOrder, simDraft } from "./draft";
import { autoLines, repairLines } from "./lines";
import { arbAward, arbEligible, askOf, buyoutOf, direction, doBuyout, entryDeal, faRound, judgeOffer, makeContract, qualifyingFor, sheetPicks, signPlayer, slotOn, worth, ageOnJune30, heatOf } from "./market";
import { note, pushNews } from "./news";
import { aiUpkeep, capHit, capSheet, clauseOf, countsAsContract, dailyBooks, lastSeason, waiverExempt } from "./office";
import { pickValue, playerValue } from "./trade";
import { leagueNorm, runCamp, wrapPlayers, type Change, type Retired } from "./progress";
import { capFor, CONTRACT_MAX, floorFor, MAX_YEARS_OTHER, minSalary, offerSheetCost, ROSTER_MAX, UFA_AGE, UFA_SEASONS, waiverExemption } from "./rules";
import { buildSchedule, datesFor } from "./schedule";
import { giveAwards, induct } from "./awards";
import { carousel } from "./coaches";
import { ownerVerdict, setGoal, takeJob } from "./owner";
import { fillLetters } from "./people";
import { activeOf, playerMap, playoffFinish, standings, zeroLeague, type HSave, type SeasonRecord } from "./season";
import { isF, money, type HPlayer, type HTeam } from "./types";

export type Stage = "review" | "lottery" | "resign" | "draft" | "market" | "camp";
export const STAGES: Stage[] = ["review", "lottery", "resign", "draft", "market", "camp"];
export const STAGE_NAME: Record<Stage, string> = { review: "Season review", lottery: "Draft lottery", resign: "Your expiring deals", draft: "The draft", market: "Free agency", camp: "Training camp" };
export const STAGE_DATE: Record<Stage, string> = { review: "Mid June", lottery: "Late June", resign: "Before July 1", draft: "Late June", market: "July 1", camp: "September" };
/** Days the open market runs before camp (the computer teams sign players each day). */
export const MARKET_DAYS = 8;

export interface OffState {
  stage: Stage;
  /** The season that just ended. */
  ended: number;
  /** Day of free agency (0 = the market has just opened). */
  day: number;
  retired: Retired[];
  /** Your players' rating changes over the summer (set at camp). */
  changes?: Change[];
  /** An offer sheet another team has signed with one of your restricted free agents: match it or take the picks. */
  sheet?: { id: string; t: number; aav: number; years: number; text: string };
  /** Arbitration awards waiting for your answer, by player. */
  arb?: Record<string, { aav: number; years: number; walk: boolean }>;
  /** What the computer teams did this stage, for the offseason log. */
  log: string[];
}

const TeamName = (save: HSave, t: number) => `The ${(save.teams[t] as HTeam).nick}`;
const teamName = (save: HSave, t: number) => `the ${(save.teams[t] as HTeam).nick}`;
const committed = (save: HSave, t: number) => {
  const b = dailyBooks(save, t);
  return b.roster + b.buried + b.dead;
};
const contractsOf = (save: HSave, t: number) => save.players.filter((p) => p.t === t && countsAsContract(p)).length;

// ---------------------------------------------------------------- the season ends

/** The Cup has been won: book the season and open the offseason. */
export function beginOffseason(save: HSave): OffState {
  const ended = save.season;
  const rows = standings(save);
  const finish = playoffFinish(save);
  const rec: SeasonRecord = { season: ended, champ: save.po?.champ ?? -1, rows: rows.map((r) => [r.pts, r.w, r.l, r.otl]), finish, team: save.team };
  const won = giveAwards(save);
  rec.awards = Object.fromEntries(Object.entries(won).flatMap(([k, w]) => (Array.isArray(w) || !w ? [] : [[k, w.n]])));
  save.history.push(rec);
  ownerVerdict(save);
  save.norm ??= leagueNorm(save.players);
  const retired = wrapPlayers(save, ended);
  for (const r of retired.slice(0, 6)) pushNews(save, note(save, "league", `${r.n} retires at ${r.age} after ${r.gp} games${r.pts > 200 ? ` and ${r.pts} points` : ""}.`, r.t >= 0 ? r.t : undefined));
  save.phase = "offseason";
  induct(save, retired);
  if (save.people) fillLetters(save);
  save.season = ended + 1;
  delete save.live;
  save.cap = capFor(save.season);
  save.day = 0;
  save.paid = save.teams.map(() => 0);
  save.waivers = [];
  save.claims = [];
  for (const p of save.players) {
    if (p.st === "dp" || !p.k) continue;
    const gp = save.stats[p.id]?.gp ?? 0;
    // An entry-level deal slides a year when a teenager plays fewer than 10 NHL games.
    if (p.k.slide && gp < 10 && p.age <= 19) p.k = { ...p.k, s: p.k.s + 1 };
    else if (p.k.slide) delete p.k.slide;
    if (lastSeason(p.k) < save.season) {
      const ufa = p.k.real ? p.k.ex === "U" : ageOnJune30(p, ended) >= UFA_AGE || p.exp >= UFA_SEASONS;
      p.xp = [p.k.sal[p.k.sal.length - 1] as number, ufa ? "U" : "R"];
      delete p.k;
    }
    if (p.inj && p.inj.d < 900) delete p.inj;
    if (p.st === "ir" || p.st === "ltir") p.st = "nhl";
  }
  const off: OffState = { stage: "review", ended, day: 0, retired, log: [] };
  save.off = off;
  return off;
}

// ---------------------------------------------------------------- who is up

export interface Pending {
  p: HPlayer;
  ufa: boolean;
  /** Qualifying offer that keeps his rights (restricted players only), and whether you've made it. */
  qo: number;
  qualified: boolean;
  /** What he's asking you for. */
  aav: number;
  years: number;
  arb: boolean;
}
/** A team's players whose deals just ran out. */
export function pendingOf(save: HSave, t: number): Pending[] {
  const season = save.season;
  return save.players
    .filter((p) => p.t === t && !!p.xp && !p.k)
    .sort((a, b) => b.ovr - a.ovr)
    .map((p) => {
      const ufa = (p.xp as [number, "U" | "R"])[1] === "U";
      const ask = askOf(save, p, season, true, !ufa);
      return { p, ufa, qo: ufa ? 0 : qualifyingFor(p, season), qualified: p.qo != null, aav: ask.aav, years: ask.years, arb: !ufa && arbEligible(p) };
    });
}

/** Make the qualifying offer: you keep his rights and can match any offer sheet. */
export function qualify(save: HSave, id: string): boolean {
  const p = playerMap(save).get(id);
  if (!p || !p.xp || p.xp[1] !== "R") return false;
  p.qo = qualifyingFor(p, save.season);
  return true;
}

function release(save: HSave, p: HPlayer) {
  p.t = -1;
  p.st = "fa";
  delete p.xp;
  delete p.qo;
  delete p.k;
  delete p.rt;
}

// ---------------------------------------------------------------- computer teams: their own players

const roll = (save: HSave, key: string) => (hashId(`${save.seed}:${key}`) % 1000) / 1000;

/** A team decides on its expiring players and tidies its books. Returns lines for the log. */
export function aiResign(save: HSave, t: number): string[] {
  const out: string[] = [];
  const season = save.season;
  const cap = save.cap;
  const dir = direction(save, t);
  for (const { p, ufa } of pendingOf(save, t)) {
    const depth = p.st === "ahl" || p.st === "out" || p.ovr < 70;
    const ask = askOf(save, p, season, true, !ufa);
    const room = cap - committed(save, t);
    const u = roll(save, `rs:${season}:${p.id}`);
    if (depth) {
      // Organizational depth: young ones stay on cheap deals, older ones move on.
      const keep = contractsOf(save, t) < 44 && (p.age <= 24 ? p.pot >= 68 || u < 0.6 : p.age <= 28 ? u < 0.45 : p.ovr >= 68 ? u < 0.4 : u < 0.15);
      if (keep && room > 3000) {
        const aav = Math.max(minSalary(season), Math.min(ask.aav, minSalary(season) + 150));
        p.k = makeContract(p, season, aav, p.age <= 24 ? 2 : 1);
        delete p.xp;
        delete p.qo;
      } else release(save, p);
      continue;
    }
    const slot = slotOn(save, t, p);
    const fits = p.p === "G" ? slot <= 2 : p.p === "D" ? slot <= 3 : slot <= 4;
    // Leave room to fill out the rest of the roster.
    const need = Math.max(0, 20 - save.players.filter((q) => q.t === t && q.st === "nhl" && q.k).length) * 1100;
    const afford = ask.aav <= room - need;
    if (ufa) {
      let want = 0.55 + (p.ovr >= 84 ? 0.3 : p.ovr >= 78 ? 0.1 : 0) - (p.age >= 35 ? 0.25 : p.age >= 32 ? 0.08 : 0);
      if (!fits) want -= 0.3;
      // Contenders keep their group together; teams going nowhere let veterans walk.
      if (dir > 0) want += 0.1;
      if (dir < 0 && p.age >= 30) want -= 0.2;
      if (afford && u < want) {
        const r = signPlayer(save, p.id, t, ask.aav, Math.min(ask.years, p.age >= 33 ? 1 : ask.years), { force: true });
        if (r.ok && p.ovr >= 80) out.push(`${TeamName(save, t)} keep ${p.n}: ${ask.years} year${ask.years === 1 ? "" : "s"} at ${money(ask.aav)}.`);
      }
      // Otherwise he reaches the market on July 1 (still pending until then).
      continue;
    }
    // Restricted: qualify anyone worth a roster spot, then sign most of them now.
    if (p.ovr >= 68 || (p.age <= 24 && p.pot >= 76)) {
      p.qo = qualifyingFor(p, season);
      const stall = p.ovr >= 76 && u < 0.25;
      if (!stall && afford) {
        const r = signPlayer(save, p.id, t, Math.max(ask.aav, Math.min(p.qo, ask.aav * 1.2)), ask.years, { force: true, restricted: true });
        if (r.ok && p.ovr >= 82) out.push(`${TeamName(save, t)} sign ${p.n} for ${ask.years} year${ask.years === 1 ? "" : "s"} at ${money(capHit(p, season))}.`);
      }
    } else release(save, p);
  }
  // One buyout when the books are tight and a deal has gone bad.
  if (cap - committed(save, t) < 4000) {
    const bad = save.players
      .filter((p) => p.t === t && p.k && !p.inj && p.st === "nhl" && lastSeason(p.k) - season <= 3 && capHit(p, season) >= 2500)
      .map((p) => ({ p, over: capHit(p, season) - worth(p.ovr, p.p, season, heatOf(save)), b: buyoutOf(save, p) }))
      .filter((x) => x.b && x.over > 2200 && x.b.saved > 1500)
      .sort((a, b) => b.over - a.over)[0];
    if (bad) {
      const r = doBuyout(save, bad.p.id);
      if (r.ok) out.push(`${TeamName(save, t)} buy out ${bad.p.n}.`);
    }
  }
  return out;
}

// ---------------------------------------------------------------- first contracts and rights

/** Set how long a newly signed player is exempt from waivers. */
function stampWaivers(p: HPlayer, season: number) {
  const [years, games] = waiverExemption(Math.max(18, p.age), p.p === "G");
  p.wy = season + years - 1;
  p.wg = games;
}

/** Sign a drafted player to his entry-level deal. */
export function signEntry(save: HSave, id: string): { ok: true; note: string } | { ok: false; why: string } {
  const p = playerMap(save).get(id);
  if (!p || p.k || p.t < 0 || p.st !== "out") return { ok: false, why: "He isn't an unsigned prospect of yours." };
  if (contractsOf(save, p.t) >= CONTRACT_MAX) return { ok: false, why: "You're at 50 contracts. Move one out first." };
  const season = save.season;
  const deal = entryDeal(p, season) ?? makeContract(p, season, minSalary(season), 1);
  p.k = deal;
  stampWaivers(p, season);
  delete p.rt;
  // Pros report to camp; teenagers stay with their club and the deal can slide.
  if (p.age >= 20 || (p.lg && !["OHL", "WHL", "QMJHL", "USHL", "NTDP", "NCAA"].includes(p.lg))) {
    p.st = "ahl";
    if (p.k.slide && p.age >= 20) delete p.k.slide;
  }
  return { ok: true, note: `${p.n} signs his entry-level deal: ${deal.cap.length} year${deal.cap.length === 1 ? "" : "s"} at ${money(deal.cap[0] as number)}.` };
}

/** A team signs the prospects who are ready and lets expired rights go. */
export function aiEntry(save: HSave, t: number): string[] {
  const out: string[] = [];
  const season = save.season;
  const mine = save.players.filter((p) => p.t === t && p.st === "out" && !p.k && !p.xp).sort((a, b) => b.pot - a.pot);
  for (const p of mine) {
    const lastChance = p.rt != null && p.rt <= season;
    const ready = p.ovr >= 66 || (p.age >= 20 && p.ovr >= 58 && p.pot >= 70) || (p.age >= 19 && (p.dr?.[1] ?? 9) === 1) || (lastChance && p.pot >= 71);
    if (ready && contractsOf(save, t) < CONTRACT_MAX - 3) {
      const r = signEntry(save, p.id);
      if (r.ok && t === save.team) out.push(r.note);
    }
  }
  return out;
}

/** Rights that have run out: the player is free (or done, if he never got close). */
function expireRights(save: HSave, ended: number): string[] {
  const out: string[] = [];
  const gone = new Set<string>();
  for (const p of save.players) {
    if (p.st !== "out" || p.k || p.xp || p.t < 0 || p.rt == null || p.rt > ended) continue;
    if (p.t === save.team) out.push(`Your rights to ${p.n} ran out.`);
    if (p.ovr >= 64) release(save, p);
    else gone.add(p.id);
  }
  if (gone.size) save.players = save.players.filter((p) => !gone.has(p.id));
  return out;
}

// ---------------------------------------------------------------- offer sheets and arbitration

/** Restricted free agents on other teams you could sign to an offer sheet. */
export const sheetTargets = (save: HSave) => save.players.filter((p) => p.t >= 0 && p.t !== save.team && p.qo != null && !p.k && !!p.xp).sort((a, b) => b.ovr - a.ovr);

export type SheetResult = { ok: false; why: string } | { ok: true; matched: boolean; note: string };

/** Sign another team's restricted free agent to an offer sheet. His team matches or takes your picks. */
export function offerSheet(save: HSave, id: string, aav: number, years: number): SheetResult {
  const p = playerMap(save).get(id);
  const me = save.team;
  const season = save.season;
  if (!p || p.t < 0 || p.t === me || p.qo == null || p.k) return { ok: false, why: "He isn't a restricted free agent with another team." };
  if (save.off?.stage !== "market") return { ok: false, why: "Offer sheets open with free agency on July 1." };
  if (years > MAX_YEARS_OTHER) return { ok: false, why: `The longest deal for another team's player is ${MAX_YEARS_OTHER} years.` };
  const cost = sheetPicks(save, me, aav, season);
  const text = offerSheetCost(aav, season).text;
  if (!cost) return { ok: false, why: `An offer at ${money(aav)} costs ${text}, and they have to be your own picks. You don't have them.` };
  if (contractsOf(save, me) >= CONTRACT_MAX) return { ok: false, why: "That would be your 51st contract. The limit is 50." };
  if (aav > capSheet(save, me).space) return { ok: false, why: "You don't have the cap room for that offer." };
  const v = judgeOffer(save, p, me, aav, years, season, false);
  if (!v.ok) return { ok: false, why: v.why };
  const from = p.t;
  const open = askOf(save, p, season, false).aav;
  const theirRoom = capSheet(save, from).space;
  const tooRich = aav > open * 1.18;
  const noRoom = aav > theirRoom;
  if (!tooRich && !noRoom) {
    signPlayer(save, p.id, from, aav, years, { force: true, restricted: true });
    const noteText = `${TeamName(save, from)} match your offer sheet and keep ${p.n} at ${money(aav)} for ${years} year${years === 1 ? "" : "s"}. They had the room and the price was one they could live with.`;
    pushNews(save, note(save, "sign", noteText, from, p.id));
    return { ok: true, matched: true, note: noteText };
  }
  p.t = me;
  p.st = "nhl";
  delete p.xp;
  delete p.qo;
  p.k = makeContract(p, season, aav, years, { clause: true });
  for (const c of cost.picks) {
    const pk = save.picks.find((x) => x.y === c.y && x.r === c.r && x.o === me && x.t === me);
    if (pk) pk.t = from;
  }
  const why = noRoom ? "Matching would have put them over the cap." : `They weren't paying ${money(aav)} for him.`;
  const noteText = `${p.n} is yours. ${TeamName(save, from)} let the offer sheet stand and take ${text}. ${why}`;
  pushNews(save, note(save, "sign", noteText, me, p.id));
  return { ok: true, matched: false, note: noteText };
}

/** Answer an offer sheet signed by one of your players: match it and keep him, or take the picks. */
export function answerSheet(save: HSave, match: boolean): string {
  const off = save.off;
  const s = off?.sheet;
  if (!off || !s) return "";
  const p = playerMap(save).get(s.id);
  delete off.sheet;
  if (!p) return "";
  if (match) {
    signPlayer(save, p.id, save.team, s.aav, s.years, { force: true, restricted: true });
    const t = `You match. ${p.n} stays at ${money(s.aav)} for ${s.years} year${s.years === 1 ? "" : "s"}.`;
    pushNews(save, note(save, "sign", t, save.team, p.id));
    return t;
  }
  const cost = sheetPicks(save, s.t, s.aav, save.season);
  p.t = s.t;
  delete p.xp;
  delete p.qo;
  p.k = makeContract(p, save.season, s.aav, s.years, { clause: true });
  for (const c of cost?.picks ?? []) {
    const pk = save.picks.find((x) => x.y === c.y && x.r === c.r && x.o === s.t && x.t === s.t);
    if (pk) pk.t = save.team;
  }
  const t = `${p.n} goes to ${teamName(save, s.t)}. You take ${s.text}.`;
  pushNews(save, note(save, "sign", t, save.team, p.id));
  return t;
}

/** Take one of your restricted free agents to arbitration. The award is binding unless it's high enough to walk away from. */
export function fileArb(save: HSave, id: string): { ok: false; why: string } | { ok: true; aav: number; years: number; walk: boolean } {
  const off = save.off;
  const p = playerMap(save).get(id);
  if (!off || !p || p.t !== save.team || p.qo == null || p.k) return { ok: false, why: "Qualify him first. Arbitration is for restricted free agents you've kept the rights to." };
  if (!arbEligible(p)) return { ok: false, why: "He hasn't played long enough to go to arbitration." };
  const a = arbAward(save, p, save.season);
  (off.arb ??= {})[id] = a;
  return { ok: true, ...a };
}
/** Accept the award (he signs it) or walk away (he becomes a free agent). Walking away is only allowed on a high award. */
export function answerArb(save: HSave, id: string, accept: boolean): string {
  const off = save.off;
  const a = off?.arb?.[id];
  const p = playerMap(save).get(id);
  if (!off || !a || !p) return "";
  if (!accept && !a.walk) return "The award is binding at this price. You can only walk away from a high award.";
  delete (off.arb as Record<string, unknown>)[id];
  if (accept) {
    signPlayer(save, id, save.team, a.aav, a.years, { force: true, restricted: true });
    return `${p.n} signs the award: ${a.years} year${a.years === 1 ? "" : "s"} at ${money(a.aav)}.`;
  }
  release(save, p);
  return `You walk away from the award. ${p.n} is a free agent.`;
}

/** Restricted players still unsigned when camp opens settle: arbitration if he qualifies for it, his qualifying offer if not. */
function settleRestricted(save: HSave): string[] {
  const out: string[] = [];
  const season = save.season;
  for (const p of save.players) {
    if (!p.xp || p.k || p.t < 0) continue;
    if (p.qo == null) {
      release(save, p);
      continue;
    }
    const t = p.t;
    if (arbEligible(p)) {
      const a = arbAward(save, p, season);
      signPlayer(save, p.id, t, a.aav, a.years, { force: true, restricted: true });
      if (t === save.team) out.push(`${p.n} went to arbitration and was awarded ${a.years} year${a.years === 1 ? "" : "s"} at ${money(a.aav)}.`);
    } else {
      const qo = p.qo;
      signPlayer(save, p.id, t, qo, 1, { force: true, restricted: true });
      if (t === save.team) out.push(`${p.n} signed his qualifying offer: 1 year at ${money(qo)}.`);
    }
  }
  return out;
}

// ---------------------------------------------------------------- getting every team legal for opening night

/**
 * Move money until a team fits under the cap: a bad deal goes to a team with room, and if nobody will
 * take it (or the deadline has passed), to the AHL. Works in the offseason and during the season.
 */
export function fixCap(save: HSave, t: number): string[] {
  const out: string[] = [];
  const season = save.season;
  const inSeason = save.phase !== "offseason";
  const over = () => (inSeason ? capSheet(save, t).space < 0 : committed(save, t) > save.cap);
  const canTrade = !inSeason || (save.phase === "season" && save.day <= save.deadline);
  let guard = 0;
  while (over() && guard++ < 8) {
    const pool = save.players
      .filter((p) => p.t === t && p.st === "nhl" && !p.inj && p.k && clauseOf(p, season) !== "NMC" && capHit(p, season) >= 1500)
      // The deal that costs the least talent for each dollar it clears goes first.
      .map((p) => ({ p, lost: playerValue(save, p) / Math.max(300, capHit(p, season) - 900) }))
      .sort((a, b) => a.lost - b.lost);
    const pick = pool[0];
    if (!pick) break;
    const p = pick.p;
    const hit = capHit(p, season);
    const takers = canTrade
      ? save.teams
          .map((_, x) => x)
          .filter((x) => x !== t && x !== save.team && contractsOf(save, x) < CONTRACT_MAX && (inSeason ? capSheet(save, x).canAdd > hit + 1000 : save.cap - committed(save, x) > hit + 2000))
          .sort((a, b) => committed(save, a) - committed(save, b))
      : [];
    const to = takers[0];
    // A no-trade clause gives him a say; told the choice is a new team or the AHL, he goes.
    const say = clauseOf(p, season) === "" ? "" : ` He agreed to waive his no-trade clause.`;
    if (to != null && (say === "" || !inSeason)) {
      // A useful player still brings a pick back, at a discount: everyone knows they have to sell.
      const value = playerValue(save, p) * 0.55;
      const pk = save.picks.filter((x) => x.t === to && x.r <= 4 && x.y > (inSeason ? season - 1 : season) && pickValue(save, x) <= value).sort((a, b) => pickValue(save, b) - pickValue(save, a))[0];
      if (pk) pk.t = t;
      p.t = to;
      p.at = save.day;
      if (!inSeason) trimTo23(save, to);
      const line = `${TeamName(save, t)} send ${p.n} to ${teamName(save, to)} to get under the cap. ${TeamName(save, to)} had the room and get a ${p.p === "G" ? "goalie" : p.p === "D" ? "defenseman" : "forward"} for ${pk ? `a ${pk.y} ${["1st", "2nd", "3rd"][pk.r - 1] ?? `${pk.r}th`}-round pick` : "nothing"}.${say}`;
      out.push(line);
      if (p.ovr >= 78) pushNews(save, note(save, "trade", line, to, p.id));
    } else {
      p.st = "ahl";
      if (inSeason && !waiverExempt(save, p)) save.waivers.push({ id: p.id, from: t, day: save.day });
      out.push(`${TeamName(save, t)} send ${p.n} to the AHL to get under the cap.`);
    }
  }
  return out;
}

/** A team under the floor adds the best free agents on one-year deals, on the NHL roster, until it's over. */
function fixFloor(save: HSave, t: number): string[] {
  const out: string[] = [];
  const season = save.season;
  const floor = floorFor(season);
  let guard = 0;
  while (committed(save, t) < floor && guard++ < 8) {
    const short = floor - committed(save, t);
    const fa = save.players.filter((p) => p.st === "fa" && p.t === -1).sort((a, b) => b.ovr - a.ovr)[0];
    if (!fa) break;
    // He takes the roster spot of the weakest player at his position, who goes down.
    const same = save.players.filter((p) => p.t === t && p.st === "nhl" && p.k && (fa.p === "G" ? p.p === "G" : fa.p === "D" ? p.p === "D" : isF(p.p)) && clauseOf(p, season) !== "NMC").sort((a, b) => a.ovr - b.ovr)[0];
    if (contractsOf(save, t) >= CONTRACT_MAX) {
      const spare = save.players.filter((p) => p.t === t && p.st === "ahl" && p.k && lastSeason(p.k) <= season).sort((a, b) => a.ovr - b.ovr)[0];
      if (!spare) break;
      release(save, spare);
    }
    const aav = Math.min(Math.round(capFor(season) * 0.12), Math.round(Math.max(askOf(save, fa, season, false).aav * 1.15, Math.min(short, 7000)) / 25) * 25);
    const r = signPlayer(save, fa.id, t, aav, 1, { force: true });
    if (!r.ok) break;
    fa.st = "nhl";
    if (same && same.ovr < fa.ovr) {
      same.st = "ahl";
      if (!waiverExempt(save, same) && same.ovr >= 72) save.waivers.push({ id: same.id, from: t, day: 0 });
    }
    out.push(`${TeamName(save, t)} sign ${fa.n} for 1 year at ${money(aav)} to reach the cap floor.`);
  }
  return out;
}

/** Players nobody signed: the old ones retire, the rest stay available. The pool is kept to a sensible size. */
function prunePool(save: HSave) {
  const fa = save.players.filter((p) => p.st === "fa" && p.t === -1).sort((a, b) => b.ovr - a.ovr);
  const gone = new Set<string>();
  fa.forEach((p, i) => {
    if (i >= 150 || p.ovr < 58 || (p.age >= 34 && p.ovr < 70) || (p.age >= 37 && p.ovr < 76)) gone.add(p.id);
  });
  if (gone.size) save.players = save.players.filter((p) => !gone.has(p.id));
}

/** Set a team's opening roster: the best healthy players up, the rest down. In camp nobody has to clear waivers twice. */
function setRoster(save: HSave, t: number) {
  const mine = save.players.filter((p) => p.t === t && (p.st === "nhl" || p.st === "ahl") && p.k);
  // Coaches trust a veteran over a kid when it's close.
  const rank = (p: HPlayer) => p.ovr + (p.age >= 29 ? 0.6 : 0);
  const pick = (f: (p: HPlayer) => boolean, n: number) => mine.filter(f).sort((a, b) => rank(b) - rank(a)).slice(0, n);
  const up = new Set([...pick((p) => p.p === "G", 2), ...pick((p) => p.p === "D", 7), ...pick((p) => isF(p.p), 13)].map((p) => p.id));
  // A veteran who needs waivers stays up over a kid who doesn't when it's close.
  for (const p of mine) {
    if (up.has(p.id)) p.st = "nhl";
    else if (p.st === "nhl") {
      if (clauseOf(p, save.season) === "NMC") continue;
      p.st = "ahl";
      if (!waiverExempt(save, p) && p.ovr >= 72) save.waivers.push({ id: p.id, from: t, day: 0 });
    }
  }
  aiUpkeep(save, t);
}

/** No more than 23 on opening night: the lowest-rated spare goes down (a no-move clause keeps a player up). */
function trimTo23(save: HSave, t: number) {
  let guard = 0;
  while (guard++ < 8) {
    const nhl = save.players.filter((p) => p.t === t && p.st === "nhl");
    if (nhl.length <= ROSTER_MAX) return;
    const count = (f: (p: HPlayer) => boolean) => nhl.filter(f).length;
    const spare = nhl
      .filter((p) => clauseOf(p, save.season) !== "NMC" && (p.p === "G" ? count((q) => q.p === "G") > 2 : p.p === "D" ? count((q) => q.p === "D") > 6 : count((q) => isF(q.p)) > 12))
      .sort((a, b) => Number(waiverExempt(save, b)) - Number(waiverExempt(save, a)) || a.ovr - b.ovr)[0];
    if (!spare) return;
    spare.st = "ahl";
    if (!waiverExempt(save, spare) && spare.ovr >= 72) save.waivers.push({ id: spare.id, from: t, day: 0 });
  }
}

/**
 * No team goes into a season without a real number one goalie. A team that is short signs the best one
 * on the market, or trades a mid-round pick to a team that has one to spare.
 */
function fixGoalie(save: HSave, t: number): string[] {
  const out: string[] = [];
  const season = save.season;
  const mine = save.players.filter((p) => p.t === t && p.p === "G" && p.k && (p.st === "nhl" || p.st === "ahl")).sort((a, b) => b.ovr - a.ovr);
  const best = mine[0]?.ovr ?? 0;
  if (best >= 79) return out;
  const fa = save.players.filter((p) => p.st === "fa" && p.t === -1 && p.p === "G").sort((a, b) => b.ovr - a.ovr)[0];
  if (fa && fa.ovr >= Math.max(best + 2, 76) && contractsOf(save, t) < CONTRACT_MAX) {
    const ask = askOf(save, fa, season, false);
    if (signPlayer(save, fa.id, t, ask.aav, Math.min(2, ask.years), { force: true }).ok) {
      fa.st = "nhl";
      out.push(`${TeamName(save, t)} sign goalie ${fa.n}: ${money(ask.aav)} a year.`);
      return out;
    }
  }
  // A team with three NHL-level goalies can spare its second or third.
  let deal: { g: HPlayer; from: number; next: HPlayer } | undefined;
  for (const from of save.teams.map((_, x) => x)) {
    if (from === t || from === save.team) continue;
    const theirs = save.players.filter((p) => p.t === from && p.p === "G" && p.k && (p.st === "nhl" || p.st === "ahl")).sort((a, b) => b.ovr - a.ovr);
    const spare = theirs[2] && theirs[2].ovr >= 76 ? theirs[1] : undefined;
    if (!spare || spare.ovr < best + 3 || clauseOf(spare, season) !== "") continue;
    if (capHit(spare, season) > save.cap - committed(save, t)) continue;
    if (!deal || spare.ovr > deal.g.ovr) deal = { g: spare, from, next: theirs[2] as HPlayer };
  }
  if (deal && contractsOf(save, t) < CONTRACT_MAX) {
    const round = deal.g.ovr >= 84 ? 2 : deal.g.ovr >= 80 ? 3 : 4;
    const pk = save.picks.filter((x) => x.t === t && x.r >= round).sort((a, b) => a.y - b.y || a.r - b.r)[0];
    if (pk) {
      pk.t = deal.from;
      // The team giving him up moves its next goalie into the spot.
      if (deal.g.st === "nhl") deal.next.st = "nhl";
      deal.g.t = t;
      deal.g.st = "nhl";
      deal.g.at = 0;
      const line = `${TeamName(save, t)} get goalie ${deal.g.n} from ${teamName(save, deal.from)} for a ${pk.y} ${["1st", "2nd", "3rd"][pk.r - 1] ?? `${pk.r}th`}-round pick. ${TeamName(save, t)} had no number one; ${teamName(save, deal.from)} had three who can play.`;
      out.push(line);
      pushNews(save, note(save, "trade", line, t, deal.g.id));
    }
  }
  return out;
}

/** Cap, floor and roster size, repeated until all three hold (fixing one can break another). */
function legalize(save: HSave, t: number): string[] {
  const out: string[] = [...fixGoalie(save, t)];
  for (let pass = 0; pass < 4; pass++) {
    out.push(...fixCap(save, t));
    aiUpkeep(save, t);
    out.push(...fixFloor(save, t));
    trimTo23(save, t);
    // Over 50 contracts (prospects turning pro can tip it): the weakest AHL players on expiring deals are let go.
    let guard = 0;
    while (contractsOf(save, t) > CONTRACT_MAX && guard++ < 6) {
      const ahl = save.players.filter((p) => p.t === t && p.st === "ahl" && p.k && !save.waivers.some((w) => w.id === p.id));
      const spare = ahl.sort((a, b) => lastSeason(a.k as NonNullable<HPlayer["k"]>) - lastSeason(b.k as NonNullable<HPlayer["k"]>) || a.ovr - b.ovr)[0];
      if (!spare) break;
      release(save, spare);
    }
    const n = save.players.filter((p) => p.t === t && p.st === "nhl").length;
    if (committed(save, t) <= save.cap && n <= ROSTER_MAX && n >= 20 && contractsOf(save, t) <= CONTRACT_MAX) break;
  }
  return out;
}

// ---------------------------------------------------------------- moving through the stages

/** What stops you leaving the current stage (empty = you can move on). */
export function stageBlocks(save: HSave): string[] {
  const off = save.off;
  if (!off) return [];
  const out: string[] = [];
  if (save.owner?.fired) out.push("Take a new job first.");
  if (off.sheet) out.push("Answer the offer sheet first.");
  if (off.arb && Object.keys(off.arb).length) out.push("Answer the arbitration award first.");
  if (off.stage === "draft" && !draftOf(save)?.done) out.push("The draft isn't finished.");
  if (off.stage === "camp") {
    const s = capSheet(save, save.team);
    const nhl = activeOf(save, save.team);
    if (nhl.length > ROSTER_MAX) out.push(`You have ${nhl.length} on the NHL roster. The limit is ${ROSTER_MAX}.`);
    if (s.total > s.cap + s.relief) out.push(`You're ${money(s.total - s.cap - s.relief)} over the cap. You have to be under it on opening night.`);
    if (s.contracts > CONTRACT_MAX) out.push(`You have ${s.contracts} contracts. The limit is ${CONTRACT_MAX}.`);
    const healthy = nhl.filter((p) => !p.inj);
    if (healthy.filter((p) => p.p === "G").length < 2) out.push("You need two healthy goalies.");
    if (healthy.filter((p) => p.p === "D").length < 6) out.push("You need six healthy defensemen.");
    if (healthy.filter((p) => isF(p.p)).length < 12) out.push("You need twelve healthy forwards.");
  }
  return out;
}

const others = (save: HSave) => save.teams.map((_, t) => t).filter((t) => t !== save.team);

/** Do your team's work for the current stage the way a computer team would (the Assistant GM). */
export function assistStage(save: HSave): string[] {
  const off = save.off;
  if (!off) return [];
  const me = save.team;
  const out: string[] = [];
  if (off.sheet) out.push(answerSheet(save, capSheet(save, me).space >= off.sheet.aav));
  for (const id of Object.keys(off.arb ?? {})) out.push(answerArb(save, id, true));
  if (off.stage === "resign") out.push(...aiResign(save, me));
  if (off.stage === "draft") simDraft(save, true);
  if (off.stage === "market") {
    for (const s of faRound(save, save.season, Math.max(off.day, 3), true).filter((x) => x.t === me)) {
      const p = playerMap(save).get(s.id);
      if (p) out.push(`${p.n} signs: ${s.years} year${s.years === 1 ? "" : "s"} at ${money(s.aav)}.`);
    }
  }
  if (off.stage === "camp") {
    out.push(...aiEntry(save, me), ...fixCap(save, me));
    setRoster(save, me);
    out.push(...legalize(save, me));
    save.lines = autoLines(activeOf(save, me), save.coaches[me]);
  }
  return out.filter(Boolean);
}

/** One day of the open market: the computer teams sign players. */
export function marketDay(save: HSave): string[] {
  const off = save.off;
  if (!off || off.stage !== "market") return [];
  const out: string[] = [];
  const season = save.season;
  for (const s of faRound(save, season, off.day)) {
    const p = playerMap(save).get(s.id);
    if (!p) continue;
    const line = `${TeamName(save, s.t)} sign ${p.n}: ${s.years} year${s.years === 1 ? "" : "s"} at ${money(s.aav)}.`;
    if (p.ovr >= 76) out.push(line);
    if (p.ovr >= 82) pushNews(save, note(save, "sign", line, s.t, p.id));
  }
  // Now and then another team signs one of your restricted players to an offer sheet.
  if (off.day === 1 && !off.sheet) {
    const mine = save.players.filter((p) => p.t === save.team && p.qo != null && !p.k && p.ovr >= 78).sort((a, b) => b.ovr - a.ovr);
    for (const p of mine) {
      if (roll(save, `sheet:${season}:${p.id}`) >= 0.2) continue;
      const aav = Math.round((askOf(save, p, season, false).aav * 1.08) / 25) * 25;
      const bidder = others(save)
        .filter((t) => capSheet(save, t).space > aav + 1500 && sheetPicks(save, t, aav, season) && contractsOf(save, t) < CONTRACT_MAX)
        .sort((a, b) => capSheet(save, b).space - capSheet(save, a).space)[0];
      if (bidder == null) continue;
      const years = Math.min(MAX_YEARS_OTHER, askOf(save, p, season, false).years);
      off.sheet = { id: p.id, t: bidder, aav, years, text: offerSheetCost(aav, season).text };
      pushNews(save, note(save, "you", `${TeamName(save, bidder)} sign ${p.n} to an offer sheet: ${years} year${years === 1 ? "" : "s"} at ${money(aav)}. Match it and he stays. Pass and you get ${off.sheet.text}.`, save.team, p.id));
      break;
    }
  }
  off.day++;
  off.log.push(...out);
  return out;
}

/** Open a stage: the computer teams do their part. */
function* entering(save: HSave, stage: Stage): Generator<void, void> {
  const off = save.off as OffState;
  off.stage = stage;
  off.log = [];
  const season = save.season;
  if (stage === "lottery") {
    const d = setDraftOrder(save, off.ended);
    const [a, b] = d.lottery.won;
    const [ma, mb] = d.lottery.moved;
    const line = (t: number, moved: number, draw: string) => (t < 0 ? "" : moved > 0 ? `${TeamName(save, t)} win the ${draw} draw and move up ${moved} spot${moved === 1 ? "" : "s"}.` : `${TeamName(save, t)} win the ${draw} draw and stay where they were.`);
    off.log.push(line(a, ma, "first"), line(b, mb, "second"), `${TeamName(save, d.first[0] as number)} will pick first.`);
    pushNews(save, note(save, "draft", `${TeamName(save, d.first[0] as number)} win the draft lottery and will pick first.`, d.first[0]));
  }
  if (stage === "lottery") off.log.push(...carousel(save));
  if (stage === "resign") for (const t of others(save)) off.log.push(...aiResign(save, t));
  if (stage === "draft") simDraft(save);
  if (stage === "market") {
    // July 1: everyone without a deal or a qualifying offer is on the market.
    for (const p of save.players) {
      if (!p.xp || p.k) continue;
      if (p.xp[1] === "U" || p.qo == null) release(save, p);
    }
    addFuturePicks(save, off.ended + 3);
    off.log.push(...expireRights(save, off.ended));
    for (const t of others(save)) aiEntry(save, t);
    off.day = 0;
  }
  if (stage === "camp") {
    // The market's remaining days play out, the last restricted players settle, and the summer shows.
    while (off.day < MARKET_DAYS) {
      faRound(save, season, off.day);
      off.day++;
      yield;
    }
    off.log.push(...settleRestricted(save));
    for (const p of save.players) if (p.st === "out" && p.k && p.t >= 0 && p.age >= 20) p.st = "ahl";
    const all = runCamp(save, off.ended, save.norm ?? leagueNorm(save.players));
    off.changes = all
      .filter((c) => c.t === save.team && Math.abs(c.to - c.from) >= 2)
      .sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from))
      .slice(0, 14);
    for (const p of save.players) if (p.t >= 0 && p.st !== "dp") p.role = roleOf(p.p, p.a, p.ovr);
    for (const t of others(save)) {
      off.log.push(...fixCap(save, t));
    }
    for (const t of others(save)) setRoster(save, t);
    // Twice through: one team's cap move can land a player on a team that was already set.
    for (let pass = 0; pass < 2; pass++) for (const t of others(save)) off.log.push(...legalize(save, t));
    for (const t of others(save)) trimTo23(save, t);
    off.log = [...new Set(off.log)];
    prunePool(save);
    save.lines = repairLines(save.lines, activeOf(save, save.team), save.coaches[save.team]);
  }
}

/** Move to the next stage, or start the season after camp. Returns the reasons when you can't yet. */
export function nextStage(save: HSave): string[] {
  return whole(stageSteps(save));
}

/** The same step with a stop after each market day, for a screen that has to go on painting. */
export function* stageSteps(save: HSave): Generator<void, string[]> {
  const off = save.off;
  if (!off) return [];
  const blocks = stageBlocks(save);
  if (blocks.length) return blocks;
  const ix = STAGES.indexOf(off.stage);
  if (ix === STAGES.length - 1) {
    startSeason(save);
    return [];
  }
  yield* entering(save, STAGES[ix + 1] as Stage);
  return [];
}

/** Opening night of the next season. */
export function startSeason(save: HSave) {
  const season = save.season;
  const dates = datesFor(season);
  save.schedule = buildSchedule(save.teams, season, save.seed);
  save.start = dates.start;
  save.end = dates.end;
  save.deadline = dates.deadline;
  save.allStar = dates.allStar;
  save.stats = {};
  save.post = {};
  save.lg = zeroLeague();
  save.tst = save.teams.map(() => ({ sf: 0, sa: 0, ppg: 0, ppn: 0, pkga: 0, pkn: 0, hit: 0, blk: 0, pim: 0, fow: 0, fot: 0 }));
  save.paid = save.teams.map(() => 0);
  save.lt = save.teams.map(() => 0);
  save.last = save.teams.map(() => -9);
  save.gstr = save.teams.map(() => 0);
  save.boxes = {};
  save.call = {};
  delete save.po;
  delete save.off;
  delete save.draft;
  save.dead = save.dead.filter((d) => d.amt.length > season - d.s);
  for (const p of save.players) {
    delete p.at;
    delete p.wc;
    delete p.xp;
    delete p.qo;
    // Nobody plays without a contract: anyone still unsigned on a roster is a free agent.
    if (p.t >= 0 && !p.k && (p.st === "nhl" || p.st === "ahl" || p.st === "ir" || p.st === "ltir")) {
      p.t = -1;
      p.st = "fa";
    }
  }
  // The market follows the money: asks rise when the league has room under the cap and cool when it doesn't.
  const used = save.teams.reduce((sum, _, t) => sum + committed(save, t), 0) / (save.teams.length * save.cap);
  const heat = save.market?.heat ?? 1;
  save.market = { heat: Math.round(Math.max(0.9, Math.min(1.5, heat * Math.max(0.95, Math.min(1.12, 1 + (0.93 - used) * 0.8)))) * 1000) / 1000 };
  save.phase = "season";
  save.day = 0;
  save.lines = repairLines(save.lines, activeOf(save, save.team), save.coaches[save.team]);
  makeClass(save, season);
  // A new year: old grudges fade, promises are judged, letters are handed out, the owner sets a goal.
  if (save.people) {
    save.people.felt = {};
    save.people.told = {};
    save.people.low = {};
    save.people.offers = [];
    delete save.people.week;
    delete save.people.met;
    save.people.promise = {};
  }
  for (const p of save.players) {
    if (p.mo != null) p.mo = Math.round(p.mo + (60 - p.mo) * 0.4);
    if (p.pr != null) delete p.pr;
    if (p.tr) delete p.tr;
  }
  fillLetters(save);
  setGoal(save);
  pushNews(save, note(save, "league", `The ${season - 1}-${String(season).slice(2)} season opens. The cap is ${money(save.cap)}.`));
}

/** Run a whole offseason with nobody steering: your team is handled like the rest. */
export function autoOffseason(save: HSave) {
  if (!save.off) beginOffseason(save);
  let guard = 0;
  while (save.off && guard++ < 40) {
    if (save.owner?.fired) takeJob(save, save.owner.offers?.[0] ?? save.team);
    assistStage(save);
    const blocks = nextStage(save);
    if (blocks.length) {
      // Something the assistant couldn't clear in one pass: let the upkeep try again, then go on regardless.
      assistStage(save);
      if (stageBlocks(save).length && save.off?.stage === "camp") {
        startSeason(save);
        break;
      }
    }
  }
}
