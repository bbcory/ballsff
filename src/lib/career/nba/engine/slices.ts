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
  { k: "fin", name: "Finishing", attrs: ["cls", "lay", "dnk", "pst"], main: { id: "sig.downhill", name: "Downhill", note: "Scoring charges it. When it lights, you're faster with the ball and better at the rim for 25 seconds." }, second: { id: "two.fin", name: "Body Control", note: "Always on. Lay-ups in traffic lose less, and more of your fouled misses drop." } },
  { k: "sht", name: "Shooting", attrs: ["mid", "tp", "ft"], main: { id: "sig.zone", name: "In the Zone", note: "Scoring charges it. When it lights, your jump shot is better and easier to time for 25 seconds." }, second: { id: "two.sht", name: "Ready Hands", note: "Always on. Better shots straight off a pass, and a wider perfect release." } },
  { k: "ply", name: "Playmaking", attrs: ["hnd", "swb", "pac", "vsn"], main: { id: "sig.maestro", name: "Maestro", note: "Good plays charge it. When it lights, every pass you throw makes a better shot and hardly gets picked off for 25 seconds." }, second: { id: "two.ply", name: "On a String", note: "Always on. Dribble moves freeze your man longer, and fewer of your passes get picked off." } },
  { k: "def", name: "Defense", attrs: ["idf", "pdf", "stl", "blk"], main: { id: "sig.lockin", name: "Lock In", note: "Stops, steals and blocks charge it. When it lights, the man you guard shoots much worse for 25 seconds." }, second: { id: "two.def", name: "Active Hands", note: "Always on. Your contests bother shooters more, and you get to more passes and dribbles." } },
  { k: "reb", name: "Rebounding", attrs: ["orb", "drb"], main: { id: "sig.glass", name: "Own the Glass", note: "Good plays charge it. When it lights, you go get every rebound and finish the putback for 25 seconds." }, second: { id: "two.reb", name: "Nose for the Ball", note: "Always on. You get to more rebounds, and score more often right after one." } },
];
export const BODY: Slice[] = [
  { k: "spd", name: "Speed", attrs: ["spd", "acc"], main: { id: "edge.spd", name: "First Step", note: "Always on. A longer burst out of every dribble move, and faster without the ball." } },
  { k: "vrt", name: "Vertical", attrs: ["vrt"], main: { id: "edge.vrt", name: "Bounce", note: "Always on. You jump higher for dunks, blocks and rebounds." } },
  { k: "str", name: "Strength", attrs: ["str"], main: { id: "edge.str", name: "Ox", note: "Always on. You play stronger every time bodies meet." } },
  { k: "sta", name: "Stamina", attrs: ["sta"], main: { id: "edge.sta", name: "Second Wind", note: "Always on. You tire more slowly." } },
];
const BOOST: Record<string, BadgeId[]> = {
  "two.fin": ["acrobat", "contact"],
  "two.sht": ["catch", "window"],
  "two.ply": ["ankle", "needle"],
  "two.def": ["challenger", "interceptor", "pickpocket"],
  "two.reb": ["rebchaser", "putback"],
  "edge.spd": ["quick", "sprinter"],
  "edge.vrt": ["hops"],
  "edge.str": ["immovable"],
  "edge.sta": ["motor"],
};
const SECOND_WORTH = 0.8;
export const ABILITY_NAME = new Map([...SKILL, ...BODY].flatMap((s) => [s.main, ...(s.second ? [s.second] : [])]).map((a) => [a.id, a.name]));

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
  fin: { sht: ["Three-Level Scorer", "Three-Level Scorer", "Inside-Out Big"], ply: ["Downhill Playmaker", "Slashing Point Forward", "Playmaking Big"], def: ["Two-Way Slasher", "Two-Way Slasher", "Rim Runner"], reb: ["Rebounding Slasher", "Rebounding Slasher", "Paint Beast"] },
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
