/**
 * Rebuild — the Assistant GM. Pure.
 *
 * Hand any of the routine jobs to your assistant and it runs them for your
 * team the way the league's best-run AI teams do: injuries and roster holes,
 * the depth chart, scouting and your draft board, re-signing, free agency,
 * draft picks, undrafted rookies, cut-down day and filling open coaching
 * jobs. It never trades, never makes a cut that costs cap space, never fires
 * a coach and never makes a promise; holdouts and trade requests always come
 * to you. Everything it does goes in its log.
 *
 * "Sim to my next decision" runs the season or the offseason until something
 * needs you: a job you kept, a holdout or trade request, an injury to a
 * starter (when you run the roster yourself), the trade deadline, the playoffs.
 */
import { aiDepth } from "./youth";
import { assistLog, assists, tracked, type AssistJob, type AssistState } from "./assist-core";
import { cleanDepth, isActive } from "./depth";
import { draftOver, simToUser } from "./draft";
import { aiExtend, aiResign, aiUdfa, expiring, faDone, nextFaRound } from "./market";
import { ACTIVE_MAX, aiRosterUpkeep, capSheet, cutPreview, releasePlayer, restructure } from "./office";
import { capHit, restructurePlan } from "./contracts";
import { POS_MIN } from "./office";
import { advanceOffseason, beginOffseason, blocker, cutDown, fillRoster } from "./offseason";
import { STARTERS } from "./positions";
import { guessOvr, scoutProspect } from "./prospects";
import { depthOf, rosterOf, SEASON_OVER, simWeek, WILD_CARD, type RebuildSave } from "./season";
import { fillTeamJobs } from "./staff";
import { needAt } from "./trade";
import type { Player, Pos } from "./types";

export { assists, type AssistJob, type AssistState } from "./assist-core";

export const ASSIST_JOBS: AssistJob[] = ["roster", "depth", "scout", "resign", "fa", "draft", "udfa", "cutdown", "staff"];

export const ASSIST_LABEL: Record<AssistJob, string> = {
  roster: "Injuries and roster spots",
  depth: "Depth chart",
  scout: "Scouting and your draft board",
  resign: "Re-signing your players",
  fa: "Free agency",
  draft: "Draft picks",
  udfa: "Undrafted rookies",
  cutdown: "Cut-down day",
  staff: "Open coaching jobs",
};

export const ASSIST_NOTE: Record<AssistJob, string> = {
  roster: "Puts long injuries on IR, brings players back, fills thin positions from the practice squad or cheap free agents, and gets you under the cap before the season (restructures first, then only releases that save money).",
  depth: "Starts your best healthy players every week.",
  scout: "Spends your scouting points on the prospects that fit your needs and keeps your draft board in order.",
  resign: "Keeps your good players at fair prices, tenders young ones, lets the overpriced walk. Extends young starters entering their last year.",
  fa: "Bids on free agents who fill your weakest spots, keeps room for your rookies, answers offer sheets on your players.",
  draft: "Picks from your board, then the best player for your needs. Never trades picks.",
  udfa: "Signs undrafted rookies at your thin positions.",
  cutdown: "Cuts to 53 and puts the best young players it let go on the practice squad.",
  staff: "Hires the best coach available for any job that's open. Never fires anyone.",
};

export const PRESETS: { k: string; label: string; note: string; jobs: AssistJob[] }[] = [
  { k: "off", label: "I do everything", note: "No assistant.", jobs: [] },
  { k: "busy", label: "Busywork only", note: "Roster spots, depth chart, scouting, undrafted rookies, cut-down day and open coaching jobs. You handle money and the draft.", jobs: ["roster", "depth", "scout", "udfa", "cutdown", "staff"] },
  { k: "most", label: "Everything but trades", note: "Every job below. You keep trades, firing, holdouts and trade requests.", jobs: ASSIST_JOBS },
];

export function setAssist(save: RebuildSave, job: AssistJob, on: boolean) {
  if (!save.assist) save.assist = { on: {}, log: [] };
  save.assist.on[job] = on;
  // Turning a job on mid-stream does it right away where it makes sense.
  if (on) runNow(save, job);
}

export function setPreset(save: RebuildSave, jobs: AssistJob[]) {
  if (!save.assist) save.assist = { on: {}, log: [] };
  for (const j of ASSIST_JOBS) save.assist.on[j] = jobs.includes(j);
  for (const j of jobs) runNow(save, j);
}

/** A job just switched on: catch up on it now if it's that time of year. */
function runNow(save: RebuildSave, job: AssistJob) {
  const stage = save.off?.stage;
  if (job === "roster" && !save.off && save.week >= 1 && save.week < SEASON_OVER) assistRoster(save);
  if (job === "depth" && !save.off) assistDepth(save);
  if (job === "scout") assistScout(save);
  if (job === "resign" && stage === "resign") assistResign(save);
  if (job === "udfa" && stage === "udfa") assistUdfa(save);
  if (job === "cutdown" && stage === "cutdown") assistCutdown(save);
  if (job === "staff") assistStaff(save);
}

// ---------------------------------------------------------------- the jobs

/** Starters by position, for "did the lineup change". */
function starters(save: RebuildSave): string {
  const d = depthOf(save, save.team);
  return (Object.keys(STARTERS) as Pos[]).map((pos) => (d[pos] ?? []).slice(0, STARTERS[pos]).join(",")).join("|");
}

/** Plain-words summary of who moved into the starting lineup. */
function lineupChange(save: RebuildSave, before: string) {
  const after = starters(save);
  if (before === after) return;
  const b = before.split("|");
  const a = after.split("|");
  const byId = new Map(save.players.map((p) => [p.id, p]));
  const ins: string[] = [];
  (Object.keys(STARTERS) as Pos[]).forEach((pos, i) => {
    const was = new Set((b[i] ?? "").split(","));
    for (const id of (a[i] ?? "").split(",")) if (id && !was.has(id)) ins.push(`${byId.get(id)?.n ?? "?"} (${pos})`);
  });
  if (ins.length) assistLog(save, "depth", `Into the starting lineup: ${ins.slice(0, 4).join(", ")}${ins.length > 4 ? ` and ${ins.length - 4} more` : ""}.`);
}

export function assistRoster(save: RebuildSave) {
  const before = starters(save);
  tracked(save, "roster", () => aiRosterUpkeep(save, -1, { only: save.team, keepDepth: !assists(save, "depth") }));
  if (assists(save, "depth")) lineupChange(save, before);
}

export function assistDepth(save: RebuildSave) {
  const before = starters(save);
  save.depth[save.team] = aiDepth(save, save.team, rosterOf(save, save.team));
  lineupChange(save, before);
}

/**
 * Get back under the cap: restructure the best players first (pushes money
 * into later years), then release players whose release SAVES space (never
 * one that costs it), weakest for the money first, keeping every position's
 * minimum. Returns true when under the cap.
 */
export function assistCap(save: RebuildSave): boolean {
  const t = save.team;
  const over = () => capSheet(save, t).space < 0;
  if (!over()) return true;
  tracked(save, "roster", () => {
    const big = rosterOf(save, t)
      .filter((p) => p.ovr >= 78)
      .map((p) => ({ p, plan: restructurePlan(p, save.season) }))
      .filter((x) => x.plan)
      .sort((a, b) => (b.plan?.saved ?? 0) - (a.plan?.saved ?? 0));
    for (const { p } of big) {
      if (!over()) break;
      restructure(save, p.id, t);
    }
    let guard = 15;
    while (over() && guard-- > 0) {
      const roster = rosterOf(save, t);
      const count = (pos: Pos) => roster.filter((x) => x.p === pos && x.st === "act").length;
      const cand = roster
        .filter((p) => p.st === "act" && p.k && count(p.p) > POS_MIN[p.p])
        .map((p) => ({ p, saves: capHit(p.k, save.season) - cutPreview(save, p).now }))
        .filter((x) => x.saves > 300)
        .sort((a, b) => a.p.ovr / a.saves - b.p.ovr / b.saves)[0];
      if (!cand || !releasePlayer(save, cand.p.id, t).ok) break;
    }
  });
  return !over();
}

/** What the assistant thinks a prospect is worth to you (only what your scouts can see). */
function boardValue(save: RebuildSave, p: Player): number {
  const need = needAt(save, save.team, p.p);
  const pot = p.pr ? (p.pr.seenPot + p.pot * (p.pr.kn / 100)) / (1 + p.pr.kn / 100) : p.pot;
  const pos: Partial<Record<Pos, number>> = { QB: 3, EDGE: 2, OT: 1.5, CB: 1.5, WR: 1, K: -8, P: -8, RB: -1 };
  return guessOvr(p) * 0.6 + pot * 0.4 + (need - 1) * 12 + (pos[p.p] ?? 0) - (p.pr?.red && p.pr.kn >= 60 ? 6 : 0) - (p.pr?.med && p.pr.kn >= 60 ? 3 : 0);
}

/** Spend scouting points on the prospects that matter to you, then rebuild your board. */
export function assistScout(save: RebuildSave) {
  if (!save.prospects.length) return;
  const ranked = [...save.prospects].sort((a, b) => boardValue(save, b) - boardValue(save, a));
  let scouted = 0;
  for (const p of ranked.slice(0, 60)) {
    if (save.scout.pts < 3) break;
    if ((p.pr?.kn ?? 100) >= 70) continue;
    if (scoutProspect(save, p.id).ok) scouted++;
  }
  // Board: the top 40 by value after the new reports.
  const board = [...save.prospects]
    .sort((a, b) => boardValue(save, b) - boardValue(save, a))
    .slice(0, 40)
    .map((p) => p.id);
  const changed = board.slice(0, 3).join() !== save.scout.star.slice(0, 3).join();
  save.scout.star = board;
  // Only worth a line when the top of the board moves (weekly reports alone are noise).
  if (changed) {
    const top = board
      .slice(0, 3)
      .map((id) => save.prospects.find((p) => p.id === id))
      .filter((p): p is Player => !!p)
      .map((p) => `${p.p} ${p.n}`);
    assistLog(save, "scout", `${scouted ? `Scouted ${scouted} prospect${scouted === 1 ? "" : "s"}. ` : ""}Top of your board: ${top.join(", ")}.`);
  }
}

export function assistResign(save: RebuildSave) {
  tracked(save, "resign", () => {
    aiResign(save, { only: save.team });
    aiExtend(save, { only: save.team });
  });
  const left = expiring(save, save.team).filter((p) => save.off?.talks[p.id]?.done !== "walked");
  if (left.length) assistLog(save, "resign", `Letting ${left.length} player${left.length === 1 ? "" : "s"} test free agency (${left.slice(0, 3).map((p) => p.n).join(", ")}${left.length > 3 ? "…" : ""}).`);
}

export function assistUdfa(save: RebuildSave) {
  tracked(save, "udfa", () => aiUdfa(save, { only: save.team }));
}

export function assistCutdown(save: RebuildSave) {
  // Ready for the season means under the cap first (restructures, then releases that save money).
  if (assists(save, "roster") || assists(save, "fa")) assistCap(save);
  const before = capSheet(save, save.team);
  if (before.active > ACTIVE_MAX) cutDown(save, save.team);
  // Every position at its minimum and the practice squad stocked, within the cap.
  fillRoster(save, save.team);
  const after = capSheet(save, save.team);
  if (before.active !== after.active || before.ps !== after.ps) assistLog(save, "cutdown", `Set the roster: ${after.active} on the 53 (was ${before.active}), ${after.ps} on the practice squad.`);
}

export function assistStaff(save: RebuildSave) {
  for (const m of fillTeamJobs(save, save.team)) assistLog(save, "staff", m.txt);
}

// ---------------------------------------------------------------- sim to my next decision

export interface NextResult {
  /** Why it stopped (plain words). */
  why: string;
  /** Weeks or stages it moved. */
  moved: number;
}

const injuredStarters = (save: RebuildSave): Set<string> => {
  const d = depthOf(save, save.team);
  const out = new Set<string>();
  const byId = new Map(rosterOf(save, save.team).map((p) => [p.id, p]));
  for (const pos of Object.keys(STARTERS) as Pos[])
    for (const id of (d[pos] ?? []).slice(0, STARTERS[pos])) {
      const p = byId.get(id);
      if (p && !isActive(p)) out.add(id);
    }
  return out;
};

/** In season: play weeks until something needs you. */
function nextInSeason(save: RebuildSave): NextResult {
  let moved = 0;
  while (save.week < SEASON_OVER && moved < 30) {
    const hurtBefore = injuredStarters(save);
    const week = save.week;
    simWeek(save);
    moved++;
    const mine = rosterOf(save, save.team);
    const ho = mine.find((p) => p.ho && (p.hw ?? 0) <= 1);
    if (ho) return { why: `${ho.n} is holding out. He's waiting on you.`, moved };
    const td = mine.find((p) => p.td);
    if (td) return { why: `${td.n} asked for a trade.`, moved };
    if (!assists(save, "roster") || !assists(save, "depth")) {
      const hurt = [...injuredStarters(save)].filter((id) => !hurtBefore.has(id));
      const p = hurt.length ? save.players.find((x) => x.id === hurt[0]) : undefined;
      if (p) return { why: `${p.n} got hurt (${p.inj?.t.toLowerCase() ?? "injury"}). Check your lineup.`, moved };
    }
    if (save.week === save.deadline && week < save.deadline) return { why: "Trade deadline week: last chance to deal.", moved };
    if (save.week === WILD_CARD && week < WILD_CARD) return { why: "The regular season is over. Playoffs next.", moved };
  }
  return { why: save.week >= SEASON_OVER ? "The season is over." : "Stopped.", moved };
}

/** Offseason: move through stages your assistant handles; stop at the first one that needs you. */
function nextOffseason(save: RebuildSave): NextResult {
  let moved = 0;
  for (let guard = 0; guard < 40 && save.off; guard++) {
    if (save.job?.fired) return { why: "You've been fired. Pick your next job.", moved };
    const s = save.off.stage;
    if (s === "resign" && !assists(save, "resign") && expiring(save, save.team).some((p) => save.off?.talks[p.id]?.done !== "walked" && !p.k?.tag)) return { why: "Re-signing window: your players with expiring deals are waiting.", moved };
    if (s === "fa") {
      if (!assists(save, "fa") && !faDone(save)) return { why: "Free agency is open.", moved };
      let g = 20;
      while (!faDone(save) && g-- > 0) {
        if (save.off.sheets.length) return { why: "Answer the offer sheets on your players.", moved };
        nextFaRound(save);
      }
    }
    if (s === "draft" && !draftOver(save)) {
      simToUser(save);
      if (!draftOver(save)) return { why: "You're on the clock.", moved };
    }
    if (s === "udfa" && !assists(save, "udfa")) return { why: "Undrafted rookies are available.", moved };
    if (s === "cutdown" && !assists(save, "cutdown") && capSheet(save, save.team).active > ACTIVE_MAX) return { why: `Cut-down day: get to ${ACTIVE_MAX}.`, moved };
    let stop = blocker(save);
    if (stop && /over the cap/.test(stop) && (assists(save, "roster") || assists(save, "fa")) && assistCap(save)) stop = blocker(save);
    if (stop) return { why: stop, moved };
    const r = advanceOffseason(save);
    moved++;
    if (!r.ok) return { why: r.why, moved };
    if (!save.off) return { why: `The ${save.season} season is ready.`, moved };
  }
  return { why: "Stopped.", moved };
}

/** "Sim to my next decision". */
export function simToDecision(save: RebuildSave): NextResult {
  if (save.call) return { why: "Finish your called game first.", moved: 0 };
  if (save.off) return nextOffseason(save);
  if (save.week >= SEASON_OVER) {
    beginOffseason(save);
    return nextOffseason(save);
  }
  return nextInSeason(save);
}

/** Season start: lineup per the depth job. */
export function assistSeasonStart(save: RebuildSave) {
  if (assists(save, "depth")) save.depth[save.team] = aiDepth(save, save.team, rosterOf(save, save.team));
  else save.depth[save.team] = cleanDepth(save.depth[save.team], rosterOf(save, save.team));
}
