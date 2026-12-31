/**
 * Rebuild — the offseason, one stage at a time, and the start of a new season.
 * Pure (works on the save).
 *
 * recap → retirements → progression → (new league year) re-sign window →
 * combine → free agency (8 rounds + 2 slower weeks) → draft → undrafted
 * free agents → cut-down day → new season (schedule built, stats reset).
 *
 * The league year turns over when the re-sign window opens: contracts that
 * ended are up, the cap grows, unused room carries over, everyone ages a year.
 */
import { aiDepth } from "./youth";
import { turnPro } from "./traits";
import { makeRng, mixSeed } from "../games/rng";
import { capFor, capHit, oneYear, PS_PAY, minSalary, lastSeason, restructurePlan } from "./contracts";
import { cleanDepth } from "./depth";
import { draftOver, simToUser, startDraft } from "./draft";
import { aiCapFix, aiExtend, aiResign, aiUdfa, answerSheet, faDone, lastSignings, leastFor, nextFaRound, releaseExpired, startFreeAgency, type Terms } from "./market";
import { ACTIVE_MAX, capSheet, cutPreview, log, POS_MIN, PS_MAX, PS_TOP, releasePlayer, restructure, type Result } from "./office";
import { DEPTH_SIZE, POSITIONS } from "./positions";
import { applyChange, progressLeague, retirePlayers } from "./progress";
import { buildClass, runCombine } from "./prospects";
import { buildSchedule } from "./schedule";
import { divisionTables, isPlayed, rosterOf, SEASON_OVER, standings, STAGES, TRADE_DEADLINE, winnerOf, type RebuildSave, type SeasonSummary, type Stage } from "./season";
import type { Player, Pos } from "./types";
import { seasonAwards } from "./awards";
import { addNews } from "./news";
import { ownerReview, startSeasonGoals, takeJob } from "./owner";
import { judgePromises, seasonTrust, startHoldouts } from "./people";
import { hofVote, ringInductions } from "./records";
import { addFormerPlayers, coachingCarousel, fillOpenJobs, staffNewYear } from "./staff";
import { assists } from "./assist-core";
import { assistCutdown, assistResign, assistScout, assistSeasonStart, assistStaff, assistUdfa } from "./assistant";

const no = (why: string): Result => ({ ok: false, why });

// ---------------------------------------------------------------- end of season

/** How far each team got this season (0 missed … 5 champion). */
function finishes(save: RebuildSave): number[] {
  const out = save.teams.map(() => 0);
  for (const g of save.schedule) {
    if (!g.po || !isPlayed(g)) continue;
    const w = winnerOf(g);
    const l = w === g.h ? g.a : g.h;
    out[l] = Math.max(out[l] ?? 0, g.po);
    if (g.po === 4 && w != null) out[w] = 5;
    else if (w != null) out[w] = Math.max(out[w] ?? 0, g.po);
  }
  return out;
}

export function canStartOffseason(save: RebuildSave) {
  return save.week >= SEASON_OVER && !save.off;
}

/** Archive the season and open the offseason at the recap. */
export function beginOffseason(save: RebuildSave): Result {
  if (!canStartOffseason(save)) return no("The season isn't over yet.");
  const rows = standings(save).map((r) => ({ t: r.t, w: r.w, l: r.l, ties: r.ties, pf: r.pf, pa: r.pa }));
  const finish = finishes(save);
  const sb = save.schedule.find((g) => g.po === 4 && isPlayed(g));
  const champ = save.champion ?? (sb ? winnerOf(sb) : null);
  const summary: SeasonSummary = { s: save.season, champ: champ ?? null, runnerUp: sb && champ != null ? (champ === sb.h ? sb.a : sb.h) : null, rows, finish };
  save.history.push(summary);
  for (const p of save.players) {
    const l = save.stats[p.id];
    if (!l || !l.gp) continue;
    (save.career[p.id] ??= []).push({ s: save.season, t: p.t, l });
  }
  save.off = { stage: "recap", tags: {}, talks: {}, sheets: [] };
  if (save.job) {
    seasonAwards(save);
    judgePromises(save, "season");
    seasonTrust(save);
    ownerReview(save);
  }
  return { ok: true };
}

// ---------------------------------------------------------------- the new league year

function rollYear(save: RebuildSave) {
  const space = save.teams.map((_, t) => capSheet(save, t).space);
  const old = save.season;
  save.season = old + 1;
  save.week = 0;
  save.cap = capFor(save.season, save.cap, old, save.seed);
  save.carry = space.map((s) => Math.max(0, Math.min(50_000, Math.round(s))));
  save.dead = save.dead.filter((d) => d.s >= save.season);
  save.waivers = [];
  save.claims = [];
  for (const p of save.players) {
    p.age += 1;
    if (p.t >= 0) p.exp += 1;
    delete p.inj;
    delete p.irAt;
    if (p.st === "ir") p.st = "act";
    if (p.st === "ps") {
      // Young practice squad players sign futures deals; veterans move on.
      if (p.exp <= 3) {
        p.k = oneYear(save.season, minSalary(p.exp));
        p.st = "act";
      } else {
        p.t = -1;
        p.st = "fa";
        delete p.k;
      }
    }
  }
  // Keep the free-agent pool to a few hundred real options.
  const fas = save.players.filter((p) => p.t === -1).sort((a, b) => b.ovr - a.ovr);
  const drop = new Set(fas.slice(450).map((p) => p.id));
  if (drop.size) save.players = save.players.filter((p) => !drop.has(p.id));
}

// ---------------------------------------------------------------- cut-down day

const keepScore = (p: Player) => p.ovr + (p.age <= 24 ? Math.max(0, p.pot - p.ovr) * 0.4 : 0) - (p.age >= 32 ? 3 : 0);

/** Who a team keeps on its 53: position minimums first, then the best of the rest. */
export function keepers(roster: Player[]): Set<string> {
  const active = roster.filter((p) => p.st === "act");
  const keep = new Set<string>();
  const byPos = (pos: Pos) => active.filter((p) => p.p === pos).sort((a, b) => keepScore(b) - keepScore(a));
  for (const pos of POSITIONS) for (const p of byPos(pos).slice(0, POS_MIN[pos])) keep.add(p.id);
  const count = (pos: Pos) => [...keep].filter((id) => active.find((p) => p.id === id)?.p === pos).length;
  for (const p of [...active].sort((a, b) => keepScore(b) - keepScore(a))) {
    if (keep.size >= ACTIVE_MAX) break;
    if (keep.has(p.id) || count(p.p) >= DEPTH_SIZE[p.p] + 1) continue;
    keep.add(p.id);
  }
  return keep;
}

/** Cut a team to 53 and stock the practice squad with the best young players it let go. */
export function cutDown(save: RebuildSave, t: number) {
  const roster = rosterOf(save, t);
  const keep = keepers(roster);
  const cut = roster.filter((p) => p.st === "act" && !keep.has(p.id));
  const ps = cut
    .filter((p) => p.exp <= 2 && p.ovr <= PS_TOP)
    .sort((a, b) => b.pot - a.pot)
    .slice(0, Math.max(0, PS_MAX - roster.filter((p) => p.st === "ps").length));
  for (const p of ps) {
    p.st = "ps";
    p.k = oneYear(save.season, PS_PAY);
  }
  const psIds = new Set(ps.map((p) => p.id));
  for (const p of cut) if (!psIds.has(p.id)) releasePlayer(save, p.id, t);
  fillRoster(save, t, true);
  save.depth[t] = aiDepth(save, t, rosterOf(save, t));
}

/**
 * Get your own team under the cap, so the season can start: the big contracts are reworked first, then whoever frees the most
 * money for the least rating is released, and empty spots are filled with minimum deals. Does nothing when you're under it.
 */
export function fitCap(save: RebuildSave, t: number = save.team): { reworked: number; released: string[] } {
  const done = { reworked: 0, released: [] as string[] };
  const over = () => capSheet(save, t).space < 0;
  if (!over()) return done;
  const big = rosterOf(save, t)
    .filter((p) => p.ovr >= 78)
    .map((p) => ({ p, saved: restructurePlan(p, save.season)?.saved ?? 0 }))
    .filter((x) => x.saved > 0)
    .sort((a, b) => b.saved - a.saved);
  for (const { p } of big) {
    if (!over()) break;
    if (restructure(save, p.id, t).ok) done.reworked++;
  }
  const release = () => {
    for (let guard = 60; over() && guard > 0; guard--) {
      const roster = rosterOf(save, t);
      const spare = (p: Player) => p.st !== "act" || roster.filter((x) => x.p === p.p && x.st === "act").length > POS_MIN[p.p];
      const frees = roster.map((p) => ({ p, saves: capHit(p.k, save.season) - cutPreview(save, p).now })).filter((x) => x.saves > 0);
      // A position at its minimum is only touched when nothing else frees money.
      const cand = (frees.some((x) => spare(x.p)) ? frees.filter((x) => spare(x.p)) : frees).sort((a, b) => a.p.ovr / a.saves - b.p.ovr / b.saves)[0];
      if (!cand || !releasePlayer(save, cand.p.id, t).ok) break;
      done.released.push(`${cand.p.p} ${cand.p.n}`);
    }
  };
  release();
  fillRoster(save, t, true);
  release();
  save.depth[t] = aiDepth(save, t, rosterOf(save, t));
  return done;
}

/**
 * Bring a team to 53 and a full practice squad with minimum deals from the
 * free-agent pool: short positions first, then the best available.
 */
export function fillRoster(save: RebuildSave, t: number, /** Leaves the good free agents alone: they are still talking to everybody (market.ts lastSignings). */ plain = false) {
  // (A good one doesn't come for the minimum, and only where that leaves enough for the last places.)
  const least = (p: Player) => leastFor(save, p);
  /** The best free agent who passes (of two as good, the one listed first): one walk through the league, not a sorted copy each time. */
  const bestFree = (ok: (p: Player) => boolean): Player | undefined => {
    let best: Player | undefined;
    const sheet = capSheet(save, t), spare = sheet.space - Math.max(0, ACTIVE_MAX - sheet.active) * minSalary(4) - PS_MAX * PS_PAY;
    for (const p of save.players) {
      if (p.t !== -1 || (best && !(p.ovr > best.ovr)) || (p.inj && p.inj.w > 0) || (p.ovr > PS_TOP && (plain || least(p) > spare)) || !ok(p) || save.waivers.some((w) => w.id === p.id)) continue;
      best = p;
    }
    return best;
  };
  const sign = (p: Player, ps: boolean) => {
    p.t = t;
    p.st = ps ? "ps" : "act";
    p.k = oneYear(save.season, ps ? PS_PAY : Math.max(minSalary(p.exp), least(p)));
  };
  const count = (pos: Pos) => rosterOf(save, t).filter((p) => p.st === "act" && p.p === pos).length;
  for (const pos of POSITIONS) {
    let guard = 4;
    while (count(pos) < POS_MIN[pos] && guard-- > 0 && capSheet(save, t).space > minSalary(4)) {
      const p = bestFree((x) => x.p === pos);
      if (!p) break;
      if (capSheet(save, t).active >= ACTIVE_MAX) {
        // Make room: the weakest player at a position with extras.
        const extra = rosterOf(save, t)
          .filter((x) => x.st === "act" && count(x.p) > POS_MIN[x.p] + 1)
          .sort((a, b) => keepScore(a) - keepScore(b))[0];
        if (!extra) break;
        releasePlayer(save, extra.id, t);
      }
      sign(p, false);
    }
  }
  let guard = 30;
  while (capSheet(save, t).active < ACTIVE_MAX && guard-- > 0 && capSheet(save, t).space > minSalary(4)) {
    const have = new Map<Pos, number>();
    for (const y of rosterOf(save, t)) if (y.st === "act") have.set(y.p, (have.get(y.p) ?? 0) + 1);
    const p = bestFree((x) => (have.get(x.p) ?? 0) < DEPTH_SIZE[x.p] + 1);
    if (!p) break;
    sign(p, false);
  }
  guard = 20;
  while (capSheet(save, t).ps < PS_MAX && guard-- > 0 && capSheet(save, t).space > PS_PAY) {
    const vets = rosterOf(save, t).filter((x) => x.st === "ps" && x.exp > 2).length;
    const p = bestFree((x) => x.exp <= 2 && x.age <= 25 && x.ovr <= PS_TOP) ?? (vets < 6 ? bestFree((x) => x.exp <= 9 && x.age <= 29 && x.ovr <= PS_TOP) : undefined);
    if (!p) break;
    // (Career's man, good enough for the 53: he takes the weakest one's place there. A star who turned his offers down was on the practice squad.)
    const last = p.id === save.own ? rosterOf(save, t).filter((x) => x.st === "act" && x.p === p.p).sort((a, b) => keepScore(a) - keepScore(b))[0] : undefined;
    if (last && keepScore(p) > keepScore(last) && releasePlayer(save, last.id, t).ok) sign(p, false);
    else sign(p, true);
  }
}

/** The user can keep a young player on the practice squad straight from cut-down day. */
export function moveToPracticeSquad(save: RebuildSave, id: string): Result {
  if (save.off?.stage !== "cutdown") return no("Only on cut-down day.");
  const p = save.players.find((x) => x.id === id);
  if (!p || p.t !== save.team || p.st !== "act") return no("He isn't on your active roster.");
  if (p.ovr > PS_TOP) return no("He's too good for a practice squad. Keep him on the 53 or let him go.");
  if (p.exp > 2) return no("Only players with 2 or fewer seasons can go straight to the practice squad.");
  if (capSheet(save, save.team).ps >= PS_MAX) return no(`The practice squad is full (${PS_MAX}).`);
  const c = p.k;
  if (c && capHit(c, save.season) > minSalary(p.exp) + 200 && lastSeason(c) > save.season) return no("His contract is too big for the practice squad.");
  p.st = "ps";
  p.k = oneYear(save.season, PS_PAY);
  return { ok: true };
}

/** Auto-cut the user's roster to 53 the way an AI team would. */
export function autoCutdown(save: RebuildSave): Result {
  if (save.off?.stage !== "cutdown") return no("Only on cut-down day.");
  cutDown(save, save.team);
  const fit = fitCap(save);
  const said = [fit.reworked ? `reworked ${fit.reworked} contract${fit.reworked === 1 ? "" : "s"}` : "", fit.released.length ? `released ${fit.released.join(", ")}` : ""].filter(Boolean).join(" and ");
  return { ok: true, note: `Cut to 53 and filled the practice squad.${said ? ` To get under the salary cap: ${said}.` : ""}` };
}

// ---------------------------------------------------------------- the new season

function divisionPlaces(save: RebuildSave): number[] {
  const place = save.teams.map(() => 0);
  for (const d of divisionTables(save)) d.teams.forEach((r, i) => (place[r.t] = i));
  return place;
}

function startSeason(save: RebuildSave) {
  const place = divisionPlaces(save);
  save.schedule = buildSchedule(save.teams, save.season, place, save.seed);
  save.week = 1;
  save.stats = {};
  delete save.handD;
  save.post = {};
  save.box = {};
  save.plays = {};
  delete save.champion;
  save.deadline = TRADE_DEADLINE;
  save.waivers = [];
  save.claims = [];
  delete save.draft;
  delete save.off;
  // Picks three drafts out.
  const far = save.season + 3;
  for (let r = 1; r <= 7; r++) for (let t = 0; t < save.teams.length; t++) if (!save.picks.some((p) => p.s === far && p.r === r && p.o === t)) save.picks.push({ s: far, r, o: t, own: t });
  save.picks = save.picks.filter((p) => p.s > save.season);
  for (let t = 0; t < save.teams.length; t++) if (t !== save.team) save.depth[t] = aiDepth(save, t, rosterOf(save, t));
  assistSeasonStart(save);
  save.scout.pts += 20;
  if (save.job) {
    for (const m of fillOpenJobs(save) ?? []) addNews(save, { k: "coach", t: [m.t], txt: m.txt });
    judgePromises(save, "start");
    startSeasonGoals(save);
    startHoldouts(save);
    delete save.prepWeek;
  }
}

// ---------------------------------------------------------------- moving through the stages

export const stageIndex = (s: Stage) => STAGES.indexOf(s);

/** Why the user can't move on yet (null = ready). */
export function blocker(save: RebuildSave): string | null {
  const off = save.off;
  if (!off) return null;
  if (save.job?.fired) return "Pick your next job first.";
  if (off.stage === "fa" && !faDone(save)) return "Free agency is still running. Play the remaining rounds first.";
  if (off.stage === "fa" && off.sheets.length) return "Answer the offer sheets on your players first.";
  if (off.stage === "draft" && !draftOver(save)) return "The draft isn't finished.";
  if (off.stage === "cutdown") {
    const n = capSheet(save, save.team).active;
    if (n > ACTIVE_MAX) return `You have ${n} players on the active roster. Cut down to ${ACTIVE_MAX} first.`;
    if (capSheet(save, save.team).space < 0) return "You're over the cap. Clear space before the season starts.";
  }
  return null;
}

/** Move to the next stage, doing that stage change's work. */
export function advanceOffseason(save: RebuildSave, auto = false): Result {
  const skip = auto ? -1 : save.team;
  const off = save.off;
  if (!off) return no("The offseason hasn't started.");
  const stop = blocker(save);
  if (stop) return no(stop);
  switch (off.stage) {
    case "recap": {
      off.retired = retirePlayers(save);
      if (save.job) {
        const big = off.retired.filter((r) => r.best >= 88).sort((a, b) => b.best - a.best);
        for (const r of big.slice(0, 6)) addNews(save, { k: "retire", big: r.best >= 92 ? 1 : undefined, t: r.t >= 0 ? [r.t] : undefined, p: [r.id], txt: `${r.n} retires after ${r.exp} seasons.` });
        addFormerPlayers(save, off.retired);
        ringInductions(save, off.retired);
        hofVote(save);
        const moves = coachingCarousel(save, skip);
        // Head-coach moves make the news; coordinator moves only for your team.
        for (const m of moves) {
          const head = /head coach/.test(m.txt);
          if (head || m.t === save.team) addNews(save, { k: "coach", big: head && m.kind !== "hired" ? 1 : undefined, t: [m.t], txt: m.txt });
        }
        if (!auto && assists(save, "staff")) assistStaff(save);
      }
      off.stage = "retire";
      break;
    }
    case "retire":
      off.progress = progressLeague(save);
      off.stage = "progress";
      break;
    case "progress":
      rollYear(save);
      staffNewYear(save);
      if (!auto && assists(save, "resign")) assistResign(save);
      off.stage = "resign";
      break;
    case "resign":
      aiResign(save, skip);
      aiExtend(save, skip);
      for (const [id, talk] of Object.entries(off.talks)) if (talk.done === "walked") log(save, "cut", [save.team], `${save.players.find((p) => p.id === id)?.n ?? "A player"} left in free agency.`, [id]);
      releaseExpired(save);
      aiCapFix(save, skip);
      runCombine(save);
      if (!auto && assists(save, "scout")) assistScout(save);
      off.stage = "combine";
      break;
    case "combine":
      startFreeAgency(save);
      off.stage = "fa";
      break;
    case "fa":
      startDraft(save);
      if (!auto && assists(save, "scout")) assistScout(save);
      off.stage = "draft";
      break;
    case "draft":
      off.stage = "udfa";
      if (!auto && assists(save, "udfa")) assistUdfa(save);
      break;
    case "udfa": {
      aiUdfa(save, skip);
      // Undrafted players nobody signed: the best stay available as free agents.
      for (const p of save.prospects) {
        if (p.ovr < 50) continue;
        turnPro(p);
        delete p.pr;
        p.t = -1;
        p.st = "fa";
        save.players.push(p);
      }
      // Training camp: young players get a last bump.
      const rng = makeRng(mixSeed(save.seed, `camp:${save.season}`));
      for (const p of save.players) if (p.t >= 0 && p.age <= 23) applyChange(p, rng.int(3));
      // Next year's class (real names where the pack has them).
      const y = save.season + 1;
      save.prospects = buildClass(save, y, save.rawClasses[String(y)] ?? []);
      delete save.rawClasses[String(y)];
      for (let t = 0; t < save.teams.length; t++) if (t !== skip) cutDown(save, t);
      aiCapFix(save, skip);
      // (The cuts have made room under the cap.)
      lastSignings(save, skip);
      for (let t = 0; t < save.teams.length; t++) if (t !== skip) fillRoster(save, t);
      off.stage = "cutdown";
      if (!auto && assists(save, "cutdown")) assistCutdown(save);
      break;
    }
    case "cutdown":
      startSeason(save);
      return { ok: true, note: `The ${save.season} season is ready.` };
  }
  save.updated = Date.now();
  return { ok: true };
}

/**
 * Run the offseason without stopping. With `auto`, the user's team is run like
 * an AI team too (re-signings, free agents, draft picks, cut-down) — for saves
 * that start at the offseason and for tests. Stops early at `stopAt`.
 */
export function simOffseason(save: RebuildSave, opts: { auto?: boolean; stopAt?: Stage } = {}) {
  const auto = !!opts.auto;
  if (!save.off) beginOffseason(save);
  let guard = 120;
  while (save.off && guard-- > 0) {
    // On autopilot a fired GM takes the first job offered.
    if (auto && save.job?.fired) takeJob(save, save.job.fired.offers[0] ?? save.team);
    const s = save.off.stage;
    if (opts.stopAt && s === opts.stopAt) return;
    if (s === "fa" && !faDone(save)) {
      for (const sh of [...save.off.sheets]) answerSheet(save, sh.id, capSheet(save, save.team).space > sh.apy);
      nextFaRound(save, auto ? -1 : save.team);
      continue;
    }
    if (s === "draft" && !draftOver(save)) {
      simToUser(save, !auto);
      if (!auto && !draftOver(save)) return;
      continue;
    }
    if (s === "cutdown" && (auto || capSheet(save, save.team).active > ACTIVE_MAX)) cutDown(save, save.team);
    if (s === "cutdown" && auto) fitCap(save);
    const r = advanceOffseason(save, auto);
    if (!r.ok) return;
  }
}

export type { Terms };
