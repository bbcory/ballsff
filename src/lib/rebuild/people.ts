/**
 * Rebuild — players as people: personalities, Trust, promises, holdouts and
 * trade requests. Pure.
 *
 * Every player has two or three traits (worked out from his id, so they never
 * change and need no storage). Players on your team carry a Trust score
 * (0–100, starts at 60) that moves with promises kept and broken, how you
 * handle holdouts and requests, and winning. Trust feeds re-signing.
 *
 * A few underpaid stars hold out each season (a holdout doesn't play), and a
 * few unhappy players ask to be traded. AI teams settle theirs on their own.
 */
import { arcadeOn } from "./arcade";
import { makeRng, mixSeed } from "../games/rng";
import { capHit, fmtMoney, lastSeason, marketApy, capScale } from "./contracts";
import { defaultTerms, marketAsk, signTo } from "./market";
import { addNews, say } from "./news";
import { capSpace } from "./office";
import { depthOf, rosterOf, standings, type RebuildSave } from "./season";
import type { Player } from "./types";

// ---------------------------------------------------------------- traits

export type Trait = "L" | "M" | "R" | "T" | "B" | "C" | "Q";

export const TRAIT_LABEL: Record<Trait, string> = {
  L: "Loyal",
  M: "Money first",
  R: "Ring chaser",
  T: "Team leader",
  B: "Wants the ball",
  C: "Competitor",
  Q: "Laid back",
};

export const TRAIT_NOTE: Record<Trait, string> = {
  L: "Gives his own team a hometown discount and rarely holds out.",
  M: "Follows the money: tests free agency and holds out when underpaid.",
  R: "Late in his career he wants a contender, and asks out of a losing team.",
  T: "Teammates follow him. Trading or cutting him costs Trust in the locker room.",
  B: "Wants a starting job. Unhappy as a backup.",
  C: "Plays hard on any team. Hates losing seasons.",
  Q: "Easy to deal with. Talks usually work.",
};

const CLASH: [Trait, Trait][] = [
  ["L", "M"],
  ["Q", "C"],
  ["Q", "B"],
];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A player's traits: two (sometimes three), fixed by his id. */
export function traitsOf(p: Pick<Player, "id">): Trait[] {
  const rng = makeRng(hash(`traits:${p.id}`));
  const all: Trait[] = ["L", "M", "R", "T", "B", "C", "Q"];
  const weights: Record<Trait, number> = { L: 1, M: 1.1, R: 0.7, T: 0.6, B: 0.9, C: 1.2, Q: 1 };
  const n = rng.next() < 0.25 ? 3 : 2;
  const out: Trait[] = [];
  let guard = 0;
  while (out.length < n && guard++ < 40) {
    const total = all.reduce((s, t) => s + (out.includes(t) ? 0 : weights[t]), 0);
    let r = rng.next() * total;
    for (const t of all) {
      if (out.includes(t)) continue;
      r -= weights[t];
      if (r <= 0) {
        if (!CLASH.some(([a, b]) => (a === t && out.includes(b)) || (b === t && out.includes(a)))) out.push(t);
        break;
      }
    }
  }
  return out;
}

export const hasTrait = (p: Pick<Player, "id">, t: Trait) => traitsOf(p).includes(t);

// ---------------------------------------------------------------- trust

export const trustOf = (p: Player) => p.tr ?? 60;

export function addTrust(p: Player, d: number) {
  p.tr = Math.max(0, Math.min(100, Math.round(trustOf(p) + d)));
}

export function trustLabel(v: number): string {
  if (v >= 80) return "Trusts you";
  if (v >= 60) return "Fine";
  if (v >= 40) return "Wary";
  return "Unhappy";
}

/**
 * How Trust and personality change a player's view of an offer (added to
 * market.ts offerScore). Your own players only.
 */
export function personalityScore(save: RebuildSave, p: Player, t: number, own: boolean): number {
  const tr = traitsOf(p);
  let s = 0;
  if (own) {
    s += (trustOf(p) - 60) * 0.002;
    if (tr.includes("L")) s += 0.05;
  }
  if (tr.includes("M")) s -= 0.02;
  if (tr.includes("R") && p.age >= 29) {
    const last = save.history[save.history.length - 1];
    const fin = last?.finish[t] ?? 0;
    s += fin >= 2 ? 0.05 : fin === 0 ? -0.03 : 0;
  }
  return s;
}

/** Locker-room hit when you trade or cut a Team Leader. */
export function leaderLeft(save: RebuildSave, p: Player, from: number) {
  if (from !== save.team || !hasTrait(p, "T") || p.ovr < 75) return;
  for (const x of rosterOf(save, from)) if (x.id !== p.id) addTrust(x, -3);
}

// ---------------------------------------------------------------- promises

export type PromiseKind = "start" | "notrade" | "extend";

export interface PlayerPromise {
  id: string;
  kind: PromiseKind;
  /** Season it was made (judged at the end of that season; "extend" by the start of the next one). */
  s: number;
  /** For "extend": his contract's last season when you promised. */
  until?: number;
}

export const PROMISE_LABEL: Record<PromiseKind, string> = {
  start: "Starting job this season",
  notrade: "Won't trade him this season",
  extend: "Extension before next season",
};

export function makePromise(save: RebuildSave, p: Player, kind: PromiseKind) {
  if (!save.promises) save.promises = [];
  if (save.promises.some((x) => x.id === p.id && x.kind === kind)) return;
  const pr: PlayerPromise = { id: p.id, kind, s: save.season };
  if (kind === "extend" && p.k) pr.until = lastSeason(p.k);
  save.promises.push(pr);
}

const isStarter = (save: RebuildSave, p: Player) => {
  const d = depthOf(save, p.t);
  const n: Record<string, number> = { QB: 1, RB: 1, WR: 3, TE: 1, OT: 2, IOL: 3, EDGE: 2, IDL: 2, LB: 2, CB: 3, S: 2, K: 1, P: 1 };
  return (d[p.p] ?? []).slice(0, n[p.p] ?? 1).includes(p.id);
};

/** Judge promises: "start"/"notrade" at the end of their season, "extend" when the next season starts. */
export function judgePromises(save: RebuildSave, when: "season" | "start"): { kept: string[]; broken: string[] } {
  const kept: string[] = [];
  const broken: string[] = [];
  const left: PlayerPromise[] = [];
  for (const pr of save.promises ?? []) {
    const p = save.players.find((x) => x.id === pr.id);
    const due = (when === "season" && pr.kind !== "extend" && pr.s <= save.season) || (when === "start" && pr.kind === "extend" && pr.s < save.season);
    if (!due) {
      left.push(pr);
      continue;
    }
    if (!p) continue;
    let ok: boolean;
    if (pr.kind === "notrade") ok = p.t === save.team;
    else if (pr.kind === "start") ok = p.t !== save.team || ((save.stats[p.id]?.gp ?? 0) >= 10 && isStarter(save, p));
    else ok = p.t !== save.team || (!!p.k && lastSeason(p.k) > (pr.until ?? 0));
    if (p.t === save.team || pr.kind === "notrade") addTrust(p, ok ? 10 : -20);
    (ok ? kept : broken).push(`${p.n}: ${PROMISE_LABEL[pr.kind].toLowerCase()}`);
    if (!ok && p.t === save.team) for (const x of rosterOf(save, save.team)) if (x.id !== p.id && hasTrait(x, "T")) addTrust(x, -2);
  }
  save.promises = left;
  return { kept, broken };
}

// ---------------------------------------------------------------- holdouts

/** How underpaid he is: this season's cap hit vs what he'd get on the market now (0.4 = paid 40% of it). */
export function payShare(save: RebuildSave, p: Player): number {
  const m = marketApy(p.p, p.ovr, p.age, p.exp, capScale(save.cap));
  return capHit(p.k, save.season) / Math.max(1, m);
}

function holdoutChance(save: RebuildSave, p: Player): number {
  if (p.id === save.own || !p.k || p.t < 0 || p.st !== "act" || p.ovr < 82 || p.age > 30 || p.exp < 3 || p.k.tag) return 0;
  const share = payShare(save, p);
  if (share > 0.55) return 0;
  const tr = traitsOf(p);
  let c = 0.25 * (0.55 - share) * 4;
  if (tr.includes("M")) c *= 2.2;
  if (tr.includes("L")) c *= 0.25;
  if (tr.includes("Q")) c *= 0.5;
  if (p.t === save.team) c *= trustOf(p) >= 75 ? 0.4 : trustOf(p) < 40 ? 1.6 : 1;
  return Math.min(0.6, c);
}

/** At the start of a season: a few underpaid stars hold out (at most 4 in the league, 1 on your team). */
export function startHoldouts(save: RebuildSave): Player[] {
  const rng = makeRng(mixSeed(save.seed, `holdouts:${save.season}`));
  const cands = save.players
    .map((p) => ({ p, c: holdoutChance(save, p) }))
    .filter((x) => x.c > 0)
    .sort((a, b) => b.c - a.c);
  const out: Player[] = [];
  let mine = 0;
  for (const { p, c } of cands) {
    if (out.length >= 4) break;
    if (p.t === save.team && mine >= 1) continue;
    if (rng.next() > c) continue;
    p.ho = 1;
    p.hw = 0;
    if (p.t === save.team) mine++;
    out.push(p);
    addNews(save, {
      k: "holdout",
      big: p.ovr >= 88 ? 1 : undefined,
      t: [p.t],
      p: [p.id],
      txt: say(save, `ho:${p.id}`, ["{n} is holding out from the {team}, looking for a new deal.", arcadeOn() ? "No {n} at {team} practice: the {pos} wants the money others at his level make." : "No {n} at {team} practice: the {pos} wants to be paid like a {pos} his level.", "{n} skips the start of the season as his contract standoff with the {team} drags on."], { n: p.n, team: save.teams[p.t]?.nick ?? "", pos: p.p }),
    });
  }
  return out;
}

export type HoldoutChoice = "pay" | "talk" | "wait";

/** Market deal for a holdout (what "pay" offers). */
export function holdoutDeal(save: RebuildSave, p: Player) {
  return defaultTerms(marketAsk(save, p));
}

/** Answer your holdout. Trade = use the trade screen (shopPlayer). */
export function answerHoldout(save: RebuildSave, id: string, choice: HoldoutChoice): { ok: boolean; note: string } {
  const p = save.players.find((x) => x.id === id);
  if (!p || !p.ho || p.t !== save.team) return { ok: false, note: "He isn't holding out." };
  if (choice === "pay") {
    const o = holdoutDeal(save, p);
    // The new money starts next season (this year's salary stays as it is).
    const room = capSpace(save, save.team, save.season + 1) + capHit(p.k, save.season + 1);
    if (o.apy > room) return { ok: false, note: `You need about ${fmtMoney(o.apy)} of room next season to pay him.` };
    signTo(save, p, save.team, o, true);
    endHoldout(save, p, `${p.n} ends his holdout with a new deal (${o.years} yr, ${fmtMoney(o.apy * o.years)}).`);
    addTrust(p, 10);
    return { ok: true, note: `Signed: ${o.years} years, ${fmtMoney(o.apy * o.years)}.` };
  }
  if (choice === "talk") {
    const tr = traitsOf(p);
    const rng = makeRng(mixSeed(save.seed, `ho-talk:${p.id}:${save.season}:${save.week}`));
    const chance = trustOf(p) / 100 + (tr.includes("Q") ? 0.2 : 0) + (tr.includes("L") ? 0.2 : 0) - (tr.includes("M") ? 0.25 : 0) - 0.15;
    if (rng.next() < chance) {
      makePromise(save, p, "extend");
      endHoldout(save, p, `${p.n} reports to the ${save.teams[p.t]?.nick} after talks with the GM.`);
      return { ok: true, note: "He's back. You promised him an extension before next season: break it and his Trust takes a big hit." };
    }
    addTrust(p, -5);
    return { ok: false, note: "The talk didn't move him. He's still out (Trust −5)." };
  }
  // Wait: nothing now; each week he may come back (simWeek → holdoutWeek).
  p.hwait = 1;
  return { ok: true, note: "You'll wait him out. He misses games until he reports, and his Trust drops each week." };
}

function endHoldout(save: RebuildSave, p: Player, txt: string) {
  delete p.ho;
  delete p.hw;
  delete p.hwait;
  addNews(save, { k: "holdout", t: [p.t], p: [p.id], txt });
}

/** Each week: holdouts on AI teams settle, a waited-out holdout may report. */
export function holdoutWeek(save: RebuildSave) {
  const rng = makeRng(mixSeed(save.seed, `ho-week:${save.season}:${save.week}`));
  for (const p of save.players) {
    if (!p.ho) continue;
    p.hw = (p.hw ?? 0) + 1;
    if (p.t !== save.team) {
      // AI: most get paid within a few weeks, the rest give in.
      if (rng.next() < 0.3 + p.hw * 0.15) {
        if (rng.next() < 0.65 && p.k) {
          const o = holdoutDeal(save, p);
          if (o.apy <= capSpace(save, p.t, save.season + 1) + capHit(p.k, save.season + 1)) {
            signTo(save, p, p.t, o, true);
            endHoldout(save, p, `${p.n} and the ${save.teams[p.t]?.nick} agree on a new deal, ending his holdout.`);
            continue;
          }
        }
        endHoldout(save, p, `${p.n} reports to the ${save.teams[p.t]?.nick} without a new deal.`);
      }
      continue;
    }
    addTrust(p, -4);
    if (p.hwait && rng.next() < 0.12 + p.hw * 0.1) endHoldout(save, p, `${p.n} gives in and reports to the ${save.teams[p.t]?.nick}.`);
  }
}

// ---------------------------------------------------------------- trade requests

/** Each week before the deadline: an unhappy player on your team may ask out (one open at a time). AI teams just make news. */
export function tradeRequests(save: RebuildSave) {
  if (save.week < 3 || save.week > save.deadline) return;
  const rng = makeRng(mixSeed(save.seed, `demands:${save.season}:${save.week}`));
  const rows = standings(save);
  const mine = rosterOf(save, save.team);
  if (!mine.some((p) => p.td)) {
    const r = rows[save.team];
    const games = r ? r.w + r.l + r.ties : 0;
    const losing = games >= 4 && r ? r.w / Math.max(1, games) < 0.35 : false;
    const cands = mine.filter((p) => {
      if (p.st !== "act" || p.ho || p.ovr < 70) return false;
      const tr = traitsOf(p);
      if (trustOf(p) < 35) return true;
      if (tr.includes("B") && p.ovr >= 76 && !isStarter(save, p)) return true;
      if (tr.includes("R") && losing && p.age >= 29 && p.ovr >= 80) return true;
      return false;
    });
    for (const p of cands) {
      if (rng.next() > 0.1) continue;
      p.td = 1;
      addNews(save, {
        k: "demand",
        t: [save.team],
        p: [p.id],
        txt: say(save, `td:${p.id}`, ["{n} asks the {team} for a trade.", "{n} wants out of {city}: he's asked to be traded.", "Trade request: {n} tells the {team} he wants a fresh start."], { n: p.n, team: save.teams[save.team]?.nick ?? "", city: save.teams[save.team]?.n.replace(` ${save.teams[save.team]?.nick ?? ""}`, "") ?? "" }),
      });
      break;
    }
  }
  // Unhappy players request out around the league too (news only; AI teams handle them quietly).
  if (rng.next() < 0.15) {
    const others = save.players.filter((p) => p.t >= 0 && p.t !== save.team && p.ovr >= 82 && p.age >= 29 && hasTrait(p, "R"));
    const r = others.length ? rng.pick(others) : null;
    const row = r ? rows[r.t] : null;
    if (r && row && row.w + row.l >= 4 && row.w / Math.max(1, row.w + row.l) < 0.3) addNews(save, { k: "demand", t: [r.t], p: [r.id], txt: `${r.n} would welcome a trade to a contender, a source says.` });
  }
}

export type DemandChoice = "talk" | "refuse";

/** Answer a trade request (trading him = the trade screen). */
export function answerDemand(save: RebuildSave, id: string, choice: DemandChoice): { ok: boolean; note: string } {
  const p = save.players.find((x) => x.id === id);
  if (!p || !p.td || p.t !== save.team) return { ok: false, note: "He hasn't asked for a trade." };
  if (choice === "talk") {
    const tr = traitsOf(p);
    const rng = makeRng(mixSeed(save.seed, `td-talk:${p.id}:${save.week}`));
    const wantsBall = tr.includes("B") && !isStarter(save, p);
    const chance = trustOf(p) / 100 + (tr.includes("Q") ? 0.25 : 0) + (wantsBall ? 0.3 : 0) - 0.1;
    if (rng.next() < chance) {
      delete p.td;
      if (wantsBall) {
        makePromise(save, p, "start");
        return { ok: true, note: "He'll stay. You promised him the starting job: put him in the lineup and keep him there." };
      }
      addTrust(p, 5);
      return { ok: true, note: "He'll stay (Trust +5)." };
    }
    addTrust(p, -5);
    return { ok: false, note: "He still wants out (Trust −5)." };
  }
  delete p.td;
  addTrust(p, -15);
  for (const x of rosterOf(save, save.team)) if (x.id !== p.id && hasTrait(x, "T")) addTrust(x, -1);
  return { ok: true, note: "You told him no. He'll play, but his Trust drops 15 and he may not re-sign." };
}

/** Season-end Trust: winning helps, losing hurts. */
export function seasonTrust(save: RebuildSave) {
  const last = save.history[save.history.length - 1];
  if (!last) return;
  const fin = last.finish[save.team] ?? 0;
  const row = last.rows.find((r) => r.t === save.team);
  const d = fin >= 1 ? 3 + fin : row && row.w < row.l ? -4 : 0;
  for (const p of rosterOf(save, save.team)) {
    addTrust(p, d * (hasTrait(p, "C") ? 1.5 : 1));
    delete p.td;
  }
}
