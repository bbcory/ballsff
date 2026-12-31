/**
 * Rebuild — trades. Pure.
 *
 * Every asset gets a value on one scale (a 1st-overall pick ≈ 3,000, a 99
 * quarterback in his prime ≈ 4,500). Each AI team judges a deal from its own
 * seat: contenders pay for players who help now, rebuilders for youth and
 * picks, every team for its needs, its cap room and its GM's personality.
 *
 * Anti-exploit rules (Madden's weak spots):
 *  - Packages add up with diminishing returns: three 75s never buy a 95.
 *  - The AI wants to win the deal by a margin that grows with difficulty.
 *  - No trading a player back to the team that just traded him.
 *  - Both teams must be under the cap and inside roster limits afterwards.
 *  - Nothing after the trade deadline.
 */
import { knownOf, traitRead } from "./traits";
import { tradeStatus } from "./phase";
import { footballFirsts, GOOD, star as isStar, starterFloor, THIN, tooOldForAFirst, TRADE_SENSE } from "./trade-sense";
import { leaderLeft } from "./people";
import { makeRng, mixSeed } from "../games/rng";
import { afterTrade, capHit, capScale, fmtMoney, marketApy, paidSoFar, REGULAR_WEEKS, yearsLeft } from "./contracts";
import { autoDepth } from "./depth";
import { capSheet, log, remainingThisSeason, rosterMax, weeksPaid } from "./office";
import { STARTERS, POS_LABEL } from "./positions";
import { hashId } from "./ratings";
import { rosterOf, standings, teamOverall, type DraftPick, type RebuildSave } from "./season";
import type { Contract, Player, Pos } from "./types";

export type Asset = { kind: "player"; id: string } | { kind: "pick"; s: number; r: number; o: number };

export interface Offer {
  /** The team proposing (usually the user). */
  from: number;
  to: number;
  /** What `from` sends. */
  give: Asset[];
  /** What `from` gets back. */
  get: Asset[];
}

export type GmStyle = "win-now" | "builder" | "analytics" | "old-school" | "steady";

export const GM_LABEL: Record<GmStyle, string> = {
  "win-now": "Win-now",
  builder: "Builder",
  analytics: "Analytics",
  "old-school": "Old school",
  steady: "Steady",
};

export const GM_NOTE: Record<GmStyle, string> = {
  "win-now": "Pays up for proven players, cares less about picks.",
  builder: "Hoards picks and young players.",
  analytics: "Hates bad contracts, loves cheap production.",
  "old-school": "Values veterans and the trenches, skeptical of picks.",
  steady: "Fair deals, no strong leanings.",
};

const STYLES: GmStyle[] = ["win-now", "builder", "analytics", "old-school", "steady"];

/** Each team's GM personality — fixed for the save. */
export function gmStyle(save: RebuildSave, t: number): GmStyle {
  return STYLES[hashId(`${save.seed}:gm:${t}`) % STYLES.length] as GmStyle;
}

// ---------------------------------------------------------------- team situation

export type Mode = "contend" | "middle" | "rebuild";

interface Ctx {
  key: string;
  rows: ReturnType<typeof standings>;
  ovr: number[];
  modes: Map<number, Mode>;
  slots?: number[];
}
const cache = new WeakMap<RebuildSave, Ctx>();

/** Standings and team overalls, worked out once per state of the save (they're slow and asked for constantly). */
function ctx(save: RebuildSave): Ctx {
  const key = `${save.season}:${save.week}:${save.tx.length}:${save.updated}`;
  const hit = cache.get(save);
  if (hit && hit.key === key) return hit;
  // (The league is sorted into its rosters once, not once a team.)
  const rosters: Player[][] = save.teams.map(() => []);
  for (const p of save.players) rosters[p.t]?.push(p);
  const c: Ctx = { key, rows: standings(save), ovr: save.teams.map((_, i) => teamOverall(save, i, rosters[i]!).ovr), modes: new Map() };
  cache.set(save, c);
  return c;
}

export function teamMode(save: RebuildSave, t: number): Mode {
  const c = ctx(save);
  const known = c.modes.get(t);
  if (known) return known;
  const rows = c.rows;
  const r = rows[t];
  const games = r ? r.w + r.l + r.ties : 0;
  const ovr = c.ovr[t] ?? 70;
  const all = [...c.ovr].sort((a, b) => b - a);
  const rank = all.indexOf(ovr);
  // Early on, roster strength; later, the record matters more.
  const pct = r && games ? (r.w + r.ties / 2) / games : 0.5;
  const score = (1 - rank / 31) * Math.max(0.35, 1 - games / 14) + pct * Math.min(0.65, games / 14);
  const mode: Mode = score >= 0.6 ? "contend" : score <= 0.38 ? "rebuild" : "middle";
  c.modes.set(t, mode);
  return mode;
}

/** How much a team needs a position: >1 = a hole, <1 = plenty. */
export function needAt(save: RebuildSave, t: number, pos: Pos): number {
  const room = rosterOf(save, t)
    .filter((p) => p.p === pos && p.st !== "ps" && !(p.inj && p.inj.w >= 99))
    .sort((a, b) => b.ovr - a.ovr);
  const n = STARTERS[pos] ?? 1;
  const starters = room.slice(0, n);
  const avg = starters.reduce((s, p) => s + p.ovr, 0) / n || 55;
  if (avg < 70) return 1.25;
  if (avg < 75) return 1.12;
  if (avg > 84 && room.length > n + 1) return 0.88;
  return 1;
}

// ---------------------------------------------------------------- values

/** How much each position moves the needle in trades (QB most, specialists least). */
const POS_VALUE: Record<Pos, number> = { QB: 1.6, EDGE: 1.15, WR: 1.05, OT: 1.0, CB: 1.0, IDL: 0.95, TE: 0.85, S: 0.8, LB: 0.75, IOL: 0.75, RB: 0.7, K: 0.18, P: 0.12 };

function talent(ovr: number) {
  return Math.pow(Math.max(0, ovr - 60) / 35, 4) * 2_600;
}

/** Seasons of good play left, by position (RBs fade early, QBs late). */
const PEAK_END: Record<Pos, number> = { QB: 34, RB: 27, WR: 29, TE: 30, OT: 31, IOL: 31, EDGE: 30, IDL: 30, LB: 29, CB: 29, S: 30, K: 37, P: 37 };

/** The trade rules: by their word, and always for a franchise on the new overalls (its prices are set to them). */
const sense = (save: RebuildSave) => TRADE_SENSE.on || save.ratings === 2;

/** One of his team's starters at his position. */
function starts(save: RebuildSave, p: Player): boolean {
  return rosterOf(save, p.t).filter((q) => q.p === p.p && q.st !== "ps" && !(q.inj && q.inj.w >= 99) && q.ovr > p.ovr).length < (STARTERS[p.p] ?? 1);
}

/** The only good man a computer team has at his position. It doesn't give him away unless one as good comes back. */
function onlyGood(save: RebuildSave, p: Player, back: readonly Player[] = []): boolean {
  if (!sense(save) || p.t === save.team || p.ovr < GOOD) return false;
  if (back.some((q) => q.p === p.p && q.ovr >= p.ovr - 2)) return false;
  return !rosterOf(save, p.t).some((q) => q.id !== p.id && q.p === p.p && q.st !== "ps" && q.ovr >= GOOD);
}

/** A player's trade value to team `t` (or neutral when t is omitted). */
export function playerValue(save: RebuildSave, p: Player, t?: number): number {
  const mode = t == null ? "middle" : teamMode(save, t);
  const style = t == null ? "steady" : gmStyle(save, t);
  const young = p.age <= 25;
  // Young players are partly valued on what they could become.
  const lean = young ? Math.min(0.45, (26 - p.age) * 0.1) * (mode === "rebuild" || style === "builder" ? 1.3 : mode === "contend" ? 0.6 : 1) : 0;
  // A rare development trait that the league can already see makes a young player worth more.
  // (The read, not the truth: a trait nobody has seen yet is priced like any other player.)
  let seen = 0;
  if (p.age <= 27 && knownOf(p) >= 80) {
    const read = traitRead(save, p).tier;
    seen = read === 3 ? 2 : read === 2 ? 1 : 0;
  }
  const level = p.ovr + (p.pot - p.ovr) * lean + seen;
  let v = talent(level) * POS_VALUE[p.p];
  // Years of prime left.
  const left = PEAK_END[p.p] - p.age;
  const longevity = left >= 4 ? 1 : left >= 2 ? 0.85 : left >= 0 ? 0.65 : 0.45;
  v *= mode === "contend" || style === "win-now" ? 0.5 + longevity * 0.5 : longevity;
  if (style === "old-school" && p.age >= 28) v *= 1.08;
  if (style === "old-school" && (p.p === "OT" || p.p === "IOL" || p.p === "IDL")) v *= 1.08;
  // Contract: surplus value (market price minus what he costs) over the years left.
  const hit = capHit(p.k, save.season);
  const mkt = marketApy(p.p, p.ovr, p.age, p.exp, capScale(save.cap));
  const yrs = Math.max(1, Math.min(4, yearsLeft(p.k, save.season)));
  const surplus = ((mkt - hit) / 1_000) * yrs * (style === "analytics" ? 12 : 8);
  v += surplus;
  // Injured.
  if (p.inj && p.inj.w >= 99) v *= mode === "contend" ? 0.35 : 0.7;
  else if (p.inj && p.inj.w >= 4) v *= mode === "contend" ? 0.75 : 0.92;
  if (t != null) v *= needAt(save, t, p.p);
  if (sense(save) && p.t >= 0 && (p.p === "QB" || p.ovr >= 85) && starts(save, p)) v = Math.max(v, starterFloor(p.p === "QB", p.ovr, talent(p.ovr) * POS_VALUE[p.p]));
  return Math.max(0, Math.round(v));
}

/** Rough value of each round's average pick (1st-round slots scale by projected spot). */
const ROUND_VALUE = [0, 1_150, 420, 210, 110, 60, 32, 18];

/** Where a team's pick is likely to land this year (1 = first overall), from record + roster. */
export function projectedSlot(save: RebuildSave, t: number): number {
  const c = ctx(save);
  if (!c.slots) {
    const score = (i: number) => {
      const r = c.rows[i];
      const g = r ? r.w + r.l + r.ties : 0;
      const pct = r && g ? (r.w + r.ties / 2) / g : 0.5;
      const w = Math.min(0.8, g / 17);
      return pct * w + (((c.ovr[i] ?? 70) - 70) / 20) * (1 - w);
    };
    const order = save.teams.map((_, i) => i).sort((a, b) => score(a) - score(b));
    c.slots = save.teams.map((_, i) => order.indexOf(i) + 1);
  }
  return c.slots[t] ?? 16;
}

/** The next draft's year: this league year in the offseason, next year during the season. */
export const draftYear = (save: RebuildSave) => (save.week <= 0 ? save.season : save.season + 1);

export function pickValue(save: RebuildSave, pk: { s: number; r: number; o: number }, t?: number): number {
  const yearsOut = pk.s - draftYear(save);
  let v: number;
  if (yearsOut <= 0) {
    // Once the order is set (the draft), the real slot within the round counts.
    const live = save.draft && save.draft.y === pk.s ? save.draft.slots.find((x) => x.r === pk.r && x.o === pk.o) : undefined;
    const slot = live ? ((live.n - 1) % save.teams.length) + 1 : projectedSlot(save, pk.o);
    // Within a round, earlier picks are worth a lot more (steepest in round 1).
    const curve = pk.r === 1 ? 3_000 * Math.exp(-(slot - 1) / 13) + 500 : (ROUND_VALUE[pk.r] ?? 10) * (1.45 - ((slot - 1) / 31) * 0.9);
    v = curve;
  } else {
    v = ROUND_VALUE[pk.r] ?? 10;
    v *= Math.pow(0.88, yearsOut);
  }
  if (t != null) {
    const mode = teamMode(save, t);
    const style = gmStyle(save, t);
    if (mode === "rebuild" || style === "builder") v *= 1.2;
    if (mode === "contend" || style === "win-now") v *= 0.85;
    if (style === "old-school") v *= 0.9;
    if (style === "analytics") v *= 1.1;
  }
  return Math.round(v);
}

export const pickId = (pk: { s: number; r: number; o: number }) => `${pk.s}-${pk.r}-${pk.o}`;

export function pickLabel(save: RebuildSave, pk: { s: number; r: number; o: number; own?: number }): string {
  const ord = ["", "1st", "2nd", "3rd", "4th", "5th", "6th", "7th"][pk.r] ?? `${pk.r}th`;
  const via = pk.own != null && pk.own !== pk.o ? ` (from ${save.teams[pk.o]?.ab})` : "";
  return `${pk.s} ${ord}${via}`;
}

export function picksOf(save: RebuildSave, t: number): DraftPick[] {
  return save.picks.filter((p) => p.own === t).sort((a, b) => a.s - b.s || a.r - b.r || a.o - b.o);
}

function assetValue(save: RebuildSave, a: Asset, t: number): number {
  if (a.kind === "player") {
    const p = save.players.find((x) => x.id === a.id);
    return p ? playerValue(save, p, t) : 0;
  }
  return pickValue(save, a, t);
}

/** Add values with diminishing returns: the best piece counts fully, extras less and less. */
export function packageValue(values: number[]): number {
  const sorted = [...values].sort((a, b) => b - a);
  const w = [1, 0.72, 0.52, 0.38, 0.28, 0.2];
  return Math.round(sorted.reduce((s, v, i) => s + v * (w[i] ?? 0.15), 0));
}

// ---------------------------------------------------------------- checks

export function tradeWindowOpen(save: RebuildSave): boolean {
  return save.week <= save.deadline || save.week <= 0;
}

/** Margin an AI team wants to win a deal by, by difficulty. */
const MARGIN: Record<string, number> = { casual: 0.97, realistic: 1.08, shark: 1.2 };

export interface Verdict {
  accept: boolean;
  /** What the AI team gets vs gives on its own scale. */
  theyGet: number;
  theyGive: number;
  /** Value still missing for a yes (0 when accepted). */
  short: number;
  reasons: string[];
  /** Hard rule broken (the deal can't happen whatever the value). */
  blocked?: string;
}

function playersIn(save: RebuildSave, assets: Asset[]): Player[] {
  return assets.flatMap((a) => (a.kind === "player" ? save.players.filter((p) => p.id === a.id) : []));
}

/** Cap space a team would have after the trade (bonus proration stays with the old team). */
function capAfter(save: RebuildSave, t: number, out: Player[], incoming: Player[]): number {
  const base = (p: Player) => {
    const c = p.k;
    if (!c) return 0;
    return c.base[save.season - c.s] ?? 0;
  };
  const freed = out.reduce((s, p) => s + remainingThisSeason(save, base(p)), 0);
  const added = incoming.reduce((s, p) => s + remainingThisSeason(save, base(p)), 0);
  return capSheet(save, t).space + freed - added;
}

export function hardBlock(save: RebuildSave, o: Offer): string | undefined {
  // One wording for the lock everywhere, with exactly when it lifts (phase.ts).
  if (!tradeWindowOpen(save)) return tradeStatus(save).text;
  if (!o.give.length || !o.get.length) return "Both sides need to send something.";
  const give = playersIn(save, o.give);
  const get = playersIn(save, o.get);
  if (give.some((p) => p.t !== o.from) || get.some((p) => p.t !== o.to)) return "A player in this deal is no longer on that team.";
  if ([...give, ...get].some((p) => p.st === "ps")) return "Practice squad players can't be traded (they'd have to be signed to a 53 first).";
  for (const a of o.give) if (a.kind === "pick" && !save.picks.some((p) => p.own === o.from && p.s === a.s && p.r === a.r && p.o === a.o)) return "You don't own one of those picks anymore.";
  for (const a of o.get) if (a.kind === "pick" && !save.picks.some((p) => p.own === o.to && p.s === a.s && p.r === a.r && p.o === a.o)) return "They don't own one of those picks anymore.";
  // Just-traded rule.
  for (const p of give) {
    const last = [...save.tx].reverse().find((x) => x.k === "trade" && x.s === save.season && x.ids?.includes(p.id));
    if (last && last.t.includes(o.to) && last.t.includes(o.from)) return `${p.n} just came over from the ${save.teams[o.to]?.nick}; they won't take him back this season.`;
  }
  const actFrom = capSheet(save, o.from).active - give.filter((p) => p.st === "act").length + get.filter((p) => p.st === "act").length;
  const actTo = capSheet(save, o.to).active - get.filter((p) => p.st === "act").length + give.filter((p) => p.st === "act").length;
  if (actFrom > rosterMax(save)) return `You'd have ${actFrom} players on the roster (limit ${rosterMax(save)}). Release someone first.`;
  if (actTo > rosterMax(save) + 2) return `The ${save.teams[o.to]?.nick} can't fit that many players.`;
  if (capAfter(save, o.from, give, get) < 0) return `You'd be over the cap by ${fmtMoney(-capAfter(save, o.from, give, get))}. Clear space first or take less salary back.`;
  if (capAfter(save, o.to, get, give) < 0) return `The ${save.teams[o.to]?.nick} don't have the cap room to take that salary.`;
  return undefined;
}

/** The AI side (`o.to`) judges the offer. */
export function evaluate(save: RebuildSave, o: Offer): Verdict {
  const blocked = hardBlock(save, o);
  const ai = o.to;
  const theyGet = packageValue(o.give.map((a) => assetValue(save, a, ai)));
  const theyGive = packageValue(o.get.map((a) => assetValue(save, a, ai)));
  const sandbox = save.settings.sandbox;
  const diff = save.settings.difficulty;
  const margin = sandbox ? 0 : (MARGIN[diff] ?? 1.08);
  const need = theyGive * margin + (theyGive > 0 ? 25 : 0);
  const reasons: string[] = [];
  const mode = teamMode(save, ai);
  const style = gmStyle(save, ai);
  const team = save.teams[ai]?.nick ?? "They";
  const giveP = playersIn(save, o.give);
  const getP = playersIn(save, o.get);

  // Why, in plain words.
  const star = getP.sort((a, b) => b.ovr - a.ovr)[0];
  if (star && star.ovr >= 88 && giveP.every((p) => p.ovr < star.ovr - 6) && o.give.every((a) => a.kind !== "pick" || a.r > 1)) reasons.push(`They won't move a player like ${star.n} without a star or a 1st coming back.`);
  if (giveP.length >= 3 && theyGet < theyGive) reasons.push("Quantity doesn't beat quality: extra pieces count for less.");
  if (mode === "rebuild" && giveP.some((p) => p.age >= 29)) reasons.push(`The ${team} are rebuilding and don't want older players.`);
  if (mode === "contend" && o.give.every((a) => a.kind === "pick") && getP.some((p) => p.ovr >= 80)) reasons.push(`The ${team} are contending; picks don't help them win now.`);
  const badDeal = giveP.find((p) => capHit(p.k, save.season) - marketApy(p.p, p.ovr, p.age, p.exp, capScale(save.cap)) > 6_000 * capScale(save.cap) && yearsLeft(p.k, save.season) >= 2);
  if (badDeal) reasons.push(`${badDeal.n}'s contract (${fmtMoney(capHit(badDeal.k, save.season))} a year) counts against him.`);
  const filled = giveP.find((p) => needAt(save, ai, p.p) < 1);
  if (filled) reasons.push(`They're already deep at ${POS_LABEL[filled.p] ?? filled.p}.`);
  const fills = giveP.find((p) => needAt(save, ai, p.p) > 1.1);
  if (fills) reasons.push(`${fills.n} fills a need for them.`);
  if (style !== "steady") reasons.push(`${GM_LABEL[style]} GM: ${GM_NOTE[style].toLowerCase()}`);

  // What no front office does, however the points add up.
  let never = false;
  if (sense(save) && !sandbox && ai !== save.team) {
    const lone = getP.find((p) => onlyGood(save, p, giveP));
    if (lone) reasons.unshift(`${lone.n} is the only good ${POS_LABEL[lone.p] ?? lone.p} they have.`);
    const old = o.get.some((a) => a.kind === "pick" && a.r === 1) && giveP.length > 0 && tooOldForAFirst(Math.min(...giveP.map((p) => p.age)));
    if (old) reasons.unshift("They won't give a 1st for a player that age.");
    const best = [...giveP].sort((a, b) => b.ovr - a.ovr)[0];
    const many = o.get.filter((a) => a.kind === "pick" && a.r === 1).length > footballFirsts(best);
    if (many) reasons.unshift("They won't put that many 1sts into one deal.");
    never = !!lone || old || many;
  }
  const accept = !blocked && !never && (sandbox || theyGet >= need);
  return { accept, theyGet, theyGive, short: accept ? 0 : Math.max(0, Math.round(need - theyGet)), reasons, ...(blocked ? { blocked } : {}) };
}

/** Plain summary of how close a deal is ("Not close", "Getting there", …). */
export function closeness(v: Verdict): string {
  if (v.blocked) return "Can't be done";
  if (v.accept) return "They'd accept";
  const r = v.theyGet / Math.max(1, v.theyGet + v.short);
  return r >= 0.92 ? "Very close" : r >= 0.75 ? "Getting there" : r >= 0.5 ? "Not close" : "Not interested";
}

// ---------------------------------------------------------------- doing the trade

/**
 * What happens to a player's contract if he is traded right now: the dead money his old team keeps,
 * by season (the signing bonus stays with the team that paid it, and so does the salary already paid
 * this season), and the deal that moves with him. executeTrade books exactly this, and the trade
 * screen shows it before the deal is sent (insight.ts tradeImpact).
 */
export function contractIfTraded(save: RebuildSave, p: Player): { dead: { s: number; amt: number }[]; k: Contract } | null {
  const c = p.k;
  if (!c) return null;
  const share = weeksPaid(save) / REGULAR_WEEKS;
  const i0 = Math.max(0, save.season - c.s);
  const dead: { s: number; amt: number }[] = [];
  for (let i = i0; i < c.base.length; i++) {
    const amt = (c.pro[i] ?? 0) + (i === i0 ? paidSoFar(c, save.season, share) : 0);
    if (amt) dead.push({ s: c.s + i, amt });
  }
  return { dead, k: afterTrade(c, save.season, share) };
}

export function executeTrade(save: RebuildSave, o: Offer): boolean {
  if (hardBlock(save, o)) return false;
  const move = (assets: Asset[], from: number, to: number) => {
    for (const a of assets) {
      if (a.kind === "player") {
        const p = save.players.find((x) => x.id === a.id);
        if (!p) continue;
        const moved = contractIfTraded(save, p);
        if (moved) {
          for (const d of moved.dead) save.dead.push({ t: from, s: d.s, amt: d.amt, id: p.id, n: p.n });
          p.k = moved.k;
        }
        leaderLeft(save, p, from);
        p.t = to;
        // A fresh start: holdouts and trade requests end, Trust starts over with the new team.
        delete p.ho;
        delete p.hw;
        delete p.hwait;
        delete p.td;
        delete p.tr;
        if (p.st === "ir") delete p.irAt;
        if (p.st !== "ir") p.st = "act";
      } else {
        const pk = save.picks.find((x) => x.s === a.s && x.r === a.r && x.o === a.o);
        if (pk) pk.own = to;
      }
    }
  };
  move(o.give, o.from, o.to);
  move(o.get, o.to, o.from);
  const ids = [...o.give, ...o.get].flatMap((a) => (a.kind === "player" ? [a.id] : []));
  const describe = (assets: Asset[]) => assets.map((a) => (a.kind === "player" ? (save.players.find((p) => p.id === a.id)?.n ?? "?") : pickLabel(save, a))).join(", ");
  log(save, "trade", [o.from, o.to], `${save.teams[o.from]?.nick} trade ${describe(o.give)} to the ${save.teams[o.to]?.nick} for ${describe(o.get)}.`, ids);
  for (const t of [o.from, o.to]) if (t !== save.team) save.depth[t] = autoDepth(rosterOf(save, t));
  return true;
}

// ---------------------------------------------------------------- helpers for the user

function userAssets(save: RebuildSave, t: number, exclude: Asset[] = []): Asset[] {
  const used = new Set(exclude.map((a) => (a.kind === "player" ? a.id : pickId(a))));
  const players: Asset[] = rosterOf(save, t)
    .filter((p) => p.st === "act" && !used.has(p.id))
    .map((p) => ({ kind: "player", id: p.id }) as Asset);
  const picks: Asset[] = picksOf(save, t)
    .filter((p) => !used.has(pickId(p)))
    .map((p) => ({ kind: "pick", s: p.s, r: p.r, o: p.o }) as Asset);
  return [...players, ...picks];
}

/**
 * "What would it take?" — add the fewest, cheapest pieces from the user's side
 * that turn a no into a yes. Prefers one asset that covers the gap, then picks
 * over starters. Returns null when nothing reasonable gets there.
 */
export function whatWouldItTake(save: RebuildSave, o: Offer): Offer | null {
  let cur: Offer = { ...o, give: [...o.give], get: [...o.get] };
  for (let step = 0; step < 3; step++) {
    const v = evaluate(save, cur);
    if (v.blocked && !/Both sides/.test(v.blocked)) return null;
    if (v.accept) return step === 0 ? null : cur;
    const options = userAssets(save, cur.from, cur.give)
      .map((a) => ({ a, add: evaluate(save, { ...cur, give: [...cur.give, a] }) }))
      .filter((x) => !x.add.blocked);
    // Smallest single piece that closes the gap.
    const closer = options.filter((x) => x.add.accept).sort((x, y) => assetValue(save, x.a, cur.from) - assetValue(save, y.a, cur.from))[0];
    if (closer) return { ...cur, give: [...cur.give, closer.a] };
    // Otherwise the piece that moves it furthest per value the user loses; protect the user's best starters.
    const best = options
      .filter((x) => x.a.kind === "pick" || (save.players.find((p) => p.id === (x.a as { id: string }).id)?.ovr ?? 99) < 88)
      .sort((x, y) => x.add.short - y.add.short)[0];
    if (!best) return null;
    cur = { ...cur, give: [...cur.give, best.a] };
  }
  return evaluate(save, cur).accept ? cur : null;
}

/**
 * Trade finder: offers from the user's assets that each AI team would accept
 * for one of its players. Builds from the user's spare value first (players
 * who aren't starters, later picks), at most three pieces.
 */
export function findOffersFor(save: RebuildSave, targetId: string, max = 4): Offer[] {
  const target = save.players.find((p) => p.id === targetId);
  if (!target || target.t < 0 || target.t === save.team) return [];
  const base: Offer = { from: save.team, to: target.t, give: [], get: [{ kind: "player", id: target.id }] };
  const pool = userAssets(save, save.team)
    .map((a) => ({ a, v: assetValue(save, a, target.t), own: assetValue(save, a, save.team) }))
    .filter((x) => x.v > 20)
    .sort((x, y) => y.v - y.own * 0.2 - (x.v - x.own * 0.2));
  const out: Offer[] = [];
  const seen = new Set<string>();
  const tryOffer = (give: Asset[]) => {
    const key = give.map((a) => (a.kind === "player" ? a.id : pickId(a))).sort().join("|");
    if (seen.has(key)) return;
    seen.add(key);
    const o = { ...base, give };
    if (evaluate(save, o).accept) out.push(o);
  };
  const top = pool.slice(0, 14);
  for (const x of top) tryOffer([x.a]);
  for (let i = 0; i < top.length && out.length < max * 3; i++) for (let j = i + 1; j < top.length; j++) tryOffer([top[i]!.a, top[j]!.a]);
  for (let i = 0; i < Math.min(8, top.length) && out.length < max * 3; i++)
    for (let j = i + 1; j < Math.min(8, top.length); j++) for (let k = j + 1; k < Math.min(8, top.length); k++) tryOffer([top[i]!.a, top[j]!.a, top[k]!.a]);
  // Cheapest for the user first.
  const cost = (o: Offer) => o.give.reduce((s, a) => s + assetValue(save, a, save.team), 0);
  return out.sort((a, b) => cost(a) - cost(b)).slice(0, max);
}

/** Shop a player: what each team would give for him (their best fair return). */
export function shopPlayer(save: RebuildSave, id: string, max = 6): { team: number; offer: Offer; value: number }[] {
  const p = save.players.find((x) => x.id === id);
  if (!p || p.t !== save.team || !tradeWindowOpen(save)) return [];
  const out: { team: number; offer: Offer; value: number }[] = [];
  for (let t = 0; t < save.teams.length; t++) {
    if (t === save.team) continue;
    const worth = playerValue(save, p, t) / (MARGIN[save.settings.difficulty] ?? 1.08);
    // They offer picks and players they value less than the user would.
    const theirs = userAssets(save, t)
      .map((a) => ({ a, v: assetValue(save, a, t) }))
      .filter((x) => x.v > 15 && x.v <= worth)
      .filter((x) => !sense(save) || (x.a.kind === "pick" ? !(x.a.r === 1 && tooOldForAFirst(p.age)) : !onlyGood(save, save.players.find((q) => q.id === (x.a as { id: string }).id)!, [p])))
      .sort((x, y) => y.v - x.v);
    const give: Asset[] = [];
    for (const x of theirs) {
      if (give.length >= 3) break;
      if (TRADE_SENSE.on && x.a.kind === "pick" && x.a.r === 1 && give.filter((a) => a.kind === "pick" && a.r === 1).length >= footballFirsts(p)) continue;
      const vals = [...give.map((a) => assetValue(save, a, t)), x.v];
      if (packageValue(vals) <= worth) give.push(x.a);
    }
    if (!give.length) continue;
    if (TRADE_SENSE.on && isStar(p.p === "QB", p.ovr) && packageValue(give.map((a) => assetValue(save, a, t))) < worth * THIN) continue;
    // (Points can add up out of three middle picks; nobody sends those for a star. A 1st, or a man who plays.)
    if (TRADE_SENSE.on && isStar(p.p === "QB", p.ovr) && !give.some((a) => (a.kind === "pick" ? a.r === 1 : (save.players.find((q) => q.id === a.id)?.ovr ?? 0) >= 80))) continue;
    const offer: Offer = { from: save.team, to: t, give: [{ kind: "player", id }], get: give };
    if (!evaluate(save, offer).accept) continue;
    out.push({ team: t, offer, value: give.reduce((s, a) => s + assetValue(save, a, save.team), 0) });
  }
  return out.sort((a, b) => b.value - a.value).slice(0, max);
}

// ---------------------------------------------------------------- AI-to-AI trades

/**
 * Before the deadline, AI teams sometimes deal with each other: a contender
 * buys a veteran from a rebuilder for picks. Seeded by week. Roughly 4–8 a season.
 */
export function aiTrades(save: RebuildSave) {
  if (!tradeWindowOpen(save) || save.week < 2) return;
  const rng = makeRng(mixSeed(save.seed, `ai-trades:${save.season}:${save.week}`));
  if (rng.next() > 0.55) return;
  const ai = save.teams.map((_, t) => t).filter((t) => t !== save.team);
  const buyers = ai.filter((t) => teamMode(save, t) === "contend");
  const sellers = ai.filter((t) => teamMode(save, t) === "rebuild");
  if (!buyers.length || !sellers.length) return;
  // A few tries: a contender, a seller, and a veteran worth more to the buyer than to the seller.
  for (let attempt = 0; attempt < 4; attempt++) {
    const buyer = buyers[Math.floor(rng.next() * buyers.length)] as number;
    const seller = sellers[Math.floor(rng.next() * sellers.length)] as number;
    const vet = rosterOf(save, seller)
      .filter((p) => p.st === "act" && p.age >= 26 && p.ovr >= 78 && !p.inj && p.p !== "K" && p.p !== "P" && needAt(save, buyer, p.p) >= 1 && !onlyGood(save, p))
      .map((p) => ({ p, sell: playerValue(save, p, seller), buy: playerValue(save, p, buyer) }))
      .filter((x) => x.buy > x.sell * 1.05)
      .sort((a, b) => b.buy - b.sell - (a.buy - a.sell))[0];
    if (!vet) continue;
    const want = vet.sell * (MARGIN[save.settings.difficulty] ?? 1.08) + 25;
    const picks = picksOf(save, buyer)
      .filter((p) => p.r <= 6 && !(sense(save) && p.r === 1 && tooOldForAFirst(vet.p.age)))
      .map((p) => ({ a: { kind: "pick", s: p.s, r: p.r, o: p.o } as Asset, sv: pickValue(save, p, seller), bv: pickValue(save, p, buyer) }));
    // The cheapest single pick that does it, else the cheapest pair.
    let give: Asset[] | null = null;
    const single = picks.filter((x) => x.sv >= want).sort((a, b) => a.bv - b.bv)[0];
    if (single) give = [single.a];
    else {
      let best: { g: Asset[]; cost: number } | null = null;
      for (let i = 0; i < picks.length; i++)
        for (let j = i + 1; j < picks.length; j++) {
          const x = picks[i]!;
          const y = picks[j]!;
          if (packageValue([x.sv, y.sv]) < want) continue;
          const cost = x.bv + y.bv;
          if (!best || cost < best.cost) best = { g: [x.a, y.a], cost };
        }
      if (best) give = best.g;
    }
    if (!give) continue;
    const offer: Offer = { from: buyer, to: seller, give, get: [{ kind: "player", id: vet.p.id }] };
    if (!evaluate(save, offer).accept) continue;
    // The buyer must still think it's worth it.
    if (vet.buy < packageValue(give.map((a) => assetValue(save, a, buyer))) * 0.95) continue;
    executeTrade(save, offer);
    return;
  }
}
