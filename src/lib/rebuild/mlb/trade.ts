/**
 * Rebuild MLB — the trade desk. Pure.
 *
 * One value scale for every asset: what a player should produce while a club controls him, priced at
 * the market rate, less what he is paid (money.ts surplusValue). On top of that each club has a
 * direction (buying, holding, selling) read from the standings and its roster, and a real question of
 * fit: a player who would sit behind someone better is worth less to that club.
 *
 * Every answer comes with reasons a person can read, and hard rules come back as blocks: the deadline,
 * no-trade rights, ten-and-five rights, a full 40-man. The known tricks from other games are closed:
 * a star can't be had for a bench player (stars and top prospects are valued steeply and a contender
 * won't move a core player for futures), and a pile of small pieces is worth less than its sum.
 */
import { makeRng, mixSeed } from "../../games/rng";
import type { TeamCard } from "./lineup";
import { controlThrough, fmtMoney, payrollOf, salaryIn, surplusValue, warFromOvr, yearsLeft } from "./money";
import { ageIn } from "./ratings";
import { aiRoster, fortyCount, getPlayer, logMove, makeFortyRoom, moved, orgOf, refreshCard, serviceYears } from "./roster";
import { RULES, keyDays } from "./rules";
import { gamesBack, pctOf, seedsOf, type MlbSave } from "./season";
import { isPitcherPos, type MPlayer, type MPos } from "./types";

export type Mode = "buy" | "hold" | "sell";
export const MODE_LABEL: Record<Mode, string> = { buy: "Buying", hold: "Holding", sell: "Selling" };
/** How much extra value a club wants before it says yes, by difficulty. */
export const MARGIN: Record<string, number> = { casual: -0.06, realistic: 0.04, shark: 0.12, sandbox: -10 };

/** A club's strength: wins above replacement of its lineup, rotation and bullpen as the card stands. */
export function clubStrength(save: MlbSave, t: number): number {
  const card = save.cards[t] as TeamCard | undefined;
  if (!card) return 0;
  let war = 0;
  for (const [id] of card.vr) { const p = getPlayer(save, id); if (p) war += warFromOvr(p.ovr, p); }
  for (const id of card.rot) { const p = getPlayer(save, id); if (p) war += warFromOvr(p.ovr, { p: "SP" }); }
  for (const [id] of card.pen.slice(0, 5)) { const p = getPlayer(save, id); if (p) war += warFromOvr(p.ovr, { p: "RP" }); }
  return war;
}

const strengthRank = (save: MlbSave, t: number) => {
  const s = save.teams.map((_, i) => clubStrength(save, i));
  return s.filter((x) => x > (s[t] as number)).length + 1;
};

/** Buying, holding or selling, with the reason in plain words. */
export function teamMode(save: MlbSave, t: number): { mode: Mode; why: string } {
  const team = save.teams[t];
  if (!team) return { mode: "hold", why: "" };
  const r = save.rec[t];
  if (save.phase === "season" && r && r.gp >= 50) {
    const seeds = seedsOf(save, team.lg);
    const inSpot = seeds.includes(t);
    const last = seeds[5] as number;
    const back = inSpot ? 0 : gamesBack(save, t, last);
    const left = 162 - r.gp;
    if (inSpot) return { mode: "buy", why: `In a playoff spot at ${r.w}-${r.l}.` };
    if (back <= 3.5) return { mode: "buy", why: back <= 0 ? "Level with the last playoff spot." : `${back} game${back === 1 ? "" : "s"} out of a playoff spot.` };
    if (back >= 8 || (back >= 6 && left < 60)) return { mode: "sell", why: `${back} games out of a playoff spot with ${left} to play.` };
    return { mode: "hold", why: `${back} games out of a playoff spot.` };
  }
  const rank = strengthRank(save, t);
  if (rank <= 11) return { mode: "buy", why: `One of the stronger rosters in the league (${rank}${rank === 1 ? "st" : rank === 2 ? "nd" : rank === 3 ? "rd" : "th"}).` };
  if (rank >= 21) return { mode: "sell", why: "Building for later seasons." };
  return { mode: "hold", why: "Could go either way this year." };
}

/** Who a player would push out of a club's plans, and how much better he is (wins a season). */
export function fit(save: MlbSave, t: number, p: MPlayer): { upgrade: number; over?: MPlayer | undefined } {
  const card = save.cards[t] as TeamCard | undefined;
  if (!card) return { upgrade: 2 };
  const mine = warFromOvr(p.ovr, p);
  if (p.p === "SP") {
    const fifth = getPlayer(save, card.rot[4]);
    return { upgrade: mine - (fifth ? warFromOvr(fifth.ovr, { p: "SP" }) : 0), over: fifth };
  }
  if (p.p === "RP") {
    const fourth = getPlayer(save, card.pen[3]?.[0]);
    return { upgrade: (mine - (fourth ? warFromOvr(fourth.ovr, { p: "RP" }) : 0)) * 2, over: fourth };
  }
  const spots: MPos[] = [p.p, ...(p.ps ?? []), "DH"];
  let best = -9;
  let over: MPlayer | undefined;
  for (const [id, pos] of card.vr) {
    if (!spots.includes(pos)) continue;
    const cur = getPlayer(save, id);
    if (!cur) continue;
    const up = mine - warFromOvr(cur.ovr, cur) - (pos === "DH" && p.p !== "DH" ? 0.4 : 0);
    if (up > best) (best = up), (over = cur);
  }
  return { upgrade: best === -9 ? 2 : best, over };
}

/** What a player is worth to one club ($K), with a note when the club's direction or roster changes the number. */
export function valueTo(save: MlbSave, t: number, p: MPlayer, coming: boolean): { v: number; note?: string | undefined } {
  const base = surplusValue(save, p);
  const { mode } = teamMode(save, t);
  const ready = p.r40 && p.ovr >= 62 && (p.lv === 0 || p.sv > 0);
  const control = yearsLeft(p, save.season) + (p.c?.k !== "deal" ? Math.max(0, RULES.freeAgencyYears - Math.floor(serviceYears(p)) - 1) : 0);
  let v = base;
  let note: string | undefined;
  if (coming) {
    if (ready) {
      const f = fit(save, t, p);
      if (f.upgrade < 0.3) {
        v = base > 0 ? base * 0.5 : base;
        note = `We have nowhere to play another ${isPitcherPos(p.p) ? (p.p === "SP" ? "starter" : "reliever") : p.p === "DH" ? "designated hitter" : p.p}${f.over ? ` ahead of ${f.over.n}` : ""}.`;
      } else if (mode === "buy") v = base + Math.min(f.upgrade, 4) * 2200;
      if (mode === "sell" && control <= 0 && p.c) {
        v = Math.min(v, base * 0.35);
        note = `${p.n} is a free agent after the season. We're building for later, so he doesn't help us.`;
      }
    } else if (mode === "sell") v = base * 1.12;
    else if (mode === "buy") v = base * 0.92;
    // An overpaid player is a cost to take on.
    if (base < 0 && p.c?.k === "deal") note = `${p.n} is owed more than he's worth on the field (${fmtMoney(salaryIn(p, save.season))} this year).`;
  } else {
    // Giving him up.
    if (mode === "buy" && ready) {
      const core = orgOf(save, t).filter((x) => x.lv === 0 && x.r40).sort((a, b) => warFromOvr(b.ovr, b) - warFromOvr(a.ovr, a)).slice(0, 8);
      if (core.includes(p)) {
        v = Math.max(base * 1.35, base + 9000);
        note = `We're trying to win now. ${p.n} is a big part of that.`;
      }
    } else if (mode === "sell" && ready && control <= 0) v = base * 0.85;
    if (!ready && p.pot >= 80 && ageIn(p.bd, save.season) <= 24) v = Math.max(v, base * 1.15);
  }
  return { v: Math.round(v), note };
}

export interface Deal {
  /** Your club and the other club. */
  a: number;
  b: number;
  /** Player ids each side sends. */
  fromA: string[];
  fromB: string[];
  /** Money `a` sends with its players this season ($K). */
  cash?: number;
}
export interface Verdict {
  ok: boolean;
  /** How far short the offer is in the other club's eyes ($K; 0 when they would do it). */
  gap: number;
  /** Their side of the story, most important first. */
  reasons: string[];
  /** Rules that stop the deal whatever the value. */
  blocks: string[];
  /** What each side is worth to them ($K). */
  get: number;
  give: number;
}

/** A pile of small pieces is worth less than its sum: the best asset counts in full, each one after it a little less. */
function packageValue(vals: number[]): number {
  const pos = vals.filter((v) => v > 0).sort((x, y) => y - x);
  const neg = vals.filter((v) => v <= 0);
  let total = 0;
  pos.forEach((v, i) => (total += v * Math.pow(0.9, i)));
  return total + neg.reduce((a, b) => a + b, 0);
}

export function hardBlocks(save: MlbSave, deal: Deal): string[] {
  const out: string[] = [];
  const kd = keyDays(save.day0);
  if (save.phase === "season" && save.day > kd.deadline) out.push("The trade deadline has passed. Trades open again after the World Series.");
  if (save.phase === "post") out.push("Trades are closed during the playoffs.");
  const check = (ids: string[], from: number, to: number) => {
    for (const id of ids) {
      const p = getPlayer(save, id);
      if (!p || p.t !== from) { out.push("A player in this deal has changed teams."); continue; }
      const dest = save.teams[to];
      const destPct = pctOf(save.rec[to]) || (dest ? dest.w / Math.max(1, dest.w + dest.l) : 0.5);
      if (p.c?.nt === 1 && destPct < 0.5) out.push(`${p.n} has a full no-trade clause and won't approve a move to the ${dest?.nick}.`);
      const tenFive = serviceYears(p) >= RULES.tenAndFive[0] && (p.jy == null || save.season - p.jy >= RULES.tenAndFive[1]);
      if (tenFive && p.c?.nt !== 1 && destPct < 0.52) out.push(`${p.n} has ten years in the majors and five with his club. He can veto any trade, and he won't go to the ${dest?.nick}.`);
      if (p.dy === save.season && save.phase === "season") out.push(`${p.n} was drafted this year and can't be traded until after the World Series.`);
      if (p.inj?.il === 60) out.push(`${p.n} is on the 60-day injured list.`);
      if (p.dfa != null) continue;
    }
  };
  check(deal.fromA, deal.a, deal.b);
  check(deal.fromB, deal.b, deal.a);
  // Your 40-man has to have room for what comes back.
  const in40 = deal.fromB.filter((id) => getPlayer(save, id)?.r40).length;
  const out40 = deal.fromA.filter((id) => getPlayer(save, id)?.r40).length;
  const after = fortyCount(save, deal.a) + in40 - out40;
  if (deal.a === save.team && after > RULES.fortyMan) out.push(`Your 40-man roster would be at ${after}. Make room for ${after - RULES.fortyMan} first.`);
  if (!deal.fromA.length && !deal.fromB.length) out.push("Nobody is in the deal yet.");
  return [...new Set(out)];
}

/** How the other club (deal.b) sees an offer. */
export function evaluate(save: MlbSave, deal: Deal): Verdict {
  const blocks = hardBlocks(save, deal);
  const reasons: string[] = [];
  const them = deal.b;
  const coming = deal.fromA.map((id) => getPlayer(save, id)).filter((p): p is MPlayer => !!p);
  const going = deal.fromB.map((id) => getPlayer(save, id)).filter((p): p is MPlayer => !!p);
  const inV = coming.map((p) => valueTo(save, them, p, true));
  const outV = going.map((p) => valueTo(save, them, p, false));
  const cash = deal.cash ?? 0;
  const get = packageValue(inV.map((x) => x.v)) + cash;
  const give = packageValue(outV.map((x) => x.v));
  const margin = MARGIN[save.settings.difficulty] ?? 0.04;
  const need = give > 0 ? give * (1 + margin) : give;
  let gap = Math.max(0, Math.round(need - get));
  const mode = teamMode(save, them);
  // Money: the owner's budget.
  const pay = payrollOf(save, them);
  const addPay = coming.reduce((n, p) => n + salaryIn(p, save.season), 0) - going.reduce((n, p) => n + salaryIn(p, save.season), 0) - cash;
  if (addPay > 0 && pay.room - addPay < -pay.budget * 0.03) {
    reasons.push(`That adds ${fmtMoney(addPay)} to our payroll this year. Our owner won't go there${cash ? " even with the money you're sending" : ""}.`);
    gap = Math.max(gap, Math.round(addPay - Math.max(0, pay.room)));
  }
  for (const x of outV) if (x.note) reasons.push(x.note);
  for (const x of inV) if (x.note) reasons.push(x.note);
  if (mode.mode === "buy" && going.some((p) => p.lv === 0 && p.ovr >= 74) && coming.every((p) => p.lv > 0 || p.ovr < 66) && gap > 0) reasons.push(`${mode.why} We aren't trading big-league players for prospects right now.`);
  if (gap > 0 && give > 0) reasons.push(`We'd need about ${fmtMoney(gap)} more in value to do this.`);
  const sandbox = save.settings.difficulty === "sandbox";
  const ok = blocks.length === 0 && (sandbox || gap === 0);
  if (ok) reasons.unshift(get - need > give * 0.25 && give > 0 ? "We'd do that today." : "That works for us.");
  return { ok, gap: sandbox ? 0 : gap, reasons: [...new Set(reasons)], blocks, get: Math.round(get), give: Math.round(give) };
}

/** Make the trade. Call only after evaluate() says yes (or for a deal the computer worked out). */
export function executeTrade(save: MlbSave, deal: Deal) {
  const move = (id: string, to: number, from: number) => {
    const p = getPlayer(save, id);
    if (!p) return;
    logMove(save, to, "trade", p, `Acquired from ${save.teams[from]?.ab}.`);
    p.t = to;
    p.jy = save.season;
    delete p.hold;
    delete p.td;
    delete p.pm;
    if (!p.r40 && p.lv === 0) p.lv = 1;
  };
  for (const id of deal.fromA) move(id, deal.b, deal.a);
  for (const id of deal.fromB) move(id, deal.a, deal.b);
  if (deal.cash) {
    save.owed.push({ t: deal.a, y: save.season, amt: deal.cash, n: `Cash to ${save.teams[deal.b]?.ab}` });
    save.owed.push({ t: deal.b, y: save.season, amt: -deal.cash, n: `Cash from ${save.teams[deal.a]?.ab}` });
  }
  moved(save);
  for (const t of [deal.a, deal.b]) {
    while (fortyCount(save, t) > RULES.fortyMan) if (!makeFortyRoom(save, t)) break;
    if (t !== save.team || save.assist["roster"]) aiRoster(save, t);
    refreshCard(save, t);
  }
  const names = (ids: string[]) => ids.map((id) => getPlayer(save, id)?.n).filter(Boolean).join(", ") || "cash";
  save.news.push({ y: save.season, d: save.day, k: "trade", t: `${save.teams[deal.a]?.nick} get ${names(deal.fromB)}; ${save.teams[deal.b]?.nick} get ${names(deal.fromA)}.` });
}

/** The smallest package from your organization the other club would take for one of its players, or null. */
export function whatWouldItTake(save: MlbSave, me: number, wantId: string, keep: string[] = []): string[] | null {
  const want = getPlayer(save, wantId);
  if (!want || want.t < 0 || want.t === me) return null;
  const them = want.t;
  const target = valueTo(save, them, want, false).v * (1 + (MARGIN[save.settings.difficulty] ?? 0.04)) + 300;
  if (target <= 0) return [];
  const mine = orgOf(save, me).filter((p) => !keep.includes(p.id) && !p.dfa && p.inj?.il !== 60 && !(p.dy === save.season && save.phase === "season")).map((p) => ({ p, v: valueTo(save, them, p, true).v })).filter((x) => x.v > 400).sort((a, b) => b.v - a.v);
  let best: string[] | null = null;
  let bestOver = Infinity;
  // Try each asset as the headliner, then fill with the smallest pieces that get there.
  for (let i = 0; i < Math.min(mine.length, 40); i++) {
    const pick = [mine[i] as { p: MPlayer; v: number }];
    const total = () => packageValue(pick.map((x) => x.v));
    for (let j = mine.length - 1; j > i && pick.length < 4 && total() < target; j--) {
      const need = target - total();
      // The smallest piece that covers what's missing, else the biggest remaining one.
      const cover = mine.slice(i + 1).filter((x) => !pick.includes(x) && x.v * Math.pow(0.9, pick.length) >= need).pop();
      if (cover) pick.push(cover);
      else { const nxt = mine.slice(i + 1).find((x) => !pick.includes(x)); if (!nxt) break; pick.push(nxt); }
    }
    if (total() < target) continue;
    const deal: Deal = { a: me, b: them, fromA: pick.map((x) => x.p.id), fromB: [wantId] };
    if (!evaluate(save, deal).ok) continue;
    const over = total() - target;
    if (over < bestOver) (bestOver = over), (best = deal.fromA);
  }
  return best;
}

export interface ShopOffer {
  t: number;
  give: string[];
  /** What their package is worth to you ($K) and their reason for wanting him. */
  worth: number;
  why: string;
}

/** Shop one of your players: what each interested club would give you for him. */
export function shopPlayer(save: MlbSave, id: string, max = 5): ShopOffer[] {
  const p = getPlayer(save, id);
  if (!p || p.t < 0) return [];
  const me = p.t;
  const offers: ShopOffer[] = [];
  const margin = MARGIN[save.settings.difficulty] ?? 0.04;
  for (let t = 0; t < save.teams.length; t++) {
    if (t === me) continue;
    const val = valueTo(save, t, p, true);
    if (val.v <= 600) continue;
    const budget = val.v / (1 + Math.max(0, margin));
    const theirs = orgOf(save, t).filter((x) => !x.dfa && x.inj?.il !== 60 && !(x.dy === save.season && save.phase === "season")).map((x) => ({ p: x, cost: valueTo(save, t, x, false).v, worth: surplusValue(save, x) })).filter((x) => x.cost > 300 && x.cost <= budget).sort((a, b) => b.cost - a.cost);
    const pick: typeof theirs = [];
    let spent = 0;
    for (const x of theirs) {
      if (pick.length >= 3) break;
      const cost = x.cost * Math.pow(0.9, pick.length);
      if (spent + cost <= budget) (pick.push(x), (spent += cost));
    }
    if (!pick.length || spent < budget * 0.6) continue;
    const deal: Deal = { a: me, b: t, fromA: [id], fromB: pick.map((x) => x.p.id) };
    if (!evaluate(save, deal).ok) continue;
    const mode = teamMode(save, t);
    offers.push({ t, give: deal.fromB, worth: Math.round(pick.reduce((n, x) => n + x.worth, 0)), why: val.note ?? (mode.mode === "buy" ? mode.why : "He fits what we're building.") });
  }
  return offers.sort((a, b) => b.worth - a.worth).slice(0, max);
}

/** A computer club sells one player to the buyer offering the best prospect. Returns true when a deal is made. */
function sellChip(save: MlbSave, s: number, chip: MPlayer, canBuy: (b: number) => boolean): boolean {
  let best: { t: number; give: string[]; v: number } | null = null;
  for (let b = 0; b < save.teams.length; b++) {
    if (b === s || b === save.team || !canBuy(b)) continue;
    const worth = valueTo(save, b, chip, true).v;
    if (worth < 1500) continue;
    const farm = orgOf(save, b).filter((x) => x.lv > 0 && x.sv === 0 && !x.dfa && x.dy !== save.season).map((x) => ({ x, v: valueTo(save, b, x, false).v })).filter((o) => o.v > 500 && o.v <= worth * 0.95).sort((p1, p2) => p2.v - p1.v);
    const pick = farm[0];
    if (!pick) continue;
    const deal: Deal = { a: s, b, fromA: [chip.id], fromB: [pick.x.id] };
    if (hardBlocks(save, deal).length) continue;
    // The seller takes the best prospect on offer.
    const v = surplusValue(save, pick.x);
    if (!best || v > best.v) best = { t: b, give: [pick.x.id], v };
  }
  if (!best) return false;
  executeTrade(save, { a: s, b: best.t, fromA: [chip.id], fromB: best.give });
  return true;
}

/** Computer clubs deal with each other in the weeks before the deadline: sellers move players on expiring deals to buyers for prospects. */
export function aiDeadlineTrades(save: MlbSave) {
  const kd = keyDays(save.day0);
  if (save.phase !== "season" || save.day > kd.deadline || save.day < kd.deadline - 24) return;
  const rng = makeRng(mixSeed(save.seed, `aitrade:${save.season}:${save.day}`));
  const urgency = save.day >= kd.deadline - 3 ? 0.3 : 0.07;
  const modes = save.teams.map((_, t) => teamMode(save, t).mode);
  for (let s = 0; s < save.teams.length; s++) {
    if (s === save.team || modes[s] !== "sell" || rng.next() > urgency) continue;
    const chips = orgOf(save, s).filter((p) => p.lv === 0 && p.r40 && p.ovr >= 70 && !p.inj && yearsLeft(p, save.season) === 0 && (p.c?.k === "deal" || serviceYears(p) >= 5) && !(p.c?.nt === 1)).sort((a, b) => b.ovr - a.ovr);
    const chip = chips[rng.int(Math.min(2, chips.length))];
    if (chip) sellChip(save, s, chip, (b) => modes[b] === "buy");
  }
}

/**
 * Winter: a computer club over its owner's budget moves salary to clubs that have room, for prospects.
 * This is how small markets lose players as they get expensive and big markets collect them.
 */
export function aiSalaryTrades(save: MlbSave) {
  const modes = save.teams.map((_, t) => teamMode(save, t).mode);
  // Clubs building for later sell veterans with a year or two left to clubs trying to win now.
  for (let s = 0; s < save.teams.length; s++) {
    if (s === save.team || modes[s] !== "sell") continue;
    const chips = orgOf(save, s).filter((p) => p.r40 && !p.inj && p.c?.nt !== 1 && p.ovr >= 72 && ageIn(p.bd, save.season) >= 28 && controlThrough(p, save.season) <= save.season + 1 && surplusValue(save, p) > 1500).sort((a, b) => b.ovr - a.ovr);
    let sold = 0;
    for (const chip of chips) {
      if (sold >= 3) break;
      const sal = salaryIn(chip, save.season);
      if (sellChip(save, s, chip, (b) => modes[b] === "buy" && payrollOf(save, b).room >= sal && fit(save, b, chip).upgrade >= 0.4)) sold++;
    }
  }
  for (let s = 0; s < save.teams.length; s++) {
    if (s === save.team) continue;
    let moved = 0;
    for (let k = 0; k < 6 && moved < 3; k++) {
      const pay = payrollOf(save, s);
      if (pay.room >= -pay.budget * 0.03) break;
      const chips = orgOf(save, s).filter((p) => p.r40 && !p.inj && p.c?.nt !== 1 && salaryIn(p, save.season) >= 3500 && surplusValue(save, p) > 1000).sort((a, b) => salaryIn(b, save.season) - salaryIn(a, save.season));
      const chip = chips[k];
      if (!chip) break;
      const sal = salaryIn(chip, save.season);
      if (sellChip(save, s, chip, (b) => payrollOf(save, b).room >= sal * 1.05 && fit(save, b, chip).upgrade >= 0.3)) moved++;
    }
  }
}
