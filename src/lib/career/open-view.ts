/**
 * Career mode — what the open builder's screens say: what a rating does in a game, what is next on its slider, and which moves are open. Pure.
 * Every line here is checked against the game's own rules or its badge tables. Nothing is made up for a screen.
 */
import type { AnimSet, BadgeDef, Build, BuilderTable, CareerPos, EngineKit, Ratings } from "./contract";
import { RARITIES } from "./contract";
import { RATED } from "@/lib/rebuild/play/rated";
import { canHave } from "./math";
import { BOTTOM, counts, forIdle, isIdle, onePoint, openMax, openSet, pointsLeft, tapUp } from "./open";

/** What each rating does in a game, in a few plain words. */
const DOES: Record<string, string> = {
  // basketball
  cls: "Short shots near the basket go in more", lay: "Lay-ups on the move go in more", dnk: "Dunks from further out, and over people", pst: "Scores with his back to the basket",
  mid: "Jumpers inside the line go in more", tp: "Threes go in more", ft: "Free throws go in more", hnd: "Gets past his man, loses the ball less", swb: "Keeps his speed while he dribbles", pac: "Passes get there, and get picked off less", vsn: "Finds the open man sooner",
  idf: "Shots near him at the rim miss more", pdf: "Stays in front of his man", stl: "Takes the ball, and gets into passes", blk: "Blocks more shots", orb: "Gets his own team's misses", drb: "Gets their misses",
  // football
  tup: "Stays on target with a rusher in his face", ths: "Short throws land where he aims", thm: "Middle throws land where he aims", thd: "Deep throws land where he aims", thp: "Throws further and faster", tor: "Stays on target on the run", awr: "Reads the play sooner",
  vis: "Sees the hole sooner", elu: "Jukes leave more tacklers behind", pow: "Runs through more tacklers", bsc: "Fumbles less", cth: "Catches more when he's open", rte: "Gets more open when he cuts", rel: "Gets off the line past his man", cit: "Catches more with a man on him", yac: "Harder to bring down after the catch",
  pbk: "Holds pass blocks longer", rbk: "Holds run blocks longer", pur: "Takes better angles to the ball", prf: "Gets around his blocker sooner", prp: "Pushes through his blocker sooner", rsh: "Gets off run blocks sooner", tak: "Misses fewer tackles", zon: "Gets to throws in his area sooner", man: "Stays closer to his man", bsk: "Turns more chances into interceptions", bli: "Reaches the quarterback more when he's sent", prs: "Holds his man up at the line",
};
/** The body's own, said per sport. */
const LEGS: Record<"nba" | "nfl", Record<string, string>> = {
  nba: { spd: "Runs faster", acc: "Gets to full speed sooner", vrt: "Jumps higher", str: "Wins it when bodies meet", sta: "Stays fresh longer" },
  nfl: { spd: "Runs faster", acc: "Gets to full speed sooner", agi: "Changes direction quicker", str: "Harder to move, harder to bring down" },
};
/** Only with Football gameplay's own rules for him (rated.ts): without them his awareness has no job when he plays with or for the ball. The line follows the switch. */
const WAITS = (t: BuilderTable, k: string) => k === "awr" && ["RB", "WR", "TE"].includes(t.pos) && !RATED.has(t.pos);
/** The same for this man: a rating that waits for another one says so. */
export const doesFor = (t: BuilderTable, b: Pick<Build, "ceil">, k: string): string => {
  const o = t.open.only?.[k];
  return o && !counts(t, b.ceil, k) ? `${doesWhat(t, k)}. Counts from ${o.at} ${(t.attrName[o.k] ?? o.k).toLowerCase()}` : doesWhat(t, k);
};
export const doesWhat = (t: BuilderTable, k: string): string => (WAITS(t, k) ? "Nothing you'd notice in a game yet" : ("hnd" in t.attrName ? LEGS.nba : LEGS.nfl)[k] ?? DOES[k] ?? t.attrNote[k] ?? "");

export interface Mark {
  at: number;
  /** 1 Bronze … 5 Legend; 0 = a move. */
  tier: number;
  label: string;
  /** What else he'd need for it, by rating, that he doesn't have yet. */
  also: Record<string, number>;
}
type Parts = Pick<EngineKit, "badges" | "anims">;
const short = (r: Ratings, need: Ratings, but: string) => Object.fromEntries(Object.entries(need).filter(([k, v]) => k !== but && (r[k] ?? 0) < v));
/** Only what he can do something about. */
const must = (t: BuilderTable, also: Ratings) => Object.fromEntries(Object.entries(also).filter(([k]) => !isIdle(t, k)));
const fits = (b: Build["body"], n: BadgeDef["tiers"][number]["body"]) => !n || (b.ht >= (n.minHt ?? 0) && b.ht <= (n.maxHt ?? 999) && b.wt >= (n.minWt ?? 0) && b.wt <= (n.maxWt ?? 999) && b.arm >= (n.minArm ?? 0));
const forPos = (a: AnimSet, pos: CareerPos) => {
  const only = (a as AnimSet & { positions?: string[] }).positions;
  return !only || only.includes(pos);
};
/** Everything on this rating's slider that his body can have. */
export function marksOf(t: BuilderTable, kit: Parts, b: Build, k: string): Mark[] {
  const out: Mark[] = [];
  for (const d of kit.badges) if (d.kind === "skill" && canHave(d, b)) d.tiers.forEach((x, i) => x.need[k] && fits(b.body, x.body) && out.push({ at: x.need[k]!, tier: i + 1, label: `${RARITIES[i]} ${d.name}`, also: must(t, short(b.ceil, x.need, k)) }));
  for (const a of kit.anims) if (!a.free && a.need[k] && forPos(a, b.pos) && fits(b.body, a.body)) out.push({ at: a.need[k]!, tier: 0, label: a.name, also: must(t, short(b.ceil, a.need, k)) });
  return out.sort((x, y) => x.at - y.at || Object.keys(x.also).length - Object.keys(y.also).length);
}
/** The next thing up. One that only waits for this rating comes before one that needs something else too. */
export function nextMark(marks: Mark[], v: number, max: number): Mark | null {
  const up = marks.filter((m) => m.at > v && m.at <= max);
  const near = up[0];
  if (!near) return null;
  return up.find((m) => !Object.keys(m.also).length && m.at <= near.at + 6) ?? near;
}
/** One badge's five tiers for the gems on the slider: the one he is nearest to raising. */
export function gemsOf(t: BuilderTable, kit: Parts, b: Build, k: string): { name: string; note: string; tiers: number[] } | null {
  const v = b.ceil[k] ?? BOTTOM;
  const all = kit.badges.filter((d) => d.kind === "skill" && canHave(d, b) && d.tiers[0]!.need[k] && fits(b.body, d.tiers[0]!.body));
  // Badges this rating is the first need of, before ones it only helps.
  const own = all.filter((d) => Object.keys(d.tiers[0]!.need)[0] === k);
  const wait = (d: BadgeDef) => d.tiers.map((x) => x.need[k]!).find((n) => n > v) ?? 200;
  const d = [...(own.length ? own : all)].sort((x, y) => wait(x) - wait(y))[0];
  return d ? { name: d.name, note: d.note, tiers: d.tiers.map((x) => x.need[k]!) } : null;
}
/** What one point buys here, and what it would buy without his pies. */
export const nextBuy = (t: BuilderTable, b: Build, k: string): { now: number; usual: number } => {
  const [mine, usual] = [onePoint(t, b, k), onePoint(t, { ...b, pie: EVEN }, k, EVEN)];
  // (What the next tap really does; what it would be without his pies is that much more or less.)
  const now = pointsLeft(t, b) > 0 ? Math.max(1, tapUp(t, b, k) - (b.ceil[k] ?? BOTTOM)) : mine;
  return { now, usual: Math.max(1, now + usual - mine) };
};
const EVEN = { skill: {}, body: {}, open: true as const };
/** How far this rating could go right now: his body, his points and the builder's top. */
export const reachable = (t: BuilderTable, b: Build, k: string): number => openSet(t, b, k, openMax(t, b.body, k)).ceil[k]!;

export interface MoveSlot {
  slot: string;
  name: string;
  /** Free ones change nothing in a game. */
  looks: boolean;
  /** `later`: open for the man he grows into, not on day one: the rating it waits for, where that starts and where it opens. */
  moves: { a: AnimSet; open: boolean; short: Ratings; later?: { k: string; from: number; at: number } }[];
}
/** What a picked move is in a basketball game with the arcade look: his jump shot is his every time, a dunk or a lay-up is his signature, a floater comes by where he is. Null: nothing to say. */
export const moveSays = (slot: string, id?: string): string | null =>
  slot === "jumper"
    ? "His every time, except right after a dribble move"
    : id === "layup.floater"
      ? "Every shot on the run, 5 to 11 feet out"
      : slot === "dunk" || slot === "layup"
        ? "His signature: about half of them, always in big moments"
        : null;

/** His moves by kind: the ones his ratings open, then the ones they don't yet, nearest first. A pie never closes one. */
export function moveSlots(t: BuilderTable, kit: Parts, b: Build, young?: Ratings): MoveSlot[] {
  const by = new Map<string, MoveSlot>();
  for (const a of kit.anims) {
    if (!forPos(a, b.pos) || !fits(b.body, a.body) || forIdle(t, a.need)) continue;
    const s = by.get(a.slot) ?? { slot: a.slot, name: a.slotName, looks: true, moves: [] };
    by.set(a.slot, s);
    const miss = short(b.ceil, a.need, "");
    s.looks &&= !!a.free;
    const wait = young && !Object.keys(miss).length ? Object.entries(short(young, a.need, "")).sort((x, y) => y[1] - (young[y[0]] ?? 0) - (x[1] - (young[x[0]] ?? 0)))[0] : undefined;
    s.moves.push({ a, open: !Object.keys(miss).length, short: miss, ...(wait ? { later: { k: wait[0], from: young![wait[0]] ?? 0, at: wait[1] } } : {}) });
  }
  const far = (m: MoveSlot["moves"][number]) => Object.entries(m.short).reduce((n, [k, v]) => n + v - (b.ceil[k] ?? 0), 0);
  const hard = (m: MoveSlot["moves"][number]) => Object.values(m.a.need).reduce((n, v) => n + v, 0);
  for (const s of by.values()) s.moves.sort((x, y) => Number(y.open) - Number(x.open) || (x.open ? hard(y) - hard(x) : far(x) - far(y)));
  return [...by.values()].filter((s) => s.moves.length > 1).sort((x, y) => Number(x.looks) - Number(y.looks));
}

/** What a slice of his skill pie does for him, in plain words. By the slice's name; "Playmaking" means something else for a quarterback. */
const SLICE_SAYS: Record<string, string> = {
  Finishing: "Lay-ups, dunks and post moves go in more",
  Shooting: "Jumpers, threes and free throws go in more",
  Playmaking: "Keeps the ball and finds the open man",
  Defense: "Stops his man, steals and blocks",
  Rebounding: "Grabs more missed shots",
  Accuracy: "Short and middle throws land where he aims",
  Arm: "Throws further, and deep balls land",
  Poise: "Reads plays sooner, calmer under a rush",
  Moves: "His jukes leave more tacklers behind",
  Power: "Runs through tacklers, fumbles less",
  Vision: "Sees the hole and reads the play sooner",
  Receiving: "Gets open, catches more, harder to bring down",
  Blocking: "Holds his blocks longer",
  Routes: "Gets off the line and gets open",
  Hands: "Catches more and reads plays sooner",
  "Contested catches": "Catches more with a defender on him",
  "After the catch": "Harder to bring down, fumbles less",
  "Routes and runs": "Gets open and runs after the catch",
  "Speed rush": "Gets around his blocker sooner",
  "Power rush": "Pushes through his blocker sooner",
  "Run defense": "Beats run blocks, misses fewer tackles",
  Motor: "Reads plays sooner and chases better",
  Coverage: "Covers receivers and picks off more",
  "Run stopping": "Beats run blocks, misses fewer tackles",
  Blitz: "Gets to the quarterback more",
  Instincts: "Reads plays sooner, better angles",
  "Man coverage": "Stays closer to his man",
  "Zone coverage": "Gets to throws in his area sooner",
  Physical: "Jams receivers and tackles better",
  "Ball skills": "Turns more chances into interceptions",
  "Deep coverage": "Gets to deep throws and picks them off",
  "In the box": "Tackles, stops the run and blitzes",
};
export const sliceSays = (s: { k: string; name: string }) => (s.name === "Playmaking" && s.k === "run" ? "Throws on the run, jukes, fumbles less" : (SLICE_SAYS[s.name] ?? ""));
