/**
 * Career · Basketball engine — the two pies: their slices, what each one gives, and what a cut is called.
 *
 * `BOOST` is what the always-on abilities and body edges are made of: badges' own numbers (rebuild/nba/play/career.ts
 * FX) at the ability's rarity, times `SECOND_WORTH`, added on top of whatever badges he wears. A main ability is one of
 * the five signatures that charge up and light (`SIGS`). Pure.
 */
import type { Build, HoopsPos, Slice } from "../../contract";
import { FX, type BadgeId } from "@/lib/rebuild/nba/play/career";

export const SKILL: Slice[] = [
  { k: "fin", name: "Finishing", attrs: ["cls", "lay", "dnk", "pst"], main: { id: "sig.downhill", name: "Downhill", note: "Scoring charges it. When it lights, you're faster with the ball and better at the rim for 25 seconds." }, second: { id: "two.fin", name: "Body Control", note: "Always on. Lay-ups in traffic lose less, and more of your fouled misses drop." }, alt: { main: { id: "hot.fin", name: "Above the Rim", note: "Scoring charges it. When it lights, you jump higher and finish dunks and lobs over people for 25 seconds." }, second: { id: "alt.fin", name: "Strong Finish", note: "Always on. You draw more fouls at the rim, and more of those shots drop." }, pure: { id: "pure.fin", name: "Unstoppable", note: "Only a pure finisher gets this one. When it lights, contact and traffic hardly matter for 25 seconds." } } },
  { k: "sht", name: "Shooting", attrs: ["mid", "tp", "ft"], main: { id: "sig.zone", name: "In the Zone", note: "Scoring charges it. When it lights, your jump shot is better and easier to time for 25 seconds." }, second: { id: "two.sht", name: "Ready Hands", note: "Always on. Better shots straight off a pass, and a wider perfect release." }, alt: { main: { id: "hot.sht", name: "Tough Shots", note: "Scoring charges it. When it lights, a hand in your face or shooting on the move costs you much less for 25 seconds." }, second: { id: "alt.sht", name: "Shot Maker", note: "Always on. Contests bother your jump shot less, and you're better from mid-range." }, pure: { id: "pure.sht", name: "Heat Check", note: "Only a pure shooter gets this one. When it lights, deep threes, covered shots and timing all get easier for 25 seconds." } } },
  { k: "ply", name: "Playmaking", attrs: ["hnd", "swb", "pac", "vsn"], main: { id: "sig.maestro", name: "Maestro", note: "Good plays charge it. When it lights, every pass you throw makes a better shot and hardly gets picked off for 25 seconds." }, second: { id: "two.ply", name: "On a String", note: "Always on. Dribble moves freeze your man longer, and fewer of your passes get picked off." }, alt: { main: { id: "hot.ply", name: "Can't Stay in Front", note: "Good plays charge it. When it lights, your moves freeze people longer and your first step is quicker for 25 seconds." }, second: { id: "alt.ply", name: "Extra Pass", note: "Always on. Shooters are better off your passes, and your lobs get there." }, pure: { id: "pure.ply", name: "Puppet Master", note: "Only a pure playmaker gets this one. When it lights, everyone on your team shoots better and nobody picks you off for 25 seconds." } } },
  { k: "def", name: "Defense", attrs: ["idf", "pdf", "stl", "blk"], main: { id: "sig.lockin", name: "Lock In", note: "Stops, steals and blocks charge it. When it lights, the man you guard shoots much worse for 25 seconds." }, second: { id: "two.def", name: "Active Hands", note: "Always on. Your contests bother shooters more, and you get to more passes and dribbles." }, alt: { main: { id: "hot.def", name: "No Fly Zone", note: "Stops, steals and blocks charge it. When it lights, you block and bother far more at the rim for 25 seconds." }, second: { id: "alt.def", name: "Quick Feet", note: "Always on. You're quicker guarding the ball, and dribble moves freeze you for less time." }, pure: { id: "pure.def", name: "Nightmare", note: "Only a pure defender gets this one. When it lights, you're quicker, longer and in every passing lane for 25 seconds." } } },
  { k: "reb", name: "Rebounding", attrs: ["orb", "drb"], main: { id: "sig.glass", name: "Own the Glass", note: "Good plays charge it. When it lights, you go get every rebound and finish the putback for 25 seconds." }, second: { id: "two.reb", name: "Nose for the Ball", note: "Always on. You get to more rebounds, and score more often right after one." }, alt: { main: { id: "hot.reb", name: "Second Chance", note: "Good plays charge it. When it lights, offensive rebounds find you and the putback goes in for 25 seconds." }, second: { id: "alt.reb", name: "Box Out", note: "Always on. You get more defensive rebounds, and your screens stop people." }, pure: { id: "pure.reb", name: "Board Man", note: "Only a pure rebounder gets this one. When it lights, every miss at either end is yours for 25 seconds." } } },
];
export const BODY: Slice[] = [
  { k: "spd", title: "Speedster", name: "Speed", attrs: ["spd", "acc"], main: { id: "edge.spd", name: "First Step", note: "Always on. A longer burst out of every dribble move, and faster without the ball." } },
  { k: "vrt", title: "High-Flyer", name: "Vertical", attrs: ["vrt"], main: { id: "edge.vrt", name: "Bounce", note: "Always on. You jump higher for dunks, blocks and rebounds." } },
  { k: "str", title: "Strongman", name: "Strength", attrs: ["str"], main: { id: "edge.str", name: "Ox", note: "Always on. You play stronger every time bodies meet." } },
  { k: "sta", title: "Iron Lungs", name: "Stamina", attrs: ["sta"], main: { id: "edge.sta", name: "Second Wind", note: "Always on. You tire more slowly." } },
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
const SECOND_WORTH = 0.8;
/** Main abilities made of badge numbers, on only while lit. The five the game has its own effect for (`sig.*`) aren't here. */
const HOT: Record<string, BadgeId[]> = {
  "hot.fin": ["posterizer", "lobfin", "hops", "acrobat"],
  "pure.fin": ["acrobat", "contact", "foulmagnet", "posterizer", "floater"],
  "hot.sht": ["deadeye", "pullup", "middy"],
  "pure.sht": ["limitless", "deadeye", "catch", "window", "pullup"],
  "hot.ply": ["ankle", "quick", "tight"],
  "pure.ply": ["dimer", "needle", "floor", "ankle"],
  "hot.def": ["rimprot", "chase", "challenger"],
  "pure.def": ["clamps", "challenger", "interceptor", "pickpocket", "braces"],
  "hot.reb": ["worm", "putback", "contact"],
  "pure.reb": ["rebchaser", "boxout", "worm", "hops"],
};
const HOT_WORTH = 1.6;
export const hotOf = (id: string, tier: number): Record<string, number> | undefined => (HOT[id] && tier > 0 ? Object.fromEntries(HOT[id].map((b) => [b, FX[b][tier - 1]! * HOT_WORTH])) : undefined);
export const ABILITY_NAME = new Map([...SKILL, ...BODY].flatMap((s) => [s.main, ...(s.second ? [s.second] : []), ...(s.alt ? [s.alt.main, s.alt.second, s.alt.pure] : [])]).map((a) => [a.id, a.name]));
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
