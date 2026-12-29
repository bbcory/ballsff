/**
 * Career · Basketball engine — the animation sets: what he can unlock and choose from.
 *
 * Three kinds (PLAN.md): gated by ratings (a dunk package needs the dunk rating and the legs), chosen (one set is
 * on per slot; `CareerPlayer.anims` is slot → set id) and free (celebrations). `toGame` puts only the ones he really
 * qualifies for on the player (`cx.an`, slot → short id); the game (rebuild/nba/play/sim.ts) and the drawing
 * (components/rebuild/nba/gameday/player3d.ts, court3d.ts) read those short ids.
 *
 * With a pie, the better sets also ask for an archetype: a slice at least that big (`slice`). Every slice has its own,
 * so what a build can ever look like is settled by what he is, and the ratings and the body say when.
 *
 * Every set here changes something you can see or feel. What each one does is in HANDOFF.md (Part 6) and next to the
 * numbers in rebuild/nba/play/career.ts. Pure.
 */
import type { AnimSet, Body, CareerPlayer, Ratings } from "../../contract";
import { sliceOk } from "../../pie";
import { addUnlocks } from "./tables";

type Need = [slot: string, id: string, name: string, need: Ratings, body?: AnimSet["body"], slice?: AnimSet["slice"]];

const SLOTS: Record<string, string> = { jumper: "Jump shot release", dunk: "Dunks", layup: "Lay-ups", handles: "Dribble moves", post: "Post moves", pass: "Passes", block: "Blocks", celebrate: "Celebrations" };

const ROWS: Need[] = [
  // The release: slower is easier to time, faster is harder to get a hand on.
  ["jumper", "set", "Set Shot", {}],
  ["jumper", "standard", "Textbook", {}],
  ["jumper", "quick", "Quick Release", { mid: 78 }, undefined, { any: ["sht"], pct: 20 }],
  ["jumper", "lightning", "Lightning Release", { mid: 86, tp: 84 }, undefined, { any: ["sht"], pct: 30 }],
  // Dunks, in tiers.
  ["dunk", "one", "One-Hand Flush", { dnk: 60, vrt: 60 }],
  ["dunk", "two", "Two-Hand Power", { dnk: 64, str: 62 }],
  ["dunk", "tomahawk", "Tomahawk", { dnk: 80, vrt: 76 }, { minHt: 73 }, { any: ["fin", "vrt"], pct: 30 }],
  ["dunk", "windmill", "Windmill", { dnk: 90, vrt: 86 }, { minHt: 74 }, { any: ["fin"], pct: 40 }],
  // Lay-ups.
  ["layup", "glass", "Off the Glass", {}],
  ["layup", "fingerroll", "Finger Roll", { lay: 72 }],
  ["layup", "floater", "Floater", { lay: 74, cls: 68 }],
  ["layup", "euro", "Euro Step", { lay: 80, acc: 74 }, undefined, { any: ["fin", "ply"], pct: 30 }],
  ["layup", "reverse", "Reverse", { lay: 86, vrt: 68 }, undefined, { any: ["fin"], pct: 40 }],
  // Dribble move sets.
  ["handles", "basic", "Fundamental", {}],
  ["handles", "shifty", "Shifty", { hnd: 78, swb: 74 }, { maxHt: 82 }, { any: ["ply"], pct: 30 }],
  ["handles", "elite", "Elite Handles", { hnd: 90, swb: 86 }, { maxHt: 80 }, { any: ["ply"], pct: 40 }],
  // Post moves.
  ["post", "plain", "Face Up", {}],
  ["post", "fade", "Fadeaway", { pst: 76, mid: 76 }, undefined, { any: ["fin", "sht"], pct: 30 }],
  // Passes.
  ["pass", "chest", "Two Hands", {}],
  ["pass", "onehand", "One-Hand Whip", { pac: 72 }],
  ["pass", "nolook", "No-Look", { pac: 78, vsn: 82 }, undefined, { any: ["ply"], pct: 30 }],
  ["pass", "behind", "Behind the Back", { pac: 86, hnd: 82 }, undefined, { any: ["ply"], pct: 40 }],
  // Blocks.
  ["block", "plain", "Straight Up", {}],
  ["block", "chase", "Chase-Down", { blk: 76, spd: 78, vrt: 76 }, undefined, { any: ["def", "vrt"], pct: 30 }],
];
const FREE: [id: string, name: string][] = [
  ["flex", "Flex"],
  ["three", "Three to the Sky"],
  ["pump", "Fist Pump"],
  ["shrug", "The Shrug"],
  ["quiet", "Quiet Now"],
  ["point", "Point to the Passer"],
  ["salute", "Salute"],
  ["rock", "Rock the Baby"],
];

export const ANIMS: AnimSet[] = [
  ...ROWS.map(([slot, id, name, need, body, slice]): AnimSet => ({ id: `${slot}.${id}`, slot, slotName: SLOTS[slot]!, name, need, ...(body ? { body } : {}), ...(slice ? { slice } : {}), ...(Object.keys(need).length === 0 && !body ? { free: true } : {}) })),
  ...FREE.map(([id, name]): AnimSet => ({ id: `celebrate.${id}`, slot: "celebrate", slotName: SLOTS["celebrate"]!, name, need: {}, free: true })),
];
export const ANIM_BY_ID = new Map(ANIMS.map((a) => [a.id, a]));
/** What a player with nothing chosen uses in each slot. */
export const ANIM_DEFAULT: Record<string, string> = { jumper: "jumper.standard", layup: "layup.glass", handles: "handles.basic", post: "post.plain", pass: "pass.chest", block: "block.plain" };

for (const a of ANIMS) for (const [k, at] of Object.entries(a.need)) addUnlocks(k, [{ at, kind: "animation", label: `${a.slotName}: ${a.name}` }]);

const bodyOk = (need: AnimSet["body"], b: Body) => !need || (b.ht >= (need.minHt ?? 0) && b.ht <= (need.maxHt ?? 999) && b.wt >= (need.minWt ?? 0) && b.wt <= (need.maxWt ?? 999) && b.arm >= (need.minArm ?? 0));
export const animOpen = (a: AnimSet, p: Pick<CareerPlayer, "now" | "body" | "pie" | "admin">) => p.admin?.moves?.[a.id] ?? (!!a.free || (sliceOk(a, p.pie) && bodyOk(a.body, p.body) && Object.entries(a.need).every(([k, v]) => (p.now[k] ?? 0) >= v)));

/**
 * The sets that are on for a game, slot → short id. A chosen set he no longer (or doesn't yet) qualify for falls
 * back to the best dunk he can do and the plain set everywhere else; with no dunk he qualifies for, he has none.
 */
const hard = (a: AnimSet) => Object.values(a.need).reduce((n, v) => n + v, 0);
export function animsOn(p: Pick<CareerPlayer, "now" | "body" | "anims" | "pie">): Record<string, string> {
  const out: Record<string, string> = {};
  for (const slot of Object.keys(SLOTS)) {
    const want = ANIM_BY_ID.get(p.anims[slot] ?? "");
    let pick = want && want.slot === slot && animOpen(want, p) ? want : undefined;
    // (From the open builder: until the one he picked opens, the best he can do already.)
    if (!pick && p.pie?.open && p.anims[slot]) pick = ANIMS.filter((a) => a.slot === slot && animOpen(a, p)).sort((x, y) => hard(y) - hard(x))[0];
    if (!pick && slot === "dunk") pick = [...ANIMS].reverse().find((a) => a.slot === "dunk" && animOpen(a, p) && a.id !== "dunk.two");
    if (!pick) pick = ANIM_BY_ID.get(ANIM_DEFAULT[slot] ?? "");
    if (pick) out[slot] = pick.id.slice(slot.length + 1);
  }
  return out;
}
