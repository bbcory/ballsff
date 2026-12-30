/**
 * Career · Basketball engine — the two pies: their slices, what each one gives, and what a cut is called.
 *
 * `BOOST` is what the always-on abilities and body edges are made of: badges' own numbers (rebuild/nba/play/career.ts
 * FX) at the ability's rarity, times `SECOND_WORTH`, added on top of whatever badges he wears. A main ability is one of
 * the five signatures that charge up and light (`SIGS`). Pure.
 */
import type { AbilityEffect, Build, HoopsPos, Slice } from "../../contract";
import { DOWNHILL_SPEED, FX, SHARES, SIG_STEPS, SIG_TRIPS, type BadgeId } from "@/lib/rebuild/nba/play/career";
import { reword } from "@/lib/rebuild/nba/play/takeovers/words";

export const SKILL: Slice[] = [
  { k: "fin", name: "Finishing", attrs: ["cls", "lay", "dnk", "pst"], main: { id: "sig.downhill", name: "Downhill Attack", icon: "chevrons-down", note: "You're faster with the ball and better at the rim." }, second: { id: "two.fin", name: "Body Control", icon: "feather", note: "Lay-ups in traffic lose less, and more of your fouled misses drop." }, alt: { main: { id: "hot.fin", name: "Rim Rocker", icon: "rocket", note: "You jump higher and finish dunks and lobs over people." }, second: { id: "alt.fin", name: "And-One Magnet", icon: "magnet", note: "You draw more fouls at the rim, and more of those shots drop." }, pure: { id: "pure.fin", name: "Through Contact", icon: "hammer", note: "Contact and traffic at the rim cost you less, and you draw more fouls." } } },
  { k: "sht", name: "Shooting", attrs: ["mid", "tp", "ft"], main: { id: "sig.zone", name: "Automatic", icon: "target", note: "Your jump shot is better and easier to time." }, second: { id: "two.sht", name: "Catch and Fire", icon: "zap", note: "Better shots straight off a pass, and a wider perfect release." }, alt: { main: { id: "hot.sht", name: "Tough Shot Maker", icon: "swords", note: "A hand in your face or shooting on the move costs you less." }, second: { id: "alt.sht", name: "Mid-Range Touch", icon: "crosshair", note: "Contests bother your jump shot less, and you're better from mid-range." }, pure: { id: "pure.sht", name: "From Anywhere", icon: "globe", note: "Deep threes, covered shots and timing all get easier." } } },
  { k: "ply", name: "Playmaking", attrs: ["hnd", "swb", "pac", "vsn"], main: { id: "sig.maestro", name: "Dime Time", icon: "gem", note: "Every pass you throw makes a better shot, and fewer get picked off." }, second: { id: "two.ply", name: "On a String", icon: "link", note: "Dribble moves freeze your man longer, and fewer of your passes get picked off." }, alt: { main: { id: "hot.ply", name: "Ankle Breaker", icon: "bone", note: "Your moves freeze people longer and your first step is quicker." }, second: { id: "alt.ply", name: "Perfect Setup", icon: "wand-sparkles", note: "Shooters are better off your passes, and your lobs get there." }, pure: { id: "pure.ply", name: "Everybody Eats", icon: "utensils", note: "Your whole team shoots better, and fewer of your passes get picked off." } } },
  { k: "def", name: "Defense", attrs: ["idf", "pdf", "stl", "blk"], main: { id: "sig.lockin", name: "Lockdown", icon: "lock", note: "The man you guard shoots worse." }, second: { id: "two.def", name: "Active Hands", icon: "hand", note: "Your contests bother shooters more, and you get to more passes and dribbles." }, alt: { main: { id: "hot.def", name: "Rim Protector", icon: "shield", note: "You block more shots and bother more of them at the rim." }, second: { id: "alt.def", name: "Quick Feet", icon: "footprints", note: "You're quicker guarding the ball, and dribble moves freeze you for less time." }, pure: { id: "pure.def", name: "Nightmare", icon: "ghost", note: "You're quicker on the ball, bother every shot and reach more passes." } } },
  { k: "reb", name: "Rebounding", attrs: ["orb", "drb"], main: { id: "sig.glass", name: "Glass Cleaner", icon: "sparkles", note: "You get to more rebounds, and more of your putbacks drop." }, second: { id: "two.reb", name: "Ball Finder", icon: "radar", note: "You get to more rebounds, and score more often right after one." }, alt: { main: { id: "hot.reb", name: "Second Chance", icon: "repeat-2", note: "You get to more offensive rebounds and finish the putback." }, second: { id: "alt.reb", name: "Box Out", icon: "box", note: "You get more defensive rebounds, and your screens stop people." }, pure: { id: "pure.reb", name: "Board Boss", icon: "crown", note: "You jump higher and get to more rebounds at both ends." } } },
];
reword(SKILL.flatMap((s) => [s.main, s.alt?.main, s.alt?.pure]));
export const BODY: Slice[] = [
  { k: "spd", title: "Speedster", name: "Speed", attrs: ["spd", "acc"], main: { id: "edge.spd", name: "First Step", icon: "chevrons-right", note: "A longer burst out of every dribble move, and faster without the ball." } },
  { k: "vrt", title: "High-Flyer", name: "Vertical", attrs: ["vrt"], main: { id: "edge.vrt", name: "Bounce", icon: "chevrons-up", note: "You jump higher for dunks, blocks and rebounds." } },
  { k: "str", title: "Strongman", name: "Strength", attrs: ["str"], main: { id: "edge.str", name: "Ox", icon: "dumbbell", note: "You play stronger when bodies meet." } },
  { k: "sta", title: "Iron Lungs", name: "Stamina", attrs: ["sta"], main: { id: "edge.sta", name: "Second Wind", icon: "battery-charging", note: "You tire more slowly." } },
];
const BOOST: Record<string, BadgeId[]> = {
  "two.fin": ["acrobat", "contact"],
  "two.sht": ["catch", "window"],
  "two.ply": ["ankle", "needle"],
  "two.def": ["challenger", "interceptor", "pickpocket"],
  "two.reb": ["rebchaser", "putback"],
  "alt.fin": ["contact", "foulmagnet"],
  "alt.sht": ["deadeye", "middy"],
  "alt.ply": ["dimer", "lobpass"],
  "alt.def": ["clamps", "braces"],
  "alt.reb": ["boxout", "brick"],
  "edge.spd": ["quick", "sprinter"],
  "edge.vrt": ["hops"],
  "edge.str": ["immovable"],
  "edge.sta": ["motor"],
};
const SECOND_WORTH = 1.1;
/** Main abilities made of badge numbers, on only while lit. The five the game has its own effect for (`sig.*`) aren't here. */
const HOT: Record<string, BadgeId[]> = {
  "hot.fin": ["posterizer", "lobfin", "hops", "acrobat"],
  "pure.fin": ["acrobat", "contact", "foulmagnet", "posterizer", "floater"],
  "hot.sht": ["deadeye", "pullup", "middy", "window"],
  "pure.sht": ["limitless", "deadeye", "catch", "window", "pullup"],
  "hot.ply": ["ankle", "quick", "tight"],
  "pure.ply": ["dimer", "needle", "floor", "ankle"],
  "hot.def": ["rimprot", "chase", "challenger"],
  "pure.def": ["clamps", "challenger", "interceptor", "pickpocket", "braces"],
  "hot.reb": ["worm", "putback", "contact"],
  "pure.reb": ["rebchaser", "boxout", "worm", "hops"],
};
const HOT_WORTH = 2.4;
export const hotOf = (id: string, tier: number): Record<string, number> | undefined => (HOT[id] && tier > 0 ? Object.fromEntries(HOT[id].map((b) => [b, FX[b][tier - 1]! * HOT_WORTH])) : undefined);
export const ABILITY_NAME = new Map([...SKILL, ...BODY].flatMap((s) => [s.main, ...(s.second ? [s.second] : []), ...(s.alt ? [s.alt.main, s.alt.second, s.alt.pure] : [])]).map((a) => [a.id, a.name]));
const up = (v: number) => `+${v < 0.0995 ? Math.round(v * 1000) / 10 : Math.round(v * 100)}%`;
const down = (v: number) => up(v).replace("+", "−");
/** A pull on rebounds as rating points (sim.ts: a point is worth 0.45). */
const like = (v: number) => `+${Math.round(v / 0.45)} rating`;
const sec = (steps: number) => `${(steps / 60).toFixed(2)} sec`;
const feet = (v: number) => `${v.toFixed(1)} ft`;
const READS: Partial<Record<BadgeId, [label: string, v: (v: number) => string]>> = {
  deadeye: ["What a contest costs your jumper", down],
  catch: ["Shots straight off a pass", up],
  limitless: ["What a deep three costs you", down],
  pullup: ["What shooting on the move costs you", down],
  window: ["Wider perfect release", (v) => `+${Math.round((v * 2 * 1000) / 60)} ms`],
  middy: ["Mid-range shots", up],
  acrobat: ["What a contest costs your lay-up", down],
  posterizer: ["Dunks over a defender", up],
  contact: ["Fouled misses that drop", up],
  lobfin: ["Alley-oops", up],
  putback: ["Putbacks", up],
  floater: ["Floaters", up],
  foulmagnet: ["Fouls you draw", up],
  dimer: ["Teammates' shots off your pass", up],
  ankle: ["Moves freeze him longer", sec],
  tight: ["Balls stripped from you", down],
  needle: ["Passes picked off", down],
  quick: ["How long your first step lasts", up],
  floor: ["Every teammate's shot", up],
  lobpass: ["Lobs picked off", down],
  clamps: ["Quickness guarding the ball", up],
  challenger: ["Your contest counts as closer", feet],
  interceptor: ["Reach into passing lanes", (v) => `+${feet(v)}`],
  pickpocket: ["Steals when you reach", up],
  rimprot: ["Blocks at the rim", up],
  chase: ["Blocks from behind", up],
  braces: ["How long a dribble move freezes you", down],
  rebchaser: ["Every rebound", like],
  boxout: ["Defensive rebounds", like],
  worm: ["Offensive rebounds", like],
  motor: ["How fast you tire", down],
  brick: ["Your screens hold him", sec],
  immovable: ["Strength on contact", (v) => `+${Math.round(v)}`],
  sprinter: ["Speed without the ball", up],
  hops: ["How high you jump", up],
};
/** The five with an effect of their own in the game (sim.ts, search for the id). */
const SIG_READS: Record<string, (v: number) => [string, string][]> = {
  "sig.downhill": (v) => [["Shots at the rim", up(v)], ["Speed with the ball", up(v * DOWNHILL_SPEED)]],
  "sig.zone": (v) => [["Jump shots", up(v)], ["Wider perfect release", "+33 ms"]],
  "sig.maestro": (v) => [["Teammates' shots off your pass", up(v)], ["Passes picked off", "−70%"]],
  "sig.lockin": (v) => [["Shots by the man you guard", down(v)]],
  "sig.glass": (v) => [["Every rebound", like(v)], ["Putbacks", "+6%"]],
};
/** What an ability or body edge gives at a rarity, by its id. */
export function effectsOf(id: string, tier: number): AbilityEffect[] {
  const t = Math.max(1, tier) - 1;
  const own = SIG_READS[id]?.(FX[id as BadgeId][t]!);
  if (own) return own.map(([label, v]) => ({ label, v }));
  const [list, by] = HOT[id] ? [HOT[id], HOT_WORTH] : [BOOST[id] ?? [], SECOND_WORTH];
  return list.map((b) => {
    const v = FX[b][t]! * by;
    const [label, say] = READS[b]!;
    return { label, v: say(SHARES.has(b) ? Math.min(0.92, v) : v) };
  });
}
/** What fills a takeover from each slice fastest (rebuild/nba/play/career.ts CHARGE_OWN), in words. */
export const FILLS: Record<string, string[]> = {
  fin: ["Dunk", "Score at the rim"],
  sht: ["Make threes", "Make jump shots"],
  ply: ["Get assists", "Beat your man off the dribble"],
  def: ["Steal it", "Block shots", "Make your man miss"],
  reb: ["Grab offensive rebounds", "Grab any rebound"],
};
export const LASTS = `${SIG_STEPS / 60} seconds`;
/** The arcade way: he turns it on himself, and it lasts for trips. */
export const LASTS_TAP = `${SIG_TRIPS / 2} possessions on each end`;
/** What each badge's points come from: its own group, and the body for the physical ones. */
export const badgeSlice = (group: string) => (group === "phy" ? "body" : group);
/** What every position does anyway, in order (career/pie.ts `skillSets`), and the cuts that make no sense there. */
export const SETS: Record<HoopsPos, { rest: string[]; skip: string[] }> = {
  PG: { rest: ["ply", "sht", "fin", "def", "reb"], skip: ["reb", "reb+fin", "reb+sht", "reb+ply", "reb+def", "sht+reb", "def+reb", "fin+reb"] },
  SG: { rest: ["sht", "fin", "ply", "def", "reb"], skip: ["reb", "reb+fin", "reb+sht", "reb+ply", "reb+def", "ply+reb"] },
  SF: { rest: ["sht", "fin", "def", "ply", "reb"], skip: ["reb", "reb+sht", "reb+ply", "reb+fin"] },
  PF: { rest: ["fin", "reb", "def", "sht", "ply"], skip: ["ply", "ply+sht", "ply+def", "def+ply"] },
  C: { rest: ["reb", "def", "fin", "sht", "ply"], skip: ["ply+sht", "ply+def", "def+ply", "sht+ply"] },
};

/** The numbers these abilities add in a game, by the badge number they add to, and which ability each came from. */
export function boostOf(list: { id: string; tier: number }[]): { add: Record<string, number>; from: Record<string, string> } {
  const add: Record<string, number> = {};
  const from: Record<string, string> = {};
  for (const { id, tier } of list)
    for (const b of tier > 0 ? (BOOST[id] ?? []) : []) {
      add[b] = (add[b] ?? 0) + FX[b][tier - 1]! * SECOND_WORTH;
      from[b] = id;
    }
  return { add, from };
}

// ---------------------------------------------------------------- names

type S = "fin" | "sht" | "ply" | "def" | "reb";
type Name = string | [guard: string, wing: string, big: string];
const ALONE: Record<S, Name> = { fin: ["Pure Slasher", "Pure Slasher", "Paint Scorer"], sht: "Pure Sharpshooter", ply: ["Floor General", "Point Forward", "Point Center"], def: ["Lockdown Defender", "Lockdown Defender", "Rim Protector"], reb: "Glass Cleaner" };
const PAIR: Record<S, Partial<Record<S, Name>>> = {
  fin: { sht: ["Three-Level Scorer", "Three-Level Scorer", "Inside-Out Big"], ply: ["Downhill Playmaker", "Downhill Point Forward", "Playmaking Big"], def: ["Two-Way Slasher", "Two-Way Slasher", "Rim Runner"], reb: ["Rebounding Slasher", "Rebounding Slasher", "Paint Beast"] },
  sht: { fin: ["Shot Creator", "Shot Creator", "Face-Up Big"], ply: ["Sharpshooting Playmaker", "Sharpshooting Playmaker", "Playmaking Stretch Big"], def: ["3-and-D Guard", "3-and-D Wing", "Stretch Rim Protector"], reb: ["Rebounding Sharpshooter", "Stretch Forward", "Stretch Big"] },
  ply: { fin: ["Slashing Playmaker", "Slashing Point Forward", "Playmaking Finisher"], sht: ["Shot-Making Playmaker", "Shot-Making Playmaker", "High-Post Playmaker"], def: "Two-Way Playmaker", reb: ["Triple-Double Threat", "Rebounding Point Forward", "Grab-and-Go Big"] },
  def: { fin: ["Slashing Stopper", "Slashing Stopper", "Lob-Catching Rim Protector"], sht: ["Sharpshooting Stopper", "Sharpshooting Stopper", "Floor-Spacing Rim Protector"], ply: ["Playmaking Stopper", "Playmaking Stopper", "Passing Rim Protector"], reb: ["Rebounding Stopper", "Defensive Anchor", "Paint Anchor"] },
  reb: { fin: ["Putback Slasher", "Putback Slasher", "Putback Machine"], sht: ["Rebounding Shooter", "Rebounding Shooter", "Pick-and-Pop Rebounder"], ply: ["Outlet Guard", "Grab-and-Go Forward", "Outlet Big"], def: ["Two-Way Rebounder", "Two-Way Rebounder", "Glass-Eating Defender"] },
};
const WORD: Record<S, string> = { fin: "finishing", sht: "shooting", ply: "playmaking", def: "defense", reb: "rebounding" };
const SIZE: Record<HoopsPos, 0 | 1 | 2> = { PG: 0, SG: 0, SF: 1, PF: 2, C: 2 };

export function nameOf(b: Build): { name: string; note: string } {
  const cut = b.pie!.skill;
  const order = SKILL.map((s) => s.k as S).sort((x, y) => cut[y]! - cut[x]! || Number(y === b.pie!.lead) - Number(x === b.pie!.lead));
  const [a, c] = [order[0]!, order[1]!];
  const size = SIZE[b.pos as HoopsPos];
  const say = (n: Name) => (typeof n === "string" ? n : n[size]);
  const least = order.at(-1)!;
  if (cut[a]! - cut[least]! <= 10 && cut[a]! <= 25) return { name: `All-Around ${["Guard", "Wing", "Big"][size]}`, note: "Good everywhere, great nowhere." };
  const note = `Lives on ${WORD[a]}, then ${WORD[c]}. ${cut[least]! <= 10 ? `Weak at ${WORD[least]}.` : ""}`.trim();
  // One slice far ahead of a small second one is a specialist.
  if (cut[c]! <= 20 && cut[a]! - cut[c]! >= 20) return { name: say(ALONE[a]), note };
  return { name: say(PAIR[a][c]!), note };
}
