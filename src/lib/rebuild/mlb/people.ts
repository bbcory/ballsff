/**
 * Rebuild MLB — the people who change what you can do. Pure and seeded.
 *
 * The owner sets a goal each spring from how strong the roster is, judges the season against it, and
 * moves the budget and your job security. Players keep a Trust number in the front office: an
 * established big leaguer left in the minors, a regular who sits, or a broken promise costs Trust; a
 * low number becomes a trade request, and free agents read your reputation when they weigh your offer.
 * Managers have habits that the game engine already follows (hook, bullpen, running, platoons, trust in
 * young players), so a change of manager changes how your games are run.
 *
 * Nothing here changes how a player hits or pitches. It changes what people ask of you.
 */
import { pickName } from "@/lib/names/famous";
import { makeRng, mixSeed } from "../../games/rng";
import type { TeamCard } from "./lineup";
import { warFromOvr } from "./money";
import { leagueWoba, POS_RUNS } from "./ratings";
import { getPlayer, orgOf } from "./roster";
import { clubStrength } from "./trade";
import { divisionOrder, pctOf, type MlbSave } from "./season";
import { B, PI, isPitcherPos, type BatLine, type MCoach, type MPlayer, type PitLine } from "./types";

export interface Owner {
  /** This season's goal. */
  goal: "develop" | "compete" | "playoffs" | "pennant" | "series" | "winning" | "better";
  /** New goals: what he judged last season, and your wins then. */
  judged?: Owner["goal"];
  lastW?: number;
  wins: number;
  /** Job security, 0-100. */
  job: number;
  /** What the owner said last, and after each season. */
  note: string;
  log: { y: number; t: string; d: number }[];
  /** Let go: pick another club before the next season. */
  fired?: boolean;
  offers?: number[];
  /** How free agents see your front office (0-100). */
  rep: number;
  /** Weeks a promise has gone unkept, by "player:season". */
  strikes?: Record<string, number>;
}

export const GOAL_TEXT: Record<Owner["goal"], string> = {
  develop: "Bring the young players along",
  compete: "Stay in the race",
  playoffs: "Make the playoffs",
  pennant: "Play for the pennant",
  series: "Win a playoff series",
  winning: "Finish with a winning record",
  better: "Win more than last season",
};

const GOAL_NOTE = {
  develop: "I know where we are. Show me the young players are getting better.",
  compete: "Keep us in it into September.",
  playoffs: "This roster should be playing in October.",
  pennant: "We have the players. I expect a deep run.",
  series: "Getting in isn't enough. Win a round.",
  winning: "More wins than losses. Start there.",
  better: "Show me this club is going up.",
};

/** New goals: more than one fits a roster of each strength, and never the one he judged last season. */
function pickGoal(rank: number, prev: Owner | undefined): Owner["goal"] {
  const fits: Owner["goal"][] = rank <= 4 ? ["pennant", "series"] : rank <= 10 ? ["playoffs", "series", "winning"] : rank <= 16 ? ["winning", "compete", "better"] : rank <= 20 ? ["compete", "better", "winning"] : ["develop", "better", "compete"];
  return fits.find((g) => g !== prev?.judged && (g !== "better" || (prev?.lastW !== undefined && prev.lastW <= 95))) ?? fits[0]!;
}

export function strengthRanks(save: MlbSave): number[] {
  const s = save.teams.map((_, t) => clubStrength(save, t));
  return s.map((x) => s.filter((y) => y > x).length + 1);
}

/** The owner's goal for the coming season, from where the roster ranks. */
export function setGoal(save: MlbSave) {
  const rank = strengthRanks(save)[save.team] ?? 15;
  const prev = save.owner;
  const goal: Owner["goal"] = save.goals2 ? pickGoal(rank, prev) : rank <= 4 ? "pennant" : rank <= 10 ? "playoffs" : rank <= 20 ? "compete" : "develop";
  const wins = goal === "pennant" ? 92 : goal === "series" ? 90 : goal === "playoffs" ? 87 : goal === "winning" ? 82 : goal === "compete" ? 79 : goal === "better" ? (prev?.lastW ?? 76) + 5 : 68;
  save.owner = { goal, wins, job: prev?.job ?? 62, note: GOAL_NOTE[goal], log: prev?.log ?? [], rep: prev?.rep ?? 60, ...(prev?.judged ? { judged: prev.judged } : {}), ...(prev?.lastW !== undefined ? { lastW: prev.lastW } : {}) };
}

/** After the season: the owner's verdict. Moves job security and next year's budget. */
export function ownerVerdict(save: MlbSave): { delta: number; text: string } {
  const o = save.owner;
  const team = save.teams[save.team];
  if (!o || !team) return { delta: 0, text: "" };
  const w = team.w;
  const po = team.po;
  let delta = Math.round((w - o.wins) * 1.4);
  if (po >= 1) delta += 6 + po * 4;
  if (o.goal === "pennant" && po < 3) delta -= 8;
  if (o.goal === "playoffs" && po === 0) delta -= 8;
  if (o.goal === "develop") delta = Math.max(delta, -6);
  if (save.goals2) {
    // The verdict never goes against what he asked: done it, up; missed it, down.
    const met = o.goal === "pennant" ? po >= 3 : o.goal === "series" ? po >= 2 : o.goal === "playoffs" ? po >= 1 : o.goal === "winning" ? w > team.l : w >= o.wins;
    delta = met ? Math.max(4, delta) : Math.min(-4, delta);
    if (o.goal === "develop") delta = Math.max(delta, -6);
    o.judged = o.goal;
    o.lastW = w;
  }
  delta = Math.max(-30, Math.min(30, delta));
  const text = po === 5 ? "A championship. Nothing to add." : delta >= 12 ? "Better than I asked for. Well done." : delta >= 0 ? "That's about what I asked for." : delta >= -12 ? "I expected more than that." : "That was a long way short of what I was told to expect.";
  o.job = Math.max(0, Math.min(100, o.job + delta));
  o.log.push({ y: save.season, t: text, d: delta });
  if (o.log.length > 12) o.log.shift();
  o.note = text;
  // Budgets: every club grows with the league; winners and big markets grow a little faster.
  for (let t = 0; t < save.teams.length; t++) {
    const tm = save.teams[t];
    if (!tm) continue;
    const pct = tm.w / Math.max(1, tm.w + tm.l);
    tm.budget = Math.round(tm.budget * (1.035 + (pct - 0.5) * 0.1 + (tm.po >= 3 ? 0.01 : 0)));
  }
  // No owner outspends the league without limit: 2.3 times the middle club's budget at most.
  const mid = [...save.teams].map((x) => x.budget).sort((a, b) => a - b)[15] ?? 0;
  for (const tm of save.teams) tm.budget = Math.min(tm.budget, Math.round(mid * 2.3));
  if (o.job <= 12 && save.settings.firing && save.settings.difficulty !== "sandbox" && save.history.length >= 2) {
    o.fired = true;
    const ranks = strengthRanks(save);
    o.offers = save.teams.map((_, t) => t).filter((t) => t !== save.team).sort((a, b) => (ranks[b] as number) - (ranks[a] as number)).slice(0, 3);
  }
  return { delta, text };
}

/** Take a job with another club after being let go. */
export function takeJob(save: MlbSave, t: number) {
  const o = save.owner;
  if (!o?.fired || !o.offers?.includes(t)) return false;
  save.team = t;
  delete o.fired;
  delete o.offers;
  o.job = 55;
  for (const p of save.players) { delete p.tr; delete p.pm; delete p.td; }
  if (save.cards[t]) delete (save.cards[t] as TeamCard).hand;
  setGoal(save);
  return true;
}

// ---------------------------------------------------------------- trust

export const trustOf = (p: MPlayer) => p.tr ?? 60;
export const TRUST_WORD = (n: number) => (n >= 75 ? "Happy" : n >= 50 ? "Fine" : n >= 30 ? "Unhappy" : "Wants out");

/** Is he in your regular plans: a lineup spot against either hand, the rotation, or a late-inning job? */
function roleNow(save: MlbSave, p: MPlayer): "everyday" | "rotation" | "closer" | "pen" | "bench" | "minors" {
  if (p.lv !== 0) return "minors";
  const card = save.cards[p.t] as TeamCard | undefined;
  if (!card) return "bench";
  if (card.rot.includes(p.id)) return "rotation";
  const pen = card.pen.find(([id]) => id === p.id);
  if (pen) return pen[1] === "CL" ? "closer" : "pen";
  if (card.vr.some(([id]) => id === p.id) && card.vl.some(([id]) => id === p.id)) return "everyday";
  return "bench";
}

/** Once a week during the season: move Trust for your players, check promises, raise trade requests. */
export function weeklyPeople(save: MlbSave) {
  const t = save.team;
  const pct = pctOf(save.rec[t]);
  const winning = (save.rec[t]?.gp ?? 0) >= 30 && pct >= 0.56;
  for (const p of orgOf(save, t)) {
    if (!p.r40 || p.inj) continue;
    const role = roleNow(save, p);
    let d = 0;
    const established = p.sv >= 172 * 2 && p.ovr >= 70;
    if (role === "minors" && established) d -= 4;
    else if (role === "bench" && !isPitcherPos(p.p) && p.ovr >= 76 && p.sv >= 172 * 3) d -= 2;
    else if (role !== "minors" && winning) d += 1;
    else if (trustOf(p) < 60 && (role === "everyday" || role === "rotation" || role === "closer")) d += 1;
    if (p.pm && p.pm.y === save.season && role !== "minors") {
      const kept = p.pm.k === role || (p.pm.k === "callup" && p.lv === 0);
      if (!kept && save.day > 20) {
        const key = `${p.id}:${save.season}`;
        const strikes = (save.owner?.strikes?.[key] ?? 0) + 1;
        if (save.owner) (save.owner.strikes ??= {})[key] = strikes;
        if (strikes === 3) {
          d -= 28;
          if (save.owner) save.owner.rep = Math.max(0, save.owner.rep - 6);
          save.inbox.push({ d: save.day, k: "people", id: p.id, t: `${p.n} was promised ${p.pm.k === "everyday" ? "an everyday job" : p.pm.k === "rotation" ? "a rotation spot" : p.pm.k === "closer" ? "the ninth inning" : "a call-up"} and hasn't had it. He's angry, and other players notice.` });
        }
      }
    }
    if (d) p.tr = Math.max(0, Math.min(100, trustOf(p) + d));
    if (trustOf(p) < 25 && !p.td && p.sv >= 172) {
      p.td = 1;
      save.inbox.push({ d: save.day, k: "people", id: p.id, t: `${p.n} has asked for a trade. ${role === "minors" ? "He thinks he belongs in the majors." : "He isn't happy with his role."}` });
    }
  }
}

export type PromiseKind = NonNullable<MPlayer["pm"]>["k"];
export const PROMISE_TEXT: Record<PromiseKind, string> = { everyday: "An everyday job", rotation: "A rotation spot", closer: "The ninth inning", callup: "A call-up this season" };
/** The promise that would matter to him right now, or null when he already has the job. */
export function promiseFor(save: MlbSave, p: MPlayer): PromiseKind | null {
  if (p.t !== save.team || p.pm?.y === save.season) return null;
  const role = roleNow(save, p);
  if (role === "minors") return p.r40 && p.ovr >= 60 ? "callup" : null;
  if (p.p === "SP") return role === "rotation" ? null : "rotation";
  if (p.p === "RP") return role === "closer" || p.ovr < 78 ? null : "closer";
  return role === "everyday" ? null : "everyday";
}
/** Promise him a job. He's happier today; break it and you lose more than you gained. */
export function promise(save: MlbSave, p: MPlayer, k: PromiseKind) {
  p.pm = { k, y: save.season };
  p.tr = Math.min(100, trustOf(p) + 14);
  if (trustOf(p) >= 35) delete p.td;
}

/** Your reputation with free agents: the owner's record with promises and how your own players feel. */
export function reputation(save: MlbSave): number {
  const mine = orgOf(save, save.team).filter((p) => p.lv === 0 && p.r40);
  const avg = mine.length ? mine.reduce((n, p) => n + trustOf(p), 0) / mine.length : 60;
  return Math.round(((save.owner?.rep ?? 60) + avg) / 2);
}

// ---------------------------------------------------------------- managers

/** Three managers available this winter, with habits you can see. */
export function managerPool(save: MlbSave): MCoach[] {
  const rng = makeRng(mixSeed(save.seed, `mgr:${save.season}`));
  const habit = () => Math.max(15, Math.min(90, Math.round(50 + rng.normal() * 17)));
  return [0, 1, 2].map((i) => ({ n: pickName(rng, save.names.f, save.names.l), id: `m${save.season}-${i}`, exp: i === 0 ? 6 + rng.int(8) : rng.int(3), hook: habit(), pen: habit(), run: habit(), plat: habit(), kids: habit() }));
}
export function hireManager(save: MlbSave, c: MCoach) {
  const old = save.coaches[save.team];
  save.coaches[save.team] = { ...c };
  save.news.push({ y: save.season, d: save.day, k: "staff", t: `${save.teams[save.team]?.nick} name ${c.n} manager${old ? `, replacing ${old.n}` : ""}.` });
}
export function habitLines(c: MCoach): string[] {
  const out: string[] = [];
  out.push(c.hook >= 62 ? "Quick hook: pulls starters early" : c.hook <= 40 ? "Lets starters go deep" : "Average hook with starters");
  out.push(c.pen >= 62 ? "Plays bullpen matchups hard" : c.pen <= 40 ? "Set bullpen roles" : "Mixes roles and matchups");
  out.push(c.run >= 62 ? "Runs a lot" : c.run <= 40 ? "Rarely runs" : "Runs when it's there");
  out.push(c.plat >= 62 ? "Platoons often" : c.plat <= 40 ? "Same nine most days" : "Some platoons");
  out.push(c.kids >= 62 ? "Plays young players" : c.kids <= 40 ? "Leans on veterans" : "Mixes young and old");
  return out;
}
/** Computer clubs change managers after bad years. */
export function aiManagers(save: MlbSave) {
  const rng = makeRng(mixSeed(save.seed, `aimgr:${save.season}`));
  for (let t = 0; t < save.teams.length; t++) {
    if (t === save.team) continue;
    const tm = save.teams[t];
    const c = save.coaches[t];
    if (!tm || !c) continue;
    c.exp++;
    if (tm.w <= 68 && rng.next() < 0.4) {
      const habit = () => Math.max(15, Math.min(90, Math.round(50 + rng.normal() * 17)));
      const n = pickName(rng, save.names.f, save.names.l);
      save.coaches[t] = { n, id: `m${save.season}-${t}`, exp: 0, hook: habit(), pen: habit(), run: habit(), plat: habit(), kids: habit() };
      save.news.push({ y: save.season, d: 999, k: "staff", t: `${tm.nick} let ${c.n} go and name ${n} manager.` });
    }
  }
}

// ---------------------------------------------------------------- awards

/** Wins above replacement from a season's actual lines (not ratings). */
export function seasonWar(save: MlbSave, p: MPlayer, b: BatLine | undefined, pl: PitLine | undefined): number {
  let war = 0;
  if (b && b[B.pa] > 0 && !isPitcherPos(p.p)) {
    const pa = b[B.pa];
    const singles = b[B.h] - b[B.d] - b[B.t] - b[B.hr];
    const woba = (0.69 * b[B.bb] + 0.72 * b[B.hbp] + 0.88 * singles + 1.25 * b[B.d] + 1.58 * b[B.t] + 2.03 * b[B.hr]) / Math.max(1, b[B.ab] + b[B.bb] + b[B.hbp] + b[B.sf]);
    const runs = ((woba - leagueWoba(save.env)) / 1.24) * pa + ((POS_RUNS[p.p] ?? 0) + 20) * (pa / 650) + (b[B.sb] * 0.2 - b[B.cs] * 0.42);
    war += runs / 9.7;
  }
  if (pl && pl[PI.outs] > 0) {
    const ip = pl[PI.outs] / 3;
    const ra9 = (pl[PI.r] * 9) / ip;
    const start = pl[PI.gs] >= pl[PI.g] * 0.5;
    const repl = save.env.rpg * (start ? 1.24 : 1.1);
    war += (((repl - ra9) * ip) / 9 / 9.7) * (start ? 1 : 1.5);
  }
  return war;
}

export interface AwardLine { id: string; n: string; t: number; line: string; war: number }
const batText = (b: BatLine) => `${(b[B.h] / Math.max(1, b[B.ab])).toFixed(3).replace(/^0/, "")}, ${b[B.hr]} HR, ${b[B.rbi]} RBI`;
const pitText = (p: PitLine) => `${p[PI.w]}-${p[PI.l]}, ${((p[PI.er] * 27) / Math.max(1, p[PI.outs])).toFixed(2)} ERA, ${p[PI.k]} K${p[PI.sv] >= 10 ? `, ${p[PI.sv]} SV` : ""}`;

/** The races as they stand (or the final awards): MVP, Cy Young and Rookie of the Year in each league. */
export function awardRaces(save: MlbSave, top = 3): Record<string, AwardLine[]> {
  const out: Record<string, AwardLine[]> = {};
  const rows: (AwardLine & { lg: number; pit: boolean; rookie: boolean; pw: number })[] = [];
  for (const p of save.players) {
    if (p.t < 0) continue;
    const b = save.bat[p.id];
    const pl = save.pit[p.id];
    if (!b && !pl) continue;
    const war = seasonWar(save, p, b, pl);
    const lg = save.teams[p.t]?.lg ?? 0;
    const pit = isPitcherPos(p.p);
    const pw = pl ? seasonWar(save, p, undefined, pl) : 0;
    rows.push({ id: p.id, n: p.n, t: p.t, war, lg, pit, rookie: !!p.rk, pw, line: pit && pl ? pitText(pl) : b ? batText(b) : "" });
  }
  for (const lg of [0, 1]) {
    const L = lg === 0 ? "AL" : "NL";
    const inLg = rows.filter((r) => r.lg === lg);
    const pick = (list: typeof rows) => list.slice(0, top).map(({ id, n, t, line, war }) => ({ id, n, t, line, war: Math.round(war * 10) / 10 }));
    out[`${L} MVP`] = pick([...inLg].sort((a, b) => b.war - a.war));
    out[`${L} Cy Young`] = pick(inLg.filter((r) => r.pit).sort((a, b) => b.pw - a.pw));
    out[`${L} Rookie of the Year`] = pick(inLg.filter((r) => r.rookie && r.war > 0).sort((a, b) => b.war - a.war));
  }
  return out;
}

/** Lock the awards at the end of the season and return them as "name, club" strings for the history book. */
export function finalAwards(save: MlbSave): Record<string, string> {
  const races = awardRaces(save, 1);
  const out: Record<string, string> = {};
  for (const [k, list] of Object.entries(races)) {
    const w = list[0];
    if (!w) continue;
    out[k] = `${w.n}, ${save.teams[w.t]?.ab ?? ""} (${w.line})`;
    const p = getPlayer(save, w.id);
    if (p && p.t === save.team) p.tr = Math.min(100, trustOf(p) + 8);
  }
  // Rookie status ends after 130 at-bats, 50 innings, or a season on the roster.
  for (const p of save.players) {
    if (!p.rk) continue;
    const b = save.bat[p.id];
    const pl = save.pit[p.id];
    if ((b && b[B.ab] >= 130) || (pl && pl[PI.outs] >= 150) || p.sv >= 45 + 130) delete p.rk;
  }
  return out;
}

export const _div = divisionOrder;
export const _war = warFromOvr;
