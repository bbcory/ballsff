/**
 * Rebuild MLB — one day at a time with everything that hangs off it, and "sim to my next decision".
 * Pure. Screens and tests call advanceDay() here, never season.simDay() directly, so the deadline
 * trades, the July draft, weekly people checks and trade offers all happen.
 */
import { myNextPick, runDraft } from "./draft";
import { weeklyPeople } from "./people";
import { keyDays } from "./rules";
import { cardBroken, lastDay, myGameToday, pctOf, simDay, simPostDay, type DayReport, type GameRec, type MlbSave } from "./season";
import { beginWinter, freeAgents, promoteReady, sign, simWinter } from "./offseason";
import { aiDeadlineTrades, shopPlayer, teamMode } from "./trade";
import { activeLimit, activeList, fortyCount, getPlayer, orgOf, pitcherLimit, type MoveResult } from "./roster";
import { RULES, minSalary } from "./rules";
import { isPitcherPos, type MPlayer } from "./types";
import { fmtMoney, marketAsk, payrollOf, yearsLeft } from "./money";
import { makeRng, mixSeed } from "../../games/rng";

export interface Decision {
  /** draft, deadline, lineup, people, offer, october, over. */
  k: "draft" | "deadline" | "lineup" | "people" | "offer" | "october" | "over" | "game";
  t: string;
}

/** Why your club can't play today (null when it can): the active roster has to be legal. */
export function rosterProblem(save: MlbSave): string | null {
  if (save.assist["roster"] || (save.phase !== "season" && save.phase !== "post")) return null;
  const act = activeList(save, save.team);
  const lim = activeLimit(save);
  const arms = act.filter((p) => isPitcherPos(p.p)).length;
  if (fortyCount(save, save.team) > RULES.fortyMan) return `Your 40-man roster is at ${fortyCount(save, save.team)}. The limit is ${RULES.fortyMan}.`;
  if (act.length > lim) return `Your active roster is at ${act.length}. The limit is ${lim}.`;
  if (arms > pitcherLimit(save)) return `You have ${arms} pitchers on the active roster. The limit is ${pitcherLimit(save)}.`;
  if (act.length < RULES.active - 1) return `Your active roster is down to ${act.length}. Call someone up: you play with at least 25.`;
  return null;
}

/** Once free agency's weeks are over, an unsigned player takes a one-year deal at a discount, today. */
export function lateAsk(save: MlbSave, p: MPlayer): number {
  return Math.max(minSalary(save.season), Math.round((marketAsk(save, p).aav * (save.phase === "winter" ? 0.75 : 0.55)) / 50) * 50);
}
export function signNow(save: MlbSave, id: string): MoveResult {
  const p = getPlayer(save, id);
  if (!p || p.t !== -1) return { ok: false, why: "He isn't a free agent." };
  if (fortyCount(save, save.team) >= RULES.fortyMan) return { ok: false, why: "Your 40-man roster is full. Make room first." };
  const aav = lateAsk(save, p);
  const room = payrollOf(save, save.team).room;
  if (aav > room && aav > minSalary(save.season) * 2) return { ok: false, why: `That's more than the owner will spend. You have ${fmtMoney(Math.max(0, room))} left in the budget.` };
  if (save.phase === "season" && !save.assist["roster"] && activeList(save, save.team).length >= activeLimit(save)) return { ok: false, why: "Your active roster is full. Send someone down first." };
  if (save.phase === "post") return { ok: false, why: "It's too late to add a player for October." };
  sign(save, p, save.team, { years: 1, aav });
  return { ok: true };
}

/** Is the draft waiting on you today? */
export const draftDue = (save: MlbSave) => !!save.draft && !save.draft.done && save.phase === "season" && save.day >= keyDays(save.day0).draft;

/** What needs you right now, most pressing first (empty = nothing; keep simming). */
export function decisions(save: MlbSave): Decision[] {
  const out: Decision[] = [];
  if (save.phase === "over") return [{ k: "over", t: "The season is over. Start the winter." }];
  if (save.phase !== "season" && save.phase !== "post") return out;
  if (draftDue(save) && myNextPick(save) && !save.assist["draft"]) out.push({ k: "draft", t: "Draft day. You're on the clock." });
  if (save.phase === "season" && cardBroken(save, save.team) && !save.assist["roster"]) out.push({ k: "lineup", t: "Someone in your lineup, rotation or bullpen can't play. Fix your card." });
  const bad = rosterProblem(save);
  if (bad) out.push({ k: "lineup", t: bad });
  if (!save.assist["roster"]) {
    const hurt = activeList(save, save.team).filter((p) => (p.inj?.d ?? 0) >= 8);
    if (hurt.length && save.inbox.some((i) => i.k === "injury" && i.d >= save.day - 1 && hurt.some((p) => p.id === i.id))) out.push({ k: "lineup", t: `${(hurt[0] as MPlayer).n} is out about ${hurt[0]?.inj?.d} days. Put him on the injured list and call someone up.` });
    const back = orgOf(save, save.team).find((p) => p.inj?.il && p.inj.d <= 0 && (p.inj.until ?? 0) <= save.day);
    if (back) out.push({ k: "lineup", t: `${back.n} is healthy and ready to come off the injured list.` });
  }
  const kd = keyDays(save.day0);
  if (save.phase === "season" && save.day === kd.deadline) out.push({ k: "deadline", t: "Trade deadline day. After today, no trades until the World Series ends." });
  if (save.offersIn?.some((o) => o.d === save.day)) out.push({ k: "offer", t: "A club has sent you a trade offer." });
  if (save.inbox.some((i) => i.d === save.day && i.k === "people")) out.push({ k: "people", t: "A player wants a word." });
  return out;
}

/** How much a game is worth your night, 0-100, and why. */
export function gameInterest(save: MlbSave, g: GameRec): { score: number; why: string } {
  const opp = g.h === save.team ? g.a : g.h;
  const mine = save.rec[save.team];
  const theirs = save.rec[opp];
  const o = save.teams[opp];
  const me = save.teams[save.team];
  let score = 20;
  const why: string[] = [];
  const left = lastDay(save) - save.day;
  if (me && o && me.lg === o.lg && me.div === o.div) { score += 15; why.push("Division game"); }
  if ((mine?.gp ?? 0) >= 60 && Math.abs(pctOf(mine) - pctOf(theirs)) < 0.035 && pctOf(mine) >= 0.5) { score += 25; why.push("Two clubs in the race"); }
  if (left <= 20 && pctOf(mine) >= 0.52) { score += 25; why.push("September, and it matters"); }
  if (save.day === 0) { score += 40; why.push("Opening Day"); }
  if (save.phase === "post") { score = 100; why.push("October"); }
  return { score: Math.min(100, score), why: why.join(" · ") };
}

/** Free agents still unsigned once the season starts take one-year deals from clubs they would help. */
function leftovers(save: MlbSave) {
  const fas = freeAgents(save).filter((p) => p.ovr >= 62).slice(0, 12);
  for (const p of fas) {
    for (let k = 0; k < save.teams.length; k++) {
      const t = (k + save.day) % save.teams.length;
      if (t === save.team && !save.assist["fa"]) continue;
      if (fortyCount(save, t) >= RULES.fortyMan) continue;
      const act = activeList(save, t).filter((x) => isPitcherPos(x.p) === isPitcherPos(p.p));
      const worst = act.reduce((m, x) => Math.min(m, x.ovr), 99);
      if (p.ovr < worst + 4) continue;
      const aav = Math.max(minSalary(save.season), Math.round((marketAsk(save, p).aav * 0.5) / 50) * 50);
      if (aav > payrollOf(save, t).room && aav > minSalary(save.season) * 2) continue;
      sign(save, p, t, { years: 1, aav });
      break;
    }
  }
}

function weekly(save: MlbSave) {
  weeklyPeople(save);
  leftovers(save);
  if (save.day % 28 === 3) for (let t = 0; t < save.teams.length; t++) if (t !== save.team || save.assist["roster"]) promoteReady(save, t);
  // Clubs that are buying ask about your players on expiring deals when you are selling.
  const kd = keyDays(save.day0);
  if (save.day > kd.deadline || save.day < kd.deadline - 28 || teamMode(save, save.team).mode !== "sell") return;
  const rng = makeRng(mixSeed(save.seed, `offer:${save.season}:${save.day}`));
  const chips = orgOf(save, save.team).filter((p) => p.lv === 0 && p.r40 && !p.inj && p.ovr >= 70 && yearsLeft(p, save.season) === 0);
  const chip = chips[rng.int(Math.max(1, chips.length))];
  if (!chip) return;
  const offer = shopPlayer(save, chip.id, 1)[0];
  if (!offer) return;
  (save.offersIn ??= []).push({ d: save.day, a: save.team, b: offer.t, fromA: [chip.id], fromB: offer.give, why: offer.why });
  if (save.offersIn.length > 8) save.offersIn.shift();
}

/** Play today and do everything that comes with the calendar. */
export function advanceDay(save: MlbSave, opts: { auto?: boolean } = {}): DayReport {
  if (save.phase === "post") { simPostDay(save); return { day: save.day, hurt: [] }; }
  if (draftDue(save)) {
    runDraft(save, { auto: !!opts.auto || !!save.assist["draft"] });
    if (!save.draft?.done && !opts.auto) return { day: save.day, hurt: [] };
  }
  const report = simDay(save);
  if (save.phase !== "season") return report;
  aiDeadlineTrades(save);
  if (save.day % 7 === 3) weekly(save);
  return report;
}

/** What would stop a sim right now: something that needs you, or a game worth your night. */
export function stopHere(save: MlbSave, stopAtGame?: number): Decision | null {
  const d = decisions(save)[0];
  if (d) return d;
  const g = myGameToday(save);
  if (g && stopAtGame != null) {
    const gi = gameInterest(save, g);
    if (gi.score >= stopAtGame) return { k: "game", t: gi.why || "A game worth watching" };
  }
  return null;
}

/** Sim until something needs you, a game worth watching comes up, or the season ends. */
export function simToDecision(save: MlbSave, opts: { stopAtGame?: number; maxDays?: number } = {}): Decision | null {
  let guard = 0;
  const max = opts.maxDays ?? 200;
  // Something that has to be fixed first stops the sim before it starts; everything else was already seen.
  const stop = rosterProblem(save);
  if (stop) return { k: "lineup", t: stop };
  while ((save.phase === "season" || save.phase === "post") && guard++ < max) {
    const before = save.phase;
    if (draftDue(save) && myNextPick(save) && !save.assist["draft"]) return { k: "draft", t: "Draft day. You're on the clock." };
    advanceDay(save);
    const d = decisions(save)[0];
    if (d) return d;
    if (before === "season" && (save.phase as string) === "post") return { k: "october", t: "The regular season is over. October starts now." };
    const g = save.phase === "season" ? myGameToday(save) : undefined;
    if (g && opts.stopAtGame != null) {
      const gi = gameInterest(save, g);
      if (gi.score >= opts.stopAtGame) return { k: "game", t: gi.why || "A game worth watching" };
    }
  }
  return save.phase === "over" ? { k: "over", t: "The season is over. Start the winter." } : null;
}

/** A whole year on autopilot: the winter, the season, October (balance runs and tests). */
export function simYear(save: MlbSave) {
  if (save.phase === "over") beginWinter(save);
  if (save.phase === "winter") simWinter(save);
  let guard = 0;
  while ((save.phase === "season" || save.phase === "post") && guard++ < 400) advanceDay(save, { auto: true });
}
