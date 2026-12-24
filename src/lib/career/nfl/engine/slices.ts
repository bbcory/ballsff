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
  /** What each ability does, by its id. */
  does: Record<string, { ab?: Ability; hot?: string[]; on?: string[] }>;
}
type Main = [name: string, note: string, does: Ability | string[]];
type Second = [name: string, note: string, on: string[]];
const PURE = "Only a specialist gets this one.";
const row = (k: string, name: string, attrs: string[], adj: string, noun: string, m: Main, s: Second, m2: Main, s2: Second, pure: Main): Row => {
  const hot = (id: string, x: Main, lead = "") => ({ id, name: x[0], note: `${lead ? `${lead} ` : ""}Good plays charge it. While it's hot, ${x[1]}.` });
  const on = (id: string, x: Second) => ({ id, name: x[0], note: `Always on. ${x[1]}.` });
  const main = (x: Main) => (typeof x[2] === "string" ? { ab: x[2] } : { hot: x[2] });
  return {
    k, name, attrs, adj, noun,
    main: hot(`main.${k}`, m),
    second: on(`two.${k}`, s),
    alt: { main: hot(`hot.${k}`, m2), second: on(`alt.${k}`, s2), pure: hot(`pure.${k}`, pure, PURE) },
    does: { [`main.${k}`]: main(m), [`two.${k}`]: { on: s[2] }, [`hot.${k}`]: main(m2), [`alt.${k}`]: { on: s2[2] }, [`pure.${k}`]: main(pure) },
  };
};

export const SKILL: Record<FootballPos, Row[]> = {
  QB: [
    row("acc", "Accuracy", ["ths", "thm"], "Pinpoint", "Pocket Surgeon", ["Dime", "every throw lands closer to the spot", "dime"], ["On the Numbers", "Short throws and throws into tight coverage are more accurate", ["dart", "window"]], ["Rhythm", "short throws land on the numbers and tight windows open up", ["dart", "window"]], ["Tight Spiral", "Throws into tight coverage are more accurate", ["window"]], ["Surgeon", "every kind of throw is more accurate, covered or not", ["dart", "window", "deepball"]]),
    row("arm", "Arm", ["thp", "thd"], "Strong-Arm", "Gunslinger", ["Cannon", "the ball goes farther and faster, and deep throws stay on target", "cannon"], ["Over the Top", "Deep throws are more accurate", ["deepball"]], ["Bombs Away", "deep throws are dead on, even with a rusher in your face", ["deepball", "poise"]], ["Zip", "The ball gets into tight windows", ["window"]], ["Howitzer", "nothing deep is out of reach, on the move or not", ["deepball", "onthemove", "window"]]),
    row("mind", "Poise", ["awr", "tup"], "Cerebral", "Field General", ["Ice Water", "pressure and tight coverage barely touch your accuracy", ["poise", "window", "dart"]], ["Calm Feet", "You lose less accuracy with a rusher in your face", ["poise"]], ["Clean Pocket", "you see it all and the quick throws are automatic", ["poise", "dart"]], ["Quick Read", "Short throws are more accurate", ["dart"]], ["Total Command", "no rush, no coverage, no distance bothers you", ["poise", "window", "dart", "deepball"]]),
    row("run", "Playmaking", ["tor", "elu", "bsc"], "Dual-Threat", "Scrambler", ["Escape Artist", "you're quicker in the pocket and lose nothing throwing on the move", "escape"], ["On the Run", "More accurate on the move, and a step faster when you take off", ["onthemove", "houdini"]], ["Gone", "you're faster once you take off and jukes work more often", ["houdini", "juke", "spin"]], ["Slippery", "Your jukes and spins work more often", ["juke", "spin"]], ["Backyard Ball", "you're dangerous on the move with your arm and your legs", ["onthemove", "houdini", "juke", "burst"]]),
  ],
  RB: [
    row("shift", "Moves", ["elu"], "Shifty", "Elusive Back", ["Ankle Breaker", "jukes fool more tacklers and come back sooner", "ankle"], ["Loose Hips", "Your jukes and spins work more often", ["juke", "spin"]], ["Jitterbug", "jukes and spins come off and you're at full speed sooner", ["juke", "spin", "burst"]], ["Hard to Square Up", "Tacklers have a harder time getting you down", ["stiff"]], ["Human Highlight", "everything you do in space works", ["juke", "spin", "breakaway", "stiff"]]),
    row("power", "Power", ["pow", "bsc"], "Bruising", "Power Back", ["Bulldozer", "lowering your shoulder breaks more tackles and you keep your feet", "truck"], ["Leg Drive", "You're harder to bring down and fall forward", ["stiff", "fallforward"]], ["Freight Load", "tacklers slide off you and you always fall forward", ["truck", "stiff", "fallforward"]], ["Ball Security", "You fumble less and fall forward", ["vault", "fallforward"]], ["Wrecking Ball", "one tackler is never enough", ["truck", "stiff", "fallforward", "vault"]]),
    row("eyes", "Vision", ["vis", "awr"], "Patient", "One-Cut Back", ["Daylight", "you hit the hole sooner and pull away in the open", ["burst", "breakaway", "stiff"]], ["Through the Hole", "You get going sooner and pull away in the open", ["burst", "breakaway"]], ["Cutback", "you find the crease and make the first man miss", ["burst", "juke"]], ["One Cut", "Your jukes work more often", ["juke"]], ["Sees It First", "you're through the hole and gone before they fill it", ["burst", "breakaway", "stiff", "juke"]]),
    row("catch", "Receiving", ["cth", "rte", "yac"], "Receiving", "Third-Down Back", ["Mismatch", "you win your routes, catch everything and turn upfield", ["route", "hands", "chains", "yac"]], ["Checkdown", "Better hands, and more speed kept through the catch", ["hands", "yac"]], ["Screen Game", "you catch it running and pull away", ["yac", "breakaway", "hands"]], ["Option Route", "You win more of your breaks", ["route"]], ["Slot Back", "you run routes and catch like a receiver", ["route", "hands", "chains", "yac", "juke"]]),
    row("block", "Blocking", ["pbk"], "Hard-Nosed", "Protector", ["Body Armor", "blitzers bounce off you and so do tacklers", ["passpro", "stiff", "vault"]], ["Stand Your Ground", "Your pass blocks hold longer", ["passpro"]], ["Trench Mode", "your blocks hold and you run angry after them", ["passpro", "truck"]], ["Thick Skin", "Tacklers have a harder time getting you down", ["stiff"]], ["Extra Lineman", "nobody gets by you and nobody brings you down alone", ["passpro", "stiff", "truck", "vault"]]),
  ],
  WR: [
    row("route", "Routes", ["rte", "rel"], "Crafty", "Route Runner", ["Route Artist", "your breaks are sharper and your man trails by more", "route"], ["Clean Break", "You win more at the line and out of your breaks", ["route", "release"]], ["Double Move", "you win at the line and again at the break", ["route", "release", "burst"]], ["Stem Work", "You get to full speed sooner off the line", ["burst", "release"]], ["Uncoverable", "nobody stays with you off the line, at the break or after", ["route", "release", "burst", "yac"]]),
    row("hands", "Hands", ["cth", "awr"], "Sure-Handed", "Possession Receiver", ["Money Down", "you catch everything, covered or not", ["hands", "chains", "contested"]], ["Soft Hands", "Better hands, above all short and in traffic", ["hands", "chains"]], ["Moves the Chains", "short catches in traffic are yours and you turn them up", ["chains", "hands", "yac"]], ["Strong Hands", "You win more contested catches", ["contested"]], ["Velcro", "if it's near you it's caught", ["hands", "chains", "contested", "toes"]]),
    row("jump", "Contested catches", ["cit"], "High-Pointing", "Jump-Ball Winner", ["Jump Ball", "you win more of the balls thrown up for you", "jump"], ["High Point", "You win more contested catches, most of all by the sideline", ["contested", "toes"]], ["Back Shoulder", "contested balls and the sideline belong to you", ["contested", "toes"]], ["Box Out", "You win more short balls in traffic", ["chains", "contested"]], ["Moss Mode", "covered means open", ["contested", "toes", "hands", "chains"]]),
    row("yac", "After the catch", ["yac", "elu", "bsc"], "Slippery", "Catch-and-Run Threat", ["After the Catch", "you keep your speed through the catch and are harder to bring down", "yac"], ["Extra Gear", "More speed kept through the catch, and jukes that work", ["yac", "juke"]], ["Open Field", "you make the first man miss and pull away", ["juke", "breakaway", "spin"]], ["Slippery", "Your jukes and spins work more often", ["juke", "spin"]], ["House Call", "every catch can go all the way", ["yac", "juke", "breakaway", "stiff"]]),
  ],
  TE: [
    row("hands", "Hands", ["cth", "awr"], "Reliable", "Safety Valve", ["Third and Long", "you catch everything, covered or not", ["hands", "chains", "contested"]], ["Security Blanket", "Better hands, above all short and in traffic", ["hands", "chains"]], ["Moves the Chains", "short catches in traffic are yours and you turn them up", ["chains", "hands", "yac"]], ["Strong Hands", "You win more contested catches", ["contested"]], ["Vise Grip", "if it's near you it's caught", ["hands", "chains", "contested", "toes"]]),
    row("jump", "Contested catches", ["cit"], "Towering", "Red-Zone Target", ["Jump Ball", "you win more of the balls thrown up for you", "jump"], ["High Point", "You win more contested catches, most of all by the sideline", ["contested", "toes"]], ["Back Line", "contested balls and the edges of the field belong to you", ["contested", "toes"]], ["Box Out", "You win more short balls in traffic", ["chains", "contested"]], ["Sky Hook", "covered means open", ["contested", "toes", "hands", "chains"]]),
    row("move", "Routes and runs", ["rte", "yac", "elu", "bsc"], "Rumbling", "Move Tight End", ["After the Catch", "you keep your speed through the catch and are harder to bring down", "yac"], ["Extra Gear", "You win more breaks and keep more speed through the catch", ["route", "yac"]], ["Mismatch", "you win your breaks and outrun the linebacker", ["route", "burst", "yac"]], ["Rumble", "You're harder to bring down", ["stiff"]], ["Oversized Receiver", "you run, cut and break tackles like nobody your size", ["route", "yac", "stiff", "burst"]]),
    row("block", "Blocking", ["rbk", "pbk"], "In-Line", "Blocking Tight End", ["Pancake", "nobody gets off your block", ["leadblock", "passpro"]], ["Sealed Edge", "Your run blocks hold longer", ["leadblock"]], ["Sixth Lineman", "your blocks hold and then you leak out and catch it", ["leadblock", "hands"]], ["Pass Pro", "Your pass blocks hold longer", ["passpro"]], ["Snowplow", "your man is done for the play, every play", ["leadblock", "passpro", "stiff"]]),
  ],
  EDGE: [
    row("fin", "Speed rush", ["prf"], "Bending", "Speed Rusher", ["Game Wrecker", "you beat your blocker sooner, pass or run", "wrecker"], ["Ghost Step", "You get around your blocker sooner", ["speedrush"]], ["Around the Corner", "you're off the ball and past him before he sets", ["speedrush", "burst"]], ["Get Off", "You get to full speed sooner", ["burst"]], ["Untouchable", "blockers can't get a hand on you", ["speedrush", "burst", "shed"]]),
    row("pow", "Power rush", ["prp"], "Power", "Bull Rusher", ["Freight Train", "blockers go backward, pass or run", ["bullrush", "shed"]], ["Heavy Hands", "You get through your blocker sooner", ["bullrush"]], ["Collapse the Pocket", "you walk him back and finish the play", ["bullrush", "tackler"]], ["Leverage", "You get off blocks sooner", ["shed"]], ["Immovable Force", "nobody can hold you, pass or run", ["bullrush", "shed", "bighit"]]),
    row("run", "Run defense", ["rsh", "tak"], "Edge-Setting", "Run Stopper", ["Enforcer", "you don't miss tackles and runners can't truck you", "enforcer"], ["Set the Edge", "You get off blocks sooner and miss fewer tackles", ["shed", "tackler"]], ["Stuffed", "you shed, square up and knock the ball loose", ["shed", "bighit", "tackler"]], ["Heavy Hitter", "Your tackles force more fumbles", ["bighit"]], ["No Yards", "nothing gets outside you", ["shed", "tackler", "bighit", "burst"]]),
    row("motor", "Motor", ["awr", "pur"], "High-Motor", "Chaser", ["Never Quits", "you're quicker off the ball, off blocks and to the tackle", ["burst", "shed", "tackler"]], ["Backside Chase", "You get to full speed sooner", ["burst"]], ["Second Effort", "you keep coming until you're home", ["speedrush", "shed"]], ["Relentless", "You miss fewer tackles", ["tackler"]], ["Fourth-Quarter Legs", "you never slow down and nothing stops you", ["burst", "shed", "tackler", "speedrush"]]),
    row("drop", "Coverage", ["zon", "bsk"], "Stand-Up", "Hybrid Backer", ["Ball Hawk", "you break on throws sooner and catch the ones you reach", "hawk"], ["Eyes Up", "You break on throws sooner and make catches harder", ["zonehawk", "breakup"]], ["Drop and Rob", "you jump short throws and get a hand on them", ["zonehawk", "breakup"]], ["Long Arms", "Catches near you are harder", ["breakup"]], ["Ninth Man", "you cover like a linebacker", ["zonehawk", "breakup", "ballhawk"]]),
  ],
  LB: [
    row("thump", "Run stopping", ["tak", "rsh"], "Downhill", "Thumper", ["Enforcer", "you don't miss tackles and runners can't truck you", "enforcer"], ["Gap Filler", "You get off blocks sooner and miss fewer tackles", ["shed", "tackler"]], ["Downhill", "you blow through blocks and make them pay", ["shed", "bighit"]], ["Heavy Hitter", "Your tackles force more fumbles", ["bighit"]], ["Wall in the Middle", "nothing gets through your gap", ["shed", "tackler", "bighit", "burst"]]),
    row("cover", "Coverage", ["zon", "man", "bsk"], "Rangy", "Coverage Backer", ["Lockdown", "you stick closer to your man and win more at the catch", "lockdown"], ["In His Hip", "You stay closer through breaks and make catches harder", ["lockdown", "breakup"]], ["Robber", "you jump throws over the middle and come down with them", ["zonehawk", "ballhawk"]], ["Passing Lanes", "You break on throws sooner", ["zonehawk"]], ["Extra Corner", "you cover anyone, anywhere", ["lockdown", "zonehawk", "breakup", "ballhawk"]]),
    row("blitz", "Blitz", ["bli", "prf"], "Blitzing", "Pressure Backer", ["Game Wrecker", "you beat your blocker sooner, pass or run", "wrecker"], ["Green Dog", "You get off blocks sooner when you're sent", ["blitzer"]], ["Free Runner", "you're off the ball and off the block before they see you", ["blitzer", "burst"]], ["Bend", "You get past your blocker sooner", ["speedrush"]], ["Sent Every Down", "no protection holds up against you", ["blitzer", "speedrush", "burst", "bighit"]]),
    row("mind", "Instincts", ["awr", "pur"], "Instinctive", "Field General", ["Saw It Coming", "you react to throws and runs before they happen", ["zonehawk", "burst", "tackler"]], ["Play Recognition", "You break on throws sooner", ["zonehawk"]], ["Green Light", "you go where the ball is going and finish", ["burst", "tackler"]], ["First to the Ball", "You get to full speed sooner", ["burst"]], ["Knows the Play", "you're there before the ball is", ["zonehawk", "burst", "tackler", "ballhawk"]]),
  ],
  CB: [
    row("man", "Man coverage", ["man"], "Sticky", "Shadow Corner", ["Lockdown", "you stick closer to your man and win more at the catch", "lockdown"], ["In His Pocket", "You stay closer through breaks and recover when beaten", ["lockdown", "recover"]], ["Island", "you stay glued and win the catch point", ["lockdown", "breakup", "recover"]], ["Make-Up Speed", "You recover sooner when you're beaten", ["recover"]], ["Erased", "your man might as well go home", ["lockdown", "recover", "breakup", "press"]]),
    row("zone", "Zone coverage", ["zon", "awr"], "Instinctive", "Zone Corner", ["Jump the Route", "you break early on throws and come down with them", ["zonehawk", "breakup", "ballhawk"]], ["Eyes in the Backfield", "You break on throws sooner", ["zonehawk"]], ["Bait", "you let it look open and take it away", ["zonehawk", "ballhawk"]], ["Off the Hash", "Catches in your zone are harder", ["breakup"]], ["Sees Everything", "every throw to your side is a mistake", ["zonehawk", "breakup", "ballhawk", "recover"]]),
    row("press", "Physical", ["prs", "tak", "pur", "bli"], "Physical", "Press Corner", ["Bully", "you win at the line, stay attached and don't miss tackles", ["press", "tackler", "lockdown"]], ["Hands On", "You win more at the line and miss fewer tackles", ["press", "tackler"]], ["Reroute", "you win at the line and never let him back into the route", ["press", "recover"]], ["Edge Support", "You miss fewer tackles", ["tackler"]], ["Street Fight", "he fights you at the line, through the route and at the ball", ["press", "lockdown", "breakup", "tackler"]]),
    row("ball", "Ball skills", ["bsk"], "Ball-Hawking", "Playmaker", ["Ball Hawk", "you break on throws sooner and catch the ones you reach", "hawk"], ["Sticky Fingers", "More interceptions and more breakups", ["ballhawk", "breakup"]], ["Takeaway", "tips and chances turn into interceptions", ["ballhawk", "zonehawk"]], ["Club Hand", "Catches near you are harder", ["breakup"]], ["Pick Artist", "it's your ball as much as his", ["ballhawk", "breakup", "zonehawk", "lockdown"]]),
  ],
  S: [
    row("center", "Deep coverage", ["zon", "bsk"], "Rangy", "Center Fielder", ["Ball Hawk", "you break on throws sooner and catch the ones you reach", "hawk"], ["Over the Top", "You break on throws sooner and make catches harder", ["zonehawk", "breakup"]], ["Middle of the Field Closed", "you cover ground early and break up what you reach", ["zonehawk", "breakup", "burst"]], ["Range", "You get to full speed sooner", ["burst"]], ["Everywhere at Once", "no deep ball is safe", ["zonehawk", "ballhawk", "breakup", "burst"]]),
    row("box", "In the box", ["tak", "rsh", "bli"], "Hard-Hitting", "Box Safety", ["Enforcer", "you don't miss tackles and runners can't truck you", "enforcer"], ["Thud", "You miss fewer tackles and knock more balls loose", ["tackler", "bighit"]], ["Eighth Man", "you're off blocks and into the backfield", ["blitzer", "tackler"]], ["Sent Late", "You get off blocks sooner when you're sent", ["blitzer"]], ["Lights Out", "every hit counts", ["tackler", "bighit", "blitzer", "burst"]]),
    row("match", "Man coverage", ["man", "prs"], "Versatile", "Matchup Safety", ["Lockdown", "you stick closer to your man and win more at the catch", "lockdown"], ["In His Hip", "You stay closer through breaks and recover when beaten", ["lockdown", "recover"]], ["Travels", "you win at the line and stay attached", ["press", "lockdown"]], ["Hands On", "You win more at the line", ["press"]], ["Extra Corner", "you cover like a number one corner", ["lockdown", "press", "recover", "breakup"]]),
    row("mind", "Instincts", ["awr", "pur"], "Heady", "Defensive Quarterback", ["Saw It Coming", "you're a step ahead of every throw and every tackle", ["zonehawk", "ballhawk", "tackler"]], ["Play Recognition", "You break on throws sooner", ["zonehawk"]], ["Robber", "you jump the throw and come down with it", ["zonehawk", "ballhawk"]], ["Alley Runner", "You miss fewer tackles", ["tackler"]], ["Knows the Play", "you're there before the ball is", ["zonehawk", "ballhawk", "tackler", "burst"]]),
  ],
};

interface BodyRow extends Slice {
  on: string[];
}
const TITLE: Record<string, string> = { spd: "Track Star", acc: "Quick-Twitch", agi: "Loose Hips", str: "Powerhouse" };
const edge = (k: string, name: string, title: string, note: string, on: string[]): BodyRow => ({ k, name, title: TITLE[k]!, attrs: [k], main: { id: `edge.${k}`, name: title, note: `Always on. ${note}.` }, on });
const OFFENSE = new Set<FootballPos>(["QB", "RB", "WR", "TE"]);
export const bodyOf = (pos: FootballPos): BodyRow[] => [
  OFFENSE.has(pos) ? edge("spd", "Speed", "Track Speed", "You pull away once you're in the open", ["breakaway"]) : edge("spd", "Speed", "Closing Speed", "You break on the ball sooner", ["zonehawk"]),
  edge("acc", "Burst", "First Step", "You get to full speed sooner", ["burst"]),
  OFFENSE.has(pos) ? edge("agi", "Agility", "Quick Cuts", "Your jukes and spins work more often", ["juke", "spin"]) : edge("agi", "Agility", "Loose Hips", "You recover sooner when you're beaten", ["recover"]),
  OFFENSE.has(pos) ? edge("str", "Strength", "Country Strong", "You're harder to bring down", ["stiff"]) : edge("str", "Strength", "Country Strong", "You get off blocks sooner", ["shed"]),
];

/** Which slice's badge points pay for a badge, where it isn't simply the slice its rating sits in. */
const HOME: Partial<Record<FootballPos, Record<string, string>>> = {
  RB: { stiff: "power", breakaway: "eyes" },
  WR: { stiff: "yac", toes: "jump" },
  TE: { stiff: "move", toes: "jump" },
  EDGE: { burst: "motor" },
  LB: { zonehawk: "mind" },
  CB: { recover: "man" },
  S: { recover: "match", ballhawk: "mind" },
};
export function badgeSlice(pos: FootballPos, id: string, attrs: readonly string[]): string {
  const at = HOME[pos]?.[id];
  if (at) return at;
  if (id === "burst" || id === "breakaway") return "body";
  for (const k of attrs) {
    const s = SKILL[pos].find((x) => x.attrs.includes(k));
    if (s) return s.k;
  }
  return "body";
}
/** What the position does anyway, in order (career/pie.ts `skillSets`), and the cuts that make no sense there. */
export const SETS: Record<FootballPos, { rest: string[]; skip: string[] }> = {
  QB: { rest: ["acc", "mind", "arm", "run"], skip: [] },
  RB: { rest: ["eyes", "shift", "power", "catch", "block"], skip: ["block+shift", "block+eyes", "shift+block", "eyes+block"] },
  WR: { rest: ["route", "hands", "yac", "jump"], skip: [] },
  TE: { rest: ["hands", "block", "move", "jump"], skip: [] },
  EDGE: { rest: ["run", "fin", "pow", "motor", "drop"], skip: ["drop", "drop+pow", "drop+run", "drop+motor", "pow+drop"] },
  LB: { rest: ["thump", "mind", "cover", "blitz"], skip: [] },
  CB: { rest: ["man", "zone", "ball", "press"], skip: [] },
  S: { rest: ["center", "mind", "box", "match"], skip: [] },
};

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
