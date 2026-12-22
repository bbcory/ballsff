/**
 * Rebuild NHL — the owner: a goal set from how good the team looks, job security, and what happens
 * when it runs out. Pure.
 */
import { note, pushNews } from "./news";
import { fillLetters, room } from "./people";
import { autoLines, teamStrength } from "./lines";
import { activeOf, type HSave, type SeasonRecord } from "./season";
import type { HTeam } from "./types";

export type Goal = "final" | "round" | "playoffs" | "race" | "build";
export const GOAL_TEXT: Record<Goal, string> = { final: "Reach the conference final", round: "Win a playoff round", playoffs: "Make the playoffs", race: "Finish with 85 points", build: "Finish with 70 points" };
export interface Owner {
  goal: Goal;
  /** Job security, 0–100. */
  job: number;
  /** What he said last. */
  note: string;
  /** Season you were hired. */
  since: number;
  fired?: boolean;
  offers?: number[];
}

/** Every team's place by the strength of its healthy lineup (1 = best). */
export function strengthRanks(save: HSave): number[] {
  const v = save.teams.map((_, t) => teamStrength(activeOf(save, t).filter((p) => !p.inj)));
  const order = v.map((x, t) => ({ x, t })).sort((a, b) => b.x - a.x);
  const out = save.teams.map(() => 0);
  order.forEach((o, i) => (out[o.t] = i + 1));
  return out;
}
export const goalFor = (rank: number): Goal => (rank <= 4 ? "final" : rank <= 9 ? "round" : rank <= 17 ? "playoffs" : rank <= 25 ? "race" : "build");

/** Set the year's goal (opening night, and when you take a job). */
export function setGoal(save: HSave) {
  const rank = strengthRanks(save)[save.team] as number;
  const goal = goalFor(rank);
  const o = (save.owner ??= { goal, job: 60, note: "", since: save.season });
  o.goal = goal;
  o.note = { final: "This group is good enough to play into May. I expect it to.", round: "We've been patient. I want to see a series win.", playoffs: "Playoff hockey in this building. That's the job.", race: "I know where we are. I want the games to matter in March.", build: "I can live with losing if I can see where it's going." }[goal];
}
export function metGoal(goal: Goal, rec: SeasonRecord, t: number): boolean {
  const fin = rec.finish[t] ?? 0;
  const p = rec.rows[t]?.[0] ?? 0;
  return goal === "final" ? fin >= 3 : goal === "round" ? fin >= 2 : goal === "playoffs" ? fin >= 1 : goal === "race" ? p >= 85 || fin >= 1 : p >= 70 || fin >= 1;
}

/** After the season: he weighs it up. Below 15 and past your first season, you're out. */
export function ownerVerdict(save: HSave) {
  const o = save.owner;
  const rec = save.history[save.history.length - 1];
  if (!o || !rec) return;
  const met = metGoal(o.goal, rec, save.team);
  const fin = rec.finish[save.team] ?? 0;
  const p = rec.rows[save.team]?.[0] ?? 0;
  let d = met ? 14 : -18;
  if (fin === 5) d = 40;
  else if (fin >= 3) d = Math.max(d, 18);
  // Falling short by a little hurts less than falling apart.
  if (!met && (o.goal === "final" || o.goal === "round") && fin >= 1) d = -8;
  if (!met && fin === 0 && p >= 92) d = -8;
  if (!met && p < 65) d -= 6;
  o.job = Math.max(0, Math.min(100, o.job + d));
  o.note = fin === 5 ? "I'll never forget this. Whatever you need." : met ? "You did what I asked. Do it again." : o.job >= 45 ? "Not what I hoped for. You have time to fix it." : o.job >= 15 ? "I won't wait much longer." : "It's time for someone else.";
  const safe = !save.settings.firing || save.settings.diff === "sandbox" || rec.season <= o.since;
  if (o.job < 15 && safe) o.job = 15;
  if (o.job < 15) {
    o.fired = true;
    o.offers = rec.rows.map((r, t) => ({ t, p: r[0] })).filter((x) => x.t !== save.team).sort((a, b) => a.p - b.p).slice(0, 8).filter((_, i) => i % 3 === 0).map((x) => x.t);
    pushNews(save, note(save, "you", `The ${(save.teams[save.team] as HTeam).nick} let you go.`, save.team));
  }
}
/** Take over another team. */
export function takeJob(save: HSave, t: number) {
  save.team = t;
  delete save.people;
  save.chem = {};
  save.lines = autoLines(activeOf(save, t), save.coaches[t]);
  save.owner = { goal: "build", job: 60, note: "", since: save.season };
  setGoal(save);
  room(save);
  fillLetters(save);
  pushNews(save, note(save, "you", `You're the new general manager of the ${(save.teams[t] as HTeam).nick}.`, t));
}
export const jobWord = (j: number) => (j >= 75 ? "Secure" : j >= 45 ? "Steady" : j >= 25 ? "Under pressure" : "On the edge");
