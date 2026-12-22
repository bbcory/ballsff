/**
 * Rebuild NHL — the trade desk. Pure, seeded.
 *
 * One value scale for players, prospects and picks. A team's direction (buying, holding,
 * selling) comes from the standings and its roster, and changes what it wants. Every answer
 * carries its reasons in plain words, and a contract that costs more than the player is
 * worth has negative value: taking one on is something a team gets paid for.
 */
import { capHit, capSheet, clauseOf, dailyBooks, rosterMax, yearsLeft } from "./office";
import { direction, heatOf, outlookOvr, worth } from "./market";
import { note, pushNews, say } from "./news";
import { hashId } from "./ratings";
import { CONTRACT_MAX, RETAIN_MAX_CAP_SHARE, RETAIN_MAX_CONTRACTS, RETAIN_MAX_PCT } from "./rules";
import { leagueOrder, standings, type HSave } from "./season";
import { potentialRead } from "./traits";
import { isF, type HPick, type HPlayer, type HTeam } from "./types";

export type Asset = { k: "p"; id: string; /** Percent of his pay the sending team keeps. */ ret?: number } | { k: "k"; y: number; r: number; o: number };
export interface Offer {
  /** Team a (you, usually) and team b, and what each gives. */
  a: number;
  b: number;
  aGive: Asset[];
  bGive: Asset[];
}
export type Mode = "buy" | "hold" | "sell";

export function teamMode(save: HSave, t: number): Mode {
  const d = direction(save, t);
  return d > 0 ? "buy" : d < 0 ? "sell" : "hold";
}
export const MODE_TEXT: Record<Mode, string> = { buy: "Buying: in the race and looking for help now", hold: "Holding: in the middle, listening", sell: "Selling: out of the race and after picks and prospects" };

// ---------------------------------------------------------------- values

const curve = (ovr: number) => Math.pow(Math.max(0, ovr - 62), 2.2);
/** Value points for each $1M a contract is under (or over) what the player is worth, per season. */
const PER_MILLION = 42;

/** What a draft pick is worth. The slot is guessed from where its team sits in the standings. */
export function pickValue(save: HSave, pk: HPick): number {
  const order = leagueOrder(standings(save)).map((r) => r.t);
  // 0 = best team (picks last), 1 = worst (picks first); pulled toward the middle for drafts further off.
  let pos = order.indexOf(pk.o) / Math.max(1, order.length - 1);
  const ahead = Math.max(0, pk.y - save.season);
  pos = 0.5 + (pos - 0.5) * (ahead === 0 ? 0.8 : ahead === 1 ? 0.45 : 0.25);
  // Once the order is set the slot is known.
  if (pk.n != null) pos = 1 - (((pk.n - 1) % order.length) / Math.max(1, order.length - 1));
  const base = [0, 620, 215, 110, 62, 38, 24, 15][pk.r] ?? 10;
  const slope = pk.r === 1 ? 1 + (pos - 0.5) * 1.9 + Math.max(0, pos - 0.8) * 4 : 1 + (pos - 0.5) * 0.5;
  return Math.round(base * slope * Math.pow(0.9, ahead));
}

/** What a player is worth as an asset, before the receiving team's own wants are applied. */
export function playerValue(save: HSave, p: HPlayer, retPct = 0): number {
  const season = save.season;
  const now = curve(p.ovr);
  const later = curve(outlookOvr(save, p, 3));
  const age = p.age;
  let v: number;
  if (!p.k && p.st === "out") {
    // An unsigned prospect: his ceiling, discounted for how far off and how uncertain he is.
    const read = potentialRead(save, p);
    v = curve(read.mid) * 0.34 * Math.pow(0.93, Math.max(0, age - 19));
    return Math.round(v);
  }
  v = age <= 24 ? 0.4 * now + 0.6 * later : age <= 29 ? 0.75 * now + 0.25 * later : now * Math.pow(0.86, age - 29);
  if (p.p === "G") v *= 0.78;
  // The contract: how many seasons of him you get, and what they cost against what he's worth.
  const left = Math.max(0, yearsLeft(p, season));
  const share = save.phase === "offseason" ? 1 : Math.max(0.15, (save.end - save.day) / (save.end + 1));
  let surplus = 0;
  for (let i = 0; i < left; i++) {
    const hit = capHit(p, season + i) * (1 - retPct / 100);
    const w = worth(Math.round(outlookOvr(save, p, i)), p.p, season + i, heatOf(save));
    surplus += ((w - hit) / 1000) * PER_MILLION * (i === 0 ? share : Math.pow(0.9, i));
  }
  // Years of control are worth something on top of the price.
  const control = Math.min(4, left - 1 + (p.k?.ex === "R" ? 1.5 : 0));
  v = v * (0.55 + 0.11 * Math.max(0, control)) * (left <= 1 && p.k?.ex === "U" ? 0.6 + 0.4 * share : 1) + surplus;
  return Math.round(v);
}

/** What an asset is worth to the team receiving it. */
export function assetValue(save: HSave, a: Asset, to: number, from: number): number {
  const mode = teamMode(save, to);
  if (a.k === "k") {
    const pk = save.picks.find((x) => x.y === a.y && x.r === a.r && x.o === a.o);
    if (!pk) return 0;
    return Math.round(pickValue(save, pk) * (mode === "sell" ? 1.2 : mode === "buy" ? 0.85 : 1));
  }
  const p = save.players.find((q) => q.id === a.id);
  if (!p) return 0;
  let v = playerValue(save, p, a.ret ?? 0);
  if (v > 0) {
    if (mode === "buy") v *= p.age >= 25 && p.ovr >= 76 ? 1.15 : p.st === "out" ? 0.8 : 1;
    if (mode === "sell") v *= p.age <= 24 ? 1.2 : p.age >= 29 ? 0.65 : 1;
    // A position they are full at is worth less to them.
    const depth = save.players.filter((q) => q.t === to && q.st === "nhl" && q.ovr >= p.ovr && (p.p === "G" ? q.p === "G" : p.p === "D" ? q.p === "D" : isF(q.p))).length;
    if (p.p === "G" && depth >= 2) v *= 0.45;
    else if (p.p === "D" && depth >= 6) v *= 0.7;
    else if (isF(p.p) && depth >= 12) v *= 0.7;
  }
  void from;
  return Math.round(v);
}

/** A package is worth less than the sum of its parts: the second piece counts for less than the first, and so on. */
function packageValue(values: number[]): number {
  const pos = values.filter((v) => v > 0).sort((a, b) => b - a);
  const neg = values.filter((v) => v <= 0).reduce((s, v) => s + v, 0);
  const w = [1, 0.85, 0.7, 0.55, 0.42, 0.32, 0.25];
  return pos.reduce((s, v, i) => s + v * (w[i] ?? 0.2), 0) + neg;
}

// ---------------------------------------------------------------- judging an offer

export interface Answer {
  ok: boolean;
  /** Rules that stop the trade outright. */
  blocks: string[];
  /** Why the other team says yes or no, most important first. */
  reasons: string[];
  /** What they get and give, on the value scale. */
  get: number;
  give: number;
  /** How far the offer is from a yes (positive = they want more). */
  short: number;
}

const playerOf = (save: HSave, id: string) => save.players.find((q) => q.id === id);
const Name = (save: HSave, t: number) => `The ${(save.teams[t] as HTeam).nick}`;
const name = (save: HSave, t: number) => `the ${(save.teams[t] as HTeam).nick}`;

/** Would he waive his clause to go there? Returns the reason when he won't. */
function clauseBlock(save: HSave, p: HPlayer, to: number): string | null {
  const c = clauseOf(p, save.season);
  if (!c) return null;
  const mode = teamMode(save, to);
  const roll = (hashId(`${save.seed}:${p.id}:${to}:waive:${save.season}`) % 100) / 100;
  if (c === "M") return roll < (mode === "buy" ? 0.25 : mode === "hold" ? 0.45 : 0.7) ? `${p.n} has a no-trade list and ${name(save, to)} are on it.` : null;
  const unhappy = (p.mo ?? 60) < 45 || p.tr;
  const willing = mode === "buy" ? (unhappy ? 0.85 : 0.4) : unhappy ? 0.4 : 0.1;
  return roll < willing ? null : `${p.n} has a ${c === "NMC" ? "no-move" : "no-trade"} clause and won't waive it to go to ${name(save, to)}${mode === "buy" ? "" : ", a team that isn't contending"}.`;
}

/** Rules that stop a trade regardless of value. */
export function hardBlocks(save: HSave, o: Offer): string[] {
  const out: string[] = [];
  if (save.phase === "season" && save.day > save.deadline) out.push("The trade deadline has passed. Trades open again after the season.");
  if (save.phase === "playoffs") out.push("No trades during the playoffs.");
  for (const [from, to, gives] of [[o.a, o.b, o.aGive], [o.b, o.a, o.bGive]] as [number, number, Asset[]][]) {
    for (const a of gives) {
      if (a.k !== "p") continue;
      const p = playerOf(save, a.id);
      if (!p || p.t !== from) {
        out.push("A player in the offer has moved.");
        continue;
      }
      const c = clauseBlock(save, p, to);
      if (c) out.push(c);
      if ((a.ret ?? 0) > RETAIN_MAX_PCT) out.push("A team can keep at most half of a player's pay.");
      if (a.ret && !p.k) out.push(`${p.n} has no contract to keep pay on.`);
    }
    // Kept-salary limits for the sending team.
    const keeping = gives.filter((a) => a.k === "p" && (a.ret ?? 0) > 0) as { k: "p"; id: string; ret?: number }[];
    if (keeping.length) {
      const already = save.dead.filter((d) => d.t === from && d.n.includes("(kept salary)") && (d.amt[save.season - d.s] ?? 0) > 0);
      if (already.length + keeping.length > RETAIN_MAX_CONTRACTS) out.push(`${Name(save, from)} would be keeping pay on more than ${RETAIN_MAX_CONTRACTS} contracts.`);
      const sum = already.reduce((s, d) => s + (d.amt[save.season - d.s] ?? 0), 0) + keeping.reduce((s, a) => s + (capHit(playerOf(save, a.id) as HPlayer, save.season) * (a.ret ?? 0)) / 100, 0);
      if (sum > save.cap * RETAIN_MAX_CAP_SHARE) out.push(`${Name(save, from)} would be keeping more than 15% of the cap in other teams' pay.`);
    }
  }
  // Cap, roster and contract limits after the trade.
  for (const [t, gets, gives] of [[o.a, o.bGive, o.aGive], [o.b, o.aGive, o.bGive]] as [number, Asset[], Asset[]][]) {
    const hitOf = (list: Asset[], inbound: boolean) =>
      list.reduce((s, a) => {
        if (a.k !== "p") return s;
        const p = playerOf(save, a.id);
        if (!p || !(p.st === "nhl" || p.st === "ir" || p.st === "ltir")) return s;
        const full = capHit(p, save.season);
        return s + (inbound ? full * (1 - (a.ret ?? 0) / 100) : full * (1 - (a.ret ?? 0) / 100));
      }, 0);
    const sheet = capSheet(save, t);
    const net = hitOf(gets, true) - hitOf(gives, false);
    if (net > 0 && net > sheet.canAdd) out.push(`${Name(save, t)} would be ${fmtK(net - sheet.canAdd)} over the cap.`);
    const books = dailyBooks(save, t);
    const count = (list: Asset[], f: (p: HPlayer) => boolean) => list.filter((a) => a.k === "p" && f(playerOf(save, a.id) as HPlayer)).length;
    const contracts = books.contracts + count(gets, (p) => !!p?.k) - count(gives, (p) => !!p?.k);
    if (contracts > CONTRACT_MAX) out.push(`${Name(save, t)} would have ${contracts} contracts. The limit is 50.`);
    const nhl = books.nhl + count(gets, (p) => p?.st === "nhl") - count(gives, (p) => p?.st === "nhl");
    if (t === save.team && nhl > rosterMax(save)) out.push(`You'd have ${nhl} players on the NHL roster. Send someone down first, or include another player.`);
  }
  return [...new Set(out)];
}
const fmtK = (k: number) => (Math.abs(k) >= 1000 ? `$${(k / 1000).toFixed(2).replace(/\.?0+$/, "")}M` : `$${Math.round(k)}K`);

const MARGIN: Record<string, number> = { casual: -0.04, realistic: 0.05, shark: 0.12, sandbox: -1 };

/** The other team's answer to an offer, with its reasons. `side` is the team answering (default: team b). */
export function evaluate(save: HSave, o: Offer, side: "a" | "b" = "b"): Answer {
  const me = side === "b" ? o.b : o.a;
  const them = side === "b" ? o.a : o.b;
  const gets = side === "b" ? o.aGive : o.bGive;
  const gives = side === "b" ? o.bGive : o.aGive;
  const blocks = hardBlocks(save, o);
  const getVals = gets.map((a) => assetValue(save, a, me, them));
  // What they give up is valued as they value it themselves, plus the cost of any pay they keep.
  const giveVals = gives.map((a) => {
    let v = assetValue(save, a, me, me);
    if (a.k === "p" && a.ret) {
      const p = playerOf(save, a.id) as HPlayer;
      v = playerValue(save, p) + ((capHit(p, save.season) * a.ret) / 100 / 1000) * PER_MILLION * Math.max(1, yearsLeft(p, save.season)) * 0.8;
    }
    return v;
  });
  const get = Math.round(packageValue(getVals));
  const give = Math.round(giveVals.filter((v) => v > 0).reduce((s, v) => s + v, 0) + giveVals.filter((v) => v <= 0).reduce((s, v) => s + v, 0));
  const margin = MARGIN[save.settings.diff] ?? 0.05;
  const need = give > 0 ? give * (1 + margin) : give;
  const reasons: string[] = [];
  const mode = teamMode(save, me);
  const myName = name(save, me);
  // Reasons that come from who they are.
  const bestOut = gives.map((a, i) => ({ a, v: giveVals[i] as number })).sort((x, y) => y.v - x.v)[0];
  const bestIn = getVals.length ? Math.max(...getVals) : 0;
  let veto = false;
  if (bestOut && bestOut.a.k === "p") {
    const p = playerOf(save, bestOut.a.id) as HPlayer;
    const futuresOnly = gets.every((a) => a.k === "k" || (playerOf(save, (a as { id: string }).id)?.st === "out"));
    if (mode === "buy" && p.st === "nhl" && p.ovr >= 78 && futuresOnly && gets.length > 0) {
      reasons.push(`${myName} are in the race. They won't move ${p.n} for picks and prospects.`);
      veto = true;
    }
    // Stars cost stars: one piece has to carry real weight, however many smaller pieces come with it.
    if (p.ovr >= 88 && bestIn < bestOut.v * 0.45) {
      reasons.push(`For a player like ${p.n} they want one piece that matters, not a pile of smaller ones.`);
      veto = true;
    }
  }
  for (let i = 0; i < gets.length; i++) {
    const a = gets[i] as Asset;
    if (a.k !== "p") continue;
    const p = playerOf(save, a.id) as HPlayer;
    const v = getVals[i] as number;
    if (v < 0) reasons.push(`${p.n}'s contract costs more than he's worth to them. They'd need something extra to take it on.`);
    else if (mode === "sell" && p.age >= 29 && p.ovr < 86) reasons.push(`${myName} are selling. A ${p.age}-year-old doesn't help them.`);
    else if (p.p === "G" && save.players.filter((q) => q.t === me && q.st === "nhl" && q.p === "G" && q.ovr >= p.ovr).length >= 2) reasons.push(`${myName} already have two goalies they like better.`);
  }
  const short = Math.round(need - get);
  const ok = !blocks.length && !veto && get >= need && (gets.length > 0 || give <= 0);
  if (ok) {
    if (mode === "sell" && gets.some((a) => a.k === "k")) reasons.unshift(`${myName} are selling and like the picks.`);
    else if (mode === "buy" && gets.some((a) => a.k === "p" && (playerOf(save, a.id)?.ovr ?? 0) >= 78)) reasons.unshift(`${myName} are in the race and this helps them now.`);
    else reasons.unshift("They think it's fair value.");
  } else if (!veto && !blocks.length) {
    const pct = give > 0 ? get / give : 0;
    reasons.push(pct < 0.5 ? "It isn't close. They'd want a lot more." : pct < 0.85 ? "Not enough. They'd want a real piece added." : "Close. A small piece more would do it.");
  }
  return { ok, blocks, reasons: [...new Set(reasons)], get, give, short };
}

// ---------------------------------------------------------------- doing the trade

export interface TradeRecord {
  s: number;
  d: number;
  a: number;
  b: number;
  /** What each side received, as text lines. */
  aGot: string[];
  bGot: string[];
  why?: string;
}

function describe(save: HSave, a: Asset): string {
  if (a.k === "k") return `a ${a.y} ${["1st", "2nd", "3rd"][a.r - 1] ?? `${a.r}th`}-round pick${a.o >= 0 ? ` (${(save.teams[a.o] as HTeam).ab})` : ""}`;
  const p = playerOf(save, a.id);
  return `${p?.n ?? "a player"}${a.ret ? ` (${a.ret}% of his pay kept)` : ""}`;
}

/** Move everything. Call only after evaluate says yes (or for a computer-to-computer deal). */
export function executeTrade(save: HSave, o: Offer, why?: string): TradeRecord {
  const rec: TradeRecord = { s: save.season, d: save.day, a: o.a, b: o.b, aGot: o.bGive.map((x) => describe(save, x)), bGot: o.aGive.map((x) => describe(save, x)), ...(why ? { why } : {}) };
  for (const [from, to, gives] of [[o.a, o.b, o.aGive], [o.b, o.a, o.bGive]] as [number, number, Asset[]][]) {
    for (const a of gives) {
      if (a.k === "k") {
        const pk = save.picks.find((x) => x.y === a.y && x.r === a.r && x.o === a.o);
        if (pk) pk.t = to;
        continue;
      }
      const p = playerOf(save, a.id);
      if (!p) continue;
      if (a.ret && p.k) {
        // The sending team keeps part of every remaining year; the player's own cap hit drops by that part.
        const ix = save.season - p.k.s;
        const amt = p.k.cap.slice(ix).map((c) => Math.round((c * (a.ret as number)) / 100));
        save.dead.push({ t: from, n: `${p.n} (kept salary)`, s: save.season, amt });
        p.k = { ...p.k, cap: p.k.cap.map((c, i) => (i >= ix ? c - (amt[i - ix] as number) : c)) };
      }
      p.t = to;
      p.at = save.day;
      delete p.tr;
      delete p.pr;
      delete p.mo;
      if (p.st === "ir" || p.st === "ltir") p.st = p.inj ? p.st : "nhl";
      save.waivers = save.waivers.filter((w) => w.id !== p.id);
    }
  }
  const log = (save.tradeLog ??= []);
  log.push(rec);
  if (log.length > 120) log.splice(0, log.length - 120);
  const text = `${Name(save, o.a)} get ${rec.aGot.join(", ").replace(/, ([^,]*)$/, " and $1") || "nothing"}. ${Name(save, o.b)} get ${rec.bGot.join(", ").replace(/, ([^,]*)$/, " and $1") || "nothing"}.${why ? ` ${why}` : ""}`;
  pushNews(save, note(save, "trade", text, o.a));
  return rec;
}

// ---------------------------------------------------------------- help for the user

/** Everything a team could put in a trade. */
export function tradeAssets(save: HSave, t: number): Asset[] {
  const out: Asset[] = [];
  for (const p of save.players) if (p.t === t && p.st !== "ret" && p.st !== "dp") out.push({ k: "p", id: p.id });
  for (const pk of save.picks) if (pk.t === t && pk.y >= save.season) out.push({ k: "k", y: pk.y, r: pk.r, o: pk.o });
  return out;
}

/** What it would take from your side to get a player: the smallest package of your picks and prospects they'd say yes to. */
export function whatWouldItTake(save: HSave, id: string): { offer: Offer; answer: Answer } | null {
  const p = playerOf(save, id);
  if (!p || p.t < 0 || p.t === save.team) return null;
  const b = p.t;
  const mine = tradeAssets(save, save.team)
    .map((a) => ({ a, v: assetValue(save, a, b, save.team) }))
    .filter((x) => x.v > 0 && !(x.a.k === "p" && (playerOf(save, x.a.id)?.ovr ?? 0) >= 84))
    .sort((x, y) => y.v - x.v);
  const offer: Offer = { a: save.team, b, aGive: [], bGive: [{ k: "p", id }] };
  let ans = evaluate(save, offer);
  if (ans.blocks.length) return { offer, answer: ans };
  // Start from the piece closest to what's needed, then add small ones.
  let guard = 0;
  while (!ans.ok && guard++ < 5) {
    const need = ans.short;
    const pool = mine.filter((x) => !offer.aGive.includes(x.a));
    const pick = pool.filter((x) => x.v >= need * 0.9).sort((x, y) => x.v - y.v)[0] ?? pool[0];
    if (!pick) break;
    offer.aGive.push(pick.a);
    ans = evaluate(save, offer);
  }
  return { offer, answer: ans };
}

/** Shop one of your players: what each interested team would give for him. */
export function shopPlayer(save: HSave, id: string): { t: number; offer: Offer; mode: Mode; why: string }[] {
  const p = playerOf(save, id);
  if (!p || p.t !== save.team) return [];
  const out: { t: number; offer: Offer; mode: Mode; why: string; v: number }[] = [];
  for (let t = 0; t < save.teams.length; t++) {
    if (t === save.team) continue;
    const want = assetValue(save, { k: "p", id }, t, save.team);
    if (want <= 20) continue;
    const offer: Offer = { a: save.team, b: t, aGive: [{ k: "p", id }], bGive: [] };
    if (hardBlocks(save, offer).length) continue;
    // They pay with picks first, then prospects, up to what he's worth to them (less their margin).
    const budget = want * 0.92;
    const theirs = tradeAssets(save, t)
      .filter((a) => a.k === "k" || playerOf(save, a.id)?.st === "out" || (playerOf(save, a.id)?.st === "ahl" && (playerOf(save, a.id)?.age ?? 30) <= 24))
      .map((a) => ({ a, v: assetValue(save, a, t, t) }))
      .filter((x) => x.v > 0)
      .sort((x, y) => y.v - x.v);
    let spent = 0;
    for (const x of theirs) {
      if (offer.bGive.length >= 3) break;
      if (spent + x.v <= budget) {
        offer.bGive.push(x.a);
        spent += x.v;
      }
    }
    if (!offer.bGive.length) continue;
    const mode = teamMode(save, t);
    const slotText = p.p === "G" ? "in goal" : p.p === "D" ? "on defense" : "up front";
    out.push({ t, offer, mode, v: spent, why: mode === "buy" ? `${Name(save, t)} are in the race and want help ${slotText}.` : mode === "sell" ? `${Name(save, t)} are building and like his age and contract.` : `${Name(save, t)} see a fit ${slotText}.` });
  }
  return out.sort((a, b) => b.v - a.v).slice(0, 5).map(({ v: _v, ...rest }) => rest);
}

// ---------------------------------------------------------------- computer teams trading with each other

/**
 * The computer teams' trade market. A seller moves a veteran on an expiring deal to a buyer that
 * needs his position, for picks. The pace follows the real league: quiet early, busy near the deadline.
 */
export function aiTrades(save: HSave): TradeRecord[] {
  const out: TradeRecord[] = [];
  if (save.phase !== "season" || save.day > save.deadline) return out;
  const toDeadline = save.deadline - save.day;
  const chance = toDeadline <= 1 ? 1 : toDeadline <= 7 ? 0.55 : toDeadline <= 30 ? 0.2 : 0.09;
  const roll = (hashId(`${save.seed}:ait:${save.season}:${save.day}`) % 1000) / 1000;
  if (roll >= chance) return out;
  const deals = toDeadline <= 1 ? 8 : toDeadline <= 7 ? 2 : 1;
  const sellers = save.teams.map((_, t) => t).filter((t) => t !== save.team && teamMode(save, t) === "sell");
  const buyers = save.teams.map((_, t) => t).filter((t) => t !== save.team && teamMode(save, t) === "buy");
  if (!sellers.length || !buyers.length) return out;
  for (let n = 0; n < deals; n++) {
    const seller = sellers[hashId(`${save.seed}:sel:${save.day}:${n}`) % sellers.length] as number;
    const rentals = save.players
      .filter((p) => p.t === seller && p.st === "nhl" && !p.inj && p.age >= 26 && p.ovr >= 75 && p.k && yearsLeft(p, save.season) <= (p.ovr >= 82 && p.ovr < 88 ? 3 : 1) && (p.at ?? -99) < save.day - 20)
      .sort((a, b) => b.ovr - a.ovr);
    const p = rentals[hashId(`${save.seed}:rent:${save.day}:${n}`) % Math.max(1, Math.min(3, rentals.length))];
    if (!p) continue;
    let done = false;
    for (const buyer of [...buyers].sort((x, y) => (hashId(`${save.seed}:${save.day}:${n}:${x}`) % 100) - (hashId(`${save.seed}:${save.day}:${n}:${y}`) % 100))) {
      const want = assetValue(save, { k: "p", id: p.id }, buyer, seller);
      if (want < 60) continue;
      // Keep pay when the buyer is tight to the cap.
      const sheet = capSheet(save, buyer);
      const hit = capHit(p, save.season);
      const ret = hit > sheet.canAdd ? (hit * 0.5 <= sheet.canAdd ? 50 : -1) : 0;
      if (ret < 0) continue;
      const give: Asset = { k: "p", id: p.id, ...(ret ? { ret } : {}) };
      const offer: Offer = { a: seller, b: buyer, aGive: [give], bGive: [] };
      if (hardBlocks(save, offer).length) continue;
      const price = assetValue(save, give, buyer, seller) * 0.9;
      const picks = save.picks
        .filter((x) => x.t === buyer && x.y >= save.season)
        .map((x) => ({ x, v: pickValue(save, x) }))
        .sort((a, b) => b.v - a.v);
      let spent = 0;
      for (const c of picks) {
        if (offer.bGive.length >= 2) break;
        if (spent + c.v <= price * 1.05 && (c.v >= price * 0.35 || offer.bGive.length)) {
          offer.bGive.push({ k: "k", y: c.x.y, r: c.x.r, o: c.x.o });
          spent += c.v;
        }
      }
      if (!offer.bGive.length || spent < price * 0.6) continue;
      const need = p.p === "G" ? "a goalie" : p.p === "D" ? "help on defense" : p.ovr >= 86 ? "a scorer up front" : "scoring depth";
      const last = yearsLeft(p, save.season) <= 1;
      const why = say(save, `aiw:${save.day}:${n}`, [
        `${Name(save, seller)} are out of the race${last ? ` and ${p.n}'s deal is nearly up` : ""}. ${Name(save, buyer)} needed ${need}.`,
        `${Name(save, buyer)} are pushing for the playoffs and wanted ${need}. ${Name(save, seller)} ${last ? "took picks for a player they weren't keeping" : "are starting over and took the picks"}.`,
        `${Name(save, seller)} are selling. ${Name(save, buyer)} get ${need} for the run.`,
      ]);
      out.push(executeTrade(save, offer, why));
      done = true;
      break;
    }
    if (!done) continue;
  }
  return out;
}
