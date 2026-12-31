/**
 * Rebuild — the owner: a goal each season, job security, and firing. Pure.
 *
 * The goal comes from where the roster ranks before the season (a top team is
 * expected to go deep, a bottom team only to show progress). After the season
 * job security moves with the goal, wins against expectation and how far the
 * team got. Below 15 with firing on (and Sandbox off) the owner fires you —
 * never in your first season — and you pick your next job from teams that had
 * a worse year. Same save, same league.
 */
import { addNews } from "./news";
import { isPlayed, standings, teamOverall, winnerOf, type RebuildSave } from "./season";

export type GoalKind = "sb" | "conf" | "div" | "po" | "win" | "500" | "grow";

export interface JobState {
  /** Job security 0–100. */
  sec: number;
  /** This season's goal. */
  goal: GoalKind;
  /** League year you took this job. */
  since: number;
  /** One line per season in this job and earlier ones. */
  hist: { s: number; t: number; goal: GoalKind; met: boolean; w: number; l: number; sec: number }[];
  /** Fired: the teams that offered you a job (pick one to go on). */
  fired?: { from: number; offers: number[] };
  /** Jobs you've held: [team, first season, last season]. */
  jobs: [number, number, number][];
}

export const GOAL_LABEL: Record<GoalKind, string> = {
  sb: "Win the Super Bowl",
  conf: "Reach the conference championship",
  div: "Win the division",
  po: "Make the playoffs",
  win: "Finish with a winning record",
  "500": "Finish at .500 or better",
  grow: "Win at least 5 games",
};

/** Teams ranked by roster strength (1 = best). */
export function strengthRanks(save: RebuildSave): number[] {
  const ovr = save.teams.map((_, t) => teamOverall(save, t).ovr);
  const order = ovr.map((v, t) => ({ v, t })).sort((a, b) => b.v - a.v);
  const rank = Array(save.teams.length).fill(16) as number[];
  order.forEach((x, i) => (rank[x.t] = i + 1));
  return rank;
}

export function goalFor(rank: number): GoalKind {
  if (rank <= 2) return "sb";
  if (rank <= 5) return "conf";
  if (rank <= 8) return "div";
  if (rank <= 14) return "po";
  if (rank <= 20) return "win";
  if (rank <= 26) return "500";
  return "grow";
}

/** Wins a team ranked here is expected to get (17 games). */
/**
 * The goal for team `t`. New goals: "Win the Super Bowl" only for one of the best two teams (no more than two rate as high,
 * itself included), and not if this team was asked for it in either of the last two seasons. Otherwise the game before.
 */
export function goalOf(save: RebuildSave, t: number, rank: number): GoalKind {
  const g = goalFor(rank);
  if (!save.goals2 || g !== "sb") return g;
  const ovr = save.teams.map((_, i) => teamOverall(save, i).ovr);
  const lately = save.job?.hist.slice(-2).some((h) => h.t === t && h.goal === "sb");
  return ovr.filter((v) => v >= ovr[t]!).length <= 2 && !lately ? "sb" : "conf";
}

export const expectedWins = (rank: number) => Math.round((12.5 - (rank - 1) * (8 / 31)) * 10) / 10;

export function newJob(save: RebuildSave): JobState {
  const rank = strengthRanks(save)[save.team] ?? 16;
  return { sec: 60, goal: goalFor(rank), since: save.season, hist: [], jobs: [[save.team, save.season, save.season]] };
}

/** Called when a season starts: record the preseason ranks and set this season's goal. */
export function startSeasonGoals(save: RebuildSave) {
  save.preRank = strengthRanks(save);
  if (save.job) save.job.goal = goalOf(save, save.team, save.preRank[save.team] ?? 16);
}

/** Has the goal been met (works mid-season too, from what's happened so far)? */
export function goalMet(save: RebuildSave, goal: GoalKind, t = save.team): boolean {
  const last = save.history[save.history.length - 1];
  const done = !!last && last.s === save.season;
  // (The season-end screen asks before the season is filed in the history: there the playoffs are read off the schedule.)
  let fin = done ? (last.finish[t] ?? 0) : 0;
  if (!done)
    for (const g of save.schedule) if (g.po && (g.h === t || g.a === t) && isPlayed(g)) fin = Math.max(fin, winnerOf(g) === t ? g.po + 1 : g.po);
  const over = done || (save.week >= 19 && save.champion != null);
  const r = done ? last.rows.find((x) => x.t === t) : standings(save)[t];
  const w = r?.w ?? 0;
  const l = r?.l ?? 0;
  const ties = r?.ties ?? 0;
  switch (goal) {
    case "sb":
      return fin === 5;
    case "conf":
      return fin >= 3;
    case "div": {
      if (!over) return false;
      const rows = done ? last.rows : standings(save);
      const team = save.teams[t];
      const rivals = save.teams.map((x, i) => ({ x, i })).filter((o) => o.x.conf === team?.conf && o.x.div === team?.div);
      const best = rivals.map((o) => rows.find((x) => x.t === o.i)).sort((a, b) => (b?.w ?? 0) - (a?.w ?? 0))[0];
      return best?.t === t || (fin >= 1 && (best?.w ?? 0) === w);
    }
    case "po":
      return fin >= 1;
    case "win":
      return w > l;
    case "500":
      return w + ties / 2 >= l;
    case "grow":
      return w >= 5;
  }
}

export function securityLabel(sec: number): string {
  if (sec >= 75) return "Secure";
  if (sec >= 50) return "Stable";
  if (sec >= 30) return "Hot seat";
  return "On thin ice";
}

/**
 * Season review (right after the season is archived). Moves job security and,
 * if it's too low, fires the user and lines up job offers.
 */
export function ownerReview(save: RebuildSave): { delta: number; met: boolean; fired: boolean } {
  const job = save.job;
  const last = save.history[save.history.length - 1];
  if (!job || !last) return { delta: 0, met: false, fired: false };
  const t = save.team;
  const row = last.rows.find((x) => x.t === t);
  const fin = last.finish[t] ?? 0;
  const met = goalMet(save, job.goal, t);
  const rank = save.preRank?.[t] ?? 16;
  let delta = met ? 12 : -14;
  delta += ((row?.w ?? 0) - expectedWins(rank)) * 1.5;
  delta += fin * 3;
  if (fin === 5) delta += 20;
  delta = Math.round(delta);
  job.sec = Math.max(0, Math.min(100, job.sec + delta));
  job.hist.push({ s: last.s, t, goal: job.goal, met, w: row?.w ?? 0, l: row?.l ?? 0, sec: job.sec });
  const cur = job.jobs[job.jobs.length - 1];
  if (cur && cur[0] === t) cur[2] = last.s;
  const firstYear = last.s <= job.since;
  const fired = !!save.settings.firing && !save.settings.sandbox && !firstYear && job.sec < 15;
  if (fired) {
    job.fired = { from: t, offers: jobOffers(save) };
    addNews(save, { k: "owner", big: 1, t: [t], txt: `The ${save.teams[t]?.nick} fire their general manager after ${last.s - job.since + 1} seasons.` });
  } else if (!firstYear && job.sec < 30) {
    addNews(save, { k: "owner", t: [t], txt: `The ${save.teams[t]?.nick} owner says the GM is on notice going into next season.` });
  }
  return { delta, met, fired };
}

/** Teams that would hire a fired GM: three of the worst eight from the season just played. */
export function jobOffers(save: RebuildSave): number[] {
  const last = save.history[save.history.length - 1];
  if (!last) return [];
  const worst = [...last.rows]
    .filter((r) => r.t !== save.team)
    .sort((a, b) => a.w - b.w || a.pf - a.pa - (b.pf - b.pa))
    .slice(0, 8)
    .map((r) => r.t);
  // Spread the picks so the offers differ: worst, middle, best of the eight.
  return [worst[0], worst[3], worst[6]].filter((x): x is number => x != null);
}

/** Take a new job after being fired. Your new team, same save. */
export function takeJob(save: RebuildSave, t: number): { ok: true } | { ok: false; why: string } {
  const job = save.job;
  if (!job?.fired) return { ok: false, why: "You still have a job." };
  if (!job.fired.offers.includes(t)) return { ok: false, why: "That team didn't offer you the job." };
  const from = job.fired.from;
  save.team = t;
  job.sec = 50;
  job.since = save.season + (save.off ? 1 : 0);
  job.goal = goalOf(save, t, strengthRanks(save)[t] ?? 28);
  job.jobs.push([t, job.since, job.since]);
  delete job.fired;
  // Promises and scouting stars belonged to the old job.
  save.promises = [];
  save.scout.star = [];
  addNews(save, { k: "you", big: 1, t: [from, t], txt: `The ${save.teams[t]?.nick} hire the former ${save.teams[from]?.nick} GM.` });
  return { ok: true };
}
