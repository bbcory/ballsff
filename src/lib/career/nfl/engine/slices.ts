/**
 * Career · Football · the two pies for every position: their slices, what each one gives, and what a cut is called.
 *
 * A MAIN ability (a "takeover" on screen) charges from good plays and stays hot for a few snaps. While it's hot he has
 * the engine's own signature edge (`ab`, rebuild/play/stars.ts), or the badges in `hot` at twice their
 * number. The words here say only what it does: the numbers, the charging and how long it lasts are worked out from
 * the engine (badges.ts `effectsOf`, `fillsFrom`), so they can't drift apart. A SECOND
 * ability and a body edge are always on: the badges in `on`, a little above their number. All of it adds to the badges he wears.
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
/** Name, its icon (components/career/glyphs.ts), what it does in plain words, and the badges or engine edge behind it. */
type Main = [name: string, icon: string, note: string, does: Ability | string[]];
type Second = [name: string, icon: string, note: string, on: string[]];
const row = (k: string, name: string, attrs: string[], adj: string, noun: string, m: Main, s: Second, m2: Main, s2: Second, pure: Main): Row => {
  const say = (id: string, x: Main | Second) => ({ id, name: x[0], icon: x[1], note: `${x[2]}.` });
  const main = (x: Main) => (typeof x[3] === "string" ? { ab: x[3] } : { hot: x[3] });
  return {
    k, name, attrs, adj, noun,
    main: say(`main.${k}`, m),
    second: say(`two.${k}`, s),
    alt: { main: say(`hot.${k}`, m2), second: say(`alt.${k}`, s2), pure: say(`pure.${k}`, pure) },
    does: { [`main.${k}`]: main(m), [`two.${k}`]: { on: s[3] }, [`hot.${k}`]: main(m2), [`alt.${k}`]: { on: s2[3] }, [`pure.${k}`]: main(pure) },
  };
};

export const SKILL: Record<FootballPos, Row[]> = {
  QB: [
    row("acc", "Accuracy", ["ths", "thm"], "Pinpoint", "Pocket Surgeon", ["Laser Focus", "crosshair", "Every throw lands closer to where you aimed it", "dime"], ["Short Game", "ruler", "Short throws and throws into tight coverage are more accurate", ["dart", "window"]], ["Quick Strike", "zap", "Short throws land closer, and tight windows are easier", ["dart", "window"]], ["Needle Threader", "spline", "Throws into tight coverage get caught more often", ["window"]], ["Perfect Passer", "target", "Short, deep or into coverage, every throw is more accurate", ["dart", "window", "deepball"]]),
    row("arm", "Arm", ["thp", "thd"], "Strong-Arm", "Gunslinger", ["Rocket Arm", "rocket", "The ball goes farther and faster, and deep throws stay on target", "cannon"], ["Deep Touch", "arrow-up-right", "Deep throws are more accurate", ["deepball"]], ["Bombs Away", "bomb", "Deep throws land closer, even with a rusher in your face", ["deepball", "poise"]], ["Extra Zip", "wind", "Throws into tight coverage get caught more often, and throws on the run land closer", ["window", "onthemove"]], ["Moonshot", "moon", "Deep throws, throws on the run and tight windows all get easier", ["deepball", "onthemove", "window"]]),
    row("mind", "Poise", ["awr", "tup"], "Cerebral", "Field General", ["Ice Cold", "snowflake", "Pressure and tight coverage hurt your accuracy less", ["poise", "window", "dart"]], ["Calm Feet", "anchor", "You lose less accuracy with a rusher in your face", ["poise"]], ["Unrushed", "hourglass", "A rusher in your face hurts you less, and short throws land closer", ["poise", "dart"]], ["Fast Read", "eye", "Short throws are more accurate", ["dart"]], ["Total Control", "brain", "Pressure, coverage and distance all matter less", ["poise", "window", "dart", "deepball"]]),
    row("run", "Playmaking", ["tor", "elu", "bsc"], "Dual-Threat", "Scrambler", ["Escape Artist", "door-open", "You move faster in the pocket and lose nothing throwing on the move", "escape"], ["Throw on the Run", "send", "You're more accurate on the move, and a step faster when you take off", ["onthemove", "houdini"]], ["Keep It Yourself", "footprints", "You're faster once you take off, and jukes and spins work more often", ["houdini", "juke", "spin"]], ["Slick Moves", "waves", "Your jukes and spins work more often", ["juke", "spin"]], ["Off Script", "shuffle", "You throw better on the move, run faster and juke more people", ["onthemove", "houdini", "juke", "burst"]]),
  ],
  RB: [
    row("shift", "Moves", ["elu"], "Shifty", "Elusive Back", ["Ankle Breaker", "bone", "Your jukes fool more tacklers, and you can juke again sooner", "ankle"], ["Shifty", "waves", "Your jukes and spins work more often", ["juke", "spin"]], ["Juke Frenzy", "tornado", "Jukes and spins work more often, and you're back at full speed sooner", ["juke", "spin", "burst"]], ["Hard to Grab", "feather", "Tacklers have a harder time getting you down", ["stiff"]], ["Highlight Reel", "clapperboard", "Jukes and spins work more often, you're harder to tackle and you pull away", ["juke", "spin", "breakaway", "stiff"]]),
    row("power", "Power", ["pow", "bsc"], "Bruising", "Power Back", ["Bulldozer", "tractor", "Lowering your shoulder breaks more tackles, and you keep your feet", "truck"], ["Leg Drive", "biceps-flexed", "You're harder to bring down and fall forward", ["stiff", "fallforward"]], ["Freight Train", "train-front", "You run through more tacklers and fall forward", ["truck", "stiff", "fallforward"]], ["Ball Security", "vault", "You fumble less and fall forward", ["vault", "fallforward"]], ["Wrecking Ball", "hammer", "You run through tacklers, fall forward and hold on to the ball", ["truck", "stiff", "fallforward", "vault"]]),
    row("eyes", "Vision", ["vis", "awr"], "Patient", "One-Cut Back", ["Daylight", "sunrise", "You hit the hole sooner, pull away in the open and shed tacklers", ["burst", "breakaway", "stiff"]], ["Through the Hole", "chevrons-up", "You get going sooner and pull away in the open", ["burst", "breakaway"]], ["Cutback King", "undo-2", "You're at full speed sooner and your jukes work more often", ["burst", "juke"]], ["One Cut", "corner-down-right", "Your jukes work more often", ["juke"]], ["Sees It First", "telescope", "You hit the hole sooner, make the first man miss and pull away", ["burst", "breakaway", "stiff", "juke"]]),
    row("catch", "Receiving", ["cth", "rte", "yac"], "Receiving", "Third-Down Back", ["Pass Catcher", "hand", "You win your cuts, hold on to the ball and turn upfield with speed", ["route", "hands", "chains", "yac"]], ["Checkdown", "hand-grab", "Better hands, and more speed kept through the catch", ["hands", "yac"]], ["Screen Game", "layers", "You catch it running and pull away", ["yac", "breakaway", "hands"]], ["Option Route", "git-branch", "You win more of your cuts", ["route"]], ["Slot Receiver", "puzzle", "You win your cuts, hold on to the ball and make the first man miss", ["route", "hands", "chains", "yac", "juke"]]),
    row("block", "Blocking", ["pbk"], "Hard-Nosed", "Protector", ["Body Armor", "shield", "Your pass blocks hold longer, you're harder to tackle and you fumble less", ["passpro", "stiff", "vault"]], ["Stand Your Ground", "anchor", "Your pass blocks hold longer", ["passpro"]], ["Angry Runner", "flame", "Your pass blocks hold longer and your shoulder breaks more tackles", ["passpro", "truck"]], ["Thick Skin", "turtle", "Tacklers have a harder time getting you down, and you get to full speed sooner", ["stiff", "burst"]], ["Extra Lineman", "brick-wall", "Your pass blocks hold longer, and you break more tackles after them", ["passpro", "stiff", "truck", "vault"]]),
  ],
  WR: [
    row("route", "Routes", ["rte", "rel"], "Crafty", "Route Runner", ["Separation", "expand", "Your cuts are sharper and your man trails by more", "route"], ["Clean Break", "scissors", "You win more at the line and out of your cuts", ["route", "release"]], ["Double Move", "shuffle", "You win at the line, win your cuts and hit full speed sooner", ["route", "release", "burst"]], ["Fast Start", "timer", "You get off the line and up to full speed sooner", ["burst", "release"]], ["Uncoverable", "ghost", "You win at the line, win your cuts and keep your speed after the catch", ["route", "release", "burst", "yac"]]),
    row("hands", "Hands", ["cth", "awr"], "Sure-Handed", "Possession Receiver", ["Magnet Hands", "magnet", "You hold on to more passes, above all the covered ones", ["hands", "chains", "contested"]], ["Soft Hands", "feather", "Better hands, above all short and in traffic", ["hands", "chains"]], ["Moves the Chains", "link", "You win short catches in traffic and turn upfield with speed", ["chains", "hands", "yac"]], ["Strong Hands", "hand-fist", "You win more contested catches", ["contested"]], ["Velcro", "grip", "You hold on to more passes, open or covered, and turn upfield with speed", ["hands", "chains", "contested", "toes", "yac"]]),
    row("jump", "Contested catches", ["cit"], "High-Pointing", "Jump-Ball Winner", ["Jump Ball", "circle-arrow-up", "You win more of the balls thrown up for you", "jump"], ["High Point", "mountain", "You win more contested catches, most of all by the sideline", ["contested", "toes"]], ["Sideline King", "flag", "You win more contested catches, most of all by the sideline", ["contested", "toes"]], ["Box Out", "box", "You win more short balls in traffic", ["chains", "contested"]], ["Above Everybody", "crown", "You win contested catches short, deep and on the sideline", ["contested", "toes", "hands", "chains"]]),
    row("yac", "After the catch", ["yac", "elu", "bsc"], "Slippery", "Catch-and-Run Threat", ["Catch and Go", "chevrons-up", "You keep your speed through the catch and are harder to bring down", "yac"], ["Extra Gear", "zap", "You keep more speed through the catch, and your jukes work more often", ["yac", "juke"]], ["Make Them Miss", "tornado", "Your jukes and spins work more often, and you pull away", ["juke", "breakaway", "spin"]], ["Slippery", "waves", "Your jukes and spins work more often", ["juke", "spin"]], ["House Call", "house", "You keep your speed, juke more people, shed tackles and pull away", ["yac", "juke", "breakaway", "stiff"]]),
  ],
  TE: [
    row("hands", "Hands", ["cth", "awr"], "Reliable", "Safety Valve", ["Magnet Hands", "magnet", "You hold on to more passes, above all the covered ones", ["hands", "chains", "contested"]], ["Security Blanket", "umbrella", "Better hands, above all short and in traffic", ["hands", "chains"]], ["Moves the Chains", "link", "You win short catches in traffic and turn upfield with speed", ["chains", "hands", "yac"]], ["Strong Hands", "hand-fist", "You win more contested catches", ["contested"]], ["Vise Grip", "grip", "You hold on to more passes, open or covered, and turn upfield with speed", ["hands", "chains", "contested", "toes", "yac"]]),
    row("jump", "Contested catches", ["cit"], "Towering", "Red-Zone Target", ["Jump Ball", "circle-arrow-up", "You win more of the balls thrown up for you", "jump"], ["High Point", "mountain", "You win more contested catches, most of all by the sideline", ["contested", "toes"]], ["Back Line", "flag", "You win more contested catches, most of all at the edges of the field", ["contested", "toes"]], ["Box Out", "box", "You win more short balls in traffic", ["chains", "contested"]], ["Above Everybody", "crown", "You win contested catches short, deep and on the sideline", ["contested", "toes", "hands", "chains"]]),
    row("move", "Routes and runs", ["rte", "yac", "elu", "bsc"], "Rumbling", "Move Tight End", ["Catch and Go", "chevrons-up", "You keep your speed through the catch and are harder to bring down", "yac"], ["Extra Gear", "zap", "You win more cuts and keep more speed through the catch", ["route", "yac"]], ["Mismatch", "puzzle", "You win your cuts, get going sooner and keep your speed", ["route", "burst", "yac"]], ["Rumble", "truck", "You're harder to bring down", ["stiff"]], ["Oversized Receiver", "expand", "You win your cuts, keep your speed and shed tacklers", ["route", "yac", "stiff", "burst"]]),
    row("block", "Blocking", ["rbk", "pbk"], "In-Line", "Blocking Tight End", ["Pancake", "layers", "Your blocks hold longer, run or pass", ["leadblock", "passpro"]], ["Sealed Edge", "brick-wall", "Your run blocks hold longer", ["leadblock"]], ["Block and Release", "split", "Your run blocks hold longer, and you hold on to more open passes", ["leadblock", "hands"]], ["Pass Protector", "shield", "Your pass blocks hold longer", ["passpro"]], ["Snowplow", "tractor", "Your blocks hold longer, and you're harder to bring down", ["leadblock", "passpro", "stiff"]]),
  ],
  EDGE: [
    row("fin", "Speed rush", ["prf"], "Bending", "Speed Rusher", ["Game Wrecker", "siren", "You beat your blocker sooner, pass or run", "wrecker"], ["Speed Rush", "rabbit", "You get around your blocker sooner", ["speedrush"]], ["Around the Corner", "corner-down-right", "You're off the ball and past your blocker sooner", ["speedrush", "burst"]], ["Fast Get-Off", "timer", "You get to full speed sooner", ["burst"]], ["Untouchable", "ghost", "You're off the ball, past your blocker and off blocks sooner", ["speedrush", "burst", "shed"]]),
    row("pow", "Power rush", ["prp"], "Power", "Bull Rusher", ["Freight Train", "train-front", "You power through your blocker sooner, pass or run", ["bullrush", "shed"]], ["Heavy Hands", "hand-fist", "You get through your blocker sooner and make more tackles", ["bullrush", "tackler"]], ["Collapse the Pocket", "shrink", "You power through your blocker sooner and finish the tackle", ["bullrush", "tackler"]], ["Leverage", "arrow-up-from-line", "You get off blocks sooner", ["shed"]], ["Unblockable", "mountain", "You power through blocks sooner and knock the ball loose", ["bullrush", "shed", "bighit"]]),
    row("run", "Run defense", ["rsh", "tak"], "Edge-Setting", "Run Stopper", ["Enforcer", "gavel", "You make more tackles, and runners have trouble trucking you", "enforcer"], ["Set the Edge", "fence", "You get off blocks sooner and miss fewer tackles", ["shed", "tackler"]], ["Run Stuffer", "octagon-x", "You get off blocks sooner, make more tackles and force fumbles", ["shed", "bighit", "tackler"]], ["Heavy Hitter", "hammer", "Your tackles force more fumbles", ["bighit"]], ["No Yards", "ban", "You're quicker, get off blocks sooner, make more tackles and force fumbles", ["shed", "tackler", "bighit", "burst"]]),
    row("motor", "Motor", ["awr", "pur"], "High-Motor", "Chaser", ["Never Quits", "infinity", "You're quicker off the ball, off blocks and surer in the tackle", ["burst", "shed", "tackler"]], ["Backside Chase", "footprints", "You get to full speed sooner and make more tackles", ["burst", "tackler"]], ["Second Effort", "repeat-2", "You beat your blocker sooner, get off blocks and finish the tackle", ["speedrush", "shed", "tackler"]], ["Relentless", "paw-print", "You miss fewer tackles", ["tackler"]], ["Fresh Legs", "battery-full", "You're quicker, beat blocks sooner and miss fewer tackles", ["burst", "shed", "tackler", "speedrush"]]),
    row("drop", "Coverage", ["zon", "bsk"], "Stand-Up", "Hybrid Backer", ["Ball Hawk", "bird", "You break on throws sooner and catch more of the ones you reach", "hawk"], ["Eyes Up", "eye", "You break on throws sooner and make catches harder", ["zonehawk", "breakup"]], ["Drop and Rob", "hat-glasses", "You break on throws sooner and make catches harder", ["zonehawk", "breakup"]], ["Long Arms", "hand", "Catches near you are harder", ["breakup"]], ["Ninth Man", "users", "You break on throws sooner, break them up and pick more off", ["zonehawk", "breakup", "ballhawk"]]),
  ],
  LB: [
    row("thump", "Run stopping", ["tak", "rsh"], "Downhill", "Thumper", ["Enforcer", "gavel", "You make more tackles, and runners have trouble trucking you", "enforcer"], ["Gap Filler", "puzzle", "You get off blocks sooner and miss fewer tackles", ["shed", "tackler"]], ["Downhill", "chevrons-down", "You get off blocks sooner and knock the ball loose", ["shed", "bighit"]], ["Heavy Hitter", "hammer", "Your tackles force more fumbles", ["bighit"]], ["Wall in the Middle", "brick-wall", "You're quicker, get off blocks sooner, make more tackles and force fumbles", ["shed", "tackler", "bighit", "burst"]]),
    row("cover", "Coverage", ["zon", "man", "bsk"], "Rangy", "Coverage Backer", ["Lockdown", "lock", "You stick closer to your man and win more at the catch", "lockdown"], ["In His Hip", "magnet", "You stay closer through cuts and make catches harder", ["lockdown", "breakup"]], ["Robber", "hat-glasses", "You break on throws sooner and pick more of them off", ["zonehawk", "ballhawk"]], ["Passing Lanes", "radar", "You break on throws sooner and make catches harder", ["zonehawk", "breakup"]], ["Extra Corner", "layers", "You stay with your man, break on throws sooner and take them away", ["lockdown", "zonehawk", "breakup", "ballhawk"]]),
    row("blitz", "Blitz", ["bli", "prf"], "Blitzing", "Pressure Backer", ["Game Wrecker", "siren", "You beat your blocker sooner, pass or run", "wrecker"], ["Green Dog", "dog", "You get off blocks sooner", ["blitzer"]], ["Free Runner", "rabbit", "You're off the ball and off the block sooner", ["blitzer", "burst"]], ["Bend", "spline", "You get past your blocker sooner", ["speedrush"]], ["Sent Every Down", "bell-ring", "You're quicker, beat blocks sooner and knock the ball loose", ["blitzer", "speedrush", "burst", "bighit"]]),
    row("mind", "Instincts", ["awr", "pur"], "Instinctive", "Field General", ["Saw It Coming", "telescope", "You break on throws sooner, move quicker and miss fewer tackles", ["zonehawk", "burst", "tackler"]], ["Play Recognition", "eye", "You break on throws sooner", ["zonehawk"]], ["Green Light", "compass", "You're at full speed sooner and miss fewer tackles", ["burst", "tackler"]], ["First to the Ball", "flag", "You get to full speed sooner", ["burst"]], ["Knows the Play", "brain", "You break on throws sooner, pick more off and miss fewer tackles", ["zonehawk", "burst", "tackler", "ballhawk"]]),
  ],
  CB: [
    row("man", "Man coverage", ["man"], "Sticky", "Shadow Corner", ["Lockdown", "lock", "You stick closer to your man and win more at the catch", "lockdown"], ["In His Pocket", "magnet", "You stay closer through cuts and recover when beaten", ["lockdown", "recover"]], ["Island", "tree-palm", "You stay with your man, recover when beaten and win at the catch", ["lockdown", "breakup", "recover"]], ["Make-Up Speed", "rabbit", "You recover sooner when you're beaten", ["recover"]], ["Erased", "eraser", "You win at the line, stay with your man and win at the catch", ["lockdown", "recover", "breakup", "press"]]),
    row("zone", "Zone coverage", ["zon", "awr"], "Instinctive", "Zone Corner", ["Jump the Route", "route", "You break on throws sooner, break them up and pick more off", ["zonehawk", "breakup", "ballhawk"]], ["Eyes in the Backfield", "binoculars", "You break on throws sooner", ["zonehawk"]], ["Bait", "fish-symbol", "You break on throws sooner, get there faster and pick more off", ["zonehawk", "ballhawk", "burst"]], ["Zone Wall", "radar", "Catches in your zone are harder", ["breakup"]], ["Sees Everything", "eye", "You break on throws sooner, recover faster and pick more off", ["zonehawk", "breakup", "ballhawk", "recover"]]),
    row("press", "Physical", ["prs", "tak", "pur", "bli"], "Physical", "Press Corner", ["Bully", "hand-fist", "You win at the line, stay with your man and miss fewer tackles", ["press", "tackler", "lockdown"]], ["Hands On", "hand", "You win more at the line and miss fewer tackles", ["press", "tackler"]], ["Reroute", "traffic-cone", "You win at the line and recover sooner when beaten", ["press", "recover"]], ["Edge Support", "fence", "You miss fewer tackles", ["tackler"]], ["Street Fight", "swords", "You win at the line, at the catch and in the tackle", ["press", "lockdown", "breakup", "tackler"]]),
    row("ball", "Ball skills", ["bsk"], "Ball-Hawking", "Playmaker", ["Ball Hawk", "bird", "You break on throws sooner and catch more of the ones you reach", "hawk"], ["Sticky Fingers", "grip", "More interceptions and more breakups", ["ballhawk", "breakup"]], ["Takeaway", "hand-grab", "You break on throws sooner, recover when beaten and pick more off", ["ballhawk", "zonehawk", "recover"]], ["Swat", "ban", "Catches near you are harder, and you recover when beaten", ["breakup", "recover"]], ["Pick Artist", "crown", "You stay with your man, break on throws sooner and pick more off", ["ballhawk", "breakup", "zonehawk", "lockdown"]]),
  ],
  S: [
    row("center", "Deep coverage", ["zon", "bsk"], "Rangy", "Center Fielder", ["Ball Hawk", "bird", "You break on throws sooner and catch more of the ones you reach", "hawk"], ["Over the Top", "umbrella", "You break on throws sooner and make catches harder", ["zonehawk", "breakup"]], ["No Fly Zone", "plane", "You get there sooner and break up what you reach", ["zonehawk", "breakup", "burst"]], ["Range", "expand", "You get to full speed sooner", ["burst"]], ["Everywhere at Once", "globe", "You get there sooner, break up more throws and pick more off", ["zonehawk", "ballhawk", "breakup", "burst"]]),
    row("box", "In the box", ["tak", "rsh", "bli"], "Hard-Hitting", "Box Safety", ["Enforcer", "gavel", "You make more tackles, and runners have trouble trucking you", "enforcer"], ["Thud", "hammer", "You miss fewer tackles and knock more balls loose", ["tackler", "bighit"]], ["Eighth Man", "users", "You get off blocks sooner and miss fewer tackles", ["blitzer", "tackler"]], ["Sent Late", "alarm-clock", "You get off blocks sooner", ["blitzer"]], ["Lights Out", "lightbulb", "You're quicker, off blocks sooner, tackle better and force fumbles", ["tackler", "bighit", "blitzer", "burst"]]),
    row("match", "Man coverage", ["man", "prs"], "Versatile", "Matchup Safety", ["Lockdown", "lock", "You stick closer to your man and win more at the catch", "lockdown"], ["In His Hip", "magnet", "You stay closer through cuts and recover when beaten", ["lockdown", "recover"]], ["Travels With Him", "footprints", "You win at the line and stay with your man", ["press", "lockdown"]], ["Hands On", "hand", "You win more at the line", ["press"]], ["Extra Corner", "layers", "You win at the line, stay with your man and win at the catch", ["lockdown", "press", "recover", "breakup"]]),
    row("mind", "Instincts", ["awr", "pur"], "Heady", "Defensive Quarterback", ["Saw It Coming", "telescope", "You break on throws sooner, pick more off and miss fewer tackles", ["zonehawk", "ballhawk", "tackler"]], ["Play Recognition", "eye", "You break on throws sooner", ["zonehawk"]], ["Robber", "hat-glasses", "You break on throws sooner and pick more of them off", ["zonehawk", "ballhawk"]], ["Alley Runner", "route", "You miss fewer tackles", ["tackler"]], ["Knows the Play", "brain", "You're quicker, break on throws sooner, pick more off and miss fewer tackles", ["zonehawk", "ballhawk", "tackler", "burst"]]),
  ],
};

interface BodyRow extends Slice {
  on: string[];
}
const TITLE: Record<string, string> = { spd: "Track Star", acc: "Quick-Twitch", agi: "Loose Hips", str: "Powerhouse" };
const EDGE_ICON: Record<string, string> = { spd: "gauge", acc: "chevrons-right", agi: "refresh-cw", str: "dumbbell" };
const edge = (k: string, name: string, title: string, note: string, on: string[]): BodyRow => ({ k, name, title: TITLE[k]!, attrs: [k], main: { id: `edge.${k}`, name: title, icon: EDGE_ICON[k]!, note: `${note}.` }, on });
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
