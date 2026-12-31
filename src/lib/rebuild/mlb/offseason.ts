/**
 * Rebuild MLB — the winter, as a one-way list of stops. Pure and seeded.
 *
 * A later winter runs: recap (awards, the owner's verdict) → growth (everyone a year older; contracts
 * run out) → options (contract options, qualifying offers) → protect (Rule 5 protection, tender or
 * non-tender) → rule5 (the Rule 5 draft) → lottery (draft lottery night) → fa (free agency, week by
 * week) → intl (international signing day) → arb (arbitration figures) → spring (set the 26) → Opening
 * Day. The first winter of a new save starts where the real one stood when the pack was built: the
 * Rule 5 draft, then the same stops.
 *
 * enterStage() does the computer clubs' work for a stop and fills in sensible choices for you;
 * your choices live in save.winter; advanceWinter() applies them and moves on. With `auto` the
 * computer makes your choices too (autopilot and the long balance runs).
 *
 * Free agency shares one value scale with trades (money.ts): a player's ask is what he should produce
 * over the deal at the market price of a win; a club bids when he would start for it and the owner's
 * budget has room; the player takes the best total offer, with a lean to winners and big markets, and
 * his price comes down as the weeks go by.
 */
import { whole } from "../portions";
import { makeRng, mixSeed } from "../../games/rng";
import { assignLevels, captureNorm, recordSeason, retirements, runProgression, type Change } from "./develop";
import { intlPool, makeIntlClass, openDraft, runLottery, signIntl } from "./draft";
import { arbSalary, arbYearOf, fmtMoney, makeContract, markSuperTwos, marketAsk, offerScore, payrollOf, salaryIn, warFromOvr, winPrice, type Offer } from "./money";
import { aiManagers, finalAwards, managerPool, ownerVerdict, reputation, setGoal, trustOf } from "./people";
import { ageIn } from "./ratings";
import { activeList, fortyCount, getPlayer, logMove, moved, onForty, orgOf, refreshCard, serviceYears, setOpeningRoster, waiverOrder } from "./roster";
import { RULES, addDays, minSalary, qualifyingOffer } from "./rules";
import { openSeason, type MlbSave } from "./season";
import { aiSalaryTrades, fit, teamMode } from "./trade";
import { isPitcherPos, type MCoach, type MPlayer } from "./types";

export type Stage = "start" | "recap" | "growth" | "options" | "protect" | "rule5" | "lottery" | "fa" | "intl" | "arb" | "spring";
export const FIRST_WINTER: Stage[] = ["start", "rule5", "lottery", "fa", "intl", "arb", "spring"];
export const LATER_WINTER: Stage[] = ["recap", "growth", "options", "protect", "rule5", "lottery", "fa", "intl", "arb", "spring"];
export const STAGE_NAME: Record<Stage, string> = {
  start: "Where things stand",
  recap: "Season recap",
  growth: "A year older",
  options: "Options and offers",
  protect: "Protect and tender",
  rule5: "Rule 5 draft",
  lottery: "Lottery night",
  fa: "Free agency",
  intl: "International signing day",
  arb: "Arbitration",
  spring: "Spring training",
};
/** The rule behind each stop, in plain words (shown on its screen). */
export const STAGE_RULE: Record<Stage, string> = {
  start: "The 2022-26 labor deal ran out on December 1, 2026 and the owners locked the players out. This game plays on under that deal's rules.",
  recap: "Awards are voted on the regular season only.",
  growth: "Players get better until their late twenties and fade after. How fast and how far depends on the player, and you only learn that by watching him.",
  options: "A club option is your choice, a player option is his. A free agent you make the qualifying offer to (one year at the average of the top 125 salaries) costs his next club a draft pick if he turns it down and leaves, and you get a pick back.",
  protect: "A minor leaguer who signed four or five years ago can be taken by any club in the Rule 5 draft unless he is on your 40-man roster. Arbitration players must be tendered a contract or they become free agents.",
  rule5: "A Rule 5 pick costs $100K and must stay on the active roster all season. If he doesn't, he is offered back to his old club.",
  lottery: "The 18 clubs that missed the playoffs are drawn for the first six picks. The three worst records get a 16.5% chance each at the first pick.",
  fa: "No salary cap. The limits are your owner's budget and the luxury tax, which is charged on payroll over the line and grows every year in a row you stay over.",
  intl: "Each club has a fixed bonus pool for international amateurs. Smaller markets get bigger pools. You can't spend past it.",
  arb: "A player with three to six years of service (or a Super Two) is paid by arbitration: a raise each winter on what his play has earned.",
  spring: "26 players start the season on the active roster, at most 13 of them pitchers.",
};

export interface FaOffer extends Offer {
  promise?: "everyday" | "rotation" | "closer";
}
export interface Winter {
  first?: boolean;
  stages: Stage[];
  awards?: Record<string, string>;
  verdict?: { delta: number; text: string };
  changes?: Change[];
  retired?: { n: string; t: number; age: number }[];
  /** Players whose contracts ran out and who will reach the market when this stop ends: id → old club. */
  expiring?: Record<string, number>;
  /** Your choices at each stop. */
  optsMine?: { id: string; k: "club" | "player" | "mutual"; sal: number; buy: number; take: boolean }[];
  qoMine?: { id: string; offer: boolean }[];
  protectMine?: { id: string; add: boolean }[];
  tenderMine?: { id: string; sal: number; keep: boolean }[];
  r5Mine?: string;
  r5?: { t: number; id: string; from: number }[];
  lottery?: { order: number[]; top: number[]; odds: { t: number; pct: number }[] };
  /** Free agency: the week it is, how many there are, your standing offers, and who signed where. */
  week: number;
  weeks: number;
  offers: Record<string, FaOffer>;
  signed: { id: string; n: string; t: number; years: number; aav: number; w: number }[];
  /** Which club each qualifying-offer player left. */
  qoFrom?: Record<string, number>;
  intlSpent?: number[];
  mgrs?: MCoach[];
}

const W = (save: MlbSave) => save.winter as Winter;
export const stageOf = (save: MlbSave) => save.stage as Stage;

// ---------------------------------------------------------------- starting a winter

/** The first winter of a new save. */
export function ensureWinter(save: MlbSave) {
  if (save.winter) return;
  save.norm ??= captureNorm(save);
  save.winter = { first: true, stages: FIRST_WINTER, week: 0, weeks: 5, offers: {}, signed: [], mgrs: managerPool(save) };
  save.stage = "start";
  save.phase = "winter";
  save.teams.forEach((tm, t) => {
    tm.budget = Math.round(tm.budget * FA.first);
    // An owner already over the tax line has made room for the bill.
    const pay = payrollOf(save, t);
    if (pay.tax > 0) tm.budget = Math.max(tm.budget, Math.round(pay.total + pay.tax + 6000));
  });
  if (!save.owner) setGoal(save);
}

/** The season is over: write it into the books and open the winter at the recap. */
export function beginWinter(save: MlbSave) {
  if (save.phase !== "over") return;
  save.norm ??= captureNorm(save);
  recordSeason(save);
  const awards = finalAwards(save);
  const last = save.history[save.history.length - 1];
  if (last) last.awards = awards;
  const verdict = ownerVerdict(save);
  aiManagers(save);
  // Luxury tax: one more year over the line, or the count resets.
  for (let t = 0; t < save.teams.length; t++) {
    const tm = save.teams[t];
    if (tm) tm.taxYrs = payrollOf(save, t).tax > 0 ? tm.taxYrs + 1 : 0;
  }
  save.winter = { stages: LATER_WINTER, awards, verdict, week: 0, weeks: 7, offers: {}, signed: [], mgrs: managerPool(save) };
  save.phase = "winter";
  save.stage = "recap";
}

// ---------------------------------------------------------------- the year turns over

const preDeal = (season: number) => ({ s: season, y: [minSalary(season)], aav: minSalary(season), k: "pre" as const });

/** Organizations are cut back to a working size so a save stays small: the 40-man plus about 48 others. */
function trimFarm(save: MlbSave) {
  const gone = new Set<string>();
  for (let t = 0; t < save.teams.length; t++) {
    const farm = orgOf(save, t).filter((p) => !p.r40 && !p.dfa);
    const score = (p: MPlayer) => p.pot * 0.6 + p.ovr * 0.4 - Math.max(0, ageIn(p.bd, save.season) - 24) * 2.2 + (p.dy === save.season - 1 ? 6 : 0);
    const sorted = [...farm].sort((a, b) => score(b) - score(a));
    const keep = new Set(sorted.slice(0, 46).map((p) => p.id));
    // Always enough catchers and arms to field affiliates.
    for (const p of sorted.filter((x) => x.p === "C").slice(0, 3)) keep.add(p.id);
    for (const p of sorted.filter((x) => isPitcherPos(x.p)).slice(0, 20)) keep.add(p.id);
    for (const p of farm) if (!keep.has(p.id)) gone.add(p.id);
  }
  // Free agents nobody will sign, and anyone already retired.
  for (const p of save.players) {
    if (p.t === -2) gone.add(p.id);
    if (p.t === -1 && p.ovr < 58 && !(ageIn(p.bd, save.season) <= 27 && p.pot >= 66)) gone.add(p.id);
  }
  if (gone.size) {
    save.players = save.players.filter((p) => !gone.has(p.id));
    moved(save);
  }
}

function rollYear(save: MlbSave) {
  const w = W(save);
  // Retirements are judged on next season's age.
  save.season += 1;
  const retired = retirements(save).map((p) => ({ n: p.n, t: -1, age: Math.floor(ageIn(p.bd, save.season)) }));
  w.retired = retired.slice(0, 40);
  // Opening Day moves to the same weekday next spring.
  let d0 = addDays(save.day0, 364);
  if (d0.slice(5) < "03-22") d0 = addDays(d0, 7);
  save.day0 = d0;
  save.day = 0;
  w.changes = runProgression(save).slice(0, 60);
  const expiring: Record<string, number> = {};
  for (const p of save.players) {
    delete p.qo;
    delete p.s2;
    delete p.r5from;
    delete p.hold;
    delete p.od;
    delete p.oc;
    if (p.inj) { p.inj.d -= 150; if (p.inj.d <= 0) delete p.inj; else { p.inj.il = 0; delete p.inj.until; } }
    if (p.dfa != null) { delete p.dfa; delete p.dfaY; if (p.t >= 0) { p.t = -1; delete p.r40; delete p.c; } }
  }
  markSuperTwos(save);
  for (const p of save.players) {
    if (p.t < 0) continue;
    if (!p.r40) { delete p.c; continue; }
    const c = p.c;
    const sy = serviceYears(p);
    if (c && c.k === "deal" && save.season <= c.s + c.y.length - 1) continue;
    if (c && c.k === "deal" && c.o?.some((o) => o.y === save.season)) { expiring[p.id] = p.t; continue; }
    if (sy >= RULES.freeAgencyYears) { expiring[p.id] = p.t; continue; }
    const ay = arbYearOf(save, p);
    if (ay > 0) {
      const sal = arbSalary(save, p, ay, save.season);
      p.c = { s: save.season, y: [sal], aav: sal, k: "arb" };
    } else p.c = preDeal(save.season);
  }
  w.expiring = expiring;
  for (let t = 0; t < save.teams.length; t++) assignLevels(save, t);
  trimFarm(save);
  for (const p of save.players) delete p.sd;
  save.inbox = [];
  save.claims = [];
  save.offersIn = [];
  save.owed = save.owed.filter((o) => o.y >= save.season);
  if (save.news.length > 400) save.news.splice(0, save.news.length - 400);
  if (save.history.length > 60) save.history.shift();
  moved(save);
  for (let t = 0; t < save.teams.length; t++) refreshCard(save, t);
}

// ---------------------------------------------------------------- options and qualifying offers

const toMarket = (save: MlbSave, p: MPlayer, note: string) => {
  logMove(save, p.t, "elect", p, note);
  p.t = -1;
  p.lv = 0;
  delete p.r40;
  delete p.c;
  delete p.td;
  delete p.pm;
};

/** Is a qualifying offer allowed for him? Never had one, and with the club all of last season. */
const qoAllowed = (save: MlbSave, p: MPlayer) => !p.qod && (p.jy == null || p.jy < save.season - 1) && serviceYears(p) >= RULES.freeAgencyYears;
/** Would a club make it? Only for players sure to beat one year at that price. */
const qoWorth = (save: MlbSave, p: MPlayer) => {
  const ask = marketAsk(save, p);
  return ask.aav * Math.min(3, ask.years) >= qualifyingOffer(save.season) * 1.7;
};

function openOptions(save: MlbSave) {
  const w = W(save);
  w.optsMine = [];
  w.qoMine = [];
  for (const [id, t] of Object.entries(w.expiring ?? {})) {
    const p = getPlayer(save, id);
    if (!p || p.t !== t) continue;
    const o = p.c?.o?.find((x) => x.y === save.season);
    if (o && p.c) {
      const worth = Math.max(0, warFromOvr(p.ovr, p)) * winPrice(save.season);
      const ask = marketAsk(save, p);
      // The side that holds the option decides. A mutual option needs both, which is rare.
      const clubYes = worth >= (o.sal - o.buy) * 0.9;
      const playerYes = o.sal >= ask.aav * 0.92;
      if (o.k === "club" && t === save.team) { w.optsMine.push({ id, k: o.k, sal: o.sal, buy: o.buy, take: clubYes }); continue; }
      const take = o.k === "club" ? clubYes : o.k === "player" ? playerYes : clubYes && playerYes;
      settleOption(save, p, take);
      if (o.k !== "club" && t === save.team) save.inbox.push({ d: 0, k: "roster", id, t: take ? `${p.n} picked up his ${fmtMoney(o.sal)} option and stays.` : `${p.n} turned down his ${fmtMoney(o.sal)} option and is a free agent.` });
      continue;
    }
    if (t === save.team && qoAllowed(save, p)) w.qoMine.push({ id, offer: qoWorth(save, p) });
  }
}

function settleOption(save: MlbSave, p: MPlayer, take: boolean) {
  const c = p.c;
  const o = c?.o?.find((x) => x.y === save.season);
  if (!c || !o) return;
  c.o = (c.o ?? []).filter((x) => x !== o);
  if (!c.o.length) delete c.o;
  if (take) {
    c.y.push(o.sal);
    delete W(save).expiring?.[p.id];
  } else if (o.buy > 0) save.owed.push({ t: p.t, y: save.season, amt: o.buy, n: `${p.n} (buyout)` });
}

function closeOptions(save: MlbSave, auto: boolean) {
  const w = W(save);
  for (const m of w.optsMine ?? []) {
    const p = getPlayer(save, m.id);
    if (p) settleOption(save, p, auto ? m.take : m.take);
  }
  w.qoFrom = {};
  const qoAmt = qualifyingOffer(save.season);
  for (const [id, t] of Object.entries(w.expiring ?? {})) {
    const p = getPlayer(save, id);
    if (!p || p.t !== t) continue;
    // A deal that ended before six years of service: the club still controls him.
    if (serviceYears(p) < RULES.freeAgencyYears) {
      const ay = arbYearOf(save, p);
      const sal = ay > 0 ? arbSalary(save, p, ay, save.season) : minSalary(save.season);
      p.c = { s: save.season, y: [sal], aav: sal, k: ay > 0 ? "arb" : "pre" };
      continue;
    }
    const mine = w.qoMine?.find((x) => x.id === id);
    const offered = qoAllowed(save, p) && (mine ? mine.offer : t !== save.team || auto ? qoWorth(save, p) : false);
    if (offered) {
      p.qod = 1;
      const ask = marketAsk(save, p);
      if (ask.aav * Math.min(2.2, ask.years) < qoAmt * 1.35) {
        p.c = { s: save.season, y: [qoAmt], aav: qoAmt, k: "deal" };
        if (t === save.team) save.inbox.push({ d: 0, k: "roster", id, t: `${p.n} accepted the qualifying offer: one year, ${fmtMoney(qoAmt)}.` });
        continue;
      }
      p.qo = 1;
      w.qoFrom[id] = t;
    }
    toMarket(save, p, "Contract ended; free agent.");
  }
  delete w.expiring;
  moved(save);
  for (let t = 0; t < save.teams.length; t++) refreshCard(save, t);
}

// ---------------------------------------------------------------- protect and tender

export const rule5Eligible = (save: MlbSave, p: MPlayer) => !p.r40 && p.t >= 0 && p.r5 != null && p.r5 <= save.season - 1;
const worthProtecting = (p: MPlayer) => (p.pot >= 64 && p.ovr >= 47) || p.ovr >= 55;
/** Is he worth his arbitration salary? */
const worthTender = (save: MlbSave, p: MPlayer) => Math.max(0, warFromOvr(p.ovr, p)) * winPrice(save.season) * 1.1 + 900 >= salaryIn(p, save.season);

function openProtect(save: MlbSave) {
  const w = W(save);
  w.protectMine = orgOf(save, save.team).filter((p) => rule5Eligible(save, p) && (p.pot >= 58 || p.ovr >= 48)).sort((a, b) => b.pot - a.pot).slice(0, 14).map((p) => ({ id: p.id, add: worthProtecting(p) }));
  w.tenderMine = orgOf(save, save.team).filter((p) => p.r40 && p.c?.k === "arb" && p.c.s === save.season).map((p) => ({ id: p.id, sal: salaryIn(p, save.season), keep: worthTender(save, p) }));
}

function protectFor(save: MlbSave, t: number, ids: string[] | null) {
  // Non-tenders first, so their spots are free.
  const list = ids ? ids.map((id) => getPlayer(save, id)).filter((p): p is MPlayer => !!p) : orgOf(save, t).filter((p) => rule5Eligible(save, p) && worthProtecting(p)).sort((a, b) => b.pot + b.ovr - (a.pot + a.ovr)).slice(0, 5);
  for (const p of list) {
    if (fortyCount(save, t) >= RULES.fortyMan - 1) break;
    p.r40 = 1;
    p.opt = Math.max(p.opt, 3);
    delete p.r5;
    p.c = preDeal(save.season);
    if (p.lv === 0) p.lv = 1;
    logMove(save, t, "select", p, "Added to the 40-man roster to protect him from the Rule 5 draft.");
  }
}

function closeProtect(save: MlbSave, auto: boolean) {
  const w = W(save);
  for (let t = 0; t < save.teams.length; t++) {
    const mine = t === save.team && !auto;
    for (const p of [...orgOf(save, t)]) {
      if (!p.r40 || p.c?.k !== "arb" || p.c.s !== save.season) continue;
      const keep = mine ? (w.tenderMine?.find((x) => x.id === p.id)?.keep ?? true) : worthTender(save, p);
      if (!keep) toMarket(save, p, "Not tendered a contract; free agent.");
    }
    moved(save);
    protectFor(save, t, mine ? (w.protectMine ?? []).filter((x) => x.add).map((x) => x.id) : null);
  }
  moved(save);
  for (let t = 0; t < save.teams.length; t++) refreshCard(save, t);
}

// ---------------------------------------------------------------- the Rule 5 draft

export const rule5Pool = (save: MlbSave) => save.players.filter((p) => rule5Eligible(save, p)).sort((a, b) => b.ovr + b.pot * 0.3 - (a.ovr + a.pot * 0.3));

function runRule5(save: MlbSave, auto: boolean) {
  const w = W(save);
  w.r5 = [];
  const taken = new Set<string>();
  for (const t of waiverOrder(save)) {
    if (fortyCount(save, t) >= RULES.fortyMan) continue;
    let p: MPlayer | undefined;
    if (t === save.team && !auto) p = w.r5Mine ? getPlayer(save, w.r5Mine) : undefined;
    else if (teamMode(save, t).mode !== "buy") p = rule5Pool(save).find((x) => !taken.has(x.id) && x.t !== t && x.ovr >= 56 && fit(save, t, x).upgrade > -1.6);
    if (!p || taken.has(p.id) || !rule5Eligible(save, p) || p.t === t) continue;
    taken.add(p.id);
    const from = p.t;
    w.r5.push({ t, id: p.id, from });
    p.r5from = from;
    p.t = t;
    p.r40 = 1;
    p.lv = 0;
    p.jy = save.season;
    p.opt = Math.max(p.opt, 3);
    delete p.r5;
    p.c = preDeal(save.season);
    logMove(save, t, "rule5", p, `Taken from ${save.teams[from]?.ab} in the Rule 5 draft. He must stay on the active roster all season.`);
    if (from === save.team) save.inbox.push({ d: 0, k: "roster", id: p.id, t: `${save.teams[t]?.nick} took ${p.n} from you in the Rule 5 draft.` });
    moved(save);
    if (w.r5.length >= 16) break;
  }
}

// ---------------------------------------------------------------- free agency

/**
 * The price level for this winter. Players ask for what their play is worth at the going rate for a win;
 * when the clubs together have less room than the market is asking for, the whole market comes down,
 * the way a slow winter does. Never above full price.
 */
export function setPrice(save: MlbSave) {
  delete save.price;
  const asks = freeAgents(save).filter((p) => p.ovr >= 62).reduce((n, p) => n + marketAsk(save, p).aav, 0);
  const room = save.teams.reduce((n, _, t) => n + Math.max(0, payrollOf(save, t).room), 0);
  save.price = asks > 0 ? Math.max(FA.floor, Math.min(1, (room * FA.spend) / asks)) : 1;
}

/** Free-agency tuning. Change only against the multi-year balance run. */
export const FA = {
  /** How much harder a club with half its budget free bids (0.4 = up to 20% more). */
  rich: 0.9,
  /** The share of the clubs' free budget that chases free agents, and the lowest the price level can fall. */
  spend: 0.85,
  floor: 0.65,
  /** Owners' extra money in a new save's first winter, when most real deals of that winter hadn't been signed yet. */
  first: 1.07,
};
export const freeAgents = (save: MlbSave) => save.players.filter((p) => p.t === -1).sort((a, b) => b.ovr - a.ovr);

/** The least a free agent will take this week, as a share of his full ask. */
export const faBar = (save: MlbSave) => {
  const w = W(save);
  return Math.max(0.5, 1 - 0.075 * (w?.week ?? 0));
};

/** How a free agent sees your offer right now, in plain words. */
export function faReply(save: MlbSave, p: MPlayer, o: FaOffer): { ok: boolean; score: number; text: string } {
  const ask = marketAsk(save, p);
  const score = userScore(save, p, o);
  const bar = faBar(save);
  if (score >= bar + 0.08) return { ok: true, score, text: "He likes this offer. If nobody beats it this week, he signs." };
  if (score >= bar) return { ok: true, score, text: "This is in his range. Another club could still top it." };
  const short = Math.round((ask.aav * (bar / Math.max(0.01, score)) * (o.aav / ask.aav) - o.aav) / 50) * 50;
  return { ok: false, score, text: `Not enough yet. He's looking for about ${fmtMoney(Math.round((ask.aav * bar) / 50) * 50)} a year over ${ask.years} year${ask.years === 1 ? "" : "s"}${short > 0 ? `, roughly ${fmtMoney(short)} a year more than this` : ""}.` };
}

function userScore(save: MlbSave, p: MPlayer, o: FaOffer): number {
  const rep = reputation(save);
  return offerScore(save, p, save.team, o) * (1 + (rep - 60) / 500) * (o.promise ? 1.05 : 1) * (p.tr != null ? 1 + (trustOf(p) - 60) / 600 : 1);
}

/** Put in (or change) your offer to a free agent. It stands until he signs somewhere or you pull it. */
export function makeOffer(save: MlbSave, id: string, o: FaOffer): { ok: boolean; why?: string } {
  const p = getPlayer(save, id);
  if (!p || p.t !== -1) return { ok: false, why: "He isn't a free agent." };
  if (o.years < 1 || o.years > 12) return { ok: false, why: "A deal runs one to twelve years." };
  if (o.aav < minSalary(save.season)) return { ok: false, why: `The minimum salary is ${fmtMoney(minSalary(save.season))}.` };
  W(save).offers[id] = o;
  return { ok: true };
}
export function pullOffer(save: MlbSave, id: string) {
  delete W(save).offers[id];
}

export function sign(save: MlbSave, p: MPlayer, t: number, o: FaOffer) {
  const w = W(save);
  p.t = t;
  p.r40 = 1;
  p.lv = 0;
  p.jy = save.season;
  p.c = makeContract(save.season, o);
  if (o.years >= 5 && p.ovr >= 82) p.c.nt = 1;
  delete p.out;
  delete p.td;
  if (o.promise) p.pm = { k: o.promise, y: save.season };
  if (t === save.team) p.tr = 66;
  logMove(save, t, "sign", p, `Signed for ${o.years} year${o.years === 1 ? "" : "s"}, ${fmtMoney(o.aav)} a year.`);
  if (w) {
    w.signed.push({ id: p.id, n: p.n, t, years: o.years, aav: o.aav, w: w.week });
    const from = w.qoFrom?.[p.id];
    if (p.qo && from != null && from !== t) {
      const taxed = payrollOf(save, t).tax > 0;
      const tm = save.teams[t];
      (save.lost ??= []).push({ y: save.season, t, n: tm?.rev === -1 ? 3 : 2 });
      if (taxed) save.lost.push({ y: save.season, t, n: 5 });
      const old = save.teams[from];
      const oldTaxed = (old?.taxYrs ?? 0) > 0;
      (save.comp ??= []).push({ y: save.season, t: from, after: oldTaxed ? 4 : old?.rev === -1 && o.years * o.aav >= 50000 ? 1 : 2 });
    }
    delete w.offers[p.id];
  }
  delete p.qo;
  if (o.years * o.aav >= 60000) save.news.push({ y: save.season, d: 0, k: "sign", t: `${save.teams[t]?.nick} sign ${p.n}: ${o.years} years, ${fmtMoney(o.years * o.aav)}.` });
  moved(save);
  refreshCard(save, t);
}

/** The weakest player a club carries in his role (bench bat or bullpen arm): a free agent has to beat him to be worth a spot. */
function benchBar(save: MlbSave, t: number, p: MPlayer): number {
  const pit = isPitcherPos(p.p);
  const group = orgOf(save, t).filter((x) => onForty(x) && isPitcherPos(x.p) === pit).sort((a, b) => b.ovr - a.ovr);
  return group[Math.min(group.length - 1, pit ? 12 : 12)]?.ovr ?? 0;
}
/** A full 40-man: is there a clearly worse player to take off it for this free agent? With `apply` he is removed. */
function dropFor(save: MlbSave, t: number, p: MPlayer, apply: boolean): boolean {
  const cand = orgOf(save, t).filter((x) => onForty(x) && x.c?.k !== "deal" && x.r5from == null).sort((a, b) => a.ovr + Math.max(0, a.pot - a.ovr) * 0.5 - (b.ovr + Math.max(0, b.pot - b.ovr) * 0.5))[0];
  if (!cand || cand.ovr + Math.max(0, cand.pot - cand.ovr) * 0.5 > p.ovr - 6) return false;
  if (!apply) return true;
  if (serviceYears(cand) >= RULES.outrightRefuseYears) toMarket(save, cand, "Released to make room.");
  else {
    delete cand.r40;
    delete cand.c;
    cand.out = 1;
    if (cand.lv === 0) cand.lv = 1;
    logMove(save, t, "outright", cand, "Sent outright to make room on the 40-man roster.");
  }
  moved(save);
  return true;
}

/** One week of free agency: clubs bid, players choose. */
export function faWeek(save: MlbSave, auto: boolean) {
  const w = W(save);
  const rng = makeRng(mixSeed(save.seed, `fa:${save.season}:${w.week}`));
  const bar = faBar(save);
  const bids = save.teams.map(() => 0);
  const last = w.week >= w.weeks - 1;
  const late = w.week >= w.weeks - 3;
  const modes = save.teams.map((_, t) => teamMode(save, t).mode);
  for (const p of freeAgents(save)) {
    if (p.ovr < 58) break;
    const ask = marketAsk(save, p);
    const age = ageIn(p.bd, save.season);
    let best: { t: number; o: FaOffer; s: number } | null = null;
    for (let t = 0; t < save.teams.length; t++) {
      const mine = t === save.team;
      if (mine && !auto && !save.assist["fa"]) continue;
      if ((bids[t] as number) >= 4) continue;
      const f = fit(save, t, p);
      // A starter's job early; from the middle weeks on, a place on the bench or in the bullpen is enough.
      const depth = w.week >= 2 && p.ovr >= benchBar(save, t, p) + 3;
      if (f.upgrade < 0.45 && !depth && !(last && f.upgrade > 0)) continue;
      if (fortyCount(save, t) >= RULES.fortyMan && !dropFor(save, t, p, false)) continue;
      // A club building for later doesn't pay for veterans.
      if (modes[t] === "sell" && ask.aav > 3500 && age >= 29) continue;
      const room = payrollOf(save, t).room;
      // Clubs with money to spend bid harder: that is how big markets end up with the stars.
      const rich = Math.max(0, Math.min(0.5, room / Math.max(1, save.teams[t]?.budget ?? 1)));
      const eager = (modes[t] === "buy" ? 1.04 : 0.95) * (0.84 + rng.next() * 0.3) * Math.min(1.08, 0.9 + f.upgrade * 0.06) * (1 + rich * FA.rich);
      const aav = Math.max(minSalary(save.season), Math.round((ask.aav * eager * Math.max(0.55, bar + 0.06)) / 50) * 50);
      let pay = aav;
      if (pay > room && pay > minSalary(save.season) * 1.5) {
        // Late in the winter a club offers what it has left, and the player decides whether that is enough.
        if (!late) continue;
        pay = Math.max(minSalary(save.season), Math.floor(Math.max(0, room) / 50) * 50);
      }
      const u = rng.next();
      const years = Math.max(1, Math.min(ask.years + (u < 0.2 ? -1 : u > 0.86 ? 1 : 0), modes[t] === "sell" ? 3 : 12));
      const o = { years: pay < aav ? 1 : years, aav: pay };
      const s = offerScore(save, p, t, o);
      if (!best || s > best.s) best = { t, o, s };
    }
    const mineO = w.offers[p.id];
    if (mineO && fortyCount(save, save.team) < RULES.fortyMan) {
      const s = userScore(save, p, mineO);
      if (!best || s >= best.s) best = { t: save.team, o: mineO, s };
    }
    if (!best) continue;
    bids[best.t] = (bids[best.t] as number) + 1;
    // In the last week he takes the best offer there is.
    if (best.s >= bar || (last && best.o.aav >= minSalary(save.season))) {
      if (fortyCount(save, best.t) >= RULES.fortyMan && !dropFor(save, best.t, p, true)) continue;
      if (best.t !== save.team && mineO) save.inbox.push({ d: 0, k: "fa", id: p.id, t: `${p.n} signed with the ${save.teams[best.t]?.nick}: ${best.o.years} year${best.o.years === 1 ? "" : "s"}, ${fmtMoney(best.o.aav)} a year. Your offer wasn't the best one.` });
      if (best.t === save.team) save.inbox.push({ d: 0, k: "fa", id: p.id, t: `${p.n} signed with you: ${best.o.years} year${best.o.years === 1 ? "" : "s"}, ${fmtMoney(best.o.aav)} a year.` });
      sign(save, p, best.t, best.o);
    }
  }
  w.week++;
}

/** Offer one of your own players a longer deal. What he asks for covers the years you already control at their likely pay, and free-agent years at the market rate. */
export function extensionAsk(save: MlbSave, p: MPlayer): Offer {
  const ask = marketAsk(save, p);
  const left = Math.max(0, RULES.freeAgencyYears - Math.floor(serviceYears(p)));
  const years = Math.max(2, Math.min(10, left + Math.max(1, ask.years - 1)));
  let total = 0;
  for (let k = 0; k < years; k++) {
    const sy = Math.floor(serviceYears(p)) + k;
    const war = Math.max(0.2, warFromOvr(p.ovr + (p.pot - p.ovr) * Math.min(1, k / 3) * 0.5, p));
    // He gives up some free-agent money for the security of a deal now: more the further he is from the market.
    const security = 0.92 - Math.min(0.2, left * 0.04);
    total += sy >= RULES.freeAgencyYears ? ask.aav * security : sy >= 3 ? war * winPrice(save.season + k) * ([0.25, 0.4, 0.6][Math.min(2, sy - 3)] as number) : Math.max(minSalary(save.season + k), war * winPrice(save.season + k) * 0.1);
  }
  const mood = 1 - (trustOf(p) - 60) / 500;
  return { years, aav: Math.max(minSalary(save.season), Math.round(((total / years) * mood) / 50) * 50) };
}
export function extend(save: MlbSave, id: string, o: Offer): { ok: boolean; why?: string } {
  const p = getPlayer(save, id);
  if (!p || p.t !== save.team || !p.r40) return { ok: false, why: "He isn't on your 40-man roster." };
  const ask = extensionAsk(save, p);
  if (o.years < 2) return { ok: false, why: "An extension is at least two years." };
  if (o.aav * o.years < ask.aav * Math.min(o.years, ask.years) * 0.97 || o.years > ask.years + 2) return { ok: false, why: `${p.n} wants about ${fmtMoney(ask.aav)} a year over ${ask.years} years.` };
  // During the season he finishes this year at the pay he already has; the new money starts next year.
  const now = salaryIn(p, save.season);
  if (save.phase === "winter" || !now) p.c = makeContract(save.season, o);
  else p.c = { ...makeContract(save.season, o), y: [now, ...Array.from({ length: o.years }, () => o.aav)] };
  p.tr = Math.min(100, trustOf(p) + 15);
  delete p.td;
  logMove(save, p.t, "extend", p, `Extended: ${o.years} years, ${fmtMoney(o.aav)} a year.`);
  moved(save);
  return { ok: true };
}

// ---------------------------------------------------------------- international signing day

export const intlClass = (save: MlbSave) => save.players.filter((p) => p.t === -3 && p.dp === 0 && p.dy === save.season).sort((a, b) => (b.bonus ?? 0) - (a.bonus ?? 0));
export const intlLeft = (save: MlbSave, t = save.team) => intlPool(save, t) - (W(save).intlSpent?.[t] ?? 0);

export function signIntlPlayer(save: MlbSave, id: string, t = save.team): { ok: boolean; why?: string } {
  const p = getPlayer(save, id);
  const w = W(save);
  if (!p || p.t !== -3) return { ok: false, why: "He has already signed." };
  const cost = p.bonus ?? 0;
  if (cost > intlLeft(save, t)) return { ok: false, why: `${p.n} wants ${fmtMoney(cost)}. You have ${fmtMoney(intlLeft(save, t))} left in your pool.` };
  (w.intlSpent ??= save.teams.map(() => 0))[t] = (w.intlSpent[t] ?? 0) + cost;
  signIntl(save, p, t);
  logMove(save, t, "intl", p, `Signed for ${fmtMoney(cost)}.`);
  return { ok: true };
}

function closeIntl(save: MlbSave, auto: boolean) {
  const rng = makeRng(mixSeed(save.seed, `intl-sign:${save.season}`));
  for (const p of intlClass(save)) {
    const clubs = rng.shuffle(save.teams.map((_, t) => t)).filter((t) => (t !== save.team || auto) && intlLeft(save, t) >= (p.bonus ?? 0));
    const t = clubs[0];
    if (t != null) signIntlPlayer(save, p.id, t);
  }
  save.players = save.players.filter((p) => !(p.t === -3 && p.dp === 0));
  moved(save);
}

// ---------------------------------------------------------------- spring

/** A club short of big-league bodies fills its 40-man from its own minors. */
function fillForty(save: MlbSave, t: number) {
  const count = (pit: boolean) => orgOf(save, t).filter((p) => onForty(p) && !p.inj && isPitcherPos(p.p) === pit).length;
  const add = (pit: boolean, need: number) => {
    const pool = orgOf(save, t).filter((p) => !p.r40 && !p.dfa && !p.inj && isPitcherPos(p.p) === pit).sort((a, b) => b.ovr - a.ovr);
    for (const p of pool) {
      if (count(pit) >= need || fortyCount(save, t) >= RULES.fortyMan) break;
      p.r40 = 1;
      p.opt = Math.max(p.opt, 3);
      delete p.r5;
      p.c = preDeal(save.season);
      if (p.lv === 0) p.lv = 1;
    }
  };
  add(true, 17);
  add(false, 16);
  moved(save);
}

/** A computer club puts a minor leaguer on its 40-man when he is clearly better than players it is carrying. */
export function promoteReady(save: MlbSave, t: number) {
  for (const pit of [true, false]) {
    const org = orgOf(save, t);
    const group = org.filter((p) => onForty(p) && isPitcherPos(p.p) === pit).sort((a, b) => b.ovr - a.ovr);
    const bar = group[Math.min(group.length - 1, 11)]?.ovr ?? 0;
    const ready = org.filter((p) => !p.r40 && !p.dfa && !p.inj && isPitcherPos(p.p) === pit && p.ovr >= bar + 3 && p.ovr >= 60).sort((a, b) => b.ovr - a.ovr).slice(0, 2);
    for (const p of ready) {
      if (fortyCount(save, t) >= RULES.fortyMan && !dropFor(save, t, p, true)) break;
      p.r40 = 1;
      p.opt = Math.max(p.opt, 3);
      delete p.r5;
      p.c = preDeal(save.season);
      if (p.lv === 0) p.lv = 1;
      logMove(save, t, "select", p, "Added to the 40-man roster.");
    }
  }
  moved(save);
}

/** Have your staff pick your 26 for Opening Day. */
export function autoSpring(save: MlbSave) {
  promoteReady(save, save.team);
  fillForty(save, save.team);
  setOpeningRoster(save, save.team);
  refreshCard(save, save.team);
}

/** Why you can't move on from this stop yet (null when you can). */
export function blocker(save: MlbSave): string | null {
  const st = stageOf(save);
  if (save.owner?.fired) return "You were let go. Pick your next club first.";
  const n = fortyCount(save, save.team);
  if (n > RULES.fortyMan) return `Your 40-man roster is at ${n}. Get down to ${RULES.fortyMan} first.`;
  if (st === "spring" && !save.assist["roster"]) {
    const act = activeList(save, save.team);
    if (act.length !== RULES.active) return `Your active roster is at ${act.length}. Opening Day needs exactly ${RULES.active}.`;
    const arms = act.filter((p) => isPitcherPos(p.p)).length;
    if (arms > RULES.pitchers) return `You have ${arms} pitchers on the active roster. The limit is ${RULES.pitchers}.`;
  }
  return null;
}

function enterStage(save: MlbSave, st: Stage) {
  const w = W(save);
  if (st === "growth") rollYear(save);
  else if (st === "options") openOptions(save);
  else if (st === "protect") openProtect(save);
  else if (st === "lottery") w.lottery = runLottery(save);
  else if (st === "fa") {
    w.week = 0;
    aiSalaryTrades(save);
    setPrice(save);
  }
  else if (st === "intl") {
    w.intlSpent = save.teams.map(() => 0);
    for (const p of makeIntlClass(save)) save.players.push(p);
    moved(save);
  } else if (st === "spring") {
    for (let t = 0; t < save.teams.length; t++) if (t !== save.team) { promoteReady(save, t); fillForty(save, t); refreshCard(save, t); }
  }
}

/** Finish this stop and open the next one. Returns false when something blocks it (see blocker). */
export function advanceWinter(save: MlbSave, opts: { auto?: boolean } = {}): boolean {
  if (save.phase === "over") { beginWinter(save); return true; }
  if (save.phase !== "winter") return false;
  ensureWinter(save);
  const auto = !!opts.auto;
  const w = W(save);
  const st = stageOf(save);
  if (auto && st === "spring") { promoteReady(save, save.team); fillForty(save, save.team); setOpeningRoster(save, save.team); }
  if (!auto && blocker(save)) return false;
  if (st === "options") closeOptions(save, auto);
  else if (st === "protect") closeProtect(save, auto);
  else if (st === "rule5") runRule5(save, auto);
  else if (st === "fa") {
    faWeek(save, auto);
    if (w.week < w.weeks) return true;
  } else if (st === "intl") closeIntl(save, auto);
  else if (st === "spring") {
    const lot = w.lottery ?? runLottery(save);
    openDraft(save, lot.order, lot.top);
    if (save.assist["roster"]) { fillForty(save, save.team); setOpeningRoster(save, save.team); }
    setGoal(save);
    delete save.price;
    openSeason(save, { keepMine: true });
    delete save.winter;
    return true;
  }
  const next = w.stages[w.stages.indexOf(st) + 1];
  if (!next) return false;
  save.stage = next;
  enterStage(save, next);
  return true;
}

/** Run the whole winter on autopilot, to Opening Day. */
export function simWinter(save: MlbSave) {
  whole(winterSteps(save));
}

/** The same winter with a stop after each step, for a screen that has to go on painting. */
export function* winterSteps(save: MlbSave): Generator<void, void> {
  let guard = 0;
  while (save.phase !== "season" && guard++ < 60) {
    if (!advanceWinter(save, { auto: true })) break;
    yield;
  }
}
