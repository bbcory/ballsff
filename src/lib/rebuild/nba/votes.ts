/**
 * Rebuild NBA — the league office: one rule goes to the owners each summer, and two-thirds of
 * them have to say yes. The big one is expansion: Seattle and Las Vegas, an expansion draft
 * (every team protects eight and loses at most one), and the option to go run a new team.
 */
import { makeRng, mixSeed } from "../../games/rng";
import { levels } from "./cba";
import { coachPool, hireCoach } from "./people";
import { byId, lastYear, pushInbox, pushNews, rosterOf, salaryIn, type Front, type NbaSave } from "./save";
import { payroll } from "./office";
import { systemOf } from "./systems";
import { playerValue } from "./value";
import { clamp, type NPlayer, type NTeam } from "./types";

export const PROTECT = 8;
export const EXP_PICKS = 15;

export const NEW_NAMES: [string[], string[]] = [
  ["Emeralds", "Harbor", "Evergreens"],
  ["Scorpions", "Neon", "Outlaws"],
];
const CLUBS: Omit<NTeam, "n">[] = [
  { k: 0, ab: "SEA", city: "Seattle", c: "#0b6b4f", c2: "#f2c14e", conf: 1, div: 3, mk: 4, gl: "Tacoma Tide", exp: 1 },
  { k: 0, ab: "LV", city: "Las Vegas", c: "#1b1b1f", c2: "#e0533d", conf: 1, div: 4, mk: 3, gl: "Henderson Heat Wave", exp: 1 },
];

// ---------------------------------------------------------------- votes

/** Put one question to the owners for the summer. */
export function proposeVote(save: NbaSave) {
  // Friends leagues keep the same rules and the same thirty teams.
  if (save.league) return;
  if (save.lg.pending) return;
  const lg = save.lg;
  const rng = makeRng(mixSeed(save.seed, `vote:${save.season}`));
  const asked = (k: string) => lg.votes.some((v) => v.k === k && save.season - v.s < 3);
  const opts: NonNullable<NbaSave["lg"]["pending"]>[] = [];
  if (!lg.exp && !asked("expand"))
    opts.push({ k: "expand", t: "Add teams in Seattle and Las Vegas", x: "Two new teams would join after next season, for 32 in all. One West team moves East to keep it even.", pro: "Each owner gets a share of the entry fees, and basketball goes back to Seattle.", con: "Every team loses a player in the expansion draft, and the talent spreads thinner." });
  if (!asked("lottery")) {
    if (lg.lottery !== "flat") opts.push({ k: "lottery:flat", t: "Give every lottery team the same odds", x: "Fourteen teams, one ball each. Losing more games would get you nothing.", pro: "Nobody has a reason to lose on purpose.", con: "The worst teams could stay bad for years." });
    if (lg.lottery !== "classic") opts.push({ k: "lottery:classic", t: "Bring back the old lottery", x: "The three worst records each get a 14% chance at the first pick, and only the top four picks are drawn.", pro: "Bad teams get help sooner.", con: "It pays to lose, and everyone knows it." });
    if (lg.lottery !== "321") opts.push({ k: "lottery:321", t: "Go back to the 3-2-1 lottery", x: "Sixteen teams, three balls for missing the play-in, two for the very worst records.", pro: "It punishes losing on purpose without punishing bad teams much.", con: "A decent team can jump all the way to first." });
  }
  // The Cup's knockout week needs an even number of teams.
  if (!asked("cup") && save.teams.length % 2 === 0) opts.push(lg.cupOn ? { k: "cup:off", t: "End the Cup", x: "No group nights, no knockout week. A plain 82-game schedule.", pro: "A simpler season.", con: "November and December games go back to meaning less." } : { k: "cup:on", t: "Bring back the Cup", x: "Group games in November and a knockout week in December.", pro: "Something to play for before Christmas.", con: "A crowded December." });
  if (!asked("playin")) opts.push(lg.playIn ? { k: "playin:off", t: "Drop the play-in", x: "The top eight in each conference go straight to the playoffs.", pro: "Eighty-two games decide it.", con: "Teams in ninth and tenth pack it in by March." } : { k: "playin:on", t: "Bring back the play-in", x: "Seeds seven through ten play for the last two spots.", pro: "More teams stay alive in April.", con: "A seven seed can lose it all in two nights." });
  if (!opts.length) return;
  const big = opts.find((o) => o.k === "expand");
  lg.pending = big && rng.next() < 0.6 ? big : rng.pick(opts);
  delete lg.last;
  pushInbox(save, { k: "vote", t: `Owners' vote: ${lg.pending.t.toLowerCase()}`, x: "You have one of the votes. It takes two-thirds to pass." });
}

/** Count the votes (yours included, unless you sit it out). */
export function castVote(save: NbaSave, mine: boolean | null) {
  const lg = save.lg;
  const p = lg.pending;
  if (!p) return;
  const rng = makeRng(mixSeed(save.seed, `count:${save.season}:${p.k}`));
  const lean = p.k === "expand" ? 0.76 : p.k.startsWith("lottery") ? 0.56 : p.k === "cup:off" ? 0.42 : p.k === "playin:off" ? 0.4 : 0.66;
  const mood = lean + rng.normal() * 0.12;
  let yes = 0;
  let no = 0;
  save.teams.forEach((t, i) => {
    if (i === save.team) return;
    const mode = save.fo[i]!.mode;
    // Teams vote their interest: bad teams want lottery help, rich ones don't mind losing a bench player.
    const self = p.k === "lottery:classic" ? (mode === "rebuild" ? 0.25 : -0.1) : p.k === "lottery:flat" ? (mode === "rebuild" ? -0.25 : 0.1) : p.k === "expand" ? (mode === "contend" ? -0.12 : 0.04) : p.k === "playin:off" ? (mode === "middle" ? -0.2 : 0.08) : (t.mk - 3) * 0.02;
    if (rng.next() < mood + self) yes++;
    else no++;
  });
  if (mine === true) yes++;
  else if (mine === false) no++;
  const pass = yes >= Math.ceil((save.teams.length * 2) / 3);
  lg.votes.push({ s: save.season, k: p.k.split(":")[0]!, yes: pass, t: p.t });
  lg.last = { t: p.t, yes, no, pass, ...(mine === null ? {} : { mine }) };
  delete lg.pending;
  for (const i of save.inbox) if (i.k === "vote") i.done = 1;
  pushNews(save, { k: "league", t: `Owners ${pass ? "approve" : "turn down"}: ${p.t.toLowerCase()}`, x: `${yes} for, ${no} against. It needed ${Math.ceil((save.teams.length * 2) / 3)}.` });
  if (!pass) return;
  const [what, how] = p.k.split(":");
  if (what === "lottery") lg.lottery = how as "321" | "flat" | "classic";
  else if (what === "cup") lg.cupOn = how === "on";
  else if (what === "playin") lg.playIn = how === "on";
  else if (what === "expand") lg.exp = { y: save.season + 1, teams: [], step: 1, prot: [], names: [NEW_NAMES[0][0]!, NEW_NAMES[1][0]!], taken: [], pool: [] };
}

// ---------------------------------------------------------------- expansion

/** The expansion draft has to happen before the offseason moves on. */
export const expansionDue = (save: NbaSave) => !!save.lg.exp && save.lg.exp.step < 3 && save.season >= save.lg.exp.y;

/** Players who could be lost: standard deals that run past this season. */
export const exposable = (save: NbaSave, t: number) => rosterOf(save, t).filter((p) => p.c && p.c.k !== "tw" && p.c.k !== "d10" && lastYear(p) > save.season && !p.c.ntc);

/** The eight a front office would keep. */
export function bestEight(save: NbaSave, t: number): string[] {
  const mode = save.fo[t]!.mode;
  return exposable(save, t)
    .map((p) => ({ id: p.id, v: playerValue(save, p, mode) + p.ovr * 0.12 }))
    .sort((a, b) => b.v - a.v)
    .slice(0, PROTECT)
    .map((x) => x.id);
}
export const protectedNow = (save: NbaSave): string[] => {
  const list = (save.lg.exp?.prot ?? []).filter((id) => byId(save, id)?.t === save.team);
  return list.length ? list : bestEight(save, save.team);
};

/** Create the two clubs and open the expansion draft. `run`: 0 or 1 to go run a new team, or undefined to stay. */
export function openExpansion(save: NbaSave) {
  const e = save.lg.exp;
  if (!e || e.step !== 1) return;
  const rng = makeRng(mixSeed(save.seed, "expansion"));
  const old = save.teams.length;
  // Who's exposed is settled before the new teams exist.
  e.pool = [];
  for (let t = 0; t < old; t++) {
    const keep = new Set(t === save.team && e.run === undefined ? protectedNow(save) : bestEight(save, t));
    for (const p of exposable(save, t)) if (!keep.has(p.id)) e.pool.push(p.id);
  }
  CLUBS.forEach((c, i) => {
    const t = save.teams.length;
    save.teams.push({ ...c, n: e.names[i]! });
    e.teams.push(t);
    const pool = coachPool(save);
    const coach = { ...pool[0]!, yrs: 0, left: 4 };
    const fo: Front = { coach, mode: "rebuild", hard: 0, mle: 0, bae: 0, dead: [], taxed: [], owner: { spend: clamp(Math.round(48 + rng.normal() * 12), 20, 80), patience: 85, goal: "develop" }, pace: systemOf(coach.sys).pace, three: systemOf(coach.sys).three, gm: rng.next(), last: -9 };
    save.fo.push(fo);
    if (pool[0]) hireCoach(save, t, pool[0].n);
    for (let y = save.season + 1; y <= save.season + 7; y++) for (const r of [1, 2] as const) save.picks.push({ y, r, o: t, t });
  });
  // One West team moves East so both sides have sixteen: the one furthest east.
  const mover = save.teams.findIndex((t) => t.ab === "MEM") >= 0 ? save.teams.findIndex((t) => t.ab === "MEM") : save.teams.findIndex((t) => t.ab === "NO" || t.ab === "MIN");
  if (mover >= 0) {
    save.teams[mover]!.conf = 0;
    save.teams[mover]!.div = 2;
  }
  e.step = 2;
  if (e.run !== undefined) {
    const t = e.teams[e.run]!;
    const was = save.team;
    delete save.fo[was]!.plan;
    delete save.fo[was]!.block;
    save.team = t;
    save.job = { since: save.season + 1, trust: 75 };
    save.talks = [];
    save.assist.rotation = true;
    for (const p of save.players) delete p.prom;
  }
  pushNews(save, { k: "league", t: `The ${save.teams[e.teams[0]!]!.city} ${e.names[0]} and ${save.teams[e.teams[1]!]!.city} ${e.names[1]} are official`, x: `They stock their rosters tonight.${mover >= 0 ? ` The ${save.teams[mover]!.n} move to the East.` : ""}` });
  if (e.run === undefined) while (e.step === 2) autoExp(save);
}

/** Who picks next in the expansion draft (they alternate, and the second club gets the turn back). */
export function expTurn(save: NbaSave): number | null {
  const e = save.lg.exp;
  if (!e || e.step !== 2) return null;
  const n = e.taken.length;
  if (n >= EXP_PICKS * 2 || !e.pool.length) return null;
  const pair = Math.floor(n / 2);
  return e.teams[pair % 2 === 0 ? n % 2 : 1 - (n % 2)]!;
}

export function takeExp(save: NbaSave, id: string): boolean {
  const e = save.lg.exp;
  const t = expTurn(save);
  const p = byId(save, id);
  if (!e || t === null || !p || !e.pool.includes(id)) return false;
  const from = p.t;
  p.t = t;
  p.r = "nba";
  p.bird = 0;
  p.mo = clamp(p.mo + 4, 30, 80);
  delete p.dem;
  e.taken.push([from, id]);
  // A team that has lost a player is done losing.
  e.pool = e.pool.filter((x) => x !== id && byId(save, x)?.t !== from);
  if (from === save.team) pushNews(save, { k: "league", t: `The ${save.teams[t]!.n} take ${p.n} from you in the expansion draft`, tm: from, p: id });
  if (e.taken.length >= EXP_PICKS * 2 || !e.pool.length) e.step = 3;
  return true;
}

/** How a new club sees an available player: what he's worth, whether he fills a spot, and the payroll. */
export function expScore(save: NbaSave, t: number, p: NPlayer): number {
  const have = rosterOf(save, t).filter((x) => x.p === p.p).length;
  const lv = levels(save.cap);
  const pay = payroll(save, t, save.season + 1) + salaryIn(p, save.season + 1);
  return playerValue(save, p, "rebuild") + p.ovr * 0.25 - have * 2.2 - (pay > lv.cap ? 14 : 0);
}
export function autoExp(save: NbaSave): boolean {
  const e = save.lg.exp;
  const t = expTurn(save);
  if (!e || t === null) {
    if (e && e.step === 2) e.step = 3;
    return false;
  }
  const best = e.pool
    .map((id) => byId(save, id)!)
    .filter(Boolean)
    .sort((a, b) => expScore(save, t, b) - expScore(save, t, a))[0];
  if (!best) {
    e.step = 3;
    return false;
  }
  return takeExp(save, best.id);
}
/** Let the other club pick until it's the user's turn again. */
export function expToMe(save: NbaSave) {
  let guard = 0;
  while (save.lg.exp?.step === 2 && expTurn(save) !== save.team && guard++ < 40) autoExp(save);
}
export function finishExpansion(save: NbaSave) {
  if (save.lg.exp?.step === 1) openExpansion(save);
  let guard = 0;
  while (save.lg.exp?.step === 2 && guard++ < 80) autoExp(save);
}
