/**
 * Rebuild NBA — the one-player story: pick a player and steer his career inside a normal save.
 * Each season he has targets that fit where he is, something he's working on, and moments that
 * ask you for a call. Everything he earns is his in the league too: awards, moods, ratings.
 */
import { makeRng, mixSeed, type Rng } from "../../games/rng";
import { HOF_BAR, legacy } from "./awards";
import { DAY } from "./cba";
import { applyChange } from "./dev";
import { standings } from "./league";
import { takeJob } from "./people";
import { overallOf } from "./ratings";
import { byId, per, pushInbox, pushNews, rosterOf, type NbaSave, type Story } from "./save";
import { addStat, clamp, zeroStat, type NAttr, type NPlayer, type NStat } from "./types";

// ---------------------------------------------------------------- what he works on

export const WORKS: { k: string; t: string; x: string; a: NAttr[] }[] = [
  { k: "shot", t: "The jumper", x: "Threes, mid-range and free throws", a: ["tp", "mid", "ft"] },
  { k: "rim", t: "Getting to the rim", x: "Finishing and ball handling", a: ["ins", "hnd"] },
  { k: "pass", t: "Running the offense", x: "Passing and feel for the game", a: ["pas", "iq"] },
  { k: "def", t: "Defense", x: "On the ball, at the rim, and active hands", a: ["pdf", "idf", "stl"] },
  { k: "glass", t: "The glass", x: "Rebounds and shot blocking", a: ["orb", "drb", "blk"] },
  { k: "rest", t: "Taking care of his body", x: "Fresher legs and fewer injuries, no skill work", a: [] },
];

// ---------------------------------------------------------------- targets

const total = (p: NPlayer): NStat => addStat({ ...p.cs }, p.s);
export const legacyOf = (p: NPlayer) => Math.round(legacy(p, total(p)));
export { HOF_BAR };

/** Three targets for the season: one for his numbers, one for how the league sees him, one for the team. */
function pickGoals(save: NbaSave, p: NPlayer): Story["goals"] {
  const last = p.yrs?.[0];
  const ppg = last && last[2] ? last[4] / last[2] : p.s.gp >= 10 ? p.s.pts / p.s.gp : Math.max(5, (p.ovr - 58) * 0.8);
  const hon = (k: string) => (p.hon ?? []).some((h) => h.slice(5).startsWith(k));
  const out: Story["goals"] = [];
  const want = Math.max(8, Math.round(ppg + (p.age <= 24 ? 3 : p.age <= 30 ? 1 : -1)));
  const apg = last && last[2] ? last[6] / last[2] : 0;
  const rpg = last && last[2] ? last[5] / last[2] : 0;
  const ast = Math.max(6, Math.round(apg + 0.7));
  const reb = Math.max(8, Math.round(rpg + 0.7));
  // The kind of number he's judged on changes from year to year.
  if (p.p === "C" && p.a.drb >= 78 && (save.season + p.bd) % 2) out.push({ k: "reb", v: reb, t: `Average ${reb} rebounds` });
  else if (p.a.pas >= 82 && (save.season + p.bd) % 3 === 0) out.push({ k: "ast", v: ast, t: `Average ${ast} assists` });
  else out.push({ k: "pts", v: want, t: `Average ${want} points` });
  if (p.exp === 0) out.push({ k: "hon:Rookie", v: 1, t: "Win Rookie of the Year" });
  else if (p.ovr >= 92) out.push(hon("MVP") ? { k: "hon:All-League First", v: 1, t: "Make All-League First Team" } : { k: "hon:MVP", v: 1, t: "Win MVP" });
  else if (p.ovr >= 86) out.push(hon("All-League") ? { k: "hon:All-League First", v: 1, t: "Make All-League First Team" } : { k: "hon:All-League", v: 1, t: "Make an All-League team" });
  else if (p.ovr >= 80) out.push({ k: "hon:All-Star", v: 1, t: "Make the All-Star team" });
  else out.push({ k: "mpg", v: Math.min(34, Math.round((p.want ?? 15) + 4)), t: `Play ${Math.min(34, Math.round((p.want ?? 15) + 4))} minutes a game` });
  const goal = save.fo[p.t]?.owner.goal ?? "playoffs";
  out.push(goal === "title" ? { k: "fin", v: 6, t: "Win the title" } : goal === "contend" ? { k: "fin", v: 3, t: "Win a playoff series" } : goal === "develop" ? { k: "wins", v: Math.max(25, (save.hist[save.hist.length - 1]?.rec[p.t]?.[0] ?? 22) + 6), t: `Win ${Math.max(25, (save.hist[save.hist.length - 1]?.rec[p.t]?.[0] ?? 22) + 6)} games` } : { k: "fin", v: 2, t: "Make the playoffs" });
  return out;
}

/** Where a target stands: a number to show and whether it's met so far. */
export function goalNow(save: NbaSave, p: NPlayer, g: Story["goals"][number]): { now: string; ok: boolean; part: number } {
  const s = p.s;
  const avg = (v: number) => (s.gp ? v / s.gp : 0);
  const num = (v: number) => ({ now: v.toFixed(1), ok: v >= g.v, part: Math.min(1, v / g.v) });
  if (g.k === "pts") return num(avg(s.pts));
  if (g.k === "reb") return num(avg(s.orb + s.drb));
  if (g.k === "ast") return num(avg(s.ast));
  if (g.k === "mpg") return num(avg(s.min));
  if (g.k === "wins") {
    const w = p.t >= 0 ? (standings(save)[p.t]?.w ?? 0) : 0;
    return { now: String(w), ok: w >= g.v, part: Math.min(1, w / g.v) };
  }
  if (g.k.startsWith("hon:")) {
    const ok = (p.hon ?? []).some((h) => h.startsWith(String(save.season)) && h.slice(5).startsWith(g.k.slice(4)));
    return { now: ok ? "Done" : "Not yet", ok, part: ok ? 1 : 0 };
  }
  const h = save.hist.find((x) => x.s === save.season);
  const fin = h && p.t >= 0 ? h.rec[p.t]![2] : save.po && p.t >= 0 ? Math.max(0, ...save.po.series.filter((x) => x.hi === p.t || x.lo === p.t).map((x) => x.rd + 1)) : 0;
  const seed = p.t >= 0 ? standings(save)[p.t]?.seed : undefined;
  return { now: h ? (fin >= g.v ? "Done" : "Missed") : save.phase === "reg" ? (seed ? `Seed ${seed} today` : "") : fin >= g.v ? "Done" : "Still playing", ok: fin >= g.v, part: fin >= g.v ? 1 : 0 };
}

// ---------------------------------------------------------------- moments

interface Moment {
  k: string;
  /** What it was about, for his career page. */
  n: string;
  when: (save: NbaSave, p: NPlayer) => boolean;
  t: (p: NPlayer) => string;
  opts: { k: string; label: string; note: string; run: (save: NbaSave, p: NPlayer, rng: Rng) => string }[];
}
const mates = (save: NbaSave, p: NPlayer) => rosterOf(save, p.t).filter((x) => x !== p);
const mood = (p: NPlayer, n: number) => (p.mo = clamp(p.mo + n, 0, 100));
/** More of the offense runs through him, up to what a first option gets. */
const ball = (p: NPlayer) => (p.td.us = Math.max(p.td.us, Math.min(84, p.td.us + 3)));
/** Move skills, and the overall that comes from them. */
const up = (p: NPlayer, ks: NAttr[], n: number) => {
  for (const k of ks) p.a[k] = clamp(p.a[k] + n, 25, 99);
  p.ovr = overallOf(p.a, p.p);
  p.pot = Math.max(p.pot, p.ovr);
};

const MOMENTS: Moment[] = [
  {
    k: "ankle",
    n: "A sore ankle",
    when: (_s, p) => (p.fat ?? 0) > 35 && !p.inj,
    t: () => "His ankle has been barking all week. The trainer says he can go, but a few days off would settle it.",
    opts: [
      { k: "sit", label: "Shut it down for a week", note: "He misses about a week and comes back fresh.", run: (_s, p) => ((p.inj = { t: "Sore ankle", d: 6 }), (p.fat = 0), "He didn't love it, but he'll be right for the stretch.") },
      { k: "go", label: "Let him play through it", note: "He keeps his rhythm. There's a real chance it gets worse.", run: (_s, p, r) => (r.next() < 0.3 ? ((p.inj = { t: "Sprained ankle", d: 16 + r.int(12) }), mood(p, -4), "It rolled on him two nights later. He'll be out a few weeks.") : (mood(p, 5), up(p, ["iq"], 1), "He gutted it out, and the locker room saw it.")) },
    ],
  },
  {
    k: "shots",
    n: "Whose offense is it",
    when: (s, p) => p.s.gp >= 12 && mates(s, p).some((x) => x.ovr >= p.ovr - 6 && x.td.us >= 60),
    t: () => "He and the team's other scorer keep getting in each other's way. The coach wants to know whose offense it is.",
    opts: [
      { k: "his", label: "It's his team", note: "He shoots more. The other man won't be happy.", run: (s, p) => (ball(p), mood(p, 6), mates(s, p).filter((x) => x.td.us >= 60 && x.ovr >= p.ovr - 6).forEach((x) => mood(x, -9)), "The ball is in his hands now. So is the blame.") },
      { k: "share", label: "Learn to share it", note: "Better passer, fewer shots.", run: (_s, p) => ((p.td.us = clamp(p.td.us - 3, 15, 95)), up(p, ["pas", "iq"], 2), "It took a couple of weeks. Now they're finding each other.") },
    ],
  },
  {
    k: "rook",
    n: "The kid watching him",
    when: (s, p) => p.exp >= 4 && mates(s, p).some((x) => x.age <= 21),
    t: () => "A rookie on the team has started showing up an hour early to watch him work.",
    opts: [
      { k: "teach", label: "Take him under his wing", note: "The young player grows. It costs some of his own work.", run: (s, p, r) => { const k = mates(s, p).filter((x) => x.age <= 21).sort((a, b) => b.pot - a.pot)[0]!; applyChange(k, 1 + r.int(2), r); mood(k, 8); mood(p, 4); return `${k.n} is a different player, and he'll tell anyone who asks why.`; } },
      { k: "own", label: "Stick to his own routine", note: "A little extra work for him.", run: (_s, p) => (up(p, ["ath"], 1), "He put his headphones on and got his shots up.") },
    ],
  },
  {
    k: "trash",
    n: "Called overrated",
    when: (_s, p) => p.s.gp >= 6 && p.ovr >= 78,
    t: () => "A rival star said on a podcast that he's overrated. It's everywhere.",
    opts: [
      { k: "fire", label: "Say something back", note: "He plays with an edge. It could wear him down.", run: (_s, p, r) => (r.next() < 0.6 ? (mood(p, 7), up(p, ["mid"], 1), "He backed it up all month.") : (mood(p, -6), "It turned into a circus, and he was tired of the questions by the weekend.")) },
      { k: "quiet", label: "Let his game answer", note: "Steady.", run: (_s, p) => (up(p, ["iq"], 1), mood(p, 2), "He shrugged and moved on. The veterans noticed.") },
    ],
  },
  {
    k: "slump",
    n: "The slump",
    when: (_s, p) => p.s.gp >= 15 && p.s.fga > 80 && p.s.fgm / p.s.fga < 0.44,
    t: () => "The shot isn't falling. He's asking to change his form in the middle of the season.",
    opts: [
      { k: "fix", label: "Rebuild it now", note: "It gets worse before it gets better.", run: (_s, p, r) => (r.next() < 0.6 ? (up(p, ["tp"], 2), "Two bad weeks, then it clicked. It looks good now.") : (up(p, ["tp"], -2), mood(p, -5), "He's thinking about it on every catch. It didn't take.")) },
      { k: "trust", label: "Tell him to keep shooting", note: "Shooters shoot.", run: (_s, p) => (mood(p, 4), up(p, ["mid"], 1), "He took a breath and let it fly.") },
    ],
  },
  {
    k: "lead",
    n: "Four straight losses",
    when: (s, p) => p.t >= 0 && (standings(s)[p.t]?.strk ?? 0) <= -4,
    t: () => "The team has lost four straight. Everyone in the room is looking at him.",
    opts: [
      { k: "call", label: "Call a players-only meeting", note: "It lands or it doesn't.", run: (s, p, r) => (r.next() < 0.3 + p.a.iq / 200 ? (mates(s, p).forEach((x) => mood(x, 6)), mood(p, 4), "People said what they needed to say. The practice after was the best of the year.") : (mates(s, p).forEach((x) => mood(x, -3)), "It got loud, and nothing got fixed.")) },
      { k: "show", label: "Lead by example", note: "He takes on more. It's tiring.", run: (_s, p) => (ball(p), (p.fat = clamp((p.fat ?? 0) + 15, 0, 100)), mood(p, 3), "First in the gym, last to leave.") },
    ],
  },
  {
    k: "guard",
    n: "The other team's best",
    when: (_s, p) => p.s.gp >= 10 && p.a.pdf >= 62,
    t: () => "The coach wants him on the other team's best scorer every night.",
    opts: [
      { k: "yes", label: "Take the assignment", note: "He becomes a better defender. The offense dips a little.", run: (_s, p) => (up(p, ["pdf"], 2), (p.td.us = clamp(p.td.us - 2, 15, 95)), "He asked for the film before the coach finished the sentence.") },
      { k: "no", label: "Save his legs for scoring", note: "Fresher, and the coach remembers.", run: (_s, p) => ((p.fat = clamp((p.fat ?? 0) - 20, 0, 100)), up(p, ["ins"], 1), "The coach nodded. You could tell he wanted a different answer.") },
    ],
  },
  {
    k: "home",
    n: "The hometown gym",
    when: (s, p) => p.s.gp >= 20 && s.day > 60,
    t: () => "He wants to pay for a new gym in his hometown and fly back for the opening. It's a road trip in the middle of a tough week.",
    opts: [
      { k: "go", label: "Go. It matters to him", note: "He misses a couple of days.", run: (_s, p) => ((p.inj = { t: "Personal reasons", d: 2 }), mood(p, 14), "He came back lighter than he's been all year.") },
      { k: "stay", label: "Wait for the offseason", note: "He stays with the team.", run: (_s, p) => (mood(p, -5), "He understood. He was quiet on the plane.") },
    ],
  },
  {
    k: "vet",
    n: "Half a step slower",
    when: (_s, p) => p.age >= 32,
    t: () => "He's lost half a step and knows it. Time to change how he plays?",
    opts: [
      { k: "old", label: "Learn the old man's game", note: "Smarter, better touch, less running.", run: (_s, p) => (up(p, ["mid", "ft", "iq"], 2), (p.td.rim = clamp(p.td.rim - 5, 18, 95)), "Footwork, angles and a pump fake nobody has solved.") },
      { k: "body", label: "Get in the best shape of his life", note: "Hold on to the athlete a while longer.", run: (_s, p, r) => (r.next() < 0.65 ? (up(p, ["ath"], 3), "He looks five years younger.") : ((p.inj = { t: "Hamstring strain", d: 12 }), up(p, ["ath"], 1), "He pushed too hard and tweaked a hamstring.")) },
    ],
  },
  {
    k: "coach",
    n: "Words with the coach",
    when: (_s, p) => p.s.gp >= 8,
    t: () => "He was benched for the fourth quarter last night and had words with the coach on the way out.",
    opts: [
      { k: "sorry", label: "Go and clear the air", note: "He learns something. It costs him some pride.", run: (_s, p) => (up(p, ["iq"], 1), mood(p, -2), "They watched film together for an hour. He came out with a list.") },
      { k: "back", label: "Back him in public", note: "He feels supported. The room may not love it.", run: (s, p, r) => (mood(p, 8), r.next() < 0.4 ? (mates(s, p).forEach((x) => mood(x, -2)), "He appreciated it. A few teammates rolled their eyes.") : "He played the next one like he had something to prove.") },
    ],
  },
  {
    k: "ad",
    n: "The commercial",
    when: (s, p) => p.ovr >= 80 && s.day > 20,
    t: () => "A shoe company wants him for a three-day shoot. It lands on the only rest days this month.",
    opts: [
      { k: "do", label: "Do the shoot", note: "He enjoys it. His legs won't.", run: (_s, p) => ((p.fat = clamp((p.fat ?? 0) + 22, 0, 100)), mood(p, 8), "The ad is everywhere. He yawned through the next road game.") },
      { k: "no", label: "Turn it down until summer", note: "He gets his rest.", run: (_s, p) => ((p.fat = clamp((p.fat ?? 0) - 25, 0, 100)), mood(p, -2), "He slept for eleven hours and looked like himself again.") },
    ],
  },
  {
    k: "friend",
    n: "A friend on the block",
    when: (s, p) => s.day < DAY.deadline && mates(s, p).some((x) => x.ovr >= 70 && x.age >= 27),
    t: () => "He's heard his closest friend on the team could be traded. He asks you straight: is it true?",
    opts: [
      { k: "truth", label: "Tell him it's a business", note: "Honest. He won't enjoy it.", run: (_s, p) => (mood(p, -4), up(p, ["iq"], 1), "He was quiet for a while, then thanked you for not dancing around it.") },
      { k: "calm", label: "Tell him not to worry", note: "He settles down, as long as nothing happens.", run: (_s, p) => (mood(p, 6), "He exhaled. He'll remember you said it.") },
    ],
  },
  {
    k: "minutes",
    n: "Forty minutes a night",
    when: (s, p) => s.day > 80 && p.s.gp > 30 && p.s.min / p.s.gp >= 30,
    t: () => "The games are tightening up and he wants to play forty a night from here.",
    opts: [
      { k: "yes", label: "Let him carry it", note: "He gets the ball more. He'll be tired in spring.", run: (_s, p) => (ball(p), (p.fat = clamp((p.fat ?? 0) + 30, 0, 100)), mood(p, 7), "He hasn't come out of a close game since.") },
      { k: "no", label: "Save him for the playoffs", note: "Fresher legs. He'll grumble.", run: (_s, p) => ((p.fat = 0), mood(p, -4), "He grumbled about it. He also dunked on somebody in the fourth quarter.") },
    ],
  },
  {
    k: "compare",
    n: "Compared to a legend",
    when: (_s, p) => p.age <= 25 && p.ovr >= 80,
    t: () => "A Hall of Famer said on TV that he reminds him of himself at that age, and offered to work out with him.",
    opts: [
      { k: "go", label: "Set up the workouts", note: "Footwork and touch from someone who knows.", run: (_s, p, r) => (up(p, [r.next() < 0.5 ? "mid" : "ins"], 2), "Three mornings in an empty gym. He came back with a new move.") },
      { k: "own", label: "Be his own player", note: "He likes that you see it that way.", run: (_s, p) => (mood(p, 9), "He laughed and said he'd rather be the first of something.") },
    ],
  },
  {
    k: "free",
    n: "Free throws at midnight",
    when: (_s, p) => p.s.fta > 60 && p.s.ftm / p.s.fta < 0.78,
    t: () => "He left points at the line in a one-point loss. He's still in the gym at midnight.",
    opts: [
      { k: "join", label: "Rebound for him", note: "He'll remember it.", run: (_s, p) => (up(p, ["ft"], 2), mood(p, 5), "Two hundred makes. Neither of you said much.") },
      { k: "bed", label: "Send him home to sleep", note: "Tomorrow's another game.", run: (_s, p) => ((p.fat = clamp((p.fat ?? 0) - 15, 0, 100)), "He argued, then went. He hit all nine the next night.") },
    ],
  },
  {
    k: "money",
    n: "Betting on himself",
    when: (s, p) => !!p.c && p.c.s + p.c.y.length - 1 === s.season && p.ovr >= 72,
    t: () => "His deal is up this summer and everyone keeps asking him about it.",
    opts: [
      { k: "shut", label: "Tell him to stop answering", note: "Fewer distractions.", run: (_s, p) => (mood(p, 3), up(p, ["iq"], 1), "\"Next question\" became a T-shirt by the end of the week.") },
      { k: "show", label: "Tell him to go earn it", note: "He hunts his numbers.", run: (_s, p) => (ball(p), up(p, ["mid"], 1), "He's playing for a contract, and everybody in the building can tell.") },
    ],
  },
  {
    k: "boo",
    n: "Booed at home",
    when: (s, p) => p.t >= 0 && (standings(s)[p.t]?.pct ?? 0.5) < 0.42 && s.day > 40,
    t: () => "The home crowd booed the team off the floor. He was asked about it after.",
    opts: [
      { k: "own", label: "Take the blame", note: "The room loves him for it. It weighs on him.", run: (s, p) => (mates(s, p).forEach((x) => mood(x, 4)), mood(p, -3), "\"That's on me.\" It wasn't, and everybody knew it.") },
      { k: "ask", label: "Ask the fans for patience", note: "It could go either way.", run: (_s, p, r) => (r.next() < 0.55 ? (mood(p, 6), "They stood for him in the next one.") : (mood(p, -6), "They booed that, too.")) },
    ],
  },
];

export function momentOf(save: NbaSave): { t: string; list: { k: string; label: string; note: string }[] } | null {
  const st = save.story;
  const p = byId(save, st?.id);
  const m = MOMENTS.find((x) => x.k === st?.ask?.k);
  if (!st || !p || !m) return null;
  return { t: m.t(p), list: m.opts.map(({ k, label, note }) => ({ k, label, note })) };
}
export function answerMoment(save: NbaSave, k: string): string {
  const st = save.story!;
  const p = byId(save, st.id)!;
  const m = MOMENTS.find((x) => x.k === st.ask?.k);
  const o = m?.opts.find((x) => x.k === k);
  if (!o) return "";
  const said = o.run(save, p, makeRng(mixSeed(save.seed, `moment:${save.season}:${st.ask!.d}:${k}`)));
  delete st.ask;
  for (const i of save.inbox) if (i.k === "talk" && i.ref === `story`) i.done = 1;
  st.log.unshift({ s: save.season, d: save.day, t: `${m!.n}. ${o.label}. ${said}` });
  return said;
}

// ---------------------------------------------------------------- the career

const say = (save: NbaSave, t: string) => save.story?.log.unshift({ s: save.season, d: save.day, t });

/** The man himself, or his last card if he has left the game. */
export const storyMan = (save: NbaSave): NPlayer | undefined => byId(save, save.story?.id);
export function endStory(save: NbaSave) {
  delete save.story;
  for (const i of save.inbox) if (i.ref === "story") i.done = 1;
}

export function startStory(save: NbaSave, id: string) {
  const p = byId(save, id);
  if (!p) return;
  save.story = { id, since: save.season, goals: save.phase === "reg" ? pickGoals(save, p) : [], work: p.p === "C" || p.p === "PF" ? "glass" : "shot", used: [], last: save.day, log: [] };
  say(save, `The story starts: ${p.n}, ${p.age}, ${p.t >= 0 ? `with the ${save.teams[p.t]!.n}` : "looking for a team"}.`);
}

/** Once a day in season. */
export function dailyStory(save: NbaSave) {
  const st = save.story;
  const p = byId(save, st?.id);
  if (!st || st.over || !p) return;
  if (!st.goals.length) st.goals = pickGoals(save, p);
  const rng = makeRng(mixSeed(save.seed, `story:${save.season}:${save.day}`));
  // The work pays off a little at a time; younger players get more out of it.
  if (save.day % 16 === 0 && !p.inj) {
    const w = WORKS.find((x) => x.k === st.work)!;
    if (st.work === "rest") p.fat = clamp((p.fat ?? 0) - 25, 0, 100);
    else if (rng.next() < (p.age <= 23 ? 0.62 : p.age <= 28 ? 0.45 : p.age <= 32 ? 0.3 : 0.18)) {
      up(p, [rng.pick(w.a)], 1);
    }
  }
  if (st.ask && save.day - st.ask.d > 12) delete st.ask;
  if (!st.ask && save.day - st.last >= 26 && p.t === save.team && save.day < DAY.close - 8 && rng.next() < 0.08) {
    const open = MOMENTS.filter((m) => !st.used.includes(`${save.season}:${m.k}`) && m.when(save, p));
    // The one he has gone longest without: nothing comes round again while there's something new.
    const when = (k: string) => st.used.reduce((v, u) => (u.endsWith(`:${k}`) ? Math.max(v, Number(u.slice(0, 4))) : v), 0);
    const old = Math.min(...open.map((m) => when(m.k)));
    const fresh = open.filter((m) => when(m.k) === old && (old === 0 || save.season - old >= 4));
    const m = fresh[rng.int(Math.max(1, fresh.length))];
    if (m) {
      st.ask = { k: m.k, d: save.day };
      st.used.push(`${save.season}:${m.k}`);
      st.last = save.day;
      pushInbox(save, { k: "talk", t: `${p.n} needs a decision`, x: m.t(p), ref: "story" });
    }
  }
}

/** Marks along a career worth a line. */
const MARKS: [keyof NStat, number, string][] = [
  ["pts", 10_000, "10,000 career points"],
  ["pts", 20_000, "20,000 career points"],
  ["pts", 30_000, "30,000 career points"],
  ["ast", 5_000, "5,000 career assists"],
  ["ast", 10_000, "10,000 career assists"],
  ["tpm", 2_000, "2,000 career threes"],
  ["gp", 1_000, "1,000 games"],
];

/** The Finals are over: how the season went for him. */
export function storySeason(save: NbaSave) {
  const st = save.story;
  const p = byId(save, st?.id);
  if (!st || st.over || !p) return;
  let met = 0;
  for (const g of st.goals)
    if (goalNow(save, p, g).ok) {
      g.done = 1;
      met++;
    }
  const s = p.s;
  const mine = (p.hon ?? []).filter((h) => h.startsWith(String(save.season))).map((h) => h.slice(5));
  const now = total(p);
  for (const [k, v, t] of MARKS) if (p.cs[k] < v && now[k] >= v) say(save, `Reached ${t}.`);
  if (mine.length) say(save, `Honors: ${mine.join(", ")}.`);
  say(save, `Age ${p.age}, ${p.t >= 0 ? save.teams[p.t]!.n : "no team"}: ${per(s.pts, s.gp)} points, ${per(s.orb + s.drb, s.gp)} rebounds, ${per(s.ast, s.gp)} assists in ${s.gp} games. Hit ${met} of ${st.goals.length} targets.`);
  if (met) {
    // Hitting your targets is what growth looks like.
    p.mo = clamp(p.mo + met * 5, 0, 100);
    if (p.age <= 29) p.pot = clamp(p.pot + (met >= 2 ? 1 : 0), p.ovr, 99);
  }
}

/** New season: new targets. Retired: the last line. */
export function storyYear(save: NbaSave) {
  const st = save.story;
  if (!st || st.over) return;
  const p = byId(save, st.id);
  if (!p || (p.t === -3 && p.stash === undefined)) {
    st.over = 1;
    return;
  }
  st.goals = p.t >= 0 ? pickGoals(save, p) : [];
  st.last = save.day;
  delete st.ask;
}
export function storyRetired(save: NbaSave) {
  const st = save.story;
  const p = byId(save, st?.id);
  if (!st || st.over || !p) return;
  st.over = 1;
  const t = total(p);
  const hof = save.hof.some((h) => h.id === p.id);
  say(save, `Retires at ${p.age} with ${t.pts.toLocaleString()} points in ${t.gp.toLocaleString()} games.${hof ? " The Hall of Fame is next." : ""}`);
  pushNews(save, { k: "league", t: `${p.n}'s story ends`, x: hof ? "A Hall of Fame career." : "A career worth telling." });
}

/** He's on another team now: go with him (you take over there). */
export function followHim(save: NbaSave) {
  const p = byId(save, save.story?.id);
  if (!p || p.t < 0 || p.t === save.team) return;
  const since = save.season;
  takeJob(save, p.t);
  save.job.since = since;
  say(save, `You followed him to the ${save.teams[p.t]!.n}.`);
}
