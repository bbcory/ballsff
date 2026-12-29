/**
 * Rebuild NBA — contracts as people decide them: what a free agent wants and why he picks one
 * offer over another, extensions and re-sign talks, options, qualifying offers, and the summer's
 * free agency (a moratorium day, then days of signings where the best players go first and
 * everyone's price drops the longer he waits).
 */
import { deskOff, eachSeat } from "./seats";
import { makeRng, mixSeed } from "../../games/rng";
import { levels, maxSalary, minSalary, qualifyingOffer, RAISE_BIRD, RAISE_OTHER, salaryRun, SUPERMAX_SHARE } from "./cba";
import { teamStrength } from "./league";
import { payroll, release, signOptions, signPlayer, type Result, type SignWay } from "./office";
import { handsOff, isUser, byId, freeAgents, lastYear, pushInbox, pushNews, rosterOf, salaryIn, type Inbox, type NbaSave } from "./save";
import { askOf, marketShare, playerValue } from "./value";
import { clamp, money, type NContract, type NPlayer } from "./types";

export interface Offer {
  /** First-year salary ($K, full season), years, option on the last year. */
  first: number;
  years: number;
  opt?: "P" | "T" | undefined;
  way: SignWay;
}

/** What a deal is worth to a player on one scale: total money with later years discounted, a player option adds, a team option subtracts. */
export function dealWorth(first: number, years: number, raise: number, opt?: "P" | "T"): number {
  let v = 0;
  for (let i = 0; i < years; i++) v += first * (1 + raise * i) * 0.93 ** i;
  if (opt === "P") v *= 1.04;
  if (opt === "T") v *= 0.9;
  return v;
}

/** Roughly how many minutes are open for him on a team (starter-level minutes if he'd be a top-five player there). */
export function roleFor(save: NbaSave, t: number, p: NPlayer): { rank: number; minutes: number } {
  const others = rosterOf(save, t)
    .filter((x) => x.id !== p.id && x.r !== "tw")
    .map((x) => x.ovr)
    .sort((a, b) => b - a);
  const rank = others.filter((v) => v > p.ovr).length + 1;
  const minutes = rank <= 2 ? 34 : rank <= 5 ? 30 : rank <= 7 ? 22 : rank <= 9 ? 14 : rank <= 11 ? 6 : 0;
  return { rank, minutes };
}

export interface Interest {
  /** 0–100: how much he wants to be there before money. */
  score: number;
  why: string[];
}

/** Team strength ranks, remembered for a moment: free agency asks for them thousands of times a day. */
let rankMemo: { save: NbaSave; stamp: string; ranks: number[] } | null = null;
function strengthRanks(save: NbaSave): number[] {
  const stamp = `${save.season}:${save.day}:${save.off?.faDay ?? -1}:${save.players.length}`;
  if (rankMemo && rankMemo.save === save && rankMemo.stamp === stamp) return rankMemo.ranks;
  const strengths = save.teams.map((_, i) => teamStrength(save, i));
  const sorted = [...strengths].sort((a, b) => b - a);
  const ranks = strengths.map((v) => sorted.indexOf(v) + 1);
  rankMemo = { save, stamp, ranks };
  return ranks;
}

/** How a team looks to a free agent apart from the money. */
export function interest(save: NbaSave, t: number, p: NPlayer): Interest {
  const why: string[] = [];
  let s = 50;
  const rank = strengthRanks(save)[t]!;
  const role = roleFor(save, t, p);
  const want = p.want ?? 0;
  if (p.age >= 29 && p.ovr >= 76) {
    if (rank <= 6) {
      s += 14;
      why.push("He wants to win, and you can.");
    } else if (rank >= 22) {
      s -= 12;
      why.push("At this point in his career he doesn't want to be on a losing team.");
    }
  } else if (p.age <= 25) {
    if (role.minutes >= 28) {
      s += 10;
      why.push("He'd start here, and young players want minutes.");
    }
  }
  if (role.minutes + 6 < want) {
    s -= Math.min(22, (want - role.minutes) * 1.3);
    why.push(`He'd be about ${ordinalWord(role.rank)} on your depth chart. He expects a bigger role.`);
  } else if (role.rank <= 3 && p.ovr >= 78) {
    s += 6;
    why.push("He'd be one of your main players.");
  }
  const mk = save.teams[t]!.mk;
  if (mk >= 5) {
    s += 5;
    why.push("Big market.");
  } else if (mk <= 1) s -= 3;
  const coach = save.fo[t]!.coach;
  if (coach.ppl >= 84) {
    s += 4;
    why.push(`Players like playing for ${coach.n}.`);
  }
  if (p.own === t || p.rfa === t) {
    if (p.mo >= 60) {
      s += 9;
      why.push("He liked it here.");
    } else if (p.mo < 40) {
      s -= 12;
      why.push("He wasn't happy here.");
    }
  }
  return { score: clamp(Math.round(s), 5, 95), why: why.slice(0, 3) };
}

const ordinalWord = (n: number) => ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth"][n] ?? `${n}th`;

/** An offer's pull on a player: the money against what he asks, moved by how much he wants to be there. */
export function offerScore(save: NbaSave, t: number, p: NPlayer, o: Offer, askScale = 1): number {
  const ask = askOf(save, p);
  const raise = o.way === "bird" ? RAISE_BIRD : RAISE_OTHER;
  const want = dealWorth(ask.sal * askScale, ask.years, RAISE_OTHER);
  const got = dealWorth(o.first, o.years, raise, o.opt);
  // Shorter than he wants is fine for an older player, a problem for a young one; a longer deal is security.
  const lenAdj = o.years >= ask.years ? 1 + (o.years - ask.years) * 0.02 : 1;
  const perYear = (got / dealWorth(1, o.years, raise, undefined)) / ((want / dealWorth(1, ask.years, RAISE_OTHER, undefined)) || 1);
  const total = got / (want || 1);
  const money01 = (perYear * 0.6 + Math.min(1.3, total) * 0.4) * lenAdj;
  return money01 * (0.86 + interest(save, t, p).score / 360);
}

/** Would he sign this right now (no other bidders)? */
export function wouldSign(save: NbaSave, t: number, p: NPlayer, o: Offer, askScale = 1): boolean {
  return offerScore(save, t, p, o, askScale) >= 1;
}

/** What it would take for him to say yes to this team at a given length: a first-year salary. */
export function priceFor(save: NbaSave, t: number, p: NPlayer, years: number, way: SignWay, askScale = 1): number {
  let lo = minSalary(save.cap, p.exp);
  let hi = maxSalary(save.cap, p.exp);
  if (wouldSign(save, t, p, { first: lo, years, way }, askScale)) return lo;
  if (!wouldSign(save, t, p, { first: hi, years, way }, askScale)) return hi + 1;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (wouldSign(save, t, p, { first: mid, years, way }, askScale)) hi = mid;
    else lo = mid;
  }
  return Math.ceil(hi / 10) * 10;
}

/** Build the contract for an accepted offer. */
export function contractOf(save: NbaSave, p: NPlayer, o: Offer, startSeason = save.season): NContract {
  const raise = o.way === "bird" && p.bird >= 2 ? RAISE_BIRD : o.way === "min" ? 0 : RAISE_OTHER;
  const c: NContract = { s: startSeason, y: salaryRun(Math.round(o.first), clamp(o.years, 1, 5), raise), at: save.day };
  if (o.opt && o.years >= 2) c.opt = o.opt;
  if (o.first >= maxSalary(save.cap, p.exp) * 0.985) c.k = "max";
  return c;
}

// ---------------------------------------------------------------- talks with your own players

export interface TalkState {
  /** Can he sign an extension now, and why not if he can't. */
  can: boolean;
  why?: string;
  /** The most you can offer in year one and for how long. */
  max: number;
  years: number;
  /** What he's asking for. */
  ask: { sal: number; years: number };
  supermax: boolean;
}

/** Earned the supermax: 7–9 seasons, with his team, and All-League, MVP or top defender in the last three seasons. */
export function supermaxOk(save: NbaSave, p: NPlayer): boolean {
  if (p.exp < 6 || p.exp > 9 || p.bird < 3) return false;
  const recent = (p.hon ?? []).filter((h) => Number(h.slice(0, 4)) >= save.season - 2);
  return recent.some((h) => h.includes("All-League") || h.endsWith(" MVP") || h.includes("Defensive Player"));
}

/** Where extension talks stand with a player on your team. */
export function talkState(save: NbaSave, p: NPlayer): TalkState {
  const ask = askOf(save, p);
  const c = p.c;
  const cur = salaryIn(p, save.season);
  const top = maxSalary(save.cap, p.exp + 1);
  const superOk = supermaxOk(save, p);
  const base: TalkState = { can: true, max: top, years: 4, ask, supermax: superOk };
  if (!c || c.k === "tw" || c.k === "d10") return { ...base, can: false, why: "Convert him to a standard deal first." };
  const left = lastYear(p) - save.season;
  if (left > 1) return { ...base, can: false, why: `He has ${left + 1} seasons left. Extensions open when a deal is down to its last two seasons.` };
  if (c.k === "rk") {
    // Rookie extension: up to five years at 25% of the cap (30% if he's earned it).
    return { ...base, max: Math.round(save.cap * 1.07 * (superOk || (p.hon ?? []).some((h) => h.includes("All-League")) ? 0.3 : 0.25)), years: 5 };
  }
  // Veteran extension: up to 140% of this season's salary, four new years.
  const cap140 = Math.round(Math.max(cur * 1.4, save.cap * 0.0765 * 1.4));
  return { ...base, max: superOk ? Math.round(save.cap * 1.07 * SUPERMAX_SHARE) : Math.min(top, cap140), years: superOk ? 5 : 4 };
}

/** Offer an extension to your own player. It starts when his current deal ends. */
export function offerExtension(save: NbaSave, id: string, o: { first: number; years: number; opt?: "P" | "T" | undefined }): Result & { counter?: number } {
  const p = byId(save, id);
  if (!p || p.t !== save.team || !p.c) return { ok: false, why: "He isn't under contract with you." };
  const st = talkState(save, p);
  if (!st.can) return { ok: false, why: st.why ?? "Not eligible." };
  if (o.first > st.max + 5) return { ok: false, why: `The most you can offer is ${money(st.max)} in the first year.` };
  if (o.years > st.years) return { ok: false, why: `The longest extension you can offer is ${st.years} years.` };
  const offer: Offer = { first: o.first, years: o.years, opt: o.opt, way: "bird" };
  // A player with a year left wants a little less than open-market money for the security, unless he's unhappy.
  const scale = p.mo >= 55 ? 0.95 : p.mo >= 40 ? 1.02 : 1.15;
  if (p.mo < 25) return { ok: false, why: `${p.n} won't talk about an extension. He wants out.` };
  if (!wouldSign(save, save.team, p, offer, scale)) {
    const price = priceFor(save, save.team, p, o.years, "bird", scale);
    if (price > st.max) return { ok: false, why: `He wants more than you're allowed to offer in an extension (${money(st.max)}). He'll test free agency, where you can go higher with his Bird rights.` };
    return { ok: false, why: `Not enough. At ${o.years} year${o.years === 1 ? "" : "s"} he'd want about ${money(price)} in the first year.`, counter: price };
  }
  const start = lastYear(p) + 1;
  const add = contractOf(save, p, offer, start);
  // The new years go on the end of the current deal.
  p.c.y = [...p.c.y.slice(0, start - p.c.s), ...add.y];
  delete p.c.opt;
  delete p.c.to;
  if (add.opt) p.c.opt = add.opt;
  if (p.c.k === "rk") delete p.c.k;
  if (add.k === "max") p.c.k = "max";
  p.mo = clamp(p.mo + 10, 0, 100);
  pushNews(save, { k: "sign", t: `${p.n} signs an extension with the ${save.teams[p.t]!.n}`, x: `${o.years} years, ${money(add.y.reduce((s, v) => s + v, 0))} in new money.`, tm: p.t, p: p.id });
  return { ok: true };
}

// ---------------------------------------------------------------- options and qualifying offers

export interface OptionCall {
  p: NPlayer;
  kind: "player" | "team" | "rookie" | "qo";
  /** Salary in question ($K) and the season it's for. */
  amt: number;
  season: number;
  /** What the computer (or he) would do, and why. */
  lean: boolean;
  note: string;
}

/** Every option decision on a team this summer (decided before the league year turns over). */
export function optionCalls(save: NbaSave, t: number): OptionCall[] {
  const out: OptionCall[] = [];
  const next = save.season + 1;
  for (const p of rosterOf(save, t)) {
    const c = p.c;
    if (!c) continue;
    const last = lastYear(p);
    if (c.opt && last === next) {
      const amt = salaryIn(p, next);
      const market = save.cap * 1.07 * marketShare(p.ovr, p.age + 1, p.pot);
      if (c.opt === "P") {
        const stay = amt >= market * 0.95;
        out.push({ p, kind: "player", amt, season: next, lean: stay, note: stay ? `He'll take the ${money(amt)}: he wouldn't get more on the market.` : `He'll turn down ${money(amt)} and become a free agent: he thinks he can get about ${money(market)}.` });
      } else {
        const keep = amt <= market * 1.08;
        out.push({ p, kind: "team", amt, season: next, lean: keep, note: keep ? `Worth it: he'd cost about ${money(market)} on the market.` : `Pricey: he'd cost about ${money(market)} on the market.` });
      }
    }
    for (const y of c.to ?? []) {
      // Rookie-scale options are decided a year ahead.
      if (y !== next + 1 && y !== next) continue;
      const amt = salaryIn(p, y);
      const keep = p.ovr >= 68 || p.pot >= 76;
      out.push({ p, kind: "rookie", amt, season: y, lean: keep, note: keep ? "Cheap for what he is or could be." : "He hasn't shown enough to pay this." });
    }
    if (c.k === "rk" && last === save.season) {
      const amt = qualifyingOffer(salaryIn(p, save.season), save.cap, p.exp);
      const keep = p.ovr >= 70 || p.pot >= 78;
      out.push({ p, kind: "qo", amt, season: next, lean: keep, note: keep ? `Make the offer and he's a restricted free agent: you can match anything he signs.` : `Without it he's free to sign anywhere and you can't match.` });
    }
  }
  return out;
}

/** Apply one option decision. */
export function applyOption(save: NbaSave, call: OptionCall, yes: boolean) {
  const p = call.p;
  const c = p.c;
  if (!c) return;
  if (call.kind === "player" || call.kind === "team") {
    delete c.opt;
    if (!yes) c.y = c.y.slice(0, c.y.length - 1);
  } else if (call.kind === "rookie") {
    if (yes) c.to = (c.to ?? []).filter((y) => y !== call.season);
    else {
      c.y = c.y.slice(0, call.season - c.s);
      delete c.to;
      delete c.k;
    }
    if (c.to && !c.to.length) delete c.to;
  } else if (call.kind === "qo") {
    if (yes) p.rfa = p.t;
    else delete p.rfa;
  }
}

/** Computer teams make their option calls (and the user's too, where he's handed that job off). */
export function aiOptions(save: NbaSave, t: number) {
  for (const call of optionCalls(save, t)) {
    if (call.p.id === save.hold && call.kind === "player") continue;
    if (call.kind === "player") {
      applyOption(save, call, call.lean);
      if (isUser(save, t) && save.off) (deskOff(save, t).pol ??= []).push([call.p.id, call.lean, call.note]);
    } else if (!isUser(save, t)) applyOption(save, call, call.lean);
  }
}

// ---------------------------------------------------------------- free agency

/** How much of his asking price a free agent still holds out for on a given day of free agency. */
export function askScaleOn(day: number): number {
  return day <= 2 ? 1 : Math.max(0.55, 1 - (day - 2) * 0.055);
}

export interface Bid {
  t: number;
  o: Offer;
  score: number;
}

/** The best offer a computer team can and would make to a free agent today, or null. */
export function teamBid(save: NbaSave, t: number, p: NPlayer, scale: number): Bid | null {
  const fo = save.fo[t]!;
  const own = p.own === t || p.rfa === t;
  const roster = rosterOf(save, t).filter((x) => x.r !== "tw");
  if (roster.length >= 15 && !own) return null;
  const role = roleFor(save, t, p);
  // Does he help? A team wants starters and rotation players; the end of the bench gets minimum offers only.
  if (role.rank > 11) return null;
  const mode = fo.mode;
  if (mode === "rebuild" && p.age >= 31 && p.ovr < 84) return null;
  const ask = askOf(save, p);
  const lv = levels(save.cap);
  const pay = payroll(save, t);
  // His own team can go over the cap to his Bird ceiling (set from his last salary).
  const opts = signOptions(save, t, p, { own, prev: lastSalary(p) });
  // What he's worth to them, as a first-year salary: his market price moved by need and direction.
  const worth = ask.sal * scale * (role.rank <= 5 ? 1.08 : role.rank <= 8 ? 0.98 : 0.8) * (mode === "contend" && p.age >= 27 ? 1.05 : 1) * (own ? 1.04 : 1);
  let best: Bid | null = null;
  for (const o of opts) {
    if (o.why || o.max <= 0) continue;
    const first = Math.min(o.max, Math.round(worth));
    if (o.way !== "min" && first < minSalary(save.cap, p.exp) * 1.1) continue;
    // Owners who hate the tax don't use exceptions to climb into it.
    const after = pay + first;
    if (after > lv.tax && fo.owner.spend < 55 && o.way !== "min" && !(own && p.ovr >= 82)) continue;
    // Past the second apron only to keep a star, and only as far as the owner will go.
    if (after > lv.apron2 && !(own && p.ovr >= 86 && after <= lv.apron2 * (1.02 + fo.owner.spend / 900))) continue;
    // An exception that locks the team under an apron has to leave room to fill out the roster with minimum deals.
    const fill = Math.max(0, 14 - roster.length - 1) * minSalary(save.cap, 1);
    if ((o.way === "mle" || o.way === "bae") && after + fill > lv.apron1) continue;
    if (o.way === "taxmle" && after + fill > lv.apron2) continue;
    const years = Math.min(o.years, o.way === "min" ? (p.age <= 25 ? 2 : 1) : ask.years + (own ? 1 : 0));
    const offer: Offer = { first, years, way: o.way };
    if (p.ovr >= 86 && years >= 3) offer.opt = "P";
    const score = offerScore(save, t, p, offer, scale);
    if (!best || score > best.score) best = { t, o: offer, score };
  }
  return best;
}

/** Last salary he earned (kept from his most recent contract year). */
export function lastSalary(p: NPlayer): number {
  return p.ls ?? 0;
}

export interface FaDayReport {
  signed: { p: NPlayer; t: number; o: Offer }[];
  /** The user's offers that lost out or were turned down, with the reason. */
  missed: { p: NPlayer; why: string; t: number }[];
}

/** One day of free agency: the best players still out there hear every offer and the ones who like one sign. */
export function faDay(save: NbaSave): FaDayReport {
  const off = save.off!;
  const day = off.faDay ?? 0;
  const rep: FaDayReport = { signed: [], missed: [] };
  // Friends leagues: an offer sheet nobody answered by the next day is settled for him.
  settleSheets(save);
  const gms = save.league ? save.league.gms : [save.team];
  off.faDay = day + 1;
  if (day === 0) {
    for (const t of gms) delete deskOff(save, t).rep;
    return rep;
  }
  const scale = askScaleOn(day);
  const rng = makeRng(mixSeed(save.seed, `fa:${save.season}:${day}`));
  const pool = freeAgents(save)
    .filter((p) => !p.pr && p.id !== save.hold)
    .sort((a, b) => b.ovr - a.ovr);
  // The top of the market moves first: about a third of who's left each day, best first.
  const hear = pool.slice(0, Math.max(12, Math.ceil(pool.length * (day <= 2 ? 0.2 : 0.4))));
  const standing = gms.flatMap((t) => (deskOff(save, t).offers ?? []).map((u) => ({ t, u })));
  for (const p of hear) {
    // (He has signed somebody's offer sheet: nobody bids again until his own team has answered it.)
    if (p.rfa !== undefined && deskOff(save, p.rfa).sheets?.some((s) => s.id === p.id)) continue;
    const bids: Bid[] = [];
    save.teams.forEach((_, t) => {
      if (handsOff(save, t, "fa")) return;
      const b = teamBid(save, t, p, scale);
      if (b) bids.push(b);
    });
    const asked = standing.filter((x) => x.u.id === p.id);
    const theirs: Bid[] = asked.map(({ t, u }) => {
      const o: Offer = { first: u.y[0]!, years: u.y.length, opt: u.opt, way: u.exc as SignWay };
      return { t, o, score: offerScore(save, t, p, o, scale) };
    });
    bids.push(...theirs);
    if (!bids.length) continue;
    bids.sort((a, b) => b.score - a.score);
    const top = bids[0]!;
    // He signs when the best offer is good enough; great players don't wait, the rest sometimes do.
    if (top.score < 1) {
      if (day >= 2) for (const b of theirs) rep.missed.push({ p, t: b.t, why: `Your offer isn't enough yet. He's holding out for more.` });
      continue;
    }
    if (day <= 2 && p.ovr < 80 && rng.next() < 0.45 && !theirs.includes(top)) continue;
    // A restricted free agent's team can match.
    if (p.rfa !== undefined && top.t !== p.rfa) {
      const home = p.rfa;
      if (handsOff(save, home, "resign")) {
        (deskOff(save, home).sheets ??= []).push({ id: p.id, from: top.t, y: contractOf(save, p, top.o).y });
        pushInbox(save, { k: "contract", t: `${p.n} signed an offer sheet with the ${save.teams[top.t]!.n}`, x: `${top.o.years} years starting at ${money(top.o.first)}. Match it and he stays.`, ref: p.id }, home);
        continue;
      }
      const matchWorth = playerValue(save, p, save.fo[home]!.mode) > 0 && payroll(save, home) + top.o.first < levels(save.cap).apron2;
      if (matchWorth && (p.ovr >= 74 || p.pot >= 82)) {
        if (doSign(save, home, p, { ...top.o, way: "bird" }, rep, true)) {
          pushNews(save, { k: "sign", t: `${save.teams[home]!.n} match the offer sheet and keep ${p.n}`, x: `${top.o.years} years, ${money(top.o.first)} in year one. The ${save.teams[top.t]!.n} had signed him to it.`, tm: home, p: p.id });
          continue;
        }
      }
    }
    if (doSign(save, top.t, p, top.o, rep, false)) {
      for (const b of theirs) {
        if (b.t === top.t) continue;
        const t = save.teams[top.t]!;
        rep.missed.push({ p, t: b.t, why: top.o.first > b.o.first * 1.03 ? `He took more money from the ${t.n} (${money(top.o.first)} a year to your ${money(b.o.first)}).` : `He chose the ${t.n}. ${interest(save, top.t, p).why[0] ?? "He liked the situation better."}` });
      }
      for (const { t } of asked) {
        const d = deskOff(save, t);
        d.offers = (d.offers ?? []).filter((x) => x.id !== p.id);
      }
    } else if (theirs.includes(top)) {
      rep.missed.push({ p, t: top.t, why: "The signing didn't go through under the cap rules. Check the offer." });
    }
  }
  for (const t of gms)
    deskOff(save, t).rep = {
      d: day,
      signed: rep.signed.filter((x) => x.t === t || x.p.ovr >= 74).map((x) => ({ id: x.p.id, t: x.t, first: x.o.first, years: x.o.years })),
      missed: rep.missed.filter((x) => x.t === t).map((x) => ({ id: x.p.id, why: x.why })),
    };
  return rep;
}

function doSign(save: NbaSave, t: number, p: NPlayer, o: Offer, rep: FaDayReport, matched: boolean): boolean {
  const deal = contractOf(save, p, o);
  const r = signPlayer(save, t, p.id, deal, o.way);
  if (!r.ok) return false;
  delete p.own;
  delete p.rfa;
  rep.signed.push({ p, t, o });
  if (!matched && (p.ovr >= 76 || isUser(save, t))) {
    pushNews(save, { k: "sign", t: `${p.n} signs with the ${save.teams[t]!.n}`, x: o.way === "min" ? "Minimum deal." : `${o.years} year${o.years === 1 ? "" : "s"}, ${money(deal.y.reduce((s, v) => s + v, 0))}.`, tm: t, p: p.id });
  }
  return true;
}

/** The user's standing offer to a free agent (decided when the day turns). */
export function setOffer(save: NbaSave, id: string, o: Offer | null) {
  const off = save.off;
  if (!off) return;
  off.offers = (off.offers ?? []).filter((x) => x.id !== id);
  const p = byId(save, id);
  if (o && p) off.offers.push({ id, y: contractOf(save, p, o).y, exc: o.way, ...(o.opt ? { opt: o.opt } : {}) });
}

/** "Somebody signed your restricted free agent": a line under Needs you. */
const isSheetNote = (i: Inbox) => i.k === "contract" && / signed an offer sheet with /.test(i.t);
/** Such a line whose offer nobody waits for any more (older saves kept one for every day of the summer). */
export const deadSheet = (save: NbaSave, i: Inbox) => isSheetNote(i) && !save.off?.sheets?.some((s) => s.id === i.ref);

/** Match or decline an offer sheet for your restricted free agent. */
export function answerSheet(save: NbaSave, id: string, match: boolean): Result {
  const off = save.off;
  const sheet = off?.sheets?.find((s) => s.id === id);
  const p = byId(save, id);
  if (!off || !sheet || !p) return { ok: false, why: "That offer sheet is gone." };
  off.sheets = off.sheets!.filter((s) => s.id !== id);
  save.inbox = save.inbox.filter((i) => !(isSheetNote(i) && i.ref === id));
  const o: Offer = { first: sheet.y[0]!, years: sheet.y.length, way: match ? "bird" : "room" };
  const t = match ? save.team : sheet.from;
  const deal: NContract = { s: save.season, y: [...sheet.y], at: save.day };
  let r = signPlayer(save, t, id, deal, match ? "bird" : o.way);
  if (!r.ok && !match) {
    // The other team's cap room may have gone: they use whatever still fits, else he comes back to the pool.
    r = signPlayer(save, t, id, deal, "bird");
  }
  if (!r.ok) return r;
  delete p.own;
  delete p.rfa;
  pushNews(save, { k: "sign", t: match ? `You match the offer sheet and keep ${p.n}` : `${p.n} leaves for the ${save.teams[sheet.from]!.n}`, x: `${sheet.y.length} years, ${money(sheet.y.reduce((s, v) => s + v, 0))}.`, tm: save.team, p: p.id });
  return { ok: true };
}

/** Friends leagues, and a summer on autopilot (`all`): unanswered offer sheets are matched when the player is worth it and the money fits, as a computer team would. */
export function settleSheets(save: NbaSave, all = false) {
  if (!save.league && !all) return;
  const settle = (s: NbaSave) => {
    for (const x of [...(s.off?.sheets ?? [])]) {
      const p = byId(s, x.id);
      const keep = !!p && playerValue(s, p, s.fo[s.team]!.mode) > 0 && payroll(s, s.team) + x.y[0]! < levels(s.cap).apron2 && (p.ovr >= 74 || p.pot >= 82);
      if (!answerSheet(s, x.id, keep).ok) answerSheet(s, x.id, false);
    }
    if (s.off) s.off.sheets = [];
  };
  settle(save);
  eachSeat(save, settle);
}

/** In season (no bidding): sign a free agent right now if he says yes. */
export function signNow(save: NbaSave, id: string, o: Offer): Result & { counter?: number } {
  const p = byId(save, id);
  if (!p || p.t !== -1) return { ok: false, why: "He isn't a free agent." };
  if (o.way !== "tw" && o.way !== "d10" && o.way !== "min") {
    const scale = save.phase === "off" ? askScaleOn(save.off?.faDay ?? 1) : 0.8;
    if (!wouldSign(save, save.team, p, o, scale)) {
      const price = priceFor(save, save.team, p, o.years, o.way, scale);
      return { ok: false, why: `He says no. At ${o.years} year${o.years === 1 ? "" : "s"} he'd want about ${money(price)} in the first year.`, counter: price };
    }
  } else if (o.way === "min" && save.phase !== "off") {
    const ask = askOf(save, p).sal;
    const min = minSalary(save.cap, p.exp);
    const patience = (save.day - 20) / 120;
    if (ask > min * (1.4 + Math.max(0, patience) * 3.2)) return { ok: false, why: `He's holding out for more than the minimum (he thinks he's worth about ${money(ask)}). He may come down as the season goes on.` };
  } else if (o.way === "tw" && p.ovr >= 72) {
    return { ok: false, why: "He won't take a two-way deal. He wants a roster spot." };
  }
  const deal = contractOf(save, p, o);
  const r = signPlayer(save, save.team, id, deal, o.way);
  if (!r.ok) return r;
  delete p.own;
  delete p.rfa;
  pushNews(save, { k: "sign", t: `You sign ${p.n}`, x: o.way === "tw" ? "Two-way deal." : o.way === "d10" ? "10-day deal." : o.way === "min" ? "Minimum deal." : `${o.years} year${o.years === 1 ? "" : "s"}, ${money(deal.y.reduce((s, v) => s + v, 0))}.`, tm: save.team, p: p.id });
  return { ok: true };
}

/** Players whose deals are up: they keep their last salary (for Bird-rights math) and their old team's rights, and go to the pool. */
export function expireContracts(save: NbaSave) {
  const season = save.season;
  for (const p of save.players) {
    if (p.t < 0 || !p.c) continue;
    if (lastYear(p) >= season) continue;
    const prev = p.c.y[p.c.y.length - 1] ?? 0;
    const t = p.t;
    const rfa = p.rfa;
    const bird = p.bird;
    const tw = p.c.k === "tw";
    release(p);
    p.ls = prev;
    if (!tw) {
      p.own = t;
      p.bird = bird;
      if (rfa !== undefined) p.rfa = rfa;
    }
  }
}

/** Computer teams lock up their own best young players before they reach free agency. */
export function aiExtensions(save: NbaSave, t: number) {
  if (handsOff(save, t, "resign")) return;
  for (const p of rosterOf(save, t)) {
    // A year early, or (for a star whose deal is up) before he ever reaches the market.
    const up = !!p.c && lastYear(p) === save.season && p.ovr >= 84 && p.bird >= 2;
    if (!p.c || p.id === save.hold || (lastYear(p) !== save.season + 1 && !up)) continue;
    if (p.age > 31 || p.ovr < 80 || p.mo < 40) continue;
    const st = talkState(save, p);
    if (!st.can) continue;
    const first = Math.min(st.max, Math.round(st.ask.sal * 1.02));
    const years = Math.min(st.years, p.age <= 27 ? st.years : 3);
    if (!wouldSign(save, t, p, { first, years, way: "bird" }, 0.97)) continue;
    const start = lastYear(p) + 1;
    // What's already committed that season, plus filling out the bench, has to stay under what the owner pays for.
    const later = levels(Math.round(save.cap * 1.07 ** (start - save.season)));
    const bench = Math.max(0, 13 - rosterOf(save, t).filter((x) => salaryIn(x, start) > 0).length) * save.cap * 0.022;
    if (p.ovr < 90 && payroll(save, t, start) - salaryIn(p, start) + first + bench > (save.fo[t]!.owner.spend >= 60 ? later.apron2 : later.apron1)) continue;
    const add = contractOf(save, p, { first, years, way: "bird" }, start);
    p.c.y = [...p.c.y.slice(0, start - p.c.s), ...add.y];
    delete p.c.opt;
    delete p.c.to;
    if (p.c.k === "rk") delete p.c.k;
    if (add.k === "max") p.c.k = "max";
    if (p.ovr >= 84) pushNews(save, { k: "sign", t: `${p.n} signs an extension with the ${save.teams[t]!.n}`, x: `${years} years, ${money(add.y.reduce((s, v) => s + v, 0))}.`, tm: t, p: p.id });
  }
}

/** Teams short of the salary floor when the signings die down spend their room on the best players left, on one-year deals. */
export function spendToFloor(save: NbaSave) {
  const lv = levels(save.cap);
  save.teams.forEach((_, t) => {
    if (handsOff(save, t, "fa")) return;
    for (let guard = 0; guard < 6; guard++) {
      const pay = payroll(save, t);
      const count = rosterOf(save, t).filter((p) => p.r !== "tw").length;
      if (pay >= lv.floor || count >= 15) break;
      const room = lv.cap - pay;
      const pool = freeAgents(save)
        .filter((p) => !p.pr && !p.inj && p.id !== save.hold)
        .sort((a, b) => b.ovr - a.ovr);
      const p = pool[0];
      if (!p) break;
      const ask = askOf(save, p).sal;
      const first = Math.min(room, Math.max(ask, Math.round((lv.floor - pay) / Math.max(1, Math.min(3, 15 - count)))));
      if (first < minSalary(save.cap, p.exp)) break;
      const r = signPlayer(save, t, p.id, contractOf(save, p, { first, years: 1, way: "room" }), "room");
      if (!r.ok) break;
      delete p.own;
      delete p.rfa;
      if (p.ovr >= 74) pushNews(save, { k: "sign", t: `${p.n} signs with the ${save.teams[t]!.n}`, x: `One year, ${money(first)}. They had cap room to use.`, tm: t, p: p.id });
    }
  });
}
