/**
 * Rebuild NBA — the people: how players feel week to week, the ones who come to talk (minutes,
 * winning, a trade), promises and whether you kept them, the owner's goal and your job, and the
 * coaches: who's hired, who's fired, and what system they run.
 */
import { makeRng, mixSeed } from "../../games/rng";
import { DAY, levels } from "./cba";
import { namePools } from "./gen";
import { makeCoach, standings, teamStrength } from "./league";
import { moodTarget } from "./mood";
import { payroll } from "./office";
import { isUser, byId, pushInbox, pushNews, rosterOf, type Front, type JobGoal, type NbaSave } from "./save";
import { bestSystem, rosterFit, SYSTEMS, systemOf } from "./systems";
import { clamp, money, type NCoach, type NPlayer } from "./types";

type Goal = Front["owner"]["goal"];
export const GOAL_TEXT: Record<JobGoal, string> = {
  title: "Compete for a title",
  contend: "Win a playoff series",
  playoffs: "Make the playoffs",
  playin: "Reach the play-in",
  develop: "Develop the young players",
  winning: "Finish above .500",
  better: "Win at least five more games than last season",
};
/** How far a team has to go to meet each goal (same scale as the history book: 1 play-in, 2 first round, 3 second round…). */
const GOAL_AT: Record<JobGoal, number> = { title: 4, contend: 3, playoffs: 2, playin: 1, develop: 0, winning: 1, better: 1 };

/** The words for a goal as this franchise counts it. */
export const goalText = (save: NbaSave, g: JobGoal) => (g === "develop" && save.goals2 ? "Develop the young players: two under 24 start 20 games each" : GOAL_TEXT[g]);

/** Players under 24 on your team with `starts` starts this season. */
const youngStarters = (save: NbaSave, starts: number) => save.players.filter((p) => p.t === save.team && p.age < 24 && p.s.gs >= starts).length;

/** Your wins in an earlier season here (`back` = 1: the last one in the books), if you were in this job. */
function winsBack(save: NbaSave, back: number): number | undefined {
  const h = save.hist[save.hist.length - back];
  return h && h.team === save.team ? h.rec[save.team]![0] : undefined;
}

/** How the finished season measures against the goal: 0 = done, above = more than asked, below = short. */
function gapOf(save: NbaSave, goal: JobGoal, fin: number): number {
  if (save.goals2) {
    const w = save.hist[save.hist.length - 1]!.rec[save.team]![0];
    const l = save.hist[save.hist.length - 1]!.rec[save.team]![1];
    if (goal === "develop") return Math.min(0, youngStarters(save, 20) - 2);
    if (goal === "winning") return w > l ? (fin >= 2 ? 1 : 0) : -1;
    if (goal === "better") {
      const was = winsBack(save, 2) ?? w;
      return w >= was + 5 ? (fin >= 2 ? 1 : 0) : w >= was ? -1 : -2;
    }
  }
  return fin - GOAL_AT[goal];
}

/**
 * The new goals: by how strong the roster is, from more than one that fits, never the one he judged last season.
 * A strong team can be asked for a title or a series; a weak one for its young players or a better record.
 */
function pickGoal(save: NbaSave): JobGoal {
  const str = save.teams.map((_, t) => teamStrength(save, t));
  const rank = [...str].sort((a, b) => b - a).indexOf(str[save.team]!) + 1;
  const fits: JobGoal[] = rank <= 4 ? ["title", "contend"] : rank <= 10 ? ["contend", "playoffs", "better"] : rank <= 16 ? ["playoffs", "winning", "better"] : rank <= 22 ? ["playin", "winning", "better"] : ["develop", "better", "playin"];
  const was = winsBack(save, 1);
  return fits.find((g) => g !== save.job.judged && (g !== "better" || (was !== undefined && was <= 50))) ?? fits[0]!;
}

/** The payroll the owner would like you to stay under this season ($K). */
export function ownerBudget(save: NbaSave): number {
  const lv = levels(save.cap);
  const spend = save.fo[save.team]!.owner.spend;
  const goal = save.job.goal ?? save.fo[save.team]!.owner.goal;
  const step = (spend >= 70 ? 2 : spend >= 45 ? 1 : 0) + (goal === "title" ? 1 : goal === "develop" ? -1 : 0);
  return step >= 3 ? lv.apron2 : step === 2 ? lv.apron1 : step === 1 ? Math.round((lv.tax + lv.apron1) / 2) : step === 0 ? lv.tax : Math.round((lv.cap + lv.tax) / 2);
}

export function jobWord(trust: number): string {
  return trust >= 80 ? "Untouchable" : trust >= 60 ? "Safe" : trust >= 40 ? "Fine for now" : trust >= 22 ? "On notice" : "Hot seat";
}

export function setGoal(save: NbaSave) {
  save.job.goal = save.goals2 ? pickGoal(save) : save.fo[save.team]!.owner.goal;
  save.job.budget = ownerBudget(save);
}

/** A new season: the owner says what he wants. */
export function seasonStartPeople(save: NbaSave) {
  setGoal(save);
  delete save.job.review;
  save.talks = [];
  for (const p of save.players) if (p.prom && p.prom.k === "help" && (p.t === save.team || !isUser(save, p.t))) delete p.prom;
  const g = save.job.goal!;
  const pay = payroll(save, save.team);
  pushInbox(save, {
    k: "owner",
    t: `The owner's goal: ${goalText(save, g).toLowerCase()}`,
    x: `He'd like the payroll under ${money(save.job.budget!)}.${pay > save.job.budget! ? ` You're at ${money(pay)}: he'll want the winning to justify it.` : ""}`,
  });
}

// ---------------------------------------------------------------- the week

/** The GM at the desk: promises coming due, the owner's check-in, a player at the door. */
export function seatPeople(save: NbaSave) {
  if (!save.job.goal) setGoal(save);
  judgePromises(save);
  if (save.day % 7 !== 3) return;
  if (save.day === 84 || save.day === 147) checkIn(save);
  knock(save, makeRng(mixSeed(save.seed, `knock:${save.season}:${save.day}:${save.league ? save.team : ""}`)).next());
}

export function dailyPeople(save: NbaSave) {
  if (save.day % 7 !== 3) return;
  const rng = makeRng(mixSeed(save.seed, `mood:${save.season}:${save.day}`));
  for (const p of save.players) {
    if (p.t < 0) continue;
    p.mo = clamp(Math.round(p.mo + clamp((moodTarget(save, p) - p.mo) * 0.14, -4, 4) + (rng.next() - 0.5) * 2), 0, 100);
    if (p.dem && p.mo >= 58) {
      delete p.dem;
      if (p.t === save.team) pushNews(save, { k: "talk", t: `${p.n} takes back his trade request`, x: "He's happy here again.", tm: p.t, p: p.id });
    }
  }
  // Stars elsewhere who've had enough.
  if (save.day <= DAY.deadline) {
    for (const p of save.players) {
      if (p.t < 0 || isUser(save, p.t) || p.dem || p.ovr < 82 || p.mo > 33 || rng.next() > 0.3) continue;
      p.dem = 1;
      pushNews(save, { k: "talk", t: `${p.n} asks the ${save.teams[p.t]!.n} for a trade`, x: "Teams are already calling.", tm: p.t, p: p.id });
    }
  }
}

/** Someone on the user's team wants to talk. One at a time, and only when there's a reason. */
function knock(save: NbaSave, roll: number) {
  save.talks = (save.talks ?? []).filter((t) => byId(save, t.p)?.t === save.team && save.day - t.d <= 21);
  if (save.talks.length || roll > 0.6) return;
  const list = rosterOf(save, save.team)
    .filter((p) => !p.inj && !p.prom && p.mo < 46 && p.ovr >= 74)
    .sort((a, b) => a.mo - b.mo);
  const p = list[0];
  if (!p) return;
  const mpg = p.s.gp ? p.s.min / p.s.gp : 0;
  const k = p.mo < 30 && p.ovr >= 78 && !p.dem && save.day <= DAY.deadline ? "req" : (p.want ?? 0) - mpg > 5 ? "min" : p.ovr >= 80 && (standings(save)[save.team]?.pct ?? 0.5) < 0.45 ? "win" : null;
  if (!k) return;
  save.talks.push({ p: p.id, k, d: save.day });
  pushInbox(save, {
    k: "talk",
    t: k === "req" ? `${p.n} wants out` : `${p.n} wants to talk`,
    x: k === "req" ? "He's asking for a trade. Hear him out." : k === "min" ? `He's getting ${Math.round(mpg)} minutes and thinks he should be closer to ${p.want}.` : "He's tired of losing and wants to know the plan.",
    ref: p.id,
  });
}

export interface TalkChoice {
  k: string;
  label: string;
  note: string;
}
export function talkChoices(save: NbaSave, p: NPlayer): { say: string; list: TalkChoice[] } | null {
  const t = save.talks?.find((x) => x.p === p.id);
  if (!t) return null;
  const mpg = p.s.gp ? Math.round(p.s.min / p.s.gp) : 0;
  const coach = save.fo[save.team]!.coach;
  if (t.k === "min")
    return {
      say: `"I'm playing ${mpg} minutes. I can give this team ${p.want}. What's the plan?"`,
      list: [
        { k: "promise", label: "Promise him the minutes", note: `He has to get about ${(p.want ?? 20) - 3} a night over the next month. Break it and he won't forget.` },
        { k: "earn", label: "Tell him to earn it", note: coach.ppl >= 74 ? `${coach.n} is good with people and will back you up. It may even land well.` : `${coach.n} isn't the type to smooth it over. He'll take it hard.` },
        { k: "shop", label: "Offer to find him a new team", note: "He goes on your trade block. He'll respect the honesty." },
      ],
    };
  if (t.k === "win")
    return {
      say: '"I didn\'t come here to lose. Tell me it gets better."',
      list: [
        { k: "promise", label: "Promise him help", note: "Add a starter-level player (80 or better) by the deadline, or within six weeks if it has passed." },
        { k: "earn", label: "Ask him to be patient", note: p.age >= 29 ? "He's not getting younger. He won't like it." : "He's young enough to wait a while." },
        { k: "shop", label: "Offer to find him a contender", note: "He goes on your trade block and teams start calling." },
      ],
    };
  return {
    say: '"It\'s not working. I think it\'s best for everyone if you move me."',
    list: [
      { k: "calm", label: "Talk him down", note: coach.ppl >= 78 ? `Good chance: the players trust ${coach.n}.` : coach.ppl <= 60 ? "Long shot. The locker room isn't close with your coach." : "Could go either way." },
      { k: "shop", label: "Agree to look for a trade", note: "He goes on the block and keeps playing hard while you look." },
      { k: "refuse", label: "Tell him he's not going anywhere", note: "He stays, and he'll be miserable about it." },
    ],
  };
}

/** Answer the player who's in your office. Returns what he made of it. */
export function answerTalk(save: NbaSave, id: string, choice: string): string {
  const p = byId(save, id);
  const t = save.talks?.find((x) => x.p === id);
  if (!p || !t) return "";
  save.talks = save.talks!.filter((x) => x !== t);
  for (const i of save.inbox) if (i.k === "talk" && i.ref === id) i.done = 1;
  const fo = save.fo[save.team]!;
  const shift = (n: number) => (p.mo = clamp(p.mo + n, 0, 100));
  if (choice === "promise") {
    const help = t.k === "win";
    p.prom = help ? { k: "help", by: save.day < DAY.deadline - 14 ? DAY.deadline : save.day + 42, v: 80, m: 0, g: save.day } : { k: "min", by: save.day + 30, v: (p.want ?? 20) - 3, m: p.s.min, g: p.s.gp };
    shift(14);
    return help ? "He'll hold you to it. The clock is running." : "That's what he wanted to hear. Now play him.";
  }
  if (choice === "earn") {
    if (t.k === "win") {
      shift(p.age >= 29 ? -9 : 3);
      return p.age >= 29 ? "He nodded and walked out. He isn't happy." : "He says he trusts you. For now.";
    }
    const good = fo.coach.ppl >= 74;
    shift(good ? 5 : -8);
    return good ? `${fo.coach.n} pulled him aside after practice. He's going to work.` : "He took it as a no.";
  }
  if (choice === "shop") {
    if (!fo.block?.includes(id)) (fo.block ??= []).push(id);
    if (t.k === "req") p.dem = 1;
    shift(7);
    return "He appreciates it. He's on your trade block now.";
  }
  if (choice === "calm") {
    const roll = makeRng(mixSeed(save.seed, `calm:${save.season}:${save.day}:${id}`)).next();
    if (roll < 0.15 + (fo.coach.ppl - 50) * 0.016) {
      shift(22);
      return "It worked. He'll give it another try.";
    }
    p.dem = 1;
    shift(-4);
    pushNews(save, { k: "talk", t: `${p.n} asks for a trade`, x: "Talks with the front office didn't change his mind.", tm: save.team, p: id });
    return "He heard you out, but he still wants to go.";
  }
  p.dem = 1;
  shift(-10);
  pushNews(save, { k: "talk", t: `${p.n} asks for a trade and is told no`, tm: save.team, p: id });
  return "He slammed the door on the way out.";
}

function judgePromises(save: NbaSave) {
  for (const p of save.players) {
    const pr = p.prom;
    if (!pr || p.t !== save.team) {
      if (pr && !isUser(save, p.t)) delete p.prom;
      continue;
    }
    if (pr.k === "help") {
      const got = rosterOf(save, save.team).find((x) => x.id !== p.id && x.ovr >= pr.v && ((x.hot ?? -1) >= pr.g || (x.c?.s === save.season && (x.c.at ?? -1) >= pr.g)));
      if (got) {
        delete p.prom;
        p.mo = clamp(p.mo + 14, 0, 100);
        pushNews(save, { k: "talk", t: `Promise kept: ${p.n} wanted help and got ${got.n}`, tm: save.team, p: p.id });
        continue;
      }
    }
    if (save.day < pr.by) continue;
    const games = p.s.gp - pr.g;
    // Hurt for most of it: the promise waits.
    if (pr.k === "min" && games < 5) {
      pr.by = save.day + 14;
      if (save.day > DAY.close - 5) delete p.prom;
      continue;
    }
    const kept = pr.k === "min" && (p.s.min - pr.m) / games >= pr.v - 0.5;
    delete p.prom;
    p.mo = clamp(p.mo + (kept ? 10 : -22), 0, 100);
    pushNews(save, { k: "talk", t: kept ? `Promise kept: ${p.n} got his minutes` : `You broke your promise to ${p.n}`, x: kept ? "Players notice." : "He told teammates about it. The rest of the room noticed too.", tm: save.team, p: p.id });
    if (!kept) {
      for (const x of rosterOf(save, save.team)) if (x !== p) x.mo = clamp(x.mo - 3, 0, 100);
      pushInbox(save, { k: "talk", t: `${p.n} says you broke your word`, x: pr.k === "min" ? "He didn't get the minutes you promised." : "You promised him help and it never came.", ref: p.id });
    }
  }
}

/** Twice a season the owner looks at the standings. */
function checkIn(save: NbaSave) {
  const r = standings(save)[save.team]!;
  const at = r.seed <= 2 ? 4 : r.seed <= 4 ? 3 : r.seed <= 6 ? 2 : r.seed <= 10 ? 1 : 0;
  const g = save.job.goal!;
  const gp = r.w + r.l;
  // (The new goals that aren't a place in the standings: are you on the way?)
  const onWay = !save.goals2 ? undefined : g === "develop" ? youngStarters(save, Math.floor((20 * gp) / 82)) >= 2 : g === "winning" ? r.w > r.l : g === "better" ? (r.w / Math.max(1, gp)) * 82 >= (winsBack(save, 1) ?? 0) + 5 : undefined;
  const gap = onWay === undefined ? at - GOAL_AT[g] : onWay ? 0 : -1;
  const d = gap >= 1 ? 4 : gap === 0 ? 1 : gap === -1 ? -2 : -5;
  save.job.trust = clamp(save.job.trust + d, 0, 100);
  if (gap <= -2 || gap >= 1)
    pushNews(save, { k: "owner", t: gap >= 1 ? "The owner likes what he sees" : "The owner expected more by now", x: `He asked you to ${goalText(save, g).toLowerCase()}. You're ${r.w}-${r.l}.`, tm: save.team });
}

// ---------------------------------------------------------------- the owner's verdict

/** After the Finals: how the season measured up, and whether you keep the job. */
export function seasonReview(save: NbaSave) {
  const h = save.hist[save.hist.length - 1];
  if (!h) return;
  const goal = save.job.goal ?? save.fo[save.team]!.owner.goal;
  const owner = save.fo[save.team]!.owner;
  const fin = h.rec[save.team]![2];
  const gap = gapOf(save, goal, fin);
  save.job.judged = goal;
  const x: string[] = [];
  let d = gap >= 2 ? 22 : gap === 1 ? 14 : gap === 0 ? 8 : gap === -1 ? -13 : gap === -2 ? -22 : -30;
  if (d < 0) d *= 1.3 - (owner.patience / 100) * 0.7;
  if (fin === 6) {
    d = Math.max(d, 38);
    x.push("You won the title. That's what he hired you for.");
  } else x.push(gap >= 1 ? `He asked you to ${goalText(save, goal).toLowerCase()} and you went further.` : gap === 0 ? `You did what he asked: ${goalText(save, goal).toLowerCase()}.` : `He asked you to ${goalText(save, goal).toLowerCase()} and you came up short.`);
  const prev = save.hist[save.hist.length - 2];
  if (prev && prev.team === save.team) {
    const up = h.rec[save.team]![0] - prev.rec[save.team]![0];
    if (up >= 10) {
      d += 6;
      x.push(`${up} more wins than last season.`);
    } else if (up <= -12) {
      d -= 5;
      x.push(`${-up} fewer wins than last season.`);
    }
  }
  const pay = payroll(save, save.team);
  const budget = save.job.budget ?? ownerBudget(save);
  if (pay > budget * 1.01) {
    if (fin >= 4) x.push(`You went over his payroll number, and a run like that makes it fine.`);
    else {
      d -= clamp((110 - owner.spend) / 8, 2, 13);
      x.push(`You spent ${money(pay - budget)} more than he wanted.`);
    }
  }
  const from = save.job.trust;
  const first = save.season <= save.job.since;
  let to = clamp(Math.round(from + d), 0, 100);
  // Nobody is fired after one season.
  if (first) to = Math.max(to, 25);
  save.job.trust = to;
  save.job.review = { from, to, x };
  if (to < 15 && save.settings.fire && !save.settings.sandbox && !first) {
    save.job.fired = 1;
    const rng = makeRng(mixSeed(save.seed, `jobs:${save.season}`));
    const weak = save.teams
      .map((_, t) => ({ t, v: teamStrength(save, t) }))
      .filter((v) => !isUser(save, v.t))
      .sort((a, b) => a.v - b.v)
      .slice(0, 11)
      .map((v) => v.t);
    save.job.offers = rng.shuffle(weak).slice(0, 3);
    pushNews(save, { k: "owner", t: `The ${save.teams[save.team]!.n} fire their general manager`, x: x[0] ?? "", tm: save.team });
  }
}

/** Take one of the jobs on offer after being let go. */
export function takeJob(save: NbaSave, t: number) {
  const old = save.team;
  save.team = t;
  save.job = { since: save.season + 1, trust: 58 };
  const fo = save.fo[old]!;
  delete fo.plan;
  delete fo.block;
  save.talks = [];
  save.offers = [];
  save.assist.rotation = true;
  delete save.fo[t]!.plan;
  for (const p of save.players) delete p.prom;
  pushNews(save, { k: "owner", t: `The ${save.teams[t]!.n} hire you to run their front office`, tm: t });
}

// ---------------------------------------------------------------- coaches

/** Saves from before: coaches hired after the last real player had retired were called "Kevin undefined". Each gets a last name of his own, once. */
export function mendCoachNames(save: NbaSave) {
  const all = [...save.fo.map((f) => f.coach), ...(save.coaches ?? [])];
  if (!all.some((c) => / undefined$/.test(c.n))) return;
  const { last } = namePools(save.players), rng = makeRng(mixSeed(save.seed, "coach-names")), used = new Set(all.map((c) => c.n));
  for (const c of all) {
    if (!/ undefined$/.test(c.n) || !last.length) continue;
    const first = c.n.replace(/ undefined$/, "");
    for (let i = 0; i < 12 && (/ undefined$/.test(c.n) || used.has(c.n)); i++) c.n = `${first} ${rng.pick(last)}`;
    used.add(c.n);
  }
}

/** Coaches without a job (made the first time anyone asks). */
export function coachPool(save: NbaSave): NCoach[] {
  if (save.coaches) return save.coaches;
  save.coaches = [];
  fillPool(save, 9);
  return save.coaches;
}

function fillPool(save: NbaSave, n: number) {
  const pool = (save.coaches ??= []);
  const pools = namePools(save.players);
  const rng = makeRng(mixSeed(save.seed, `coach:${save.season}:${save.phase}`));
  const used = new Set([...pool.map((c) => c.n), ...save.fo.map((f) => f.coach.n)]);
  for (let guard = 0; pool.length < n && guard < 60; guard++) {
    const c = makeCoach(rng, "", rng.int(12), save.season, pools);
    if (used.has(c.n)) continue;
    used.add(c.n);
    c.sys = SYSTEMS[rng.int(SYSTEMS.length - 1)]!.k;
    c.nat = c.sys;
    c.yrs = 0;
    c.left = 0;
    pool.push(c);
  }
}

/** How good a coach is for a team in one number: the best teams want wins now, the young ones want a teacher. */
export function coachScore(save: NbaSave, t: number, c: NCoach): number {
  const mode = save.fo[t]!.mode;
  const roster = rosterOf(save, t);
  return c.off * 0.33 + c.def * 0.33 + c.dev * (mode === "rebuild" ? 0.34 : 0.14) + c.ppl * (mode === "contend" ? 0.26 : 0.18) + rosterFit(roster, c.sys) * 8;
}

/** What firing your coach would cost you with the owner. */
export const fireCost = (save: NbaSave) => Math.min(12, 2 + Math.max(0, save.fo[save.team]!.coach.left) * 2);

export function hireCoach(save: NbaSave, t: number, name: string): boolean {
  const pool = coachPool(save);
  const c = pool.find((x) => x.n === name);
  if (!c) return false;
  const fo = save.fo[t]!;
  const old = fo.coach;
  if (t === save.team) save.job.trust = clamp(save.job.trust - fireCost(save), 0, 100);
  save.coaches = pool.filter((x) => x !== c);
  if (old.age < 68) save.coaches.unshift({ ...old, yrs: 0, left: 0 });
  fo.coach = { ...c, yrs: 0, left: 4, nat: c.nat ?? c.sys };
  const sys = systemOf(c.sys);
  fo.pace = sys.pace;
  fo.three = sys.three;
  pushNews(save, { k: "coach", t: `The ${save.teams[t]!.n} hire ${c.n} as head coach`, x: `He replaces ${old.n}. ${sys.name}: ${sys.note}`, tm: t });
  return true;
}

/** Can the user change systems right now? Any time in the offseason; once during a season. */
export function systemLock(save: NbaSave): string | null {
  if (save.phase === "off") return null;
  if (save.phase !== "reg") return "Not during the playoffs.";
  return save.job.sysS === save.season ? "You've already changed systems once this season." : null;
}
export function setSystem(save: NbaSave, k: string) {
  if (systemLock(save)) return;
  const fo = save.fo[save.team]!;
  fo.coach.nat ??= fo.coach.sys;
  fo.coach.sys = k;
  const sys = systemOf(k);
  fo.pace = sys.pace;
  fo.three = sys.three;
  if (save.phase === "reg") save.job.sysS = save.season;
}

/** The summer's coaching moves around the league (run as the season review closes). */
export function offseasonPeople(save: NbaSave) {
  if (save.job.fired && save.job.offers?.length) takeJob(save, save.job.offers[0]!);
  const h = save.hist[save.hist.length - 1];
  const rng = makeRng(mixSeed(save.seed, `carousel:${save.season}`));
  save.coaches = coachPool(save).filter((c) => c.age < 69 && rng.next() > 0.3);
  for (const c of save.coaches) c.age++;
  fillPool(save, 10);
  save.teams.forEach((_, t) => {
    const fo = save.fo[t]!;
    if (isUser(save, t)) {
      if (fo.coach.left <= 1) {
        fo.coach.left = 3;
        pushNews(save, { k: "coach", t: `${fo.coach.n} signs a new deal to stay with the ${save.teams[t]!.n}`, x: save.league ? "" : "You can still make a change from Team, Staff.", tm: t });
      }
      return;
    }
    const fin = h?.rec[t]?.[2] ?? 2;
    const gap = fin - GOAL_AT[fo.owner.goal];
    const c = fo.coach;
    const chance = c.age >= 71 ? 0.9 : c.yrs < 1 ? 0.03 : gap <= -2 ? 0.5 - fo.owner.patience / 400 : gap === -1 ? 0.22 : fin >= 4 ? 0.02 : c.left <= 1 ? 0.12 : 0.05;
    if (rng.next() >= chance) {
      if (c.left <= 1) c.left = 3;
      return;
    }
    const best = [...save.coaches!].filter((x) => x.n !== c.n).sort((a, b) => coachScore(save, t, b) - coachScore(save, t, a))[0];
    if (best) hireCoach(save, t, best.n);
  });
  // Coaches learn, and teams grow into the system that suits them.
  for (const [t, fo] of save.fo.entries()) {
    for (const k of ["off", "def", "dev", "ppl"] as const) fo.coach[k] = clamp(Math.round(fo.coach[k] + (fo.coach.age <= 50 ? 0.4 : fo.coach.age >= 64 ? -0.5 : 0) + rng.normal() * 1.1), 48, 95);
    if (!isUser(save, t) && rng.next() < 0.25) {
      const k = bestSystem(rosterOf(save, t));
      if (rosterFit(rosterOf(save, t), k) - rosterFit(rosterOf(save, t), fo.coach.sys) > 0.25) {
        fo.coach.sys = k;
        fo.coach.nat = k;
        fo.pace = systemOf(k).pace;
        fo.three = systemOf(k).three;
      }
    }
  }
}
