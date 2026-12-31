/**
 * Rebuild NHL — behind the bench: how a coach's system fits a roster, firing and hiring, and the
 * yearly carousel. Pure, seeded. A coach's effect on games is in season.ts coachMods.
 */
import { pickName } from "@/lib/names/famous";
import { makeRng, mixSeed } from "../../games/rng";
import { note, pushNews, say } from "./news";
import { hashId } from "./ratings";
import type { HSave } from "./season";
import { clamp, type HCoach, type HPlayer, type HTeam } from "./types";

export const SYSTEMS: Record<HCoach["sys"], { label: string; note: string; wants: string }> = {
  forecheck: { label: "Forecheck", note: "Pressure everywhere. More shots at both ends.", wants: "legs and stamina" },
  structure: { label: "Structure", note: "Everyone behind the puck. Fewer shots at both ends.", wants: "good defenders" },
  speed: { label: "Speed", note: "Off the rush whenever it's there.", wants: "skaters" },
  heavy: { label: "Heavy", note: "Hits, cycles and net-front work. A few more penalties.", wants: "size and strength" },
};

export interface Bench {
  /** Coaches looking for work, best known first. */
  pool: HCoach[];
  /** Coaches a team has let go, so it doesn't hire the same man back: "team:name". */
  left: string[];
}
export const bench = (save: HSave): Bench => (save.bench ??= { pool: [], left: [] });

const avg = (ps: HPlayer[], f: (p: HPlayer) => number) => (ps.length ? ps.reduce((s, p) => s + f(p), 0) / ps.length : 70);
const need: Record<HCoach["sys"], (p: HPlayer) => number> = {
  forecheck: (p) => ((p.a.skt ?? 60) + (p.a.end ?? 60)) / 2,
  structure: (p) => p.a.dfs ?? 60,
  speed: (p) => p.a.skt ?? 60,
  heavy: (p) => p.a.phy ?? 60,
};
const fitCache = new WeakMap<HSave, { key: string; v: number[] }>();
/**
 * How well each team's roster suits its coach's system, -2 to +2, measured against the league
 * (so the league as a whole gains nothing). Worked out once a week.
 */
function fits(save: HSave): number[] {
  const key = `${save.season}:${save.phase}:${Math.floor(save.day / 7)}:${save.coaches.map((c) => c.sys[0]).join("")}`;
  const hit = fitCache.get(save);
  if (hit?.key === key) return hit.v;
  const by: HPlayer[][] = save.teams.map(() => []);
  for (const p of save.players) if (p.t >= 0 && p.st === "nhl" && p.p !== "G") (by[p.t] as HPlayer[]).push(p);
  const v = save.coaches.map((c, t) => {
    const all = by.map((ps) => avg(ps, need[c.sys]));
    const m = all.reduce((a, b) => a + b, 0) / all.length;
    const sd = Math.sqrt(all.reduce((a, b) => a + (b - m) ** 2, 0) / all.length) || 1;
    return clamp(((all[t] as number) - m) / sd, -2, 2);
  });
  fitCache.set(save, { key, v });
  return v;
}
export const systemFit = (save: HSave, t: number) => fits(save)[t] ?? 0;
/** How a coach's system would suit a team's roster (for hiring). */
export function fitFor(save: HSave, t: number, sys: HCoach["sys"]): number {
  const all = save.teams.map((_, x) => avg(save.players.filter((p) => p.t === x && p.st === "nhl" && p.p !== "G"), need[sys]));
  const m = all.reduce((a, b) => a + b, 0) / all.length;
  const sd = Math.sqrt(all.reduce((a, b) => a + (b - m) ** 2, 0) / all.length) || 1;
  return clamp(((all[t] as number) - m) / sd, -2, 2);
}
export const fitWord = (f: number) => (f >= 1 ? "Great fit" : f >= 0.35 ? "Good fit" : f > -0.35 ? "Fits all right" : f > -1 ? "Poor fit" : "Wrong team for it");
export const coachScore = (c: HCoach) => Math.round((c.off + c.def) * 0.35 + c.st * 0.15 + c.dev * 0.15);

function newCoach(save: HSave, key: string): HCoach {
  const rng = makeRng(mixSeed(save.seed, `coach:${key}`));
  const nat = rng.next() < 0.6 ? "CAN" : rng.next() < 0.7 ? "USA" : "SWE";
  const pool = save.names[nat] ?? save.names["CAN"] ?? { f: ["Alex"], l: ["Smith"] };
  const g = () => Math.round(clamp(71 + rng.normal() * 7, 50, 92));
  return { n: pickName(rng, pool.f, pool.l), sys: rng.pick(["forecheck", "structure", "speed", "heavy"] as const), vet: Math.round(rng.next() * 100), off: g(), def: g(), st: g(), dev: g(), y: save.season };
}
/** Keep a few names available, whatever time of year it is. */
export function candidates(save: HSave): HCoach[] {
  const b = bench(save);
  let n = 0;
  while (b.pool.length < 5 && n < 8) b.pool.push(newCoach(save, `${save.season}:${save.phase}:${b.left.length}:${b.pool.length}:${n++}`));
  return b.pool.filter((c) => !b.left.includes(`${save.team}:${c.n}`));
}

/** Let your coach go and hire a new one. Players tied to nothing: the room takes a few weeks to settle. */
export function hireCoach(save: HSave, name: string): string {
  const b = bench(save);
  const ix = b.pool.findIndex((c) => c.n === name);
  const c = b.pool[ix];
  if (!c) return "He has taken another job.";
  const t = save.team;
  const old = save.coaches[t] as HCoach;
  b.pool.splice(ix, 1);
  b.pool.push({ ...old });
  b.left.push(`${t}:${old.n}`);
  save.coaches[t] = { ...c, y: save.season };
  const mid = save.phase !== "offseason";
  if (save.owner) save.owner.job = Math.max(5, save.owner.job - (mid ? 6 : save.season - old.y <= 1 ? 5 : 2));
  // A new voice helps at once; learning a new system takes the chemistry with it.
  if (c.sys !== old.sys) for (const k of Object.keys(save.chem)) save.chem[k] = Math.floor((save.chem[k] ?? 0) / 2);
  const text = `The ${(save.teams[t] as HTeam).nick} fire ${old.n} and hire ${c.n}.`;
  pushNews(save, note(save, "league", text, t));
  return `${c.n} is your coach. He plays ${SYSTEMS[c.sys].label.toLowerCase()}.`;
}

/** After the season: computer teams that fell short make a change. Returns the moves. */
export function carousel(save: HSave): string[] {
  const out: string[] = [];
  const b = bench(save);
  const rec = save.history[save.history.length - 1];
  if (!rec) return out;
  // Every coach's grades move a little with another year on the job.
  save.coaches.forEach((c, t) => {
    const rng = makeRng(mixSeed(save.seed, `cy:${rec.season}:${t}`));
    for (const k of ["off", "def", "st", "dev"] as const) c[k] = Math.round(clamp(c[k] + rng.normal() * 1.6 + (73 - c[k]) * 0.05, 45, 95));
  });
  const order = rec.rows.map((r, t) => ({ t, pts: r[0] })).sort((a, x) => x.pts - a.pts).map((x) => x.t);
  const fired: number[] = [];
  for (let t = 0; t < save.teams.length; t++) {
    if (t === save.team) continue;
    const c = save.coaches[t] as HCoach;
    const rank = order.indexOf(t);
    const years = rec.season - c.y;
    const fin = rec.finish[t] ?? 0;
    const odds = fin >= 3 ? 0.01 : fin >= 1 ? 0.05 + Math.max(0, years - 4) * 0.03 : rank >= 28 ? 0.3 : rank >= 20 ? 0.26 : 0.2;
    if (years < 1 && fin === 0 && rank < 28) continue;
    if ((hashId(`${save.seed}:fire:${rec.season}:${t}`) % 1000) / 1000 < odds) fired.push(t);
  }
  for (const t of fired) {
    b.pool.push({ ...(save.coaches[t] as HCoach) });
    b.left.push(`${t}:${(save.coaches[t] as HCoach).n}`);
  }
  while (b.pool.length < fired.length + 5) b.pool.push(newCoach(save, `${rec.season}:c${b.pool.length}:${b.left.length}`));
  for (const t of fired) {
    const old = save.coaches[t] as HCoach;
    const pick = b.pool
      .filter((c) => !b.left.includes(`${t}:${c.n}`))
      .map((c) => ({ c, v: coachScore(c) + fitFor(save, t, c.sys) * 2 + (hashId(`${save.seed}:hire:${rec.season}:${t}:${c.n}`) % 60) / 10 }))
      .sort((a, x) => x.v - a.v)[0]?.c;
    if (!pick) continue;
    b.pool.splice(b.pool.indexOf(pick), 1);
    save.coaches[t] = { ...pick, y: rec.season + 1 };
    const text = say(save, `hire:${rec.season}:${t}`, [
      `The ${(save.teams[t] as HTeam).nick} fire ${old.n} and hire ${pick.n}.`,
      `A change behind the bench for the ${(save.teams[t] as HTeam).nick}: ${old.n} is out, ${pick.n} is in.`,
      `${pick.n} takes over the ${(save.teams[t] as HTeam).nick} from ${old.n}.`,
    ]);
    out.push(text);
    pushNews(save, note(save, "league", text, t));
  }
  if (b.pool.length > 9) b.pool = b.pool.sort((a, x) => coachScore(x) - coachScore(a)).slice(0, 9);
  if (b.left.length > 90) b.left = b.left.slice(-90);
  return out;
}
