/**
 * Rebuild NBA — trades. Two teams, players and picks, checked against the league's rules
 * (salary matching by cap zone, the aprons, roster limits, the Stepien rule, recently signed
 * players, no-trade clauses) and judged by the other team on one value scale. Every refusal
 * says why, in plain words, and what would change the answer.
 */
import { makeRng, mixSeed } from "../../games/rng";
import { DAY, dateText, incomingLimit, levels, NEW_SIGNING_DAYS, PICK_YEARS_OUT, ROSTER_MAX, OFFSEASON_MAX } from "./cba";
import { arcadeOn } from "../arcade";
import { setModes } from "./league";
import { aiUpkeep, payroll } from "./office";
import { isUser, byId, pickKey, pushInbox, pushNews, rosterOf, salaryIn, yearsLeft, type NbaSave, type TeamMode, type TradeOffer } from "./save";
import { pickLabel, pickValue, playerValue, setSlot } from "./value";
import { draftSlots, slotNow } from "./draft";
import { money, type NPick, type NPlayer } from "./types";
import { firstsFor, prizeRookie, TRADE_SENSE } from "../trade-sense";

export interface Deal {
  /** Team A (the one proposing) and team B. */
  a: number;
  b: number;
  /** What A sends and what B sends: player ids, or picks as "pk:year:round:original[:pN]" (pN = top-N protection added by the sender). */
  give: string[];
  get: string[];
}

export const isPickKey = (k: string) => k.startsWith("pk:");
const baseKey = (k: string) => k.split(":").slice(0, 4).join(":");
const protOf = (k: string) => {
  const m = /:p(\d+)$/.exec(k);
  return m ? Number(m[1]) : 0;
};
export function pickOf(save: NbaSave, key: string): NPick | undefined {
  const base = baseKey(key);
  return save.picks.find((p) => pickKey(p) === base && !p.sw);
}

/** A deal in the address bar: "t:5,g:id,g:pk:2028:1:8,w:id". */
export function parseDeal(save: NbaSave, text: string | undefined): Deal {
  const d: Deal = { a: save.team, b: -1, give: [], get: [] };
  for (const part of (text ?? "").split(",")) {
    if (part.startsWith("t:")) d.b = Number(part.slice(2));
    else if (part.startsWith("g:")) d.give.push(part.slice(2));
    else if (part.startsWith("w:")) d.get.push(part.slice(2));
  }
  if (!(d.b >= 0 && d.b < save.teams.length) || d.b === save.team) {
    // No partner named: take it from the first player wanted.
    const first = d.get.map((k) => byId(save, k)).find((p) => p && p.t >= 0 && p.t !== save.team);
    d.b = first ? first.t : -1;
  }
  d.give = d.give.filter((k) => (isPickKey(k) ? pickOf(save, k)?.t === d.a : byId(save, k)?.t === d.a));
  d.get = d.get.filter((k) => (isPickKey(k) ? pickOf(save, k)?.t === d.b : byId(save, k)?.t === d.b));
  return d;
}
export function dealText(d: Deal): string {
  return [`t:${d.b}`, ...d.give.map((k) => `g:${k}`), ...d.get.map((k) => `w:${k}`)].join(",");
}

// ---------------------------------------------------------------- the rules

export interface SideCheck {
  t: number;
  out: number;
  in: number;
  before: number;
  after: number;
  /** The most this side could take back for what it sends, and the rule that sets it. */
  limit: number;
  rule: string;
  ok: boolean;
  /** Hard cap this trade would put the team under (0 = none). */
  hard: 0 | 1 | 2;
}

export interface DealCheck {
  ok: boolean;
  /** Reasons the league office would reject it. */
  blocks: string[];
  /** Things that are legal but worth knowing. */
  notes: string[];
  sides: [SideCheck, SideCheck];
}

export const tradesOpen = (save: NbaSave) => save.phase === "off" || (save.phase === "reg" && save.day <= DAY.deadline);

function sideCheck(save: NbaSave, t: number, outP: NPlayer[], inP: NPlayer[]): SideCheck {
  const lv = levels(save.cap);
  const out = outP.reduce((s, p) => s + salaryIn(p, save.season), 0);
  const inn = inP.reduce((s, p) => s + salaryIn(p, save.season), 0);
  const before = payroll(save, t);
  const after = before - out + inn;
  const name = save.teams[t]!.n;
  let limit: number;
  let rule: string;
  let hard: 0 | 1 | 2 = 0;
  if (after <= lv.cap + 100) {
    limit = lv.cap + 100 - (before - out);
    rule = `${name} finish under the cap, so the salary fits in their cap room.`;
  } else if (after > lv.apron1) {
    limit = out;
    rule = `${name} would be over the first apron (${money(lv.apron1)}), so they can't take back more salary than they send.`;
  } else {
    limit = Math.max(incomingLimit(out, save.cap, false), lv.cap + 100 - (before - out));
    rule = `${name} are over the cap, so what they take back is tied to what they send: up to ${money(limit)} for ${money(out)} going out.`;
    if (inn > out) hard = 1;
  }
  // Combining salaries while ending up over the second apron isn't allowed; ending under it locks you there.
  if (outP.length >= 2 && inP.some((p) => salaryIn(p, save.season) > Math.max(...outP.map((x) => salaryIn(x, save.season))))) {
    if (after > lv.apron2) {
      return { t, out, in: inn, before, after, limit: Math.max(...outP.map((x) => salaryIn(x, save.season))), rule: `${name} would be over the second apron (${money(lv.apron2)}), and teams there can't combine contracts to take back a bigger one.`, ok: false, hard: 0 };
    }
    if (after > lv.cap + 100) hard = hard || 2;
  }
  const sandbox = t === save.team && !!save.settings.sandbox;
  return { t, out, in: inn, before, after, limit, rule, ok: sandbox || inn <= limit + 1, hard: sandbox ? 0 : hard };
}

/** First-round picks a team owns outright in each future draft (after a set of moves). */
function firstsBy(save: NbaSave, t: number, losing: Set<string>, gaining: NPick[]): Set<number> {
  const years = new Set<number>();
  for (const p of save.picks) if (p.r === 1 && !p.sw && p.t === t && !losing.has(pickKey(p))) years.add(p.y);
  for (const p of gaining) if (p.r === 1) years.add(p.y);
  return years;
}

export function checkDeal(save: NbaSave, d: Deal): DealCheck {
  const blocks: string[] = [];
  const notes: string[] = [];
  const B = save.teams[d.b];
  const empty: SideCheck = { t: d.a, out: 0, in: 0, before: 0, after: 0, limit: 0, rule: "", ok: true, hard: 0 };
  if (!B) return { ok: false, blocks: ["Pick a team to trade with."], notes, sides: [empty, empty] };
  if (!tradesOpen(save)) blocks.push(save.phase === "reg" ? "The trade deadline has passed. Trades open again after the season." : "Trades are closed during the playoffs.");
  const giveP = d.give.filter((k) => !isPickKey(k)).map((k) => byId(save, k)!).filter(Boolean);
  const getP = d.get.filter((k) => !isPickKey(k)).map((k) => byId(save, k)!).filter(Boolean);
  const givePk = d.give.filter(isPickKey);
  const getPk = d.get.filter(isPickKey);
  if (!d.give.length && !d.get.length) blocks.push("Nothing is in the deal yet.");
  else if (!d.give.length || !d.get.length) blocks.push("Both teams have to send something.");
  const sa = sideCheck(save, d.a, giveP, getP);
  const sb = sideCheck(save, d.b, getP, giveP);
  for (const s of [sa, sb]) {
    if (!s.ok) blocks.push(`${s.rule} They send ${money(s.out)} and take back ${money(s.in)}: ${money(s.in - s.limit)} too much.`);
    const fo = save.fo[s.t]!;
    const lv = levels(save.cap);
    const cap = fo.hard === 1 ? lv.apron1 : fo.hard === 2 ? lv.apron2 : 0;
    const sandbox = s.t === save.team && save.settings.sandbox;
    if (cap && s.after > cap && !sandbox) blocks.push(`${save.teams[s.t]!.n} are locked under the ${fo.hard === 1 ? "first" : "second"} apron this season and this would put them ${money(s.after - cap)} over.`);
    if (s.ok && s.hard && fo.hard === 0) notes.push(`${save.teams[s.t]!.n} would be locked under the ${s.hard === 1 ? "first" : "second"} apron for the rest of the season (${s.hard === 1 ? "they take back more salary than they send" : "they combine contracts"}).`);
  }
  // Players who can't be moved.
  for (const p of [...giveP, ...getP]) {
    const c = p.c;
    if (!c || c.k === "tw" || c.k === "d10") blocks.push(`${p.n} is on a ${c?.k === "d10" ? "10-day" : "two-way"} deal and can't be traded.`);
    else if (save.phase === "reg" && c.at !== undefined && c.s === save.season && !c.real) {
      const free = Math.max(c.at + NEW_SIGNING_DAYS, 0);
      if (save.day < free && c.at >= DAY.open - 5) blocks.push(`${p.n} signed too recently to be traded (not before ${dateText(save.season, free)}).`);
    }
  }
  // Rosters.
  const limit = save.phase === "off" ? OFFSEASON_MAX : ROSTER_MAX;
  const countA = rosterOf(save, d.a).filter((p) => p.r !== "tw").length - giveP.length + getP.length;
  const countB = rosterOf(save, d.b).filter((p) => p.r !== "tw").length - getP.length + giveP.length;
  if (countA > limit) blocks.push(`You'd have ${countA} players. The limit is ${limit}: waive or send out ${countA - limit} more.`);
  if (countB > limit) blocks.push(`${B.n} would have ${countB} players (limit ${limit}).`);
  // Picks.
  const horizon = save.season + PICK_YEARS_OUT;
  const drafted = save.phase === "off" && !!save.off && save.off.step !== "recap" && save.off.step !== "lottery" && save.off.step !== "draft";
  const firstYear = drafted ? save.season + 1 : save.season;
  const checkPicks = (keys: string[], t: number, other: number, incomingKeys: string[]) => {
    const losing = new Set<string>();
    for (const k of keys) {
      const pk = pickOf(save, k);
      if (!pk || pk.t !== t) {
        blocks.push("One of those picks has already moved.");
        continue;
      }
      if (pk.fz) blocks.push(`${save.teams[t]!.n}'s ${pk.y} first is frozen (second-apron penalty) and can't be traded.`);
      if (pk.y > horizon) blocks.push("Picks can be traded up to seven drafts out.");
      if (pk.y < firstYear) blocks.push("That draft has already happened.");
      if (setSlot(save, pk)?.used) blocks.push("That pick has already been made.");
      losing.add(pickKey(pk));
    }
    const gaining = incomingKeys.map((k) => pickOf(save, k)).filter((p): p is NPick => !!p);
    const years = firstsBy(save, t, losing, gaining);
    for (let y = firstYear; y < horizon; y++) {
      if (!years.has(y) && !years.has(y + 1) && [...losing].some((k) => k.includes(":1:") && (k.startsWith(`pk:${y}:`) || k.startsWith(`pk:${y + 1}:`)))) {
        blocks.push(`${save.teams[t]!.n} can't be left without a first-round pick in back-to-back drafts (${y} and ${y + 1}).`);
        break;
      }
    }
  };
  checkPicks(givePk, d.a, d.b, getPk);
  checkPicks(getPk, d.b, d.a, givePk);
  return { ok: blocks.length === 0, blocks, notes, sides: [sa, sb] };
}

// ---------------------------------------------------------------- what it's worth to them

/** The trade rules: by their word, and always for a franchise started on the new overalls. */
const sense = (save: NbaSave) => TRADE_SENSE.on || save.ratings === 2;

/** Players a team builds around and won't discuss without a huge offer. */
export function untouchable(save: NbaSave, p: NPlayer): boolean {
  const mode = save.fo[p.t]?.mode;
  if (sense(save) && p.t >= 0 && !isUser(save, p.t) && prizeRookie(p)) return true;
  if (p.dem) return false;
  if (p.ovr >= 91 && p.age <= 30) return mode !== "rebuild";
  if (p.age <= 23 && p.pot >= 90 && p.ovr >= 78) return true;
  return false;
}

/** Value of a bundle to a team: the best piece counts in full, each one after it a little less (two starters aren't a star). */
function bundle(vals: number[]): number {
  return [...vals].sort((a, b) => b - a).reduce((s, v, i) => s + v * Math.max(0.5, 1 - i * 0.13), 0);
}

export function assetValue(save: NbaSave, key: string, mode: TeamMode): number {
  if (isPickKey(key)) {
    const pk = pickOf(save, key);
    if (!pk) return 0;
    const pr = protOf(key);
    return pickValue(save, pr ? { ...pk, pr: Math.max(pr, pk.pr ?? 0) } : pk, mode);
  }
  const p = byId(save, key);
  return p ? playerValue(save, p, mode) : 0;
}
export function assetLabel(save: NbaSave, key: string): string {
  if (isPickKey(key)) {
    const pk = pickOf(save, key);
    if (!pk) return "Pick";
    const pr = protOf(key);
    return pickLabel(save, pr ? { ...pk, pr } : pk);
  }
  return byId(save, key)?.n ?? "Player";
}

/** Does this team have too many or too few at a position after the deal? A small nudge on value. */
function fitNudge(save: NbaSave, t: number, incoming: NPlayer[], outgoing: NPlayer[]): number {
  const roster = rosterOf(save, t).filter((p) => p.r !== "tw" && !outgoing.includes(p));
  let v = 0;
  for (const p of incoming) {
    const better = roster.filter((x) => (x.p === p.p || x.p2 === p.p) && x.ovr >= p.ovr).length;
    v += better === 0 ? 0.08 : better === 1 ? 0.02 : better >= 3 ? -0.12 : -0.04;
  }
  return v;
}

export interface Answer {
  yes: boolean;
  /** What they'd get and give on their own scale. */
  gets: number;
  gives: number;
  /** Why, most important first. */
  why: string[];
  /** If no: something that would change their mind. */
  ask?: string;
}

const MARGIN = [0.02, 0.09, 0.18];

/** Team B's answer to a deal (it must already pass the league's rules). */
export function answer(save: NbaSave, d: Deal): Answer {
  const mode = save.fo[d.b]!.mode;
  const team = save.teams[d.b]!;
  const getP = d.get.filter((k) => !isPickKey(k)).map((k) => byId(save, k)!).filter(Boolean);
  const giveP = d.give.filter((k) => !isPickKey(k)).map((k) => byId(save, k)!).filter(Boolean);
  const gives = bundle(d.get.map((k) => assetValue(save, k, mode)));
  let gets = bundle(d.give.map((k) => assetValue(save, k, mode)));
  gets *= 1 + fitNudge(save, d.b, giveP, getP);
  const why: string[] = [];
  const margin = MARGIN[save.settings.diff] ?? 0.09;
  const gm = save.fo[d.b]!.gm;
  let need = gives * (1 + margin - (gm - 0.5) * 0.06);
  for (const p of getP) {
    if (untouchable(save, p)) {
      need = Math.max(need, gives * 1.55);
      why.push(`${p.n} is who they're building around. It would take a huge offer.`);
    }
    if (p.c?.ntc) {
      const happy = p.mo >= 45;
      const destStrong = save.fo[d.a]!.mode === "contend";
      if (happy && !destStrong) return { yes: false, gets, gives, why: [`${p.n} has a no-trade clause and won't waive it to come to you. He's content where he is and you aren't a contender.`] };
      why.push(`${p.n} would waive his no-trade clause for this.`);
    }
  }
  if (mode === "rebuild") {
    const old = giveP.filter((p) => p.age >= 30 && p.ovr >= 76);
    if (old.length) why.push(`${team.n} are rebuilding: ${old[0]!.n} at ${old[0]!.age} doesn't fit their timeline, so they value him less than you do.`);
    if (d.give.some(isPickKey)) why.push("They like the picks: that's what a rebuilding team wants.");
  } else if (mode === "contend") {
    if (d.give.some(isPickKey) && !giveP.some((p) => p.ovr >= 76)) why.push(`${team.n} are trying to win now. Picks don't help them this season.`);
    const helps = giveP.filter((p) => p.ovr >= 80);
    if (helps.length) why.push(`${helps[0]!.n} helps them win right away.`);
  }
  // Their payroll: does it put them somewhere they don't want to be?
  const lv = levels(save.cap);
  const after = payroll(save, d.b) - getP.reduce((s, p) => s + salaryIn(p, save.season), 0) + giveP.reduce((s, p) => s + salaryIn(p, save.season), 0);
  const before = payroll(save, d.b);
  const spend = save.fo[d.b]!.owner.spend;
  if (after > lv.tax && before <= lv.tax && spend < 60) {
    need *= 1.12;
    why.push(`It would push them into the luxury tax, and their owner doesn't like paying it.`);
  } else if (after < before - lv.cap * 0.04 && before > lv.tax) {
    need *= 0.93;
    why.push("It saves them tax money.");
  }
  const bad = giveP.filter((p) => yearsLeft(p, save.season) >= 2 && playerValue(save, p, mode) < 0);
  if (bad.length) why.push(`${bad[0]!.n}'s contract (${money(salaryIn(bad[0]!, save.season))}, ${yearsLeft(bad[0]!, save.season)} years) is a cost to them, not an asset.`);
  // What no front office does, however the points add up.
  let never = false;
  if (sense(save) && !isUser(save, d.b)) {
    const prize = getP.find((p) => prizeRookie(p));
    if (prize) why.unshift(`${prize.n} isn't going anywhere.`);
    const best = [...giveP].sort((a, b) => b.ovr - a.ovr)[0];
    const firsts = d.get.filter((k) => isPickKey(k) && pickOf(save, k)?.r === 1).length;
    const many = firsts > firstsFor(best);
    if (many) why.unshift(best && best.age >= 33 ? "They won't give a 1st for a player that age." : "They won't put that many 1sts into one deal.");
    never = !!prize || many;
  }
  const yes = !never && gets >= need;
  const out: Answer = { yes, gets, gives, why };
  if (yes) {
    if (!why.length) why.push(gets > need * 1.25 ? "They think they're getting the better end of it." : "They see it as fair value.");
  } else {
    const gap = need - gets;
    why.unshift(gets < gives * 0.5 ? "Not close. They value what they'd give up far more than what you're offering." : `Not enough. They'd need a bit more to do this.`);
    out.ask = sweetener(save, d, gap, mode);
  }
  return out;
}

/** Something of the asker's that would cover a value gap. */
function sweetener(save: NbaSave, d: Deal, gap: number, mode: TeamMode): string {
  const picks = save.picks.filter((p) => p.t === d.a && !p.sw && !p.fz && p.y >= save.season && p.y <= save.season + PICK_YEARS_OUT && !setSlot(save, p)?.used && !d.give.some((k) => baseKey(k) === pickKey(p)));
  const scored = picks.map((p) => ({ label: pickLabel(save, p), v: pickValue(save, p, mode) })).sort((a, b) => a.v - b.v);
  const enough = scored.find((s) => s.v >= gap);
  if (enough) return `Adding your ${enough.label} would probably get it done.`;
  const young = rosterOf(save, d.a)
    .filter((p) => !d.give.includes(p.id) && p.c && p.c.k !== "tw" && p.c.k !== "d10")
    .map((p) => ({ p, v: playerValue(save, p, mode) }))
    .filter((x) => x.v >= gap)
    .sort((a, b) => a.v - b.v)[0];
  if (young) return `They'd want ${young.p.n} in the deal.`;
  const best = scored[scored.length - 1];
  return best ? `Even your ${best.label} wouldn't close the gap. Ask for less.` : "You don't have what they'd want for this. Ask for less.";
}

// ---------------------------------------------------------------- doing it

export function executeDeal(save: NbaSave, d: Deal): void {
  const chk = checkDeal(save, d);
  const move = (keys: string[], from: number, to: number) => {
    for (const k of keys) {
      if (isPickKey(k)) {
        const pk = pickOf(save, k);
        if (!pk) continue;
        pk.t = to;
        const pr = protOf(k);
        if (pr && pk.o === from) pk.pr = Math.max(pr, pk.pr ?? 0);
        continue;
      }
      const p = byId(save, k);
      if (!p) continue;
      p.t = to;
      p.r = "nba";
      p.mo = Math.max(20, Math.min(90, p.mo + (save.fo[to]!.mode === "contend" ? 6 : -4)));
      p.hot = save.day;
      delete p.dem;
      delete p.prom;
      const plan = save.fo[from]!.plan;
      if (plan) {
        plan.ids = plan.ids.filter((id) => id !== p.id);
        delete plan.min[p.id];
      }
    }
  };
  move(d.give, d.a, d.b);
  move(d.get, d.b, d.a);
  for (const s of chk.sides) if (s.hard && save.fo[s.t]!.hard === 0) save.fo[s.t]!.hard = s.hard;
  const names = (keys: string[]) => keys.map((k) => assetLabel(save, k)).join(", ");
  const A = save.teams[d.a]!;
  const B = save.teams[d.b]!;
  pushNews(save, { k: "trade", big: Math.max(0, ...[...d.give, ...d.get].map((k) => byId(save, k)?.ovr ?? 0)), t: `Trade: ${A.n} and ${B.n} make a deal`, x: `${A.n} get ${names(d.get)}. ${B.n} get ${names(d.give)}.`, tm: d.a === save.team || d.b === save.team ? save.team : d.a });
  save.offers = save.offers.filter((o) => ![...o.give, ...o.want].some((k) => d.give.includes(k) || d.get.includes(k)));
  aiUpkeep(save, d.a);
  aiUpkeep(save, d.b);
}

// ---------------------------------------------------------------- offers from other teams

/** Picks team `from` could add to cover a value gap: as few as possible, without leaving itself short of first-round picks. */
/** `most1sts`: how many firsts the computer will put in (trade-sense.ts). */
function fillValue(save: NbaSave, from: number, toMode: TeamMode, target: number, taken: string[], maxFirsts = 5, most1sts = 9): string[] {
  const first = save.season + (save.phase === "off" && save.off && !["recap", "lottery", "draft"].includes(save.off.step) ? 1 : 0);
  const picks = save.picks
    .filter((p) => p.t === from && !p.sw && !p.fz && p.y >= first && p.y <= save.season + 6 && !setSlot(save, p)?.used && !taken.some((k) => baseKey(k) === pickKey(p)))
    .map((p) => ({ k: pickKey(p), y: p.y, r: p.r, v: pickValue(save, p, toMode) }))
    .sort((a, b) => b.v - a.v);
  const out: string[] = [];
  const years = new Set<number>();
  let have = 0;
  let firsts = 0;
  while (have < target) {
    const left = target - have;
    // The smallest pick that covers what's left, else the biggest one available (never firsts in back-to-back years).
    const ok = picks.filter((p) => !out.includes(p.k) && !(p.r === 1 && (years.size >= maxFirsts || firsts >= most1sts || years.has(p.y - 1) || years.has(p.y + 1))));
    if (!ok.length) break;
    const cover = [...ok].reverse().find((p) => p.v >= left);
    const pick = cover ?? ok[0]!;
    out.push(pick.k);
    if (pick.r === 1) years.add(pick.y), firsts++;
    have += pick.v;
    if (out.length >= 5) break;
  }
  return have >= target * 0.92 ? out : [];
}

/** Smallest outgoing salary that lets an over-the-cap team take back `sal`. */
function minOutFor(sal: number, cap: number): number {
  let lo = 0;
  let hi = sal;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (incomingLimit(mid, cap, false) >= sal) hi = mid;
    else lo = mid;
  }
  return Math.ceil(hi);
}

/**
 * The players team `from` would send to make the money work for `sal` coming back from `to`:
 * the set that costs `from` the least for what `to` thinks of it. Null when no set of up to
 * three fits both teams' salary rules and `to`'s roster room.
 */
function salaryPackage(save: NbaSave, from: number, to: number, sal: number, outCount: number, skip: string[], maxEach: number): NPlayer[] | null {
  const lv = levels(save.cap);
  const payFrom = payroll(save, from);
  const payTo = payroll(save, to);
  const fromMode = save.fo[from]!.mode;
  const toMode = save.fo[to]!.mode;
  // What `from` must send.
  let need = payFrom + sal <= lv.cap + 100 ? 0 : minOutFor(sal, save.cap);
  if (need > 0 && payFrom - need + sal > lv.apron1) need = sal;
  // What `to` can take back.
  const loose = Math.max(incomingLimit(sal, save.cap, false), lv.cap + 100 - (payTo - sal));
  const max = payTo - sal + loose > lv.apron1 ? Math.max(sal, lv.cap + 100 - (payTo - sal)) : loose;
  if (need > max) return null;
  if (need <= 0) return [];
  const limit = save.phase === "off" ? OFFSEASON_MAX : ROSTER_MAX;
  const room = limit - rosterOf(save, to).filter((p) => p.r !== "tw").length + outCount;
  const cands = rosterOf(save, from)
    .filter((p) => p.c && p.c.k !== "tw" && p.c.k !== "d10" && !skip.includes(p.id) && !untouchable(save, p) && !p.c.ntc && !(save.phase === "reg" && p.c.at !== undefined && p.c.s === save.season && !p.c.real))
    .map((p) => ({ p, sal: salaryIn(p, save.season), loss: playerValue(save, p, fromMode) - playerValue(save, p, toMode) * 0.9, own: playerValue(save, p, fromMode) }))
    .filter((c) => c.sal > 0 && c.sal <= max && c.own <= maxEach);
  let best: { set: typeof cands; score: number } | null = null;
  const consider = (set: typeof cands) => {
    if (set.length > room) return;
    const sum = set.reduce((x, c) => x + c.sal, 0);
    if (sum < need || sum > max) return;
    const score = set.reduce((x, c) => x + c.loss, 0) + set.length * 1.5;
    if (!best || score < best.score) best = { set, score };
  };
  for (let i = 0; i < cands.length; i++) {
    consider([cands[i]!]);
    for (let j = i + 1; j < cands.length; j++) {
      consider([cands[i]!, cands[j]!]);
      for (let k = j + 1; k < cands.length; k++) consider([cands[i]!, cands[j]!, cands[k]!]);
    }
  }
  return best ? (best as { set: typeof cands }).set.map((c) => c.p) : null;
}

/** Among the league's 25 best: the only men worth more than two first-round picks. */
const trueStar = (save: NbaSave, p: NPlayer) => save.players.filter((x) => x.t >= 0 && x.ovr > p.ovr).length < 25;
/** Somebody worth getting back beside the picks: a good player, or a young talent. */
const realPiece = (p: NPlayer) => (p.ovr >= 76 && p.age < 30) || (p.age <= 23 && p.ovr >= 72);

/** Build an offer from a computer team for one of another team's players. Null if they can't make it work. */
export function buildOffer(save: NbaSave, from: number, target: NPlayer, dbg?: string[]): Deal | null {
  const to = target.t;
  // A team with a person running it makes its own offers.
  if (to < 0 || to === from || (from !== save.team && isUser(save, from))) return null;
  const toMode = save.fo[to]!.mode;
  const fromMode = save.fo[from]!.mode;
  const worthToBuyer = playerValue(save, target, fromMode);
  const worthToSeller = playerValue(save, target, toMode) * (1.04 + (MARGIN[save.settings.diff] ?? 0.09) * (to === save.team ? -0.4 : 0.3));
  const pkg = salaryPackage(save, from, to, salaryIn(target, save.season), 1, [], worthToBuyer);
  if (!pkg) return dbg?.push("salary: no set of players makes the money work"), null;
  const send = pkg.map((p) => p.id);
  const gap = worthToSeller - bundle(send.map((id) => playerValue(save, byId(save, id)!, toMode)));
  // New look: two first-round picks at most; up to four for a true star, and then only with a real piece beside them.
  const firsts = !arcadeOn() ? 5 : trueStar(save, target) && pkg.some(realPiece) ? 4 : 2;
  const extra = gap > 0.5 ? fillValue(save, from, toMode, gap, send, firsts, sense(save) ? firstsFor(target) : 9) : [];
  if (gap > 0.5 && !extra.length) return dbg?.push(`value: gap ${gap.toFixed(1)} can't be filled`), null;
  const d: Deal = { a: from, b: to, give: [...send, ...extra], get: [target.id] };
  if (!d.give.length) return null;
  const chk = checkDeal(save, d);
  if (!chk.ok) return dbg?.push(`rules: ${chk.blocks[0]}`), null;
  // The buyer has to think it's worth it too.
  const cost = bundle(d.give.map((k) => assetValue(save, k, fromMode)));
  if (cost > worthToBuyer * 1.15) return dbg?.push(`buyer: cost ${cost.toFixed(1)} vs worth ${worthToBuyer.toFixed(1)}`), null;
  return d;
}

/** Why a computer team wants a player (shown with its offer). */
function wantLine(save: NbaSave, from: number, p: NPlayer): string {
  const mode = save.fo[from]!.mode;
  const team = save.teams[from]!;
  if (mode === "contend") return `${team.n} think ${p.n} can help them win this season.`;
  if (mode === "rebuild") return p.age <= 24 ? `${team.n} are rebuilding and like ${p.n}'s upside.` : `${team.n} see ${p.n} as a veteran who can steady a young team.`;
  return `${team.n} have a hole at ${p.p} and ${p.n} fills it.`;
}

/** Ask the league who wants one of your players. Up to three real offers, best first. */
export function shopPlayer(save: NbaSave, id: string): { deal: Deal; why: string; worth: number }[] {
  const p = byId(save, id);
  if (!p || p.t < 0) return [];
  const out: { deal: Deal; why: string; worth: number }[] = [];
  const mode = save.fo[p.t]!.mode;
  save.teams.forEach((_, t) => {
    if (t === p.t) return;
    const d = buildOffer(save, t, p);
    if (!d) return;
    out.push({ deal: d, why: wantLine(save, t, p), worth: bundle(d.give.map((k) => assetValue(save, k, mode))) });
  });
  return out.sort((a, b) => b.worth - a.worth).slice(0, 3);
}

/** What a team would want from you for some of its players: the smallest package of yours they'd say yes to. */
export function whatWouldItTake(save: NbaSave, b: number, wantIds: string[]): { deal: Deal } | { why: string } {
  const mode = save.fo[b]!.mode;
  const want = wantIds.map((id) => byId(save, id)).filter((p): p is NPlayer => !!p && p.t === b);
  if (!want.length) return { why: "Pick who you want first." };
  if (!tradesOpen(save)) return { why: "Trades are closed right now." };
  const sal = want.reduce((s, p) => s + salaryIn(p, save.season), 0);
  const lv = levels(save.cap);
  const pkg = salaryPackage(save, save.team, b, sal, want.length, [], 1e9);
  if (!pkg) {
    const pay = payroll(save, save.team);
    if (pay + sal > lv.apron2) return { why: `The money can't work. Taking on ${money(sal)} would leave you over the second apron, where you can only swap one contract for one that pays the same or less.` };
    if (pay + sal > lv.apron1) return { why: `The money can't work. You'd be over the first apron, so you'd have to send out at least ${money(sal)} in salary, and no set of up to three of your players fits what they can take back.` };
    return { why: `The money can't work. You'd need to send about ${money(minOutFor(sal, save.cap))} in salary and no set of up to three of your players does it.` };
  }
  let d: Deal = { a: save.team, b, give: pkg.map((p) => p.id), get: wantIds };
  for (let i = 0; i < 6; i++) {
    if (!d.give.length) {
      const first = fillValue(save, save.team, mode, 1, []);
      if (!first.length) return { why: "You have no picks to start a deal with." };
      d = { ...d, give: first };
    }
    const chk = checkDeal(save, d);
    if (!chk.ok) return { why: chk.blocks[0] ?? "The league wouldn't allow it." };
    const ans = answer(save, d);
    if (ans.yes) return { deal: d };
    if (ans.gets <= 0 && ans.why[0]?.includes("no-trade")) return { why: ans.why[0] };
    const extra = fillValue(save, save.team, mode, ans.gives * 1.14 - ans.gets, d.give);
    if (!extra.length) return { why: want.some((p) => untouchable(save, p)) ? `${want.find((p) => untouchable(save, p))!.n} is who they're building around. You don't have enough picks to change their mind.` : "You don't have enough to offer. They want more than your picks can cover." };
    d = { ...d, give: [...d.give, ...extra.filter((k) => !d.give.includes(k))] };
  }
  return { why: "They couldn't find a version of this they like." };
}

// ---------------------------------------------------------------- the trade market, day to day

/** A trade between two computer teams: a contender buys a veteran from a team going nowhere. */
function aiTrade(save: NbaSave, seed: string): boolean {
  const rng = makeRng(mixSeed(save.seed, seed));
  const buyers = save.teams.map((_, t) => t).filter((t) => !isUser(save, t) && save.fo[t]!.mode === "contend");
  const sellers = save.teams.map((_, t) => t).filter((t) => !isUser(save, t) && save.fo[t]!.mode === "rebuild");
  if (!buyers.length || !sellers.length) return false;
  for (let tries = 0; tries < 6; tries++) {
    const buyer = rng.pick(buyers);
    const seller = rng.pick(sellers);
    const targets = rosterOf(save, seller)
      .filter((p) => p.age >= 26 && p.ovr >= 76 && p.ovr <= 89 && p.c && p.c.k !== "tw" && !p.c.ntc && yearsLeft(p, save.season) <= 3)
      .sort((a, b) => b.ovr - a.ovr);
    const target = targets[rng.int(Math.min(3, targets.length))];
    if (!target) continue;
    const d = buildOffer(save, buyer, target);
    if (!d) continue;
    const ans = answer(save, d);
    if (!ans.yes) continue;
    executeDeal(save, d);
    return true;
  }
  return false;
}

/** An offer for one of the user's players lands on his desk. */
function offerToUser(save: NbaSave, seed: string): boolean {
  const rng = makeRng(mixSeed(save.seed, seed));
  const block = save.fo[save.team]!.block ?? [];
  const mine = rosterOf(save, save.team).filter((p) => p.c && p.c.k !== "tw" && p.c.k !== "d10" && !save.offers.some((o) => o.want.includes(p.id)));
  const pool = mine.filter((p) => block.includes(p.id) || !!p.dem || (p.ovr >= 74 && p.ovr <= 90));
  if (!pool.length) return false;
  const onBlock = pool.filter((p) => block.includes(p.id) || p.dem);
  const target = onBlock.length && rng.next() < 0.7 ? rng.pick(onBlock) : rng.pick(pool);
  const teams = rng.shuffle(save.teams.map((_, t) => t).filter((t) => !isUser(save, t)));
  for (const t of teams.slice(0, 8)) {
    const mode = save.fo[t]!.mode;
    if (mode === "rebuild" && target.age >= 29) continue;
    if (mode === "contend" && target.ovr < 76) continue;
    const d = buildOffer(save, t, target);
    if (!d) continue;
    const offer: TradeOffer = { id: save.nid++, d: save.day, from: t, give: d.give, want: d.get, why: wantLine(save, t, target), until: save.day + 5 };
    save.offers.push(offer);
    pushInbox(save, { k: "offer", t: `${save.teams[t]!.n} want ${target.n}`, x: `They're offering ${d.give.map((k) => assetLabel(save, k)).join(", ")}.`, ref: String(offer.id) });
    return true;
  }
  return false;
}

/** Turn a standing offer into a deal from the user's side. */
export function offerDeal(save: NbaSave, o: TradeOffer): Deal {
  return { a: save.team, b: o.from, give: o.want, get: o.give };
}

/** A star who asked out gets moved: teams line up and his takes the best offer it's willing to accept. */
function demandTrade(save: NbaSave, seed: string): boolean {
  const rng = makeRng(mixSeed(save.seed, seed));
  const out = save.players.filter((p) => p.dem && p.t >= 0 && !isUser(save, p.t) && p.c && !p.inj);
  if (!out.length) return false;
  const p = rng.pick(out);
  let best: { d: Deal; v: number } | null = null;
  save.teams.forEach((_, t) => {
    if (t === p.t || isUser(save, t)) return;
    const d = buildOffer(save, t, p);
    if (!d || !answer(save, d).yes) return;
    const v = d.give.reduce((s, k) => s + assetValue(save, k, save.fo[p.t]!.mode), 0);
    if (!best || v > best.v) best = { d, v };
  });
  if (!best) return false;
  executeDeal(save, (best as { d: Deal }).d);
  return true;
}

/** Deadline day runs by the hour, ten in the morning to the three o'clock bell. */
export const DL_HOURS = ["10 AM", "11 AM", "Noon", "1 PM", "2 PM", "3 PM"];
export function deadlineHour(save: NbaSave, mine = true) {
  if (save.dl?.s !== save.season) save.dl = { s: save.season, h: 0, log: [] };
  const dl = save.dl;
  if (dl.h >= DL_HOURS.length) return;
  const h = dl.h;
  const rng = makeRng(mixSeed(save.seed, `dl:${save.season}:${h}`));
  const before = save.news.length ? save.news[0] : undefined;
  if (h > 0) {
    const late = h >= 4;
    if (rng.next() < (late ? 0.75 : 0.45)) aiTrade(save, `dl:${save.season}:${h}`);
    if (rng.next() < (late ? 0.8 : 0.4)) demandTrade(save, `dld:${save.season}:${h}`);
    if (late && rng.next() < 0.5) aiTrade(save, `dl2:${save.season}:${h}`);
  }
  for (const n of save.news) {
    if (n === before) break;
    if (n.k === "trade") dl.log.unshift(`${DL_HOURS[h]}: ${n.t.replace("Trade: ", "")}. ${n.x ?? ""}`);
  }
  if (mine && h < DL_HOURS.length - 1 && save.offers.length < 4 && rng.next() < 0.62) offerToUser(save, `dlu:${save.season}:${h}`);
  dl.h++;
}

export function dailyTrades(save: NbaSave) {
  if (save.phase !== "reg") return;
  save.offers = save.offers.filter((o) => o.until >= save.day);
  if (save.day > DAY.deadline) {
    save.offers = [];
    return;
  }
  const toDeadline = DAY.deadline - save.day;
  const rng = makeRng(mixSeed(save.seed, `mkt:${save.season}:${save.day}`));
  // Quiet most of the year, busier from mid-January, a flurry at the deadline.
  const heat = toDeadline <= 1 ? 0.9 : toDeadline <= 7 ? 0.3 : toDeadline <= 21 ? 0.1 : save.day >= DAY.dec15 ? 0.04 : 0.012;
  if (toDeadline === 0) {
    // Whatever hours the user didn't sit through happen without him.
    for (let i = 0; i < DL_HOURS.length; i++) deadlineHour(save, false);
    save.offers = [];
    return;
  }
  if (rng.next() < heat) aiTrade(save, `ai:${save.season}:${save.day}`);
  if (rng.next() < (toDeadline <= 21 ? 0.12 : 0.05)) demandTrade(save, `dem:${save.season}:${save.day}`);
  seatTrades(save);
  if (save.day % 14 === 0) setModes(save);
}

/** Computer teams calling the GM at the desk. */
export function seatTrades(save: NbaSave) {
  if (save.watch) return;
  save.offers = save.offers.filter((o) => o.until >= save.day);
  const toDeadline = DAY.deadline - save.day;
  if (toDeadline <= 0) {
    save.offers = [];
    return;
  }
  const rng = makeRng(mixSeed(save.seed, `mktu:${save.season}:${save.day}:${save.league ? save.team : ""}`));
  const userHeat = (toDeadline <= 3 ? 0.35 : toDeadline <= 14 ? 0.12 : 0.04) + (save.fo[save.team]!.block?.length ? 0.1 : 0);
  if (save.offers.length < 3 && rng.next() < userHeat) offerToUser(save, `usr:${save.season}:${save.day}:${save.league ? save.team : ""}`);
}

/** Accept a standing offer (it's re-checked first: rosters may have changed since it was made). */
export function acceptOffer(save: NbaSave, id: number): { ok: boolean; why?: string } {
  const o = save.offers.find((x) => x.id === id);
  if (!o) return { ok: false, why: "That offer has expired." };
  const d = offerDeal(save, o);
  const chk = checkDeal(save, d);
  if (!chk.ok) return { ok: false, why: chk.blocks[0] ?? "The deal no longer works." };
  executeDeal(save, d);
  return { ok: true };
}

/**
 * A computer team that has spent past what its owner will pay sheds salary: its least useful
 * contract goes to a team with cap room, with a pick attached if the contract is a burden.
 */
export function aiCapFix(save: NbaSave, t: number) {
  if (isUser(save, t)) return;
  const lv = levels(save.cap);
  const fo = save.fo[t]!;
  const limit = fo.owner.spend >= 75 ? lv.apron2 : fo.owner.spend >= 45 ? lv.apron1 : lv.tax + Math.round(save.cap * 0.02);
  for (let guard = 0; guard < 3; guard++) {
    const pay = payroll(save, t);
    if (pay <= limit) return;
    const roster = rosterOf(save, t)
      .filter((p) => p.c && p.c.k !== "tw" && p.c.k !== "d10" && !p.c.ntc && salaryIn(p, save.season) > save.cap * 0.03)
      .sort((a, b) => b.ovr - a.ovr);
    // Keep the best six; among the rest, the one whose pay most outruns his value goes.
    const cands = roster.slice(6).map((p) => ({ p, v: playerValue(save, p, fo.mode), sal: salaryIn(p, save.season) }));
    cands.sort((a, b) => a.v / a.sal - b.v / b.sal);
    const out = cands[0];
    if (!out) return;
    const takers = save.teams
      .map((_, i) => i)
      .filter((i) => i !== t && !isUser(save, i) && lv.cap - payroll(save, i) >= out.sal && rosterOf(save, i).filter((p) => p.r !== "tw").length < (save.phase === "off" ? OFFSEASON_MAX : ROSTER_MAX))
      .sort((a, b) => payroll(save, a) - payroll(save, b));
    const to = takers[0];
    if (to === undefined) return;
    const cost = -playerValue(save, out.p, save.fo[to]!.mode);
    const sweet = cost > 0 ? fillValue(save, t, save.fo[to]!.mode, cost + 1.5, []) : [];
    if (cost > 0 && !sweet.length) return;
    // The taker sends back its far-off second-round pick so both sides give something.
    const back = save.picks.filter((p) => p.t === to && p.r === 2 && !p.sw && p.y >= save.season + 2).sort((a, b) => b.y - a.y)[0];
    if (!back) return;
    const d: Deal = { a: t, b: to, give: [out.p.id, ...sweet], get: [pickKey(back)] };
    if (!checkDeal(save, d).ok) return;
    executeDeal(save, d);
  }
}

/**
 * Teams that want to move up to the pick you're on the clock with (or about to be): each sends its
 * own later pick this year plus something extra. The same rule check and value scale as any trade.
 */
export function moveUpOffers(save: NbaSave): { deal: Deal; from: number }[] {
  const slots = draftSlots(save);
  const now = slotNow(save);
  if (!now || now.t !== save.team) return [];
  const mine = save.picks.find((p) => p.y === save.season && p.r === now.r && p.o === now.o && !p.sw);
  if (!mine) return [];
  const out: { deal: Deal; from: number; v: number }[] = [];
  const seen = new Set<number>();
  for (const s of slots.slice(now.n)) {
    if (isUser(save, s.t) || seen.has(s.t) || s.n - now.n > (now.r === 1 ? 14 : 20) || s.r !== now.r) continue;
    seen.add(s.t);
    // Not every team is that keen on who's left: a seeded coin decides who calls.
    if ((mixSeed(save.seed, `up:${save.season}:${now.n}:${s.t}`) >>> 0) % 100 > 42) continue;
    const mode = save.fo[save.team]!.mode;
    const theirs = save.picks.find((p) => p.y === save.season && p.r === s.r && p.o === s.o && !p.sw);
    if (!theirs) continue;
    const gap = pickValue(save, mine, "middle") * 1.06 - pickValue(save, theirs, "middle");
    const extra = gap > 0.4 ? fillValue(save, s.t, mode, gap, [pickKey(theirs)]) : [];
    if (gap > 0.4 && !extra.length) continue;
    const deal: Deal = { a: save.team, b: s.t, give: [pickKey(mine)], get: [pickKey(theirs), ...extra] };
    if (!checkDeal(save, deal).ok) continue;
    out.push({ deal, from: s.t, v: deal.get.reduce((x, k) => x + assetValue(save, k, "middle"), 0) });
  }
  return out.sort((a, b) => b.v - a.v).slice(0, 3);
}
