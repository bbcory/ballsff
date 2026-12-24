/**
 * Career · Basketball engine — the badges: 41 skill badges in six groups and 5 signature abilities.
 *
 * Each badge changes ONE number in the played game, a different size at each rarity. The numbers themselves live
 * with the game (rebuild/nba/play/career.ts `FX`) and are read at one place each in sim.ts; this file is everything
 * around them: the name, what it does in plain words, what ratings (and sometimes what body) each rarity needs,
 * how it is earned, and what it costs in a loadout. The shared core adds progress, works out the rarity and keeps
 * the loadout (src/lib/career/math.ts); Legend also needs a feat in the pros (the core's rule).
 * Pure.
 */
import type { BadgeDef, Body, CareerPos, Level, Ratings, Tier } from "../../contract";
import { FX, SIGS, type BadgeId } from "@/lib/rebuild/nba/play/career";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import { overallOf } from "@/lib/rebuild/nba/ratings";
import { fineOf } from "@/lib/rebuild/nba/play/career";
import { badgeSlice } from "./slices";
import { addUnlocks, BADGE_SLICE } from "./tables";

type BodyNeed = NonNullable<BadgeDef["tiers"][number]["body"]>;
const RARITY = ["Bronze", "Silver", "Gold", "Elite", "Legend"];
/** Progress needed for each rarity. A badge he uses most nights reaches Gold in about two seasons. */
export const XP: [number, number, number, number, number] = [15, 60, 160, 340, 600];
const COST: BadgeDef["cost"] = [1, 2, 3, 4, 6];
const BIG_COST: BadgeDef["cost"] = [1, 2, 4, 5, 7];
/** Rating needed at each rarity from the Bronze one: +8, +15, +21, +26 (never over 97). */
const ladder = (b: number) => [b, b + 8, b + 15, b + 21, b + 26].map((v) => Math.min(97, v));

const pct = (v: number) => `${Math.round(v * 1000) / 10}%`;
const pts = (v: number) => `${Math.round(v * 1000) / 10}`;

interface Row {
  id: BadgeId;
  name: string;
  group: string;
  note: string;
  earn: string;
  /** Rating → the Bronze requirement (the rest follow the ladder). */
  need: Record<string, number>;
  body?: BodyNeed;
  /** What the number means, for the line under each rarity. */
  text: (v: number) => string;
  big?: true;
  positions?: CareerPos[];
}

const ROWS: Row[] = [
  // ── Shooting
  { id: "deadeye", name: "Deadeye", group: "sht", note: "A hand in his face bothers his jump shot less.", earn: "Make jump shots with a defender on you.", need: { mid: 68, tp: 64 }, text: (v) => `Contested jump shots lose ${pct(v)} less.`, big: true },
  { id: "catch", name: "Catch and Shoot", group: "sht", note: "Better on a set shot straight off a pass.", earn: "Make jump shots straight off the catch.", need: { tp: 66 }, text: (v) => `+${pts(v)} points of make chance off the catch.` },
  { id: "corner", name: "Corner Specialist", group: "sht", note: "Better from the corners.", earn: "Make corner threes.", need: { tp: 68 }, text: (v) => `+${pts(v)} on corner threes.` },
  { id: "limitless", name: "Limitless Range", group: "sht", note: "Deep threes fall off less.", earn: "Make threes from well behind the line.", need: { tp: 74 }, text: (v) => `Deep threes get back ${pct(v)} of what distance takes.`, big: true },
  { id: "pullup", name: "Pull-Up Shooter", group: "sht", note: "Shooting on the move costs him less.", earn: "Make jump shots off the dribble.", need: { mid: 68, hnd: 62 }, text: (v) => `Gets back ${pct(v)} of the penalty for shooting on the move.` },
  { id: "clutch", name: "Clutch Shooter", group: "sht", note: "Better in the last two minutes of a close game.", earn: "Make shots in the last two minutes of games within five.", need: { mid: 66, ft: 66 }, text: (v) => `+${pts(v)} on every shot in the last 2:00 of a game within five.`, big: true },
  { id: "window", name: "Pure Release", group: "sht", note: "A bigger timing window on his release.", earn: "Hit perfect releases.", need: { tp: 68, ft: 70 }, text: (v) => `The perfect window is ${Math.round(v * 2 * 16.7)} thousandths of a second wider.` },
  { id: "ftace", name: "Free Throw Ace", group: "sht", note: "Better at the line.", earn: "Make free throws.", need: { ft: 72 }, text: (v) => `+${pts(v)} on free throws.` },
  { id: "middy", name: "Middy Magician", group: "sht", note: "Better from mid-range.", earn: "Make mid-range jump shots.", need: { mid: 70 }, text: (v) => `+${pts(v)} on mid-range jump shots.` },
  // ── Finishing
  { id: "acrobat", name: "Acrobat", group: "fin", note: "A defender in the way bothers his lay-up less.", earn: "Make lay-ups with a defender on you.", need: { lay: 68 }, text: (v) => `Contested lay-ups lose ${pct(v)} less.`, big: true },
  { id: "posterizer", name: "Posterizer", group: "fin", note: "Dunks on people.", earn: "Dunk, most of all over a defender.", need: { dnk: 72, vrt: 68 }, text: (v) => `+${pts(v)} on dunks with a defender in the way.` },
  { id: "contact", name: "Contact Finisher", group: "fin", note: "Fouled at the rim, it still goes in.", earn: "Draw fouls and finish through them.", need: { lay: 66, str: 60 }, text: (v) => `${pct(v)} of the misses he is fouled on at the rim go in anyway.` },
  { id: "lobfin", name: "Lob Catcher", group: "fin", note: "Finishes alley-oops.", earn: "Finish alley-oops.", need: { dnk: 68, vrt: 70 }, text: (v) => `+${pts(v)} on alley-oops.` },
  { id: "putback", name: "Putback Boss", group: "fin", note: "Scores right off his own offensive rebound.", earn: "Score straight after your own offensive rebound.", need: { cls: 66, orb: 64 }, text: (v) => `+${pts(v)} at the rim right after his own offensive rebound.` },
  { id: "floater", name: "Float Game", group: "fin", note: "Runners and floaters from 5 to 11 feet.", earn: "Make shots on the move from 5 to 11 feet.", need: { lay: 66, cls: 62 }, text: (v) => `+${pts(v)} on the move from 5 to 11 feet.` },
  { id: "hook", name: "Post Hook", group: "fin", note: "Scores over a man on his back.", earn: "Score from the post.", need: { pst: 68 }, body: { minHt: 77 }, text: (v) => `+${pts(v)} on post shots.` },
  { id: "foulmagnet", name: "Foul Magnet", group: "fin", note: "Gets to the line more.", earn: "Shoot free throws.", need: { lay: 64, str: 62 }, text: (v) => `Fouled on shots ${pct(v)} more often.` },
  { id: "fastbreak", name: "Fast Break Finisher", group: "fin", note: "Finishes on the break.", earn: "Score at the rim on the break.", need: { spd: 70, lay: 64 }, text: (v) => `+${pts(v)} at the rim on the break.` },
  // ── Playmaking
  { id: "dimer", name: "Dimer", group: "ply", note: "His passes make shooters better.", earn: "Get assists.", need: { pac: 68, vsn: 66 }, text: (v) => `Teammates get +${pts(v)} on shots off his pass.`, big: true },
  { id: "ankle", name: "Ankle Breaker", group: "ply", note: "A well-timed dribble move freezes his man longer.", earn: "Beat your man with a timed move.", need: { hnd: 72 }, text: (v) => `A timed move freezes his defender ${Math.round(v * 16.7)} thousandths of a second longer.`, big: true },
  { id: "tight", name: "Tight Handles", group: "ply", note: "Harder to strip.", earn: "Play games without losing the ball.", need: { hnd: 68 }, text: (v) => `${pct(v)} fewer strips.` },
  { id: "needle", name: "Needle Threader", group: "ply", note: "Fewer of his passes get picked off.", earn: "Complete passes that lead to good shots.", need: { pac: 70 }, text: (v) => `${pct(v)} fewer passes picked off.` },
  { id: "quick", name: "Quick First Step", group: "ply", note: "A longer burst out of a dribble move.", earn: "Beat your man off the dribble.", need: { acc: 70, swb: 66 }, text: (v) => `The first step out of a move lasts ${pct(v)} longer.` },
  { id: "floor", name: "Floor General", group: "ply", note: "Everyone on his team shoots a little better with him out there.", earn: "Get assists and win.", need: { vsn: 72 }, text: (v) => `Every teammate's shot gets +${pts(v)} while he is on the floor.`, big: true },
  { id: "lobpass", name: "Lob Passer", group: "ply", note: "His lobs get there.", earn: "Throw alley-oops.", need: { pac: 66, vsn: 68 }, text: (v) => `${pct(v)} fewer lobs picked off.` },
  // ── Defense
  { id: "clamps", name: "Clamps", group: "def", note: "Quicker feet guarding the ball.", earn: "Force misses from the man you guard.", need: { pdf: 70 }, text: (v) => `${pct(v)} quicker guarding the ball.`, big: true },
  { id: "challenger", name: "Challenger", group: "def", note: "His contests bother shooters more.", earn: "Contest shots that miss.", need: { pdf: 66 }, text: (v) => `His contest counts as ${Math.round(v * 12)} inches closer.` },
  { id: "interceptor", name: "Interceptor", group: "def", note: "Longer reach into passing lanes.", earn: "Pick off passes.", need: { stl: 68 }, text: (v) => `${Math.round(v * 12)} inches more reach into passing lanes.` },
  { id: "pickpocket", name: "Pickpocket", group: "def", note: "Strips the ball more often.", earn: "Strip the ball handler.", need: { stl: 70 }, text: (v) => `+${pts(v)} on every reach.` },
  { id: "rimprot", name: "Rim Protector", group: "def", note: "Blocks more shots at the rim.", earn: "Block shots.", need: { blk: 68, idf: 66 }, body: { minHt: 78 }, text: (v) => `${pct(v)} more blocks at the rim.`, big: true },
  { id: "chase", name: "Chase-Down Artist", group: "def", note: "Blocks shots arriving on the run.", earn: "Block shots on the run.", need: { blk: 60, spd: 72, vrt: 68 }, text: (v) => `${pct(v)} more blocks when he arrives running.` },
  { id: "postlock", name: "Post Lockdown", group: "def", note: "Harder to score on in the post.", earn: "Force misses in the post.", need: { idf: 70, str: 66 }, body: { minWt: 215 }, text: (v) => `Post shots against him lose ${pts(v)}.` },
  { id: "braces", name: "Ankle Braces", group: "def", note: "Dribble moves freeze him for less time.", earn: "Stay in front of your man all game.", need: { pdf: 68, acc: 64 }, text: (v) => `Shakes off ${pct(v)} of a dribble move's freeze.` },
  // ── Rebounding
  { id: "rebchaser", name: "Rebound Chaser", group: "reb", note: "Gets to more rebounds at both ends.", earn: "Rebound.", need: { drb: 66, orb: 60 }, text: (v) => `Rebounds as if both rebound ratings were ${Math.round(v / 0.45)} higher.`, big: true },
  { id: "boxout", name: "Box-Out Beast", group: "reb", note: "Finishes stops with the rebound.", earn: "Get defensive rebounds.", need: { drb: 70, str: 62 }, text: (v) => `Defensive rebounds as if the rating were ${Math.round(v / 0.45)} higher.` },
  { id: "worm", name: "Worm", group: "reb", note: "Slips in for offensive rebounds.", earn: "Get offensive rebounds.", need: { orb: 68 }, text: (v) => `Offensive rebounds as if the rating were ${Math.round(v / 0.45)} higher.` },
  // ── Physical
  { id: "motor", name: "Motor", group: "phy", note: "Tires more slowly.", earn: "Play heavy minutes.", need: { sta: 72 }, text: (v) => `Tires ${pct(v)} more slowly.` },
  { id: "brick", name: "Brick Wall", group: "phy", note: "His screens stop people.", earn: "Set screens that lead to baskets.", need: { str: 70 }, body: { minWt: 220 }, text: (v) => `A defender who runs into his screen is stopped for ${Math.round(v * 16.7)} thousandths of a second.` },
  { id: "immovable", name: "Immovable", group: "phy", note: "Wins body contact.", earn: "Score and rebound through contact inside.", need: { str: 76 }, body: { minWt: 235 }, text: (v) => `Plays ${Math.round(v)} strength points stronger when bodies meet.` },
  { id: "sprinter", name: "Sprinter", group: "phy", note: "Faster without the ball.", earn: "Run the floor.", need: { spd: 74 }, text: (v) => `${pct(v)} faster without the ball.` },
  { id: "hops", name: "Hops", group: "phy", note: "Gets up higher for contests and rebounds.", earn: "Dunk, block shots and rebound.", need: { vrt: 74 }, text: (v) => `Jumps ${pct(v)} higher.` },
];

const SIG_ROWS: Row[] = [
  { id: "sig.zone", name: "In the Zone", group: "sig", note: "Good plays heat him up. When it lights, his jump shot is on for 25 seconds.", earn: "Make jump shots.", need: { tp: 70, mid: 68 }, text: (v) => `While lit: +${pts(v)} on jump shots and a wider release window.` },
  { id: "sig.downhill", name: "Downhill", group: "sig", note: "When it lights, nobody stays in front of him for 25 seconds.", earn: "Score at the rim.", need: { lay: 70, swb: 68 }, text: (v) => `While lit: +${pts(v)} at the rim and ${pct(v)} faster with the ball.` },
  { id: "sig.lockin", name: "Lock In", group: "sig", note: "When it lights, the man he guards can't buy one for 25 seconds.", earn: "Get stops, steals and blocks.", need: { pdf: 72 }, text: (v) => `While lit: the man he guards loses ${pts(v)} on every shot.` },
  { id: "sig.maestro", name: "Maestro", group: "sig", note: "When it lights, every pass he throws is a good shot for 25 seconds.", earn: "Get assists.", need: { vsn: 72, pac: 70 }, text: (v) => `While lit: +${pts(v)} on shots off his pass, and his passes are rarely picked off.` },
  { id: "sig.glass", name: "Own the Glass", group: "sig", note: "When it lights, every rebound is his for 25 seconds.", earn: "Rebound.", need: { drb: 72, orb: 66 }, body: { minHt: 78 }, text: (v) => `While lit: rebounds as if both ratings were ${Math.round(v / 0.45)} higher, and putbacks drop.` },
];

function def(r: Row, kind: BadgeDef["kind"]): BadgeDef {
  const keys = Object.keys(r.need);
  const out: BadgeDef = {
    id: r.id,
    name: r.name,
    group: r.group,
    note: r.note,
    earn: r.earn,
    kind,
    tiers: [0, 1, 2, 3, 4].map((i) => {
      const need: Ratings = {};
      for (const k of keys) need[k] = ladder(r.need[k]!)[i]!;
      return { need, ...(r.body ? { body: r.body } : {}), text: r.text(FX[r.id][i]!), xp: XP[i]! };
    }),
    cost: kind === "signature" ? [0, 0, 0, 0, 0] : r.big ? BIG_COST : COST,
  };
  if (r.positions) out.positions = r.positions;
  return out;
}

/** Every basketball badge: skill badges first, then the signature abilities (one is picked, and it costs no loadout points). */
export const BADGES: BadgeDef[] = [...ROWS.map((r) => def(r, "skill")), ...SIG_ROWS.map((r) => def(r, "signature"))];
export const BADGE_BY_ID = new Map(BADGES.map((b) => [b.id, b]));
export const BADGE_GROUPS: { k: string; name: string }[] = [
  { k: "fin", name: "Finishing" },
  { k: "sht", name: "Shooting" },
  { k: "ply", name: "Playmaking" },
  { k: "def", name: "Defense" },
  { k: "reb", name: "Rebounding" },
  { k: "phy", name: "Physical" },
  { k: "sig", name: "Signature" },
];

for (const r of ROWS) BADGE_SLICE[r.id] = badgeSlice(r.group);

// The builder's markers: which rating opens which rarity of which badge.
for (const b of BADGES) b.tiers.forEach((t, i) => Object.entries(t.need).forEach(([k, at]) => addUnlocks(k, [{ at, kind: b.kind === "signature" ? "ability" : "badge", label: `${b.name} · ${RARITY[i]}` }])));

const bodyOk = (need: BodyNeed | undefined, b: Partial<Body>) =>
  !need || ((b.ht ?? 78) >= (need.minHt ?? 0) && (b.ht ?? 78) <= (need.maxHt ?? 999) && (b.wt ?? 215) >= (need.minWt ?? 0) && (b.wt ?? 215) <= (need.maxWt ?? 999) && (b.arm ?? (b.ht ?? 78) + 4) >= (need.minArm ?? 0));

/** The league's 14 skills spread over the 22 keys badge requirements use (a real player has no finer ratings). */
export function wide(r: Ratings): Ratings {
  if (r["lay"] !== undefined || r["ins"] === undefined) return r;
  const g = (k: string) => r[k] ?? 50;
  return { ...r, cls: g("ins"), lay: g("ins"), dnk: Math.round(g("ins") * 0.5 + g("ath") * 0.5), pst: g("ins"), swb: Math.round(g("hnd") * 0.5 + g("ath") * 0.5), pac: g("pas"), vsn: Math.round(g("pas") * 0.6 + g("iq") * 0.4), spd: g("ath"), acc: g("ath"), vrt: g("ath"), str: r["str"] ?? 70, sta: r["sta"] ?? 78 };
}

/**
 * A real player's badges from his ratings: the highest rarity whose requirements he meets, never Legend (that
 * takes a feat), and no more than fit the loadout a player of his overall would have. `r` is the 22 keys or the
 * league's 14.
 */
export function badgesOf(pos: CareerPos, r0: Ratings, body: Partial<Body> = {}, ovr?: number): Record<string, Tier> {
  const r = wide(r0);
  const have: { id: string; t: number; cost: number; fit: number }[] = [];
  for (const b of BADGES) {
    if (b.kind !== "skill" || (b.positions && !b.positions.includes(pos))) continue;
    let t = 0;
    for (let i = 0; i < 4; i++) {
      const x = b.tiers[i]!;
      if (!bodyOk(x.body, body) || !Object.entries(x.need).every(([k, v]) => (r[k] ?? 0) >= v)) break;
      t = i + 1;
    }
    if (!t) continue;
    // How far past the requirement he is: what he is best at goes on first.
    const top = b.tiers[t - 1]!;
    const fit = Object.entries(top.need).reduce((s, [k, v]) => s + (r[k] ?? 0) - v, 0) + t * 6;
    have.push({ id: b.id, t, cost: b.cost[t - 1]!, fit });
  }
  const o = ovr ?? 76;
  let left = 10 + Math.round(Math.max(0, o - 70) * 0.7);
  const out: Record<string, Tier> = {};
  for (const h of have.sort((a, b) => b.fit - a.fit)) {
    if (h.cost > left) continue;
    left -= h.cost;
    out[h.id] = h.t as Tier;
  }
  return out;
}

/** The same for a player in a game (rebuild/nba/play/career.ts asks through `setAutoBadges`). */
export function badgesOfPlayer(pl: PPlayer): Record<string, number> {
  const f = fineOf(pl);
  const r: Ratings = { ...pl.a, ...f, mid: pl.a.mid, tp: pl.a.tp, ft: pl.a.ft };
  return badgesOf(pl.p, r, { ht: pl.ht, wt: pl.wt ?? 195 + (pl.ht - 75) * 6.5 }, overallOf(pl.a, pl.p));
}

/**
 * Badge progress from what he did in a game. `did` is the grader's counts for the minutes played by hand, `line`
 * his whole stat line (so the engine's minutes count too, at a lower rate through the plain stats).
 */
export function badgeXp(did: Record<string, number>, line: Record<string, number>, won: boolean, sig?: string): Record<string, number> {
  const d = (k: string) => did[k] ?? 0;
  const s = (k: string) => line[k] ?? 0;
  const min48 = s("min48") || s("min");
  const raw: Record<BadgeId, number> = {
    deadeye: d("toughJ") * 3 + (s("fgm") - s("tpm")) * 0.1 + s("tpm") * 0.15,
    catch: d("catchMake") * 2.5 + s("tpm") * 0.3,
    corner: d("cornerMake") * 4 + s("tpm") * 0.15,
    limitless: d("deepMake") * 5 + s("tpm") * 0.15,
    pullup: d("pullMake") * 3 + (s("fgm") - s("tpm")) * 0.1,
    clutch: d("clutchMake") * 7,
    window: d("perfect") * 1.5 + s("tpm") * 0.1,
    ftace: s("ftm") * 0.6,
    middy: d("mid") * 2.5 + (s("fgm") - s("tpm")) * 0.12,
    acrobat: d("toughLay") * 3.5 + d("layup") * 0.8 + (s("fgm") - s("tpm")) * 0.12,
    posterizer: d("poster") * 8 + d("dunk") * 1.5,
    contact: d("drew") * 2 + d("and1") * 4 + s("fta") * 0.2,
    lobfin: d("oop") * 6,
    putback: d("putback") * 6 + s("orb") * 0.4,
    floater: d("floater") * 5,
    hook: d("post") * 4,
    foulmagnet: s("fta") * 0.55,
    fastbreak: d("breakMake") * 5,
    dimer: d("ast") * 1.2 + s("ast") * 0.5,
    ankle: d("beat") * 1.5 + d("ankles") * 3,
    tight: d("beat") * 0.5 + (min48 >= 15 && s("tov") <= 1 ? 3 : 0),
    needle: d("ast") * 0.6 + d("lookPaid") * 1 + s("ast") * 0.3,
    quick: d("beat") * 1.3,
    floor: s("ast") * 0.5 + (won ? 1.5 : 0),
    lobpass: d("lob") * 7,
    clamps: d("stop") * 2.5 + min48 * 0.02,
    challenger: d("stop") * 1.5 + d("help") * 2,
    interceptor: d("pick") * 6 + s("stl") * 0.8,
    pickpocket: (d("stl") - d("pick")) * 5 + s("stl") * 0.8,
    rimprot: d("blk") * 3 + s("blk") * 2,
    chase: d("chase") * 9,
    postlock: d("postStop") * 5,
    braces: d("defPlays") >= 6 && d("blownBy") === 0 ? 3 : d("stop") * 0.5,
    rebchaser: s("reb") * 0.55,
    boxout: (s("reb") - s("orb")) * 0.7,
    worm: s("orb") * 2,
    motor: min48 * 0.12,
    brick: d("screen") * 6,
    immovable: d("post") * 1.5 + (s("reb") - s("orb")) * 0.25 + d("drew") * 0.5,
    sprinter: d("breakMake") * 2.5 + min48 * 0.04,
    hops: d("dunk") * 1.5 + s("blk") * 1.5 + s("reb") * 0.12,
    "sig.zone": d("mid") + d("three") * 1.2 + s("tpm") * 0.3,
    "sig.downhill": d("layup") + d("dunk") * 1.2 + (s("fgm") - s("tpm")) * 0.2,
    "sig.lockin": d("stop") + d("stl") * 1.5 + d("blk") * 1.5 + s("stl") * 0.4 + s("blk") * 0.4,
    "sig.maestro": d("ast") * 1.2 + s("ast") * 0.4,
    "sig.glass": s("reb") * 0.45,
  };
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    const lit = SIGS.includes(k as BadgeId) && k === sig ? d(`badge:${k}`) * 10 : 0;
    if (v + lit > 0.05) out[k] = Math.round((v + lit) * 100) / 100;
  }
  return out;
}

/**
 * How much a game's badge progress counts at each level: the same weights the world gives a game's growth
 * (world/sim.ts `GROWTH`), so five high school games, a college season and a pro season are each worth about a
 * season. A badge he uses most nights is Gold-ready (160) in about two pro seasons, if his ratings are.
 */
export const XP_RATE: Record<Level, number> = { hs: 1.3, college: 0.6, pro: 0.2 };
export function atLevel(xp: Record<string, number>, level: Level): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(xp)) out[k] = Math.round(v * XP_RATE[level] * 100) / 100;
  return out;
}

/** Badge progress for a simmed game: the stat line is all there is. (`pos` is here for the world's call; every position earns the same way.) */
export const simBadgeXp = (_pos: CareerPos, stats: Record<string, number>, level: Level = "pro", won = false) => atLevel(badgeXp({}, stats, won), level);
