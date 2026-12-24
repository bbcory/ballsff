/**
 * Career · Football · the two pies for every position: their slices, what each one gives, and what a cut is called.
 *
 * A MAIN ability charges from good plays and stays hot for a few snaps. While it's hot he has the engine's own
 * signature edge (`ab`, rebuild/play/stars.ts), or the badges in `hot` at one and a half times their number. A SECOND
 * ability and a body edge are always on: the badges in `on`, at four fifths. All of it adds to the badges he wears.
 * Badges are named by id (badges.ts), so every number here is one a badge already has.
 */
import type { Ability } from "@/lib/rebuild/play/stars";
import type { Build, FootballPos, Slice } from "../../contract";

interface Row extends Slice {
  /** Two-part names: his biggest slice gives the noun, the next one the word in front. */
  adj: string;
  noun: string;
  ab?: Ability;
  hot?: string[];
  on: string[];
}
type Main = [name: string, note: string, does: Ability | string[]];
type Second = [name: string, note: string, on: string[]];
const row = (k: string, name: string, attrs: string[], adj: string, noun: string, m: Main, s: Second): Row => ({
  k, name, attrs, adj, noun,
  main: { id: `main.${k}`, name: m[0], note: `Good plays charge it. While it's hot, ${m[1]}.` },
  second: { id: `two.${k}`, name: s[0], note: `Always on. ${s[1]}.` },
  ...(typeof m[2] === "string" ? { ab: m[2] } : { hot: m[2] }),
  on: s[2],
});

export const SKILL: Record<FootballPos, Row[]> = {
  QB: [
    row("acc", "Accuracy", ["ths", "thm"], "Pinpoint", "Pocket Surgeon", ["Dime", "every throw lands closer to the spot", "dime"], ["On the Numbers", "Short throws and throws into tight coverage are more accurate", ["dart", "window"]]),
    row("arm", "Arm", ["thp", "thd"], "Strong-Arm", "Gunslinger", ["Cannon", "the ball goes farther and faster, and deep throws stay on target", "cannon"], ["Over the Top", "Deep throws are more accurate", ["deepball"]]),
    row("mind", "Poise", ["awr", "tup"], "Cerebral", "Field General", ["Ice Water", "pressure and tight coverage barely touch your accuracy", ["poise", "window", "dart"]], ["Calm Feet", "You lose less accuracy with a rusher in your face", ["poise"]]),
    row("run", "Playmaking", ["tor", "elu", "bsc"], "Dual-Threat", "Scrambler", ["Escape Artist", "you're quicker in the pocket and lose nothing throwing on the move", "escape"], ["On the Run", "More accurate on the move, and a step faster when you take off", ["onthemove", "houdini"]]),
  ],
  RB: [
    row("shift", "Moves", ["elu"], "Shifty", "Elusive Back", ["Ankle Breaker", "jukes fool more tacklers and come back sooner", "ankle"], ["Loose Hips", "Your jukes and spins work more often", ["juke", "spin"]]),
    row("power", "Power", ["pow", "bsc"], "Bruising", "Power Back", ["Bulldozer", "lowering your shoulder breaks more tackles and you keep your feet", "truck"], ["Leg Drive", "You're harder to bring down and fall forward", ["stiff", "fallforward"]]),
    row("eyes", "Vision", ["vis", "awr"], "Patient", "One-Cut Back", ["Daylight", "you hit the hole sooner and pull away in the open", ["burst", "breakaway", "stiff"]], ["Through the Hole", "You get going sooner and pull away in the open", ["burst", "breakaway"]]),
    row("catch", "Receiving", ["cth", "rte", "yac"], "Receiving", "Third-Down Back", ["Mismatch", "you win your routes, catch everything and turn upfield", ["route", "hands", "chains", "yac"]], ["Checkdown", "Better hands, and more speed kept through the catch", ["hands", "yac"]]),
    row("block", "Blocking", ["pbk"], "Hard-Nosed", "Protector", ["Body Armor", "blitzers bounce off you and so do tacklers", ["passpro", "stiff", "vault"]], ["Stand Your Ground", "Your pass blocks hold longer", ["passpro"]]),
  ],
  WR: [
    row("route", "Routes", ["rte", "rel"], "Crafty", "Route Runner", ["Route Artist", "your breaks are sharper and your man trails by more", "route"], ["Clean Break", "You win more at the line and out of your breaks", ["route", "release"]]),
    row("hands", "Hands", ["cth", "awr"], "Sure-Handed", "Possession Receiver", ["Money Down", "you catch everything, covered or not", ["hands", "chains", "contested"]], ["Soft Hands", "Better hands, above all short and in traffic", ["hands", "chains"]]),
    row("jump", "Contested catches", ["cit"], "High-Pointing", "Jump-Ball Winner", ["Jump Ball", "you win more of the balls thrown up for you", "jump"], ["High Point", "You win more contested catches, most of all by the sideline", ["contested", "toes"]]),
    row("yac", "After the catch", ["yac", "elu", "bsc"], "Slippery", "Catch-and-Run Threat", ["After the Catch", "you keep your speed through the catch and are harder to bring down", "yac"], ["Extra Gear", "More speed kept through the catch, and jukes that work", ["yac", "juke"]]),
  ],
  TE: [
    row("hands", "Hands", ["cth", "awr"], "Reliable", "Safety Valve", ["Third and Long", "you catch everything, covered or not", ["hands", "chains", "contested"]], ["Security Blanket", "Better hands, above all short and in traffic", ["hands", "chains"]]),
    row("jump", "Contested catches", ["cit"], "Towering", "Red-Zone Target", ["Jump Ball", "you win more of the balls thrown up for you", "jump"], ["High Point", "You win more contested catches, most of all by the sideline", ["contested", "toes"]]),
    row("move", "Routes and runs", ["rte", "yac", "elu", "bsc"], "Rumbling", "Move Tight End", ["After the Catch", "you keep your speed through the catch and are harder to bring down", "yac"], ["Extra Gear", "You win more breaks and keep more speed through the catch", ["route", "yac"]]),
    row("block", "Blocking", ["rbk", "pbk"], "In-Line", "Blocking Tight End", ["Pancake", "nobody gets off your block", ["leadblock", "passpro"]], ["Sealed Edge", "Your run blocks hold longer", ["leadblock"]]),
  ],
  EDGE: [
    row("fin", "Speed rush", ["prf"], "Bending", "Speed Rusher", ["Game Wrecker", "you beat your blocker sooner, pass or run", "wrecker"], ["Ghost Step", "You get around your blocker sooner", ["speedrush"]]),
    row("pow", "Power rush", ["prp"], "Power", "Bull Rusher", ["Freight Train", "blockers go backward, pass or run", ["bullrush", "shed"]], ["Heavy Hands", "You get through your blocker sooner", ["bullrush"]]),
    row("run", "Run defense", ["rsh", "tak"], "Edge-Setting", "Run Stopper", ["Enforcer", "you don't miss tackles and runners can't truck you", "enforcer"], ["Set the Edge", "You get off blocks sooner and miss fewer tackles", ["shed", "tackler"]]),
    row("motor", "Motor", ["awr", "pur"], "High-Motor", "Chaser", ["Never Quits", "you're quicker off the ball, off blocks and to the tackle", ["burst", "shed", "tackler"]], ["Backside Chase", "You get to full speed sooner", ["burst"]]),
    row("drop", "Coverage", ["zon", "bsk"], "Stand-Up", "Hybrid Backer", ["Ball Hawk", "you break on throws sooner and catch the ones you reach", "hawk"], ["Eyes Up", "You break on throws sooner and make catches harder", ["zonehawk", "breakup"]]),
  ],
  LB: [
    row("thump", "Run stopping", ["tak", "rsh"], "Downhill", "Thumper", ["Enforcer", "you don't miss tackles and runners can't truck you", "enforcer"], ["Gap Filler", "You get off blocks sooner and miss fewer tackles", ["shed", "tackler"]]),
    row("cover", "Coverage", ["zon", "man", "bsk"], "Rangy", "Coverage Backer", ["Lockdown", "you stick closer to your man and win more at the catch", "lockdown"], ["In His Hip", "You stay closer through breaks and make catches harder", ["lockdown", "breakup"]]),
    row("blitz", "Blitz", ["bli", "prf"], "Blitzing", "Pressure Backer", ["Game Wrecker", "you beat your blocker sooner, pass or run", "wrecker"], ["Green Dog", "You get off blocks sooner when you're sent", ["blitzer"]]),
    row("mind", "Instincts", ["awr", "pur"], "Instinctive", "Field General", ["Saw It Coming", "you react to throws and runs before they happen", ["zonehawk", "burst", "tackler"]], ["Play Recognition", "You break on throws sooner", ["zonehawk"]]),
  ],
  CB: [
    row("man", "Man coverage", ["man"], "Sticky", "Shadow Corner", ["Lockdown", "you stick closer to your man and win more at the catch", "lockdown"], ["In His Pocket", "You stay closer through breaks and recover when beaten", ["lockdown", "recover"]]),
    row("zone", "Zone coverage", ["zon", "awr"], "Instinctive", "Zone Corner", ["Jump the Route", "you break early on throws and come down with them", ["zonehawk", "breakup", "ballhawk"]], ["Eyes in the Backfield", "You break on throws sooner", ["zonehawk"]]),
    row("press", "Physical", ["prs", "tak", "pur", "bli"], "Physical", "Press Corner", ["Bully", "you win at the line, stay attached and don't miss tackles", ["press", "tackler", "lockdown"]], ["Hands On", "You win more at the line and miss fewer tackles", ["press", "tackler"]]),
    row("ball", "Ball skills", ["bsk"], "Ball-Hawking", "Playmaker", ["Ball Hawk", "you break on throws sooner and catch the ones you reach", "hawk"], ["Sticky Fingers", "More interceptions and more breakups", ["ballhawk", "breakup"]]),
  ],
  S: [
    row("center", "Deep coverage", ["zon", "bsk"], "Rangy", "Center Fielder", ["Ball Hawk", "you break on throws sooner and catch the ones you reach", "hawk"], ["Over the Top", "You break on throws sooner and make catches harder", ["zonehawk", "breakup"]]),
    row("box", "In the box", ["tak", "rsh", "bli"], "Hard-Hitting", "Box Safety", ["Enforcer", "you don't miss tackles and runners can't truck you", "enforcer"], ["Thud", "You miss fewer tackles and knock more balls loose", ["tackler", "bighit"]]),
    row("match", "Man coverage", ["man", "prs"], "Versatile", "Matchup Safety", ["Lockdown", "you stick closer to your man and win more at the catch", "lockdown"], ["In His Hip", "You stay closer through breaks and recover when beaten", ["lockdown", "recover"]]),
    row("mind", "Instincts", ["awr", "pur"], "Heady", "Defensive Quarterback", ["Saw It Coming", "you're a step ahead of every throw and every tackle", ["zonehawk", "ballhawk", "tackler"]], ["Play Recognition", "You break on throws sooner", ["zonehawk"]]),
  ],
};

interface BodyRow extends Slice {
  on: string[];
}
const edge = (k: string, name: string, title: string, note: string, on: string[]): BodyRow => ({ k, name, attrs: [k], main: { id: `edge.${k}`, name: title, note: `Always on. ${note}.` }, on });
const OFFENSE = new Set<FootballPos>(["QB", "RB", "WR", "TE"]);
export const bodyOf = (pos: FootballPos): BodyRow[] => [
  OFFENSE.has(pos) ? edge("spd", "Speed", "Track Speed", "You pull away once you're in the open", ["breakaway"]) : edge("spd", "Speed", "Closing Speed", "You break on the ball sooner", ["zonehawk"]),
  edge("acc", "Burst", "First Step", "You get to full speed sooner", ["burst"]),
  OFFENSE.has(pos) ? edge("agi", "Agility", "Quick Cuts", "Your jukes and spins work more often", ["juke", "spin"]) : edge("agi", "Agility", "Loose Hips", "You recover sooner when you're beaten", ["recover"]),
  OFFENSE.has(pos) ? edge("str", "Strength", "Country Strong", "You're harder to bring down", ["stiff"]) : edge("str", "Strength", "Country Strong", "You get off blocks sooner", ["shed"]),
];

/** A body cut for speed names the build at the positions where speed is the point. */
const FAST: Partial<Record<FootballPos, string>> = { RB: "Speed Back", WR: "Deep Threat", TE: "Seam Stretcher", CB: "Burner" };
const PLAIN: Record<FootballPos, string> = { QB: "Balanced Quarterback", RB: "All-Purpose Back", WR: "Complete Receiver", TE: "Complete Tight End", EDGE: "Complete Edge", LB: "Three-Down Backer", CB: "Complete Corner", S: "Complete Safety" };

export function nameOf(b: Build): { name: string; note: string } {
  const pos = b.pos as FootballPos;
  const { skill, body, lead } = b.pie!;
  const o = [...SKILL[pos]].sort((x, y) => skill[y.k]! - skill[x.k]! || Number(y.k === lead) - Number(x.k === lead));
  const [a, c, z] = [o[0]!, o[1]!, o.at(-1)!];
  const n = o.length;
  if (skill[a.k]! - skill[z.k]! <= 10 && skill[a.k]! <= 125 / n) return { name: PLAIN[pos], note: "Good at everything the position asks, great at none of it." };
  const note = `Lives on ${a.name.toLowerCase()}, then ${c.name.toLowerCase()}.${skill[z.k]! <= 10 ? ` Weak at ${z.name.toLowerCase()}.` : ""}`;
  if (FAST[pos] && body["spd"]! >= 40) return { name: `${a.adj} ${FAST[pos]}`, note };
  // One slice far ahead of a small second one is a specialist.
  if (skill[c.k]! <= 100 / n && skill[a.k]! - skill[c.k]! >= 20) return { name: a.noun, note };
  return { name: `${c.adj} ${a.noun}`, note };
}
