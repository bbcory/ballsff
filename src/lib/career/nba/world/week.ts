/**
 * Career · Basketball world — the week between games: a practice drill, one choice off the floor, and how a coach
 * decides who plays. Shared by high school, college and the pros.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { makeRng, mixSeed } from "@/lib/games/rng";
import { autoPlan } from "@/lib/rebuild/nba/rotation";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import { clamp, type NPos } from "@/lib/rebuild/nba/types";
import type { CareerPlayer, GameAsk, GameResult, Side, Stage, Todo } from "../../contract";
import { asLeague, meId, mePlayer, overall } from "./ratings";
import type { Form, HoopsWorld, Log } from "./state";

/** The ten practice drills. Each works one skill group; `pos` = spots it suits best. */
export const DRILLS: { id: string; name: string; note: string; g: string; pos: NPos[] }[] = [
  { id: "spot", name: "Spot-up shooting", note: "Five spots, a minute on the clock", g: "sht", pos: ["PG", "SG", "SF", "PF"] },
  { id: "pull", name: "Off the dribble", note: "Pull up at the elbow before the big gets there", g: "sht", pos: ["PG", "SG", "SF"] },
  { id: "ft", name: "Free throws, tired", note: "Ten in a row after sprints", g: "sht", pos: ["PF", "C", "SF", "PG", "SG"] },
  { id: "finish", name: "Finish through contact", note: "Pads at the rim, both hands", g: "fin", pos: ["SG", "SF", "PF", "PG"] },
  { id: "post", name: "Post moves", note: "Read the shoulder, go the other way", g: "fin", pos: ["PF", "C"] },
  { id: "cones", name: "Handle through traffic", note: "Cones, then a real defender", g: "ply", pos: ["PG", "SG", "SF"] },
  { id: "pnr", name: "Pick-and-roll reads", note: "Hit the open man before the help arrives", g: "ply", pos: ["PG", "SG", "C", "PF"] },
  { id: "slide", name: "Stay in front", note: "Keep him out of the paint, six times", g: "def", pos: ["PG", "SG", "SF"] },
  { id: "rim", name: "Protect the rim", note: "Straight up, no foul", g: "def", pos: ["C", "PF"] },
  { id: "box", name: "Box out", note: "Find a body, then the ball", g: "reb", pos: ["C", "PF", "SF"] },
];
export const drillOf = (id: string) => (id === LAST_SHOT.id ? LAST_SHOT : DRILLS.find((d) => d.id === id));

/** Drills that feel alike made one (281), new look: six a spot, each a different game. The other names still open and play. */
export const WEEKS = { on: true };
const fewer = () => WEEKS.on && arcadeOn();
export const LAST_SHOT: (typeof DRILLS)[number] = { id: "last", name: "Last shot", note: "One ball, and the clock is running", g: "sht", pos: ["PG", "SG", "SF", "PF", "C"] };
const GUARD = ["spot", "pull", "cones", "slide", "pnr", "last"], BIG = ["spot", "post", "pnr", "rim", "box", "last"];
export const WEEK_GAMES: Record<NPos, string[]> = { PG: GUARD, SG: GUARD, SF: ["spot", "pull", "box", "slide", "cones", "last"], PF: BIG, C: BIG };
/** From this week of a season the shooting drill is done on tired legs (what was "Free throws, tired"). */
export const TIRED_FROM = 12;

/** This week's drill: one that suits his spot, never the same one two weeks running. */
export function weekDrill(w: HoopsWorld, p: CareerPlayer, wk: number) {
  if (fewer()) {
    // A new order every season.
    const order = makeRng(mixSeed(w.seed, `drills:${w.season}`)).shuffle([...WEEK_GAMES[p.pos as NPos]]);
    return drillOf(order[Math.max(0, wk) % order.length]!)!;
  }
  const fit = DRILLS.filter((d) => d.pos.includes(p.pos as NPos));
  const off = mixSeed(w.seed, `drill:${w.season}`) >>> 0;
  return fit[(off + wk) % fit.length]!;
}
export const drillTodo = (w: HoopsWorld, p: CareerPlayer, wk: number): Todo => {
  const d = weekDrill(w, p, wk);
  if (d.id === "spot" && fewer() && wk >= TIRED_FROM) return { id: "drill:spot:tired", kind: "drill", title: "Spot-up shooting, tired", note: "Same five spots on heavy legs" };
  return { id: `drill:${d.id}`, kind: "drill", title: d.name, note: d.note };
};

/** A drill nobody played: what he'd usually score, from his ratings. */
export function autoScore(w: HoopsWorld, p: CareerPlayer, key: string): number {
  const rng = makeRng(mixSeed(w.seed, `auto:${w.n}:${key}`));
  return clamp(Math.round(58 + (overall(p) - 62) * 0.6 + rng.normal() * 11), 15, 97);
}

/** Work toward a training point: a full week of good work is worth most of one. */
/** Work pays less every year after 26: by 34 it keeps a man where he is rather than making him new. */
export const trainRate = (seasons: number) => clamp(1 - Math.max(0, seasons - 6) * 0.12, 0.1, 1);
export function train(w: HoopsWorld, log: Log, v: number) {
  // Seasons since high school stand in for his age, so nothing has to be handed the player to know it.
  w.tp = Math.round((w.tp + v * trainRate(w.hist.length)) * 1000) / 1000;
  while (w.tp >= 1) {
    w.tp -= 1;
    log.points++;
  }
}
export function drillDone(w: HoopsWorld, log: Log, score: number, who: "coach" | "trainer" = "coach"): number {
  train(w, log, 0.1 + (clamp(score, 0, 100) / 100) * 0.4);
  if (score >= 90) log.note(who === "coach" ? "The staff clipped that workout and sent it around." : "Best workout of the month.");
  return (score - 52) * 0.045;
}

// ---------------------------------------------------------------- one choice a week

export interface Choice {
  id: string;
  label: string;
  note: string;
  stages: Stage[];
  when?: (w: HoopsWorld, p: CareerPlayer) => boolean;
  run: (w: HoopsWorld, p: CareerPlayer, log: Log) => string;
}
const tired = (p: CareerPlayer) => p.wear >= 45;
const wear = (p: CareerPlayer, log: Log, d: number) => (log.wear = clamp(Math.round(((log.wear ?? p.wear) + d) * 10) / 10, 0, 100));
/** Trust, wherever he is: the head coach, or with `ac` the assistant who works with him. */
export function trust(w: HoopsWorld, d: number, ac = d) {
  if (w.stage === "hs" && w.hs) w.hs.trust = clamp(w.hs.trust + d, 0, 100);
  else if (w.stage === "college" && w.col) {
    w.col.tr.hc = clamp(w.col.tr.hc + d, 0, 100);
    w.col.tr.ac = clamp(w.col.tr.ac + ac, 0, 100);
  } else if (w.pro) w.pro.trust = clamp(w.pro.trust + d, 0, 100);
}
const chem = (w: HoopsWorld, d: number) => {
  const x = w.stage === "pro" ? w.pro : w.col;
  if (x) x.chem = clamp(x.chem + d, 0, 100);
};
/** How well known he is in this world, for who calls with a sponsor. His following itself belongs to the shared core. */
export const fans = (w: HoopsWorld, _log: Log, mult: number) => {
  w.fans = Math.round(w.fans * mult);
};

/**
 * The next line for a choice. Every line is heard once before any comes back.
 * In a career that keeps count (`w.lines`) a line is heard once a season at most and three times in all, with `more`
 * (lines that are only true of some men at some times) going first; when there is nothing new, nothing is said.
 */
export function turn(w: HoopsWorld, id: string, lines: string[], more: [boolean, string][] = []) {
  const kept = w.lines;
  if (kept) {
    const open = (list: [string, string][]) => list.filter(([k]) => (w.sight ? !kept[k] || w.season - kept[k][1] >= 10 : (kept[k]?.[0] ?? 0) < 3 && kept[k]?.[1] !== w.season));
    const all = open([
      ...more.flatMap(([ok, t], i): [string, string][] => (ok ? [[`${id}+${i}`, t]] : [])),
      ...lines.map((_, i): [string, string] => {
        const j = (i + w.seed) % lines.length;
        return [`${id}:${j}`, lines[j]!];
      }),
    ]);
    const least = Math.min(...all.map(([k]) => kept[k]?.[0] ?? 0));
    const pick = all.find(([k]) => (kept[k]?.[0] ?? 0) === least);
    if (!pick) return "";
    kept[pick[0]] = [least + 1, w.season];
    return pick[1];
  }
  const said = (w.said ??= {});
  const n = said[id] ?? w.seed % lines.length;
  said[id] = n + 1;
  return lines[n % lines.length]!;
}

const CHOICES: Choice[] = [
  { id: "class", label: "Catch up on classes", note: "Falling behind costs you games", stages: ["hs", "college"], run: (w) => ((w.col && (w.col.acad = clamp(w.col.acad + 26, 0, 100))), turn(w, "class", ["Two papers in, one test moved. You're in good shape.", "The professor said your name right for the first time.", "You read the whole chapter on the bus. It wasn't bad.", "A tutor, a pot of coffee, a B-plus.", "You sat in the front row. Two people asked if you were lost.", "The group project got done. You did your part and somebody else's.", "Your professor doesn't follow basketball. It was a nice hour.", "Statistics, for once, about something other than you."], [])) },
  { id: "film", label: "Film with the coaches", note: "They notice who shows up", stages: ["hs", "college", "pro"], run: (w, p, log) => (trust(w, 1.8, 2.6), train(w, log, 0.18), turn(w, "film", ["You called out two of their sets before the coach paused the tape.", "Forty clips of your own closeouts. Thirty of them late.", "You found a tell in how their guard sets his feet.", "The coach stopped the tape on a good one and let it sit there.", "You watched your own turnovers twice, without the sound.", "He asked what you saw. You'd seen it. He wrote that down.", "Two hours on one team's baseline plays. You know their hand signals now.", "You fell asleep for a minute. He let you, then rewound it."], [[p.age >= 31, "A rookie asked what you were looking at. You showed him. He is still looking."], [(w.pro?.form?.run ?? 0) <= -3, "Nobody touched the remote for the whole second quarter."], [(w.pro?.form?.run ?? 0) >= 3, "The coach found nothing to stop the tape on. He seemed put out."], [w.hist.length >= 10, "Some of this film is older than the new assistant."]])) },
  { id: "lift", label: "Weight room", note: "Work toward a training point, heavier legs", stages: ["hs", "college", "pro"], run: (w, p, log) => (train(w, log, 0.45), wear(p, log, 3.5), turn(w, "lift", ["Heavy week. You'll feel it on the stairs.", "A new best on the squat rack, and a slow walk home.", "The strength coach finally ran out of things to add.", "Your jersey is a little tighter through the shoulders.", "New calluses. The old ones had just healed.", "You and the strength coach didn't say ten words. Good session.", "Your legs shook on the way to the car.", "He added five pounds and didn't tell you until after."], [[p.age >= 34, "You warmed up longer than you lifted."], [p.age <= 23, "You tried what the veteran was lifting. Then you put some back."], [p.age >= 31, "The strength coach wrote a new plan and called it grown-up."], [(w.pro?.form?.run ?? 0) <= -3, "You hit the heavy bag, which is not on the sheet."]])) },
  { id: "rest", label: "Rest and treatment", note: "Fresher legs, fewer injuries", stages: ["hs", "college", "pro"], run: (w, p, log) => (wear(p, log, tired(p) ? -17 : -11), turn(w, "rest", ["Cold tub, sleep, nothing else. Your legs came back.", "Ten hours of sleep and a phone in a drawer.", "The trainer worked on your hips until you stopped complaining.", "You walked the dog. That was the workout.", "Two naps and a sandwich.", "You turned down three invitations and slept through a fourth.", "The trainer found the knot. You both heard it.", "Stretching, a hot shower, bed by nine."], [[p.age >= 31, "Your knees filed a short statement."], [p.age >= 34, "You iced both ends and read the back of the bag."], [p.age <= 23, "You slept until the afternoon and were still first to dinner."], [(w.pro?.form?.run ?? 0) <= -3, "You stayed in and did not look at the standings more than twice."], [(w.pro?.form?.run ?? 0) >= 3, "You were offered the day off and took all of it."], [w.hist.length >= 10, "The trainer has your hips memorized by now."]])) },
  { id: "team", label: "Night out with the team", note: "They play for people they know", stages: ["college", "pro"], run: (w, p) => (chem(w, 5), turn(w, "team", ["Nobody talked about basketball for three hours.", "Bowling. The trainer broke a hundred and wouldn't let it go.", "Somebody's aunt cooked for all fifteen of you.", "Cards until one in the morning. You owe the equipment guy a car wash.", "Mini golf. There's a scorecard, and it's being disputed.", "Somebody brought a guitar. Somebody else hid it.", "You learned the student manager is afraid of birds.", "Dinner took four hours, and most of it was one story."], [[(w.pro?.form?.run ?? 0) >= 3, "Everybody came. Nobody wanted to be the one who broke it up."], [(w.pro?.form?.run ?? 0) <= -3, "Somebody finally said it out loud at the table. Then dessert."], [p.age >= 31, "You were home by ten and heard the rest in the morning."], [p.age <= 23, "The veterans made you order for everybody."], [w.hist.length >= 10, "You picked up the check before anybody could make a speech."]])) },
  { id: "extra", label: "Shots after midnight", note: "More work, less sleep", stages: ["hs", "college", "pro"], when: (_w, p) => !tired(p), run: (w, p, log) => (train(w, log, 0.4), trust(w, 0.6, 1.4), wear(p, log, 5), turn(w, "extra", ["The assistant found the gym lights on and stayed to rebound.", "Four hundred makes. The janitor counted the last fifty.", "You worked on the one shot you'd been avoiding.", "It was just you and the hum of the lights.", "The last one had to be a swish. That took twenty-six minutes.", "You left when the ball started to look like two balls.", "A security guard rebounded for a while. Good hands.", "Same spot, same shot, until your shirt was heavy."], [[p.age >= 31, "You stopped at a number you used to call warming up."], [p.age <= 23, "The lights went off at one. You kept shooting by the exit sign."], [(w.pro?.form?.run ?? 0) <= -3, "The first fifty were angry. The rest were fine."]])) },
  { id: "media", label: "Sit down with a reporter", note: "More people learn your name", stages: ["hs", "college", "pro"], run: (w, p, log) => (fans(w, log, 1.12), turn(w, "media", ["The story ran with a good photo and the right spelling.", "She asked about your mother, and that became the headline.", "Twenty minutes became an hour. He put the notebook away halfway through.", "They used the quote about the bus rides.", "He asked what you're afraid of. You said geese. He printed it.", "The photo is good. You're looking at something off to the left. It was a dog.", "It ran on page four, next to the weather.", "You answered the question she asked and the one she didn't."], [[p.age >= 31, "He asked about the old days. You were in them, apparently."], [(w.pro?.form?.run ?? 0) >= 3, "She wanted to know what changed. You said nothing did, twice."], [(w.pro?.form?.run ?? 0) <= -3, "He asked what is wrong. You asked how long he had."], [w.hist.length >= 10, "You have now outlasted the man\'s first two editors."]])) },
  { id: "kids", label: "Run a clinic for kids", note: "The town and the locker room like it", stages: ["college", "pro"], run: (w, p, log) => (chem(w, 2), fans(w, log, 1.05), turn(w, "kids", ["Forty kids. One of them beat you in a dribbling race.", "A nine-year-old asked why you go left so much.", "You signed a cast, two hats and somebody's homework.", "The line for free throws went out the door.", "You taught twenty kids a jab step. Nineteen of them traveled.", "A dad asked for a photo of just your shoes.", "A girl in goggles made nine in a row and then asked what your problem was.", "You were it for forty minutes. Nobody told you the rules."], [[p.age >= 31, "A kid said his dad watched you when he was little. The dad did not deny it."], [p.age <= 23, "A kid asked what grade you are in."], [w.hist.length >= 10, "One of the coaches was in your first clinic."]])) },
  { id: "shoot", label: "Sponsor shoot", note: "A bigger following, a tired day", stages: ["college", "pro"], when: (w) => w.fans >= 25_000, run: (w, p, log) => (fans(w, log, 1.16), wear(p, log, 3), trust(w, -0.7, -0.4), (w.lines && (w.lines["sponsor"]?.[1] === w.season || (w.lines["sponsor"]?.[0] ?? 0) >= 3) ? undefined : (w.lines && (w.lines["sponsor"] = [(w.lines["sponsor"]?.[0] ?? 0) + 1, w.season]), log.fact("sponsor", brandFor(w), `Shot an ad for ${brandFor(w)}`))), turn(w, "shoot", [`Nine hours, one usable jump shot. ${brandFor(w)} loved it.`, "They sprayed water on you so you'd look like you'd been working. You had been.", `You said the name of the company forty-one times. It's ${brandFor(w)}. You'll never forget it.`, "The basket was eight feet high. Nobody's supposed to know that.", "Your line was one word. They needed it eleven different ways.", "There was a man whose whole job was your shoelaces."], [])) },
];
/** Made-up brands. He keeps the one he first signed with. */
const BRANDS = ["Kettle & Rye", "Northpaw", "Halfcourt Coffee", "Brisk Athletics", "Tidewater Hydration", "Oddsock", "Marrow Shoes", "Longway Phones"];
export const brandFor = (w: HoopsWorld) => BRANDS[(mixSeed(w.seed, "brand") >>> 0) % BRANDS.length]!;

/** Four options for the week: whatever is urgent first, the rest turning over week to week. */
export function weekOptions(w: HoopsWorld, p: CareerPlayer, wk: number): Choice[] {
  const open = CHOICES.filter((c) => c.stages.includes(w.stage) && (!c.when || c.when(w, p)));
  const must = open.filter((c) => (c.id === "class" && (w.col?.acad ?? 100) < 55) || (c.id === "rest" && tired(p)));
  const rng = makeRng(mixSeed(w.seed, `choice:${w.season}:${wk}`));
  const rest = rng.shuffle(open.filter((c) => !must.includes(c)));
  return [...must, ...rest].slice(0, 4);
}
export const choiceTodo = (w: HoopsWorld, p: CareerPlayer, wk: number): Todo => ({
  id: "choice:week",
  kind: "choice",
  title: "Your day off",
  note: w.col && w.stage === "college" && w.col.acad < 40 ? "You're behind in class. Miss the mark and you sit." : tired(p) ? "Your legs are heavy." : "One thing before the next game.",
  options: weekOptions(w, p, wk).map((c) => ({ id: c.id, label: c.label, note: c.note })),
});
export function doChoice(w: HoopsWorld, p: CareerPlayer, id: string | undefined, log: Log) {
  const c = CHOICES.find((x) => x.id === id && x.stages.includes(w.stage));
  if (!c) return;
  log.note(c.run(w, p, log));
  // What he does with a free day is something people around him can bring up.
  log.fact("dayoff", c.id);
}

// ---------------------------------------------------------------- who plays

export interface Role {
  starter: boolean;
  share: number;
  /** Names at his spot in the order the coach has them. */
  depth: { name: string; ovr: number; year: string; me?: boolean }[];
  place: number;
}

/**
 * The coach's rotation tonight with him in it. A veteran gets the benefit of the doubt, and so does a man he trusts:
 * trust at 100 is worth about five rating points, trust at 0 costs the same.
 */
export function roleOn(p: CareerPlayer, mates: PPlayer[], o: { trust: number; edge?: number; years?: (id: string) => number; label?: (id: string) => string; floor?: number }): Role {
  const bump = (pts: number) => 20 + pts / 0.22;
  const id = meId(p);
  const list = [asLeague(mePlayer(p), bump((o.trust - 50) * 0.1 + (o.edge ?? 0))), ...mates.filter((m) => m.id !== id).map((m) => asLeague(m, bump(o.years?.(m.id) ?? 0)))];
  const plan = autoPlan(list);
  const starter = plan.ids.slice(0, 5).includes(id);
  const share = clamp((plan.min[id] ?? 0) / 48, o.floor ?? 0, 0.86);
  const near = (x: { p: NPos }) => x.p === p.pos;
  const order = [...list].filter(near).sort((a, b) => (plan.min[b.id] ?? 0) - (plan.min[a.id] ?? 0) || b.ovr - a.ovr);
  const depth = order.map((x) => ({ name: x.n, ovr: Math.round(x.ovr), year: o.label?.(x.id) ?? "", ...(x.id === id ? { me: true } : {}) }));
  return { starter, share: Math.round(share * 1000) / 1000, depth, place: order.findIndex((x) => x.id === id) + 1 };
}

/** A side for a game: starters first, the way both engines want it. */
export function side(name: string, ab: string, c: string, c2: string, roster: PPlayer[]): Side {
  const list = roster.map((x) => asLeague(x));
  const top = [...list].sort((a, b) => b.ovr - a.ovr).slice(0, 8);
  const order = new Map(autoPlan(list).ids.map((id, i) => [id, i]));
  return { name, ab, c, c2, ovr: Math.round(top.reduce((s, x) => s + x.ovr, 0) / Math.max(1, top.length)), roster: [...roster].sort((a, b) => order.get(a.id)! - order.get(b.id)!) };
}

/**
 * Targets the coach sets for a game, at his level: one he'd usually reach, one that asks for more. They come from what
 * he's good at, so a shooter hears about threes and a big man about the glass.
 */
export function goalsFor(p: CareerPlayer, share: number, mins: number, seed: number): NonNullable<GameAsk["goals"]> {
  const m = share * mins;
  if (m < 8) return [];
  const rng = makeRng(mixSeed(seed, "goal"));
  const o = overall(p);
  const at = (k: string) => (p.now[k] ?? 50) - o;
  const per = m / 32;
  const n = (v: number, min: number) => Math.max(min, Math.round(v * per));
  const boards = { PG: 3.6, SG: 4, SF: 5.4, PF: 7.6, C: 8.8 }[p.pos as NPos] ?? 5;
  const dimes = { PG: 6, SG: 3.4, SF: 2.8, PF: 2.2, C: 1.8 }[p.pos as NPos] ?? 3;
  const pts = Math.max(4, Math.round(per * (9 + (o - 60) * 0.55))) + 2;
  const reb = n(boards, 2);
  const ast = n(dimes, 2);
  const tpm = n(2.2 + at("tp") * 0.07, 1);
  const pool: { k: string; v: number; t: string; w: number }[] = [
    { k: "pts", v: pts, t: `Score ${pts}`, w: 3 },
    { k: "reb", v: reb, t: `Grab ${reb} rebounds`, w: p.pos === "C" || p.pos === "PF" ? 3 : 1 },
    { k: "ast", v: ast, t: `Hand out ${ast} assists`, w: p.pos === "PG" ? 3 : at("vsn") > 0 ? 2 : 1 },
    { k: "tpm", v: tpm, t: tpm === 1 ? "Hit a three" : `Hit ${tpm} threes`, w: at("tp") > 0 ? 2.5 : at("tp") > -8 ? 1 : 0 },
    { k: "stl", v: m >= 24 ? 2 : 1, t: m >= 24 ? "Get 2 steals" : "Get a steal", w: at("stl") > -4 ? 1.2 : 0.3 },
    { k: "blk", v: m >= 24 && p.pos === "C" ? 2 : 1, t: m >= 24 && p.pos === "C" ? "Block 2 shots" : "Block a shot", w: p.pos === "C" ? 1.6 : p.pos === "PF" ? 1 : 0 },
  ];
  const out: { k: string; v: number; t: string }[] = [];
  for (let i = 1 + rng.int(2); i > 0; i--) {
    let r = rng.next() * pool.reduce((a, x) => a + x.w, 0);
    const j = Math.max(0, pool.findIndex((x) => (r -= x.w) < 0));
    const [{ k, v, t }] = pool.splice(j, 1) as [(typeof pool)[number]];
    out.push({ k, v, t });
  }
  return out;
}

/**
 * Keeps the run of form and says so when it turns into something: a streak of 5, 8 or 12 either way, a long stay at the
 * end of the bench, and every `every` games whether he's been hot, cold or steady.
 */
export function form(log: Log, f: Form | undefined, r: GameResult, o: { every: number; bench: number; mins: number }): Form {
  const x: Form = f ?? { run: 0, sat: 0, g: [] };
  x.run = r.won ? Math.max(1, x.run + 1) : Math.min(-1, x.run - 1);
  const n = Math.abs(x.run);
  if (n === 5 || n === 8 || n === 12) log.fact("streak", x.run, `${r.won ? "Won" : "Lost"} ${n} in a row`);
  x.sat = (r.stats["min"] ?? 0) < o.mins ? x.sat + 1 : 0;
  if (x.sat && x.sat % o.bench === 0) log.fact("bench.long", x.sat, `${x.sat} straight nights at the end of the bench`);
  if ((r.stats["min"] ?? 0) >= o.mins) x.g.push(r.grade);
  if (x.g.length >= o.every) {
    const avg = x.g.reduce((a, b) => a + b, 0) / x.g.length;
    log.fact("form", avg >= 68 ? "hot" : avg <= 54 ? "cold" : "steady");
    x.g = [];
  }
  return x;
}

/** One line for a stretch he skipped: how the team did, and what he put up. */
export function recap(log: Log) {
  const rs = log.results;
  if (rs.length < 2) return;
  const wins = rs.filter((r) => r.won).length;
  const sum = (k: string) => rs.reduce((a, r) => a + (r.stats[k] ?? 0), 0);
  const avg = (k: string) => (sum(k) / rs.length).toFixed(1);
  log.notes.unshift(`The team went ${wins}-${rs.length - wins}. You gave them ${avg("pts")} points, ${avg("reb")} rebounds and ${avg("ast")} assists a night in ${Math.round(sum("min") / rs.length)} minutes.`);
}
