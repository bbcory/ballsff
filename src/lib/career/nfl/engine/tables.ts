/**
 * Career · Football · the builder tables. One `BuilderTable` per position, all made by the same small machine from
 * the specs below, so every position follows the same rules:
 *
 *   - Body (height, weight, arm) sets each attribute's MAXIMUM and what each point COSTS. A light man can buy more
 *     speed and buys it cheaper; a heavy man the same for power. Skill that has nothing to do with size has no limit.
 *   - Every attribute starts at a floor. One pool of points (POOL, the same for everybody) buys ceilings; each point
 *     costs more the higher the rating, and attributes that count for more of the position's overall cost more.
 *   - Linked attributes pull each other's floor up (a fast man is not slow off the line).
 *   - How he cuts his two pies (slices.ts, career/pie.ts) limits every attribute and sets how many points he has.
 *     That part is shared by both sports and lives in career/math.ts.
 *
 * Ratings are on Rebuild's own 25 to 99 scale and `overall` is Rebuild's own formula (positions.ts `ovrFrom`), so a
 * created 85 is the same 85 a real player is. Pure and fast: the builder screen calls these on every slider move.
 */
import { ATTR_LABEL, OVR_WEIGHTS, ovrFrom } from "@/lib/rebuild/positions";
import type { AttrKey, Attrs } from "@/lib/rebuild/types";
import type { Body, Build, BuilderTable, FootballPos, Pie, Ratings } from "../../contract";
import { fill } from "../../math";
import { animUnlocks } from "./anims";
import { badgeSlices, badgeUnlocks, effectsOf, fillsFrom, HEAT_DOWNS } from "./badges";
import { LIKE } from "./like-data";
import { shapedStart } from "../../open";
import { openName } from "../../open-names";
import { BODY_SETS, skillSets } from "../../pie";
import { bodyOf, nameOf, SETS, SKILL } from "./slices";

/** Points a build without a pie gets (players made before pies; with one, career/math.ts `poolOf` decides). Costs are scaled per position (`scale`) so the same pool buys the same quality of player everywhere. */
export const POOL = 1000;

type K = AttrKey;
/** How much height, weight and arm length help (+) or hurt (−) an attribute. */
type Lean = [h: number, w: number, a: number];
const LEAN: Partial<Record<K, Lean>> = {
  spd: [-0.3, -0.7, 0],
  acc: [-0.4, -0.6, 0],
  agi: [-0.5, -0.5, 0],
  str: [0.2, 0.8, 0],
  thp: [0.4, 0.3, 0.3],
  thd: [0.5, 0, 0.2],
  ths: [0.3, 0, 0],
  thm: [0.3, 0, 0],
  tor: [0, -0.6, 0],
  elu: [-0.4, -0.6, 0],
  pow: [-0.1, 0.9, 0],
  bsc: [0, 0.4, -0.2],
  cth: [0, 0, 0.5],
  cit: [0.6, 0.1, 0.4],
  rte: [-0.4, -0.4, 0],
  rel: [0.1, 0.3, 0.3],
  yac: [-0.2, 0.3, 0],
  rbk: [0.1, 0.7, 0.3],
  pbk: [0.1, 0.6, 0.3],
  prp: [0.1, 0.7, 0.2],
  prf: [0, -0.5, 0.5],
  rsh: [0, 0.6, 0.4],
  tak: [0, 0.4, 0.3],
  pur: [0, -0.6, 0],
  man: [-0.3, -0.5, 0],
  zon: [0.2, 0, 0.3],
  prs: [0.2, 0.4, 0.5],
  bsk: [0.3, 0, 0.5],
  bli: [0, 0.3, 0],
};

export const ATTR_NOTE: Partial<Record<K, string>> = {
  spd: "Top speed once he's running.",
  acc: "How fast he gets to top speed.",
  agi: "How sharply he cuts and changes direction.",
  str: "Wins pushing matches: blocks, tackles, the pile.",
  awr: "Reads the play sooner and reacts faster.",
  tup: "Accuracy with a rusher in his face.",
  ths: "Accuracy on throws under 10 yards.",
  thm: "Accuracy on throws from 10 to 20 yards.",
  thd: "Accuracy on throws past 20 yards.",
  thp: "How far and how fast the ball travels.",
  tor: "Accuracy throwing on the move.",
  vis: "Finds the hole and sets up blocks.",
  elu: "Jukes and spins fool more tacklers.",
  pow: "Breaks tackles and falls forward.",
  bsc: "Holds on to the ball when hit.",
  cth: "Catches the balls he should.",
  rte: "Sharper cuts, so his man trails by more.",
  rel: "Beats the jam at the line.",
  cit: "Wins the ball with a defender on him.",
  yac: "Keeps his speed through the catch and is harder to bring down.",
  rbk: "Holds his block on run plays.",
  pbk: "Holds his block on pass plays and picks up blitzers.",
  prp: "Drives a blocker back into the quarterback.",
  prf: "Beats a blocker with hands and bend.",
  rsh: "Gets off blocks and stops the run.",
  tak: "Brings the ball carrier down.",
  pur: "Takes the right angle and chases plays down.",
  man: "Stays with his man through the route.",
  zon: "Reads the quarterback and breaks on throws in his area.",
  prs: "Jams receivers at the line.",
  bsk: "Catches or knocks down the balls he reaches.",
  bli: "Gets home when he's sent after the quarterback.",
};

interface Facet {
  k: string;
  /** Two-part names: the bigger facet gives the noun, the second the adjective. */
  adj: string;
  noun: string;
  note: string;
  keys: K[];
}
interface Starter {
  note: string;
  ht: number;
  /** Where in the allowed range for that height: 0 lightest … 1 heaviest; same for arm length. */
  wt: number;
  arm: number;
  /** The skill pie, percent by slice in slices.ts order. */
  skill: number[];
  /** The body pie: speed, burst, agility, strength. */
  body: [number, number, number, number];
}
interface Spec {
  pos: FootballPos;
  name: string;
  groups: { k: string; name: string; attrs: K[] }[];
  height: [number, number];
  /** Weight range at the shortest and at the tallest height. */
  wt: [[number, number], [number, number]];
  links: { a: K; b: K; ratio: number }[];
  facets: Facet[];
  /** The name when nothing stands out. */
  plain: string;
  starters: Starter[];
  /** Cost scale so POOL buys the same quality at every position (worked out by scripts/tune.ts). */
  scale: number;
}

const PHYS = (extra: K[] = []): { k: string; name: string; attrs: K[] } => ({ k: "phy", name: "Physical", attrs: ["spd", "acc", "agi", "str", ...extra] });
const BODY_LINKS: Spec["links"] = [
  { a: "spd", b: "acc", ratio: 0.4 },
  { a: "acc", b: "agi", ratio: 0.3 },
];

export const SPECS: Record<FootballPos, Spec> = {
  QB: {
    pos: "QB",
    name: "Quarterback",
    groups: [PHYS(), { k: "men", name: "Mental", attrs: ["awr", "tup"] }, { k: "accy", name: "Accuracy", attrs: ["ths", "thm", "thd"] }, { k: "arm", name: "Arm", attrs: ["thp", "tor"] }, { k: "run", name: "Runner", attrs: ["elu", "bsc"] }],
    height: [70, 79],
    wt: [[185, 225], [215, 255]],
    links: [...BODY_LINKS, { a: "ths", b: "thm", ratio: 0.4 }, { a: "thp", b: "thd", ratio: 0.35 }, { a: "agi", b: "elu", ratio: 0.3 }],
    facets: [
      { k: "pocket", adj: "Pocket", noun: "Pocket Passer", note: "Wins from the pocket with accuracy.", keys: ["ths", "thm", "tup"] },
      { k: "arm", adj: "Strong-Arm", noun: "Gunslinger", note: "Makes every throw on the field.", keys: ["thp", "thd"] },
      { k: "run", adj: "Dual-Threat", noun: "Scrambler", note: "Beats you with his legs and throws on the move.", keys: ["spd", "acc", "elu", "tor"] },
      { k: "mind", adj: "Cerebral", noun: "Field General", note: "Sees it first and protects the ball.", keys: ["awr", "bsc"] },
    ],
    plain: "Balanced Quarterback",
    starters: [
      { note: "Smart, accurate, always on time. Not much of a runner.", ht: 75, wt: 0.5, arm: 0.5, skill: [35, 15, 40, 10], body: [20, 25, 20, 35] },
      { note: "Big frame, big arm, deep shots.", ht: 77, wt: 0.7, arm: 0.8, skill: [30, 50, 15, 5], body: [15, 25, 20, 40] },
      { note: "Light and quick. Makes plays outside the pocket.", ht: 73, wt: 0.15, arm: 0.4, skill: [15, 25, 10, 50], body: [40, 30, 25, 5] },
      { note: "Short and medium throws that never miss.", ht: 76, wt: 0.5, arm: 0.5, skill: [55, 15, 20, 10], body: [20, 25, 25, 30] },
      { note: "Runs like a back and still hits his throws.", ht: 75, wt: 0.3, arm: 0.5, skill: [40, 10, 10, 40], body: [35, 30, 25, 10] },
      { note: "No holes. No superpower either.", ht: 75, wt: 0.5, arm: 0.5, skill: [25, 25, 25, 25], body: [25, 25, 25, 25] },
    ],
    scale: 0.83,
  },
  RB: {
    pos: "RB",
    name: "Running back",
    groups: [PHYS(), { k: "men", name: "Mental", attrs: ["awr", "vis"] }, { k: "run", name: "Runner", attrs: ["elu", "pow", "bsc"] }, { k: "rec", name: "Receiving", attrs: ["cth", "rte", "yac"] }, { k: "blk", name: "Blocking", attrs: ["pbk"] }],
    height: [66, 74],
    wt: [[175, 215], [205, 250]],
    links: [...BODY_LINKS, { a: "agi", b: "elu", ratio: 0.4 }, { a: "str", b: "pow", ratio: 0.4 }, { a: "cth", b: "rte", ratio: 0.25 }],
    facets: [
      { k: "speed", adj: "Home-Run", noun: "Speed Back", note: "One crease and he's gone.", keys: ["spd", "acc"] },
      { k: "shift", adj: "Shifty", noun: "Elusive Back", note: "Makes the first man miss.", keys: ["elu", "agi"] },
      { k: "power", adj: "Bruising", noun: "Power Back", note: "Runs through tackles and holds on to the ball.", keys: ["pow", "str", "bsc"] },
      { k: "catch", adj: "Receiving", noun: "Third-Down Back", note: "A receiver out of the backfield who can also protect.", keys: ["cth", "rte", "yac", "pbk"] },
      { k: "eyes", adj: "Patient", noun: "One-Cut Back", note: "Reads his blocks and takes what's there.", keys: ["vis", "awr"] },
    ],
    plain: "All-Purpose Back",
    starters: [
      { note: "Light and fast. Built for the long one.", ht: 69, wt: 0.15, arm: 0.5, skill: [35, 10, 35, 15, 5], body: [45, 30, 20, 5] },
      { note: "Heavy and hard to bring down.", ht: 72, wt: 0.9, arm: 0.5, skill: [10, 45, 30, 5, 10], body: [20, 25, 10, 45] },
      { note: "Jukes and spins in a phone booth.", ht: 68, wt: 0.3, arm: 0.5, skill: [45, 10, 30, 10, 5], body: [25, 30, 40, 5] },
      { note: "Catches everything and picks up the blitz.", ht: 70, wt: 0.4, arm: 0.8, skill: [15, 5, 20, 40, 20], body: [30, 25, 30, 15] },
      { note: "Vision and power for 25 carries a game.", ht: 71, wt: 0.65, arm: 0.5, skill: [10, 35, 40, 10, 5], body: [25, 30, 15, 30] },
      { note: "Does a bit of every job a back has.", ht: 71, wt: 0.5, arm: 0.5, skill: [20, 20, 25, 20, 15], body: [30, 25, 25, 20] },
    ],
    scale: 0.8,
  },
  WR: {
    pos: "WR",
    name: "Wide receiver",
    groups: [PHYS(), { k: "men", name: "Mental", attrs: ["awr"] }, { k: "rte", name: "Routes", attrs: ["rte", "rel"] }, { k: "hnd", name: "Hands", attrs: ["cth", "cit"] }, { k: "aft", name: "After the catch", attrs: ["yac", "elu", "bsc"] }],
    height: [68, 78],
    wt: [[165, 200], [200, 240]],
    links: [...BODY_LINKS, { a: "rte", b: "rel", ratio: 0.3 }, { a: "cth", b: "cit", ratio: 0.3 }, { a: "agi", b: "elu", ratio: 0.35 }],
    facets: [
      { k: "deep", adj: "Vertical", noun: "Deep Threat", note: "Runs past the coverage.", keys: ["spd", "acc"] },
      { k: "route", adj: "Crafty", noun: "Route Runner", note: "Gets open with his feet.", keys: ["rte", "rel", "agi"] },
      { k: "hands", adj: "Sure-Handed", noun: "Possession Receiver", note: "Moves the chains and never drops it.", keys: ["cth", "awr"] },
      { k: "jump", adj: "Big-Bodied", noun: "Jump-Ball Winner", note: "Covered is still open.", keys: ["cit", "str"] },
      { k: "yac", adj: "Slippery", noun: "Catch-and-Run Threat", note: "Turns a short throw into a long gain.", keys: ["yac", "elu", "bsc"] },
    ],
    plain: "Complete Receiver",
    starters: [
      { note: "Light, fast, behind the defense.", ht: 71, wt: 0.1, arm: 0.5, skill: [45, 30, 5, 20], body: [45, 30, 20, 5] },
      { note: "Wins every break.", ht: 72, wt: 0.3, arm: 0.5, skill: [50, 30, 10, 10], body: [25, 30, 35, 10] },
      { note: "Tall, long, strong at the catch.", ht: 77, wt: 0.75, arm: 0.9, skill: [10, 40, 45, 5], body: [30, 20, 15, 35] },
      { note: "Short, quick and slippery after the catch.", ht: 69, wt: 0.3, arm: 0.4, skill: [35, 15, 5, 45], body: [25, 30, 40, 5] },
      { note: "Reliable hands on third down.", ht: 74, wt: 0.55, arm: 0.7, skill: [30, 50, 15, 5], body: [25, 25, 25, 25] },
      { note: "Good at all of it.", ht: 73, wt: 0.5, arm: 0.5, skill: [30, 30, 20, 20], body: [30, 25, 25, 20] },
    ],
    scale: 0.83,
  },
  TE: {
    pos: "TE",
    name: "Tight end",
    groups: [PHYS(), { k: "men", name: "Mental", attrs: ["awr"] }, { k: "rec", name: "Receiving", attrs: ["cth", "rte", "cit", "yac"] }, { k: "blk", name: "Blocking", attrs: ["rbk", "pbk"] }, { k: "run", name: "With the ball", attrs: ["elu", "bsc"] }],
    height: [74, 80],
    wt: [[225, 255], [245, 275]],
    links: [...BODY_LINKS, { a: "cth", b: "cit", ratio: 0.3 }, { a: "rbk", b: "pbk", ratio: 0.4 }, { a: "str", b: "rbk", ratio: 0.3 }],
    facets: [
      { k: "seam", adj: "Vertical", noun: "Seam Stretcher", note: "Too fast for linebackers.", keys: ["spd", "acc", "rte"] },
      { k: "hands", adj: "Reliable", noun: "Safety Valve", note: "The catch you need on third down.", keys: ["cth", "cit", "awr"] },
      { k: "block", adj: "In-Line", noun: "Blocking Tight End", note: "A sixth lineman who can catch.", keys: ["rbk", "pbk", "str"] },
      { k: "yac", adj: "Rumbling", noun: "Move Tight End", note: "Hard to tackle in the open field.", keys: ["yac", "elu", "agi"] },
    ],
    plain: "Complete Tight End",
    starters: [
      { note: "Light and fast up the middle.", ht: 76, wt: 0.1, arm: 0.6, skill: [35, 15, 45, 5], body: [45, 30, 20, 5] },
      { note: "Heavy, strong, moves people.", ht: 78, wt: 0.95, arm: 0.8, skill: [30, 10, 5, 55], body: [15, 25, 10, 50] },
      { note: "Big target with sure hands.", ht: 79, wt: 0.6, arm: 0.9, skill: [50, 30, 10, 10], body: [25, 25, 20, 30] },
      { note: "Lines up anywhere and runs after the catch.", ht: 75, wt: 0.25, arm: 0.5, skill: [30, 10, 50, 10], body: [30, 25, 35, 10] },
      { note: "Tallest man on the field at the goal line.", ht: 80, wt: 0.5, arm: 1, skill: [30, 45, 10, 15], body: [25, 20, 15, 40] },
      { note: "Blocks and catches, every down.", ht: 77, wt: 0.6, arm: 0.6, skill: [30, 20, 20, 30], body: [25, 25, 20, 30] },
    ],
    scale: 0.79,
  },
  EDGE: {
    pos: "EDGE",
    name: "Edge rusher",
    groups: [PHYS(), { k: "men", name: "Mental", attrs: ["awr", "pur"] }, { k: "rush", name: "Pass rush", attrs: ["prp", "prf"] }, { k: "run", name: "Run defense", attrs: ["rsh", "tak"] }, { k: "cov", name: "Coverage", attrs: ["zon", "bsk"] }],
    height: [73, 80],
    wt: [[230, 265], [250, 290]],
    links: [...BODY_LINKS, { a: "str", b: "prp", ratio: 0.35 }, { a: "acc", b: "prf", ratio: 0.3 }, { a: "rsh", b: "tak", ratio: 0.3 }],
    facets: [
      { k: "speed", adj: "Speed", noun: "Bend Rusher", note: "Around the tackle before he's set.", keys: ["prf", "spd", "acc", "agi"] },
      { k: "power", adj: "Power", noun: "Bull Rusher", note: "Walks the tackle back into the quarterback.", keys: ["prp", "str"] },
      { k: "run", adj: "Edge-Setting", noun: "Run Stopper", note: "Nothing gets outside him.", keys: ["rsh", "tak"] },
      { k: "motor", adj: "High-Motor", noun: "Chaser", note: "Never out of a play.", keys: ["pur", "awr"] },
      { k: "drop", adj: "Stand-Up", noun: "Hybrid Backer", note: "Rushes one down, covers the next.", keys: ["zon", "bsk"] },
    ],
    plain: "Complete Edge",
    starters: [
      { note: "Light and explosive off the edge.", ht: 75, wt: 0.1, arm: 0.9, skill: [45, 10, 10, 30, 5], body: [25, 40, 30, 5] },
      { note: "Heavy hands and raw power.", ht: 77, wt: 0.9, arm: 0.6, skill: [10, 45, 30, 10, 5], body: [15, 25, 10, 50] },
      { note: "Sets the edge on every down.", ht: 76, wt: 0.8, arm: 0.8, skill: [10, 30, 45, 10, 5], body: [15, 25, 15, 45] },
      { note: "Stands up, rushes and drops.", ht: 74, wt: 0.15, arm: 0.6, skill: [35, 5, 10, 15, 35], body: [35, 30, 25, 10] },
      { note: "Speed to power. Two ways to get there.", ht: 77, wt: 0.5, arm: 0.8, skill: [40, 35, 10, 10, 5], body: [20, 35, 15, 30] },
      { note: "Stout against the run and never out of a play.", ht: 76, wt: 0.5, arm: 0.6, skill: [25, 20, 25, 20, 10], body: [25, 25, 20, 30] },
    ],
    scale: 0.83,
  },
  LB: {
    pos: "LB",
    name: "Linebacker",
    groups: [PHYS(), { k: "men", name: "Mental", attrs: ["awr", "pur"] }, { k: "run", name: "Run defense", attrs: ["tak", "rsh"] }, { k: "cov", name: "Coverage", attrs: ["zon", "man", "bsk"] }, { k: "blz", name: "Blitz", attrs: ["bli", "prf"] }],
    height: [71, 77],
    wt: [[215, 245], [230, 260]],
    links: [...BODY_LINKS, { a: "tak", b: "rsh", ratio: 0.3 }, { a: "zon", b: "man", ratio: 0.3 }, { a: "bli", b: "prf", ratio: 0.3 }],
    facets: [
      { k: "thump", adj: "Downhill", noun: "Thumper", note: "Fills the hole and finishes the tackle.", keys: ["tak", "rsh", "str"] },
      { k: "cover", adj: "Coverage", noun: "Coverage Backer", note: "Runs with backs and tight ends.", keys: ["zon", "man", "bsk", "spd"] },
      { k: "blitz", adj: "Blitzing", noun: "Pressure Backer", note: "Sent after the quarterback and gets there.", keys: ["bli", "prf", "acc"] },
      { k: "mind", adj: "Instinctive", noun: "Field General", note: "A step ahead of the play.", keys: ["awr", "pur"] },
    ],
    plain: "Three-Down Backer",
    starters: [
      { note: "Heavy and downhill against the run.", ht: 74, wt: 0.9, arm: 0.6, skill: [55, 5, 15, 25], body: [20, 25, 10, 45] },
      { note: "Light and fast in space.", ht: 73, wt: 0.1, arm: 0.7, skill: [15, 50, 5, 30], body: [40, 25, 25, 10] },
      { note: "Lives in the backfield.", ht: 75, wt: 0.5, arm: 0.7, skill: [30, 5, 50, 15], body: [25, 40, 15, 20] },
      { note: "Calls the defense and is never out of place.", ht: 74, wt: 0.5, arm: 0.5, skill: [35, 10, 10, 45], body: [25, 25, 25, 25] },
      { note: "Chases everything down and covers when he gets there.", ht: 73, wt: 0.25, arm: 0.5, skill: [15, 35, 10, 40], body: [40, 30, 20, 10] },
      { note: "Stops the run, covers, blitzes.", ht: 75, wt: 0.5, arm: 0.6, skill: [30, 25, 20, 25], body: [25, 25, 20, 30] },
    ],
    scale: 0.74,
  },
  CB: {
    pos: "CB",
    name: "Cornerback",
    groups: [PHYS(), { k: "men", name: "Mental", attrs: ["awr"] }, { k: "cov", name: "Coverage", attrs: ["man", "zon", "prs"] }, { k: "ball", name: "Ball skills", attrs: ["bsk"] }, { k: "sup", name: "Run support", attrs: ["tak", "pur", "bli"] }],
    height: [68, 75],
    wt: [[170, 195], [190, 215]],
    links: [...BODY_LINKS, { a: "man", b: "prs", ratio: 0.25 }, { a: "zon", b: "bsk", ratio: 0.25 }, { a: "tak", b: "pur", ratio: 0.3 }],
    facets: [
      { k: "man", adj: "Sticky", noun: "Shadow Corner", note: "Follows the best receiver all day.", keys: ["man", "agi", "acc"] },
      { k: "zone", adj: "Instinctive", noun: "Zone Corner", note: "Reads the quarterback and jumps the throw.", keys: ["zon", "awr"] },
      { k: "press", adj: "Physical", noun: "Press Corner", note: "Wins at the line and tackles.", keys: ["prs", "str", "tak"] },
      { k: "ball", adj: "Ball-Hawking", noun: "Playmaker", note: "If he gets a hand on it, it's his.", keys: ["bsk"] },
      { k: "speed", adj: "Track-Speed", noun: "Burner", note: "Nobody runs by him.", keys: ["spd"] },
    ],
    plain: "Complete Corner",
    starters: [
      { note: "Quick feet in man coverage.", ht: 71, wt: 0.2, arm: 0.6, skill: [50, 20, 10, 20], body: [30, 30, 35, 5] },
      { note: "Eyes on the quarterback.", ht: 72, wt: 0.5, arm: 0.6, skill: [10, 50, 10, 30], body: [30, 30, 25, 15] },
      { note: "Tall and long. Jams them at the line.", ht: 74, wt: 0.8, arm: 1, skill: [40, 10, 45, 5], body: [25, 25, 15, 35] },
      { note: "Takes the ball away.", ht: 72, wt: 0.4, arm: 0.9, skill: [10, 35, 5, 50], body: [30, 30, 30, 10] },
      { note: "The fastest man on the field.", ht: 71, wt: 0.05, arm: 0.5, skill: [45, 25, 10, 20], body: [50, 25, 20, 5] },
      { note: "Plays any coverage you call.", ht: 72, wt: 0.5, arm: 0.5, skill: [30, 25, 20, 25], body: [30, 25, 25, 20] },
    ],
    scale: 0.85,
  },
  S: {
    pos: "S",
    name: "Safety",
    groups: [PHYS(), { k: "men", name: "Mental", attrs: ["awr", "pur"] }, { k: "cov", name: "Coverage", attrs: ["zon", "man", "bsk", "prs"] }, { k: "box", name: "In the box", attrs: ["tak", "rsh", "bli"] }],
    height: [69, 76],
    wt: [[185, 210], [205, 230]],
    links: [...BODY_LINKS, { a: "zon", b: "bsk", ratio: 0.25 }, { a: "tak", b: "rsh", ratio: 0.3 }, { a: "man", b: "prs", ratio: 0.25 }],
    facets: [
      { k: "center", adj: "Rangy", noun: "Center Fielder", note: "Covers the deep middle sideline to sideline.", keys: ["zon", "spd", "bsk"] },
      { k: "box", adj: "Hard-Hitting", noun: "Box Safety", note: "An extra linebacker who hits like one.", keys: ["tak", "rsh", "str", "bli"] },
      { k: "match", adj: "Versatile", noun: "Matchup Safety", note: "Covers tight ends and slot receivers man to man.", keys: ["man", "prs", "agi", "acc"] },
      { k: "mind", adj: "Heady", noun: "Defensive Quarterback", note: "Always in the right place.", keys: ["awr", "pur"] },
    ],
    plain: "Complete Safety",
    starters: [
      { note: "Light and rangy over the top.", ht: 72, wt: 0.15, arm: 0.8, skill: [50, 10, 10, 30], body: [40, 30, 25, 5] },
      { note: "Heavy hitter near the line.", ht: 73, wt: 0.95, arm: 0.6, skill: [15, 50, 5, 30], body: [20, 25, 10, 45] },
      { note: "Man coverage on anyone.", ht: 72, wt: 0.3, arm: 0.6, skill: [35, 10, 45, 10], body: [30, 30, 30, 10] },
      { note: "Reads it before the snap.", ht: 72, wt: 0.5, arm: 0.5, skill: [35, 15, 10, 40], body: [30, 25, 20, 25] },
      { note: "Makes receivers think twice.", ht: 74, wt: 0.8, arm: 0.7, skill: [35, 45, 10, 10], body: [25, 25, 15, 35] },
      { note: "Deep, in the box or in the slot.", ht: 73, wt: 0.5, arm: 0.6, skill: [30, 25, 20, 25], body: [30, 25, 20, 25] },
    ],
    scale: 0.785,
  },
};

// ---------------------------------------------------------------- the machine

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const half = (x: number) => Math.round(x * 2) / 2;

function ranges(s: Spec, ht: number): { wt: [number, number]; arm: [number, number] } {
  const t = clamp((ht - s.height[0]) / (s.height[1] - s.height[0]), 0, 1);
  const wt: [number, number] = [Math.round(lerp(s.wt[0][0], s.wt[1][0], t)), Math.round(lerp(s.wt[0][1], s.wt[1][1], t))];
  // Arm length runs about 42% of height, give or take an inch and a half.
  return { wt, arm: [half(ht * 0.42 - 1.25), half(ht * 0.42 + 1.75)] };
}

/** How well this body suits an attribute, −1 (worst) … 1 (best). 0 for attributes that don't care about size. */
export function suit(s: Spec, k: string, body: Body): number {
  const l = LEAN[k as K];
  if (!l) return 0;
  const r = ranges(s, body.ht);
  const h = clamp(((body.ht - s.height[0]) / (s.height[1] - s.height[0])) * 2 - 1, -1, 1);
  const w = clamp(((body.wt - r.wt[0]) / Math.max(1, r.wt[1] - r.wt[0])) * 2 - 1, -1, 1);
  const a = clamp(((body.arm - r.arm[0]) / Math.max(0.5, r.arm[1] - r.arm[0])) * 2 - 1, -1, 1);
  return clamp((l[0] * h + l[1] * w + l[2] * a) / (Math.abs(l[0]) + Math.abs(l[1]) + Math.abs(l[2])), -1, 1);
}

/** Points for one step up to rating `r`. Cheap in the 50s, steep in the 90s. */
const step = (r: number) => 1 + ((Math.max(50, r) - 50) / 10) ** 2 * 0.35;
/** Running total of `step` so a cost is one subtraction. */
const STEPS: number[] = [];
for (let r = 0, t = 0; r <= 100; r++) STEPS.push((t += r > 25 ? step(r) : 0));

function makeTable(s: Spec): BuilderTable {
  const attrs = s.groups.flatMap((g) => g.attrs);
  const w = OVR_WEIGHTS[s.pos] as Partial<Record<string, number>>;
  /** What an attribute costs next to the others: the ones that make the overall cost more. */
  const dear = (k: string) => 0.35 + 6.5 * (w[k] ?? 0);
  const floor = (k: string, body: Body) => Math.round(52 + 5 * suit(s, k, body));
  const max = (k: string, body: Body) => (LEAN[k as K] ? Math.min(99, Math.round(95 + 7 * suit(s, k, body))) : 99);
  const cost = (k: string, from: number, to: number, body: Body) => {
    if (to <= from) return 0;
    const a = clamp(Math.round(from), 25, 99);
    const b = clamp(Math.round(to), 25, 99);
    return Math.round(((STEPS[b] as number) - (STEPS[a] as number)) * dear(k) * (1 - 0.2 * suit(s, k, body)) * s.scale * 10) / 10;
  };
  const overall = (r: Ratings) => ovrFrom(s.pos, r as Attrs);

  /** How far each facet was pushed, 0…1, against what this body allows. */
  const pushes = (b: Build) =>
    s.facets.map((f) => {
      let t = 0;
      for (const k of f.keys) {
        const lo = floor(k, b.body);
        t += clamp(((b.ceil[k] ?? lo) - lo) / Math.max(1, 99 - lo), 0, 1);
      }
      return { f, v: t / f.keys.length };
    });
  const archetype = (b: Build) => {
    if (b.pie?.open) return openName(table, b);
    if (b.pie) return nameOf(b);
    // A player made before pies: named from where his points went.
    const p = pushes(b).sort((x, y) => y.v - x.v);
    const [a, c] = [p[0], p[1]];
    if (!a || a.v < 0.25) return { name: s.plain, note: "Nothing stands out yet. Spend some points." };
    const mean = p.reduce((t, x) => t + x.v, 0) / p.length;
    // Everything pushed about the same: he's the complete version.
    if (a.v - (p[p.length - 1]?.v ?? 0) < 0.1 && mean > 0.5) return { name: s.plain, note: "Good at everything the position asks." };
    if (c && c.v >= a.v * 0.8 && c.v > mean) return { name: `${c.f.adj} ${a.f.noun}`, note: `${a.f.note} ${c.f.note}` };
    return { name: a.f.noun, note: a.f.note };
  };

  const like = (b: Build) => {
    const pool = LIKE[s.pos] ?? [];
    const keys = LIKE_KEYS[s.pos];
    return pool
      .map((row) => {
        // Shape, not size of rating: what each is best at compared with his own average, on the ratings the real player has.
        const use = keys.map((_, i) => i).filter((i) => (row[3][i] ?? -1) >= 0);
        const shape = (v: number[]) => {
          const m = v.reduce((t, x) => t + x, 0) / Math.max(1, v.length);
          return v.map((x) => x - m);
        };
        const me = shape(use.map((i) => b.ceil[keys[i] as string] ?? 60));
        const him = shape(use.map((i) => row[3][i] as number));
        let d = 0;
        for (let i = 0; i < me.length; i++) d += ((me[i] as number) - (him[i] as number)) ** 2;
        d = d / Math.max(1, me.length) * 12 + ((row[1] - b.body.ht) * 2.2) ** 2 + ((row[2] - b.body.wt) * 0.45) ** 2;
        return { n: row[0], d };
      })
      .sort((x, y) => x.d - y.d)
      .slice(0, 3)
      .map((x) => x.n);
  };

  const start = (b: Build, age: number): Ratings => {
    // A senior in high school has about a third of his skill and over half of his athleticism; all of it by 26.
    const t = clamp((age - 18) / 8, 0, 1);
    const out: Ratings = {};
    for (const k of attrs) {
      const lo = b.open ? Math.min(floor(k, b.body), b.ceil[k] ?? 45) : floor(k, b.body);
      const hi = Math.max(lo, b.ceil[k] ?? lo);
      const phys = k === "spd" || k === "acc" || k === "agi" || k === "str";
      const f = phys ? lerp(0.5, 1, Math.min(1, t * 1.6)) : lerp(0.2, 1, t);
      out[k] = Math.round(lo + (hi - lo) * f - (age < 26 ? (phys ? 0 : 4) * (1 - t) : 0));
      out[k] = clamp(out[k] as number, 25, hi);
    }
    return out;
  };

  // Points spent for him go a little further into what the position's overall is made of.
  const heavy = Math.max(...attrs.map((k) => w[k] ?? 0));
  const lean = Object.fromEntries(attrs.map((k) => [k, 0.9 + (0.18 * (w[k] ?? 0)) / heavy]));

  const table: BuilderTable = {
    pos: s.pos,
    name: s.name,
    groups: s.groups,
    attrName: Object.fromEntries(attrs.map((k) => [k, ATTR_LABEL[k]])),
    attrNote: Object.fromEntries(attrs.map((k) => [k, ATTR_NOTE[k] ?? ""])),
    height: s.height,
    weight: (ht) => ranges(s, ht).wt,
    arm: (ht) => ranges(s, ht).arm,
    floor,
    max,
    cost,
    links: s.links,
    pool: POOL,
    open: { side: 1.4, offside: 0.7, every: 0.15, body: 0.02, price: [1, 0.35], legs: 1, scale: [1, 0], ...OPEN[s.pos] },
    pies: { skill: SKILL[s.pos], body: bodyOf(s.pos), sets: { skill: skillSets(SKILL[s.pos].map((x) => x.k), SETS[s.pos].rest, SETS[s.pos].skip), body: BODY_SETS }, badges: badgeSlices(s.pos), soft: { least: 0.3, most: 0.55, aim: 94 }, share: 0.88 },
    fill(b) {
      return fill(this, b, lean);
    },
    overall,
    archetype,
    effects: (id, tier) => effectsOf(s.pos, id, tier),
    fills: (slice) => fillsFrom(s.pos, slice),
    lasts: (tier) => `${HEAT_DOWNS[Math.max(1, tier) - 1]} snaps`,
    unlocks: (k) => [...badgeUnlocks(s.pos, k), ...animUnlocks(s.pos, k), ...(UNLOCKS[s.pos]?.[k] ?? [])].sort((a, b) => a.at - b.at),
    like,
    starters: [],
    start: (b, age) => (b.pie?.open ? shapedStart(table, b, start(b, age)) : start(b, age)),
  };
  let made: BuilderTable["starters"] | null = null;
  Object.defineProperty(table, "starters", {
    enumerable: true,
    get: () =>
      (made ??= s.starters.map((st) => {
        const r = ranges(s, st.ht);
        const body: Body = { ht: st.ht, wt: Math.round(lerp(r.wt[0], r.wt[1], st.wt)), arm: half(lerp(r.arm[0], r.arm[1], st.arm)), hand: "right" };
        const pie: Pie = { skill: Object.fromEntries(table.pies.skill.map((x, i) => [x.k, st.skill[i]!])), body: Object.fromEntries(table.pies.body.map((x, i) => [x.k, st.body[i]!])) };
        const build = table.fill({ pos: s.pos, body, ceil: {}, pie });
        return { name: archetype(build).name, note: st.note, build };
      })),
  });
  return table;
}

/** More markers beside a slider than the badges give (animation sets add theirs here). */
export const UNLOCKS: Partial<Record<FootballPos, Record<string, { at: number; kind: "animation" | "badge" | "ability"; label: string }[]>>> = {};

/** The attributes `like` compares on, per position (the order of the numbers in like-data.ts). */
export const LIKE_KEYS: Record<FootballPos, K[]> = Object.fromEntries((Object.keys(SPECS) as FootballPos[]).map((p) => [p, SPECS[p].groups.flatMap((g) => g.attrs)])) as Record<FootballPos, K[]>;

// ---------------------------------------------------------------- helpers the builder screen can use

/** The floor of every attribute once links are counted: raising `a` lifts `b`'s floor. */
export function floorsOf(t: BuilderTable, b: Build): Ratings {
  const out: Ratings = {};
  for (const g of t.groups) for (const k of g.attrs) out[k] = t.floor(k, b.body);
  const base = { ...out };
  for (const l of t.links) {
    const lift = Math.max(0, (b.ceil[l.a] ?? (base[l.a] as number)) - (base[l.a] as number)) * l.ratio;
    out[l.b] = Math.min(t.max(l.b, b.body), Math.max(out[l.b] as number, Math.round((base[l.b] as number) + lift)));
  }
  return out;
}

/** Points this build has spent. Points a link gave for free are not charged. */
export function spentOf(t: BuilderTable, b: Build): number {
  const fl = floorsOf(t, b);
  let sum = 0;
  for (const k of Object.keys(fl)) sum += t.cost(k, fl[k] as number, Math.max(fl[k] as number, b.ceil[k] ?? 0), b.body);
  return Math.round(sum * 10) / 10;
}

/** Make a build legal: every ceiling between its (linked) floor and this body's maximum, whole numbers. */
export function tidy(t: BuilderTable, b: Build): Build {
  const ceil: Ratings = {};
  for (const g of t.groups) for (const k of g.attrs) ceil[k] = Math.round(clamp(b.ceil[k] ?? 0, t.floor(k, b.body), t.max(k, b.body)));
  const fl = floorsOf(t, { ...b, ceil });
  for (const k of Object.keys(ceil)) ceil[k] = Math.max(ceil[k] as number, fl[k] as number);
  return { pos: b.pos, body: b.body, ceil };
}

/**
 * The open builder at each position (career/open.ts): the pool, and how much a role counts its own skills and the others. Found by
 * scripts/career-review/open-tune.ts: the most different builds whose overall stays within 5 points of the plain formula (3 on average).
 */
// (Dec 28, 2026: pools are 78% of what they were, so a finished player is great at about five of his twelve ratings, not nine. Every finished build is a 95 all the same.)
const OPEN: Record<FootballPos, { pool: number; lead: number; rest: number; body?: number; idle?: string[] }> = {
  // (`idle`: Football gameplay measured these at nothing, Dec 26: a corner is never sent, a quarterback hardly ever stripped, and so on.)
  QB: { pool: 1680, lead: 2, rest: 0.55, idle: ["bsc"] },
  RB: { pool: 1680, lead: 2, rest: 0.55 },
  // (His own formula already counts his legs.)
  WR: { pool: 1560, lead: 3.4, rest: 0.35, body: 0 },
  TE: { pool: 1620, lead: 2, rest: 0.55, idle: ["pbk"] },
  EDGE: { pool: 1440, lead: 2, rest: 0.55, idle: ["zon"] },
  LB: { pool: 1680, lead: 2.6, rest: 0.45 },
  CB: { pool: 1560, lead: 2.6, rest: 0.45, idle: ["bli"] },
  S: { pool: 1560, lead: 2, rest: 0.55, idle: ["bli", "prs"] },
};

let made: Record<FootballPos, BuilderTable> | null = null;
/** The eight tables (made once, on first use). */
export function tables(): Record<FootballPos, BuilderTable> {
  return (made ??= Object.fromEntries((Object.keys(SPECS) as FootballPos[]).map((p) => [p, makeTable(SPECS[p])])) as Record<FootballPos, BuilderTable>);
}
