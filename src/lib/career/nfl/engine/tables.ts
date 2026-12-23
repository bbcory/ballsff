/**
 * Career · Football · the builder tables. One `BuilderTable` per position, all made by the same small machine from
 * the specs below, so every position follows the same rules:
 *
 *   - Body (height, weight, arm) sets each attribute's MAXIMUM and what each point COSTS. A light man can buy more
 *     speed and buys it cheaper; a heavy man the same for power. Skill that has nothing to do with size has no limit.
 *   - Every attribute starts at a floor. One pool of points (POOL, the same for everybody) buys ceilings; each point
 *     costs more the higher the rating, and attributes that count for more of the position's overall cost more.
 *   - Linked attributes pull each other's floor up (a fast man is not slow off the line).
 *   - The archetype is named from where the points went, never picked.
 *
 * Ratings are on Rebuild's own 25 to 99 scale and `overall` is Rebuild's own formula (positions.ts `ovrFrom`), so a
 * created 85 is the same 85 a real player is. Pure and fast: the builder screen calls these on every slider move.
 */
import { ATTR_LABEL, OVR_WEIGHTS, ovrFrom } from "@/lib/rebuild/positions";
import type { AttrKey, Attrs } from "@/lib/rebuild/types";
import type { Body, Build, BuilderTable, FootballPos, Ratings } from "../../contract";
import { animUnlocks } from "./anims";
import { badgeUnlocks } from "./badges";
import { LIKE } from "./like-data";

/** Points everyone gets. Costs are scaled per position (`scale`) so the same pool buys the same quality of player everywhere. */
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
  name: string;
  note: string;
  ht: number;
  /** Where in the allowed range for that height: 0 lightest … 1 heaviest; same for arm length. */
  wt: number;
  arm: number;
  /** Facets to lean into, first one most. */
  lean: string[];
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
      { name: "Field General", note: "Smart, accurate, always on time.", ht: 75, wt: 0.5, arm: 0.5, lean: ["mind", "pocket"] },
      { name: "Gunslinger", note: "Big frame, big arm, deep shots.", ht: 77, wt: 0.7, arm: 0.8, lean: ["arm", "pocket"] },
      { name: "Scrambler", note: "Light and quick. Makes plays outside the pocket.", ht: 73, wt: 0.15, arm: 0.4, lean: ["run", "arm"] },
      { name: "Pocket Surgeon", note: "Short and medium throws that never miss.", ht: 76, wt: 0.5, arm: 0.5, lean: ["pocket", "mind"] },
      { name: "Dual Threat", note: "Runs like a back and still hits his throws.", ht: 75, wt: 0.3, arm: 0.5, lean: ["run", "pocket"] },
      { name: "Cannon", note: "The strongest arm you can build.", ht: 78, wt: 0.9, arm: 1, lean: ["arm", "mind"] },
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
      { name: "Speed Back", note: "Light and fast. Built for the long one.", ht: 69, wt: 0.15, arm: 0.5, lean: ["speed", "shift"] },
      { name: "Power Back", note: "Heavy and hard to bring down.", ht: 72, wt: 0.9, arm: 0.5, lean: ["power", "eyes"] },
      { name: "Elusive Back", note: "Jukes and spins in a phone booth.", ht: 68, wt: 0.3, arm: 0.5, lean: ["shift", "eyes"] },
      { name: "Third-Down Back", note: "Catches everything and picks up the blitz.", ht: 70, wt: 0.4, arm: 0.8, lean: ["catch", "shift"] },
      { name: "Workhorse", note: "Vision and power for 25 carries a game.", ht: 71, wt: 0.65, arm: 0.5, lean: ["eyes", "power"] },
      { name: "Slasher", note: "One cut and top speed.", ht: 71, wt: 0.35, arm: 0.5, lean: ["speed", "eyes"] },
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
      { name: "Deep Threat", note: "Light, fast, behind the defense.", ht: 71, wt: 0.1, arm: 0.5, lean: ["deep", "route"] },
      { name: "Route Runner", note: "Wins every break.", ht: 72, wt: 0.3, arm: 0.5, lean: ["route", "hands"] },
      { name: "Jump-Ball Winner", note: "Tall, long, strong at the catch.", ht: 77, wt: 0.75, arm: 0.9, lean: ["jump", "hands"] },
      { name: "Slot Machine", note: "Short, quick and slippery after the catch.", ht: 69, wt: 0.3, arm: 0.4, lean: ["yac", "route"] },
      { name: "Possession Receiver", note: "Reliable hands on third down.", ht: 74, wt: 0.55, arm: 0.7, lean: ["hands", "jump"] },
      { name: "Speed Slasher", note: "Fast, then faster with the ball.", ht: 71, wt: 0.25, arm: 0.5, lean: ["deep", "yac"] },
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
      { name: "Seam Stretcher", note: "Light and fast up the middle.", ht: 76, wt: 0.1, arm: 0.6, lean: ["seam", "hands"] },
      { name: "Blocking Tight End", note: "Heavy, strong, moves people.", ht: 78, wt: 0.95, arm: 0.8, lean: ["block", "hands"] },
      { name: "Safety Valve", note: "Big target with sure hands.", ht: 79, wt: 0.6, arm: 0.9, lean: ["hands", "block"] },
      { name: "Move Tight End", note: "Lines up anywhere and runs after the catch.", ht: 75, wt: 0.25, arm: 0.5, lean: ["yac", "seam"] },
      { name: "Complete Tight End", note: "Blocks and catches, every down.", ht: 77, wt: 0.6, arm: 0.6, lean: ["hands", "block", "seam"] },
      { name: "Red-Zone Target", note: "Tallest man on the field at the goal line.", ht: 80, wt: 0.5, arm: 1, lean: ["hands", "seam"] },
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
      { name: "Bend Rusher", note: "Light and explosive off the edge.", ht: 75, wt: 0.1, arm: 0.9, lean: ["speed", "motor"] },
      { name: "Bull Rusher", note: "Heavy hands and raw power.", ht: 77, wt: 0.9, arm: 0.6, lean: ["power", "run"] },
      { name: "Run Stopper", note: "Sets the edge on every down.", ht: 76, wt: 0.8, arm: 0.8, lean: ["run", "power"] },
      { name: "Hybrid Backer", note: "Stands up, rushes and drops.", ht: 74, wt: 0.15, arm: 0.6, lean: ["speed", "drop"] },
      { name: "Complete Edge", note: "Speed to power, and stout against the run.", ht: 77, wt: 0.5, arm: 0.8, lean: ["speed", "power", "run"] },
      { name: "Relentless", note: "Wins late with effort and angles.", ht: 76, wt: 0.4, arm: 0.6, lean: ["motor", "speed"] },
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
      { name: "Thumper", note: "Heavy and downhill against the run.", ht: 74, wt: 0.9, arm: 0.6, lean: ["thump", "mind"] },
      { name: "Coverage Backer", note: "Light and fast in space.", ht: 73, wt: 0.1, arm: 0.7, lean: ["cover", "mind"] },
      { name: "Pressure Backer", note: "Lives in the backfield.", ht: 75, wt: 0.5, arm: 0.7, lean: ["blitz", "thump"] },
      { name: "Field General", note: "Calls the defense and is never out of place.", ht: 74, wt: 0.5, arm: 0.5, lean: ["mind", "thump"] },
      { name: "Sideline to Sideline", note: "Chases everything down.", ht: 73, wt: 0.25, arm: 0.5, lean: ["mind", "cover"] },
      { name: "Three-Down Backer", note: "Stops the run, covers, blitzes.", ht: 75, wt: 0.5, arm: 0.6, lean: ["thump", "cover", "blitz"] },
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
      { name: "Shadow Corner", note: "Quick feet in man coverage.", ht: 71, wt: 0.2, arm: 0.6, lean: ["man", "speed"] },
      { name: "Zone Corner", note: "Eyes on the quarterback.", ht: 72, wt: 0.5, arm: 0.6, lean: ["zone", "ball"] },
      { name: "Press Corner", note: "Tall and long. Jams them at the line.", ht: 74, wt: 0.8, arm: 1, lean: ["press", "man"] },
      { name: "Ball Hawk", note: "Takes the ball away.", ht: 72, wt: 0.4, arm: 0.9, lean: ["ball", "zone"] },
      { name: "Slot Corner", note: "Short, quick, tackles and blitzes.", ht: 69, wt: 0.4, arm: 0.4, lean: ["man", "press"] },
      { name: "Burner", note: "The fastest man on the field.", ht: 71, wt: 0.05, arm: 0.5, lean: ["speed", "ball"] },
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
      { name: "Center Fielder", note: "Light and rangy over the top.", ht: 72, wt: 0.15, arm: 0.8, lean: ["center", "mind"] },
      { name: "Box Safety", note: "Heavy hitter near the line.", ht: 73, wt: 0.95, arm: 0.6, lean: ["box", "mind"] },
      { name: "Matchup Safety", note: "Man coverage on anyone.", ht: 72, wt: 0.3, arm: 0.6, lean: ["match", "center"] },
      { name: "Defensive Quarterback", note: "Reads it before the snap.", ht: 72, wt: 0.5, arm: 0.5, lean: ["mind", "center"] },
      { name: "Enforcer", note: "Makes receivers think twice.", ht: 74, wt: 0.8, arm: 0.7, lean: ["box", "center"] },
      { name: "Complete Safety", note: "Deep, in the box or in the slot.", ht: 73, wt: 0.5, arm: 0.6, lean: ["center", "box", "match"] },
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
      const lo = floor(k, b.body);
      const hi = Math.max(lo, b.ceil[k] ?? lo);
      const phys = k === "spd" || k === "acc" || k === "agi" || k === "str";
      const f = phys ? lerp(0.5, 1, Math.min(1, t * 1.6)) : lerp(0.2, 1, t);
      out[k] = Math.round(lo + (hi - lo) * f - (age < 26 ? (phys ? 0 : 4) * (1 - t) : 0));
      out[k] = clamp(out[k] as number, 25, hi);
    }
    return out;
  };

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
    overall,
    archetype,
    unlocks: (k) => [...badgeUnlocks(s.pos, k), ...animUnlocks(s.pos, k), ...(UNLOCKS[s.pos]?.[k] ?? [])].sort((a, b) => a.at - b.at),
    like,
    starters: [],
    start,
  };
  table.starters = s.starters.map((st) => ({ name: st.name, note: st.note, build: solve(table, s, st) }));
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
 * Spend the whole pool the way a starter build describes: the facets it leans into get pushed hardest, the
 * attributes that make the overall come next, and the rest get what is left. Done by raising a water line until
 * the pool is gone, so every starter costs the same and is as good as its body allows.
 */
function solve(t: BuilderTable, s: Spec, st: Starter): Build {
  const r = ranges(s, st.ht);
  const body: Body = { ht: st.ht, wt: Math.round(lerp(r.wt[0], r.wt[1], st.wt)), arm: half(lerp(r.arm[0], r.arm[1], st.arm)), hand: "right" };
  const w = OVR_WEIGHTS[s.pos] as Partial<Record<string, number>>;
  const attrs = s.groups.flatMap((g) => g.attrs);
  const off: Record<string, number> = {};
  for (const k of attrs) off[k] = (w[k] ?? 0) > 0 ? -3 : -16;
  st.lean.forEach((id, i) => {
    for (const k of s.facets.find((f) => f.k === id)?.keys ?? []) off[k] = Math.max(off[k] as number, i === 0 ? 6 : i === 1 ? 3 : 1);
  });
  const at = (line: number): Build => tidy(t, { pos: s.pos, body, ceil: Object.fromEntries(attrs.map((k) => [k, line + (off[k] as number)])) });
  let [lo, hi] = [40, 130];
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (spentOf(t, at(mid)) > POOL) hi = mid;
    else lo = mid;
  }
  // Whole ratings leave a few points over: put them where the build leans.
  const b = at(Math.floor(lo * 4) / 4);
  const order = [...attrs].sort((x, y) => (off[y] as number) - (off[x] as number));
  for (let pass = 0; pass < 6; pass++)
    for (const k of order) {
      if ((b.ceil[k] as number) >= t.max(k, body)) continue;
      const next = tidy(t, { ...b, ceil: { ...b.ceil, [k]: (b.ceil[k] as number) + 1 } });
      if (spentOf(t, next) <= POOL) Object.assign(b.ceil, next.ceil);
    }
  return b;
}

let made: Record<FootballPos, BuilderTable> | null = null;
/** The eight tables (made once, on first use). */
export function tables(): Record<FootballPos, BuilderTable> {
  return (made ??= Object.fromEntries((Object.keys(SPECS) as FootballPos[]).map((p) => [p, makeTable(SPECS[p])])) as Record<FootballPos, BuilderTable>);
}
