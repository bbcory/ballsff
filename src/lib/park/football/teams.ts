/**
 * Park football · the computer's eight teams, easiest to beat first, as they played it (docs/park-football.md): who they are, not how the rules use them. Every name is
 * made up: no real people, places or teams. Five men, who play both ways (if it
 * becomes seven a side, each team gets two more).
 *
 * All teams are worth the same. What a man is good at he pays for elsewhere (`lean` adds up to nothing); a team further up only thinks
 * better, and that lives with the rules. The rules turn `kind` and `lean` into ratings.
 */
/** What he mostly is with the ball on their side. The snapper blocks, then slips out for a pass. */
export type FootballKind = "thrower" | "snapper" | "receiver" | "runner";
/** In plain words, for one to three steps up or down from what his kind usually has. */
export type FootballSkill = "speed" | "moves" | "power" | "hands" | "routes" | "arm" | "aim" | "block" | "rush" | "cover" | "tackle" | "head";
export interface FootballMan {
  id: string;
  /** What everybody calls him. */
  n: string;
  j: string;
  ht: number;
  wt: number;
  kind: FootballKind;
  /** One line for the menu. */
  good: string;
  lean: Partial<Record<FootballSkill, number>>;
}
export interface FootballTeam {
  id: string;
  name: string;
  /** Three letters for the scoreboard, and their colors: `c` is what they wear on top. */
  ab: string;
  c: string;
  c2: string;
  /** 1 (the first team anybody meets) to 8. */
  level: number;
  about: string;
  strength: string;
  weakness: string;
  men: readonly FootballMan[];
}
type Raw = [n: string, j: number, ht: number, wt: number, kind: FootballKind, good: string, lean: FootballMan["lean"]];
const team = (t: Omit<FootballTeam, "men">, men: readonly Raw[]): FootballTeam => ({ ...t, men: men.map(([n, j, ht, wt, kind, good, lean], i) => ({ id: `${t.id}${i}`, n, j: String(j), ht, wt, kind, good, lean })) });

export const FOOTBALL_TEAMS: readonly FootballTeam[] = [
  team(
    { id: "night", name: "Night Class", ab: "NCL", c: "#8a2f3d", c2: "#f1dfb8", level: 1, about: "Teachers. They come straight from work and they mean well.", strength: "They know where to stand, and they never throw it to you.", weakness: "They're slow. Throw it over them." },
    [
      ["Homework", 12, 74, 205, "thrower", "Throws it short and right where it should be.", { aim: 2, head: 1, speed: -2, arm: -1 }],
      ["Coach", 58, 75, 282, "snapper", "Nobody gets past him in a hurry.", { block: 2, head: 1, speed: -3 }],
      ["Recess", 20, 70, 188, "runner", "Always finds the hole. Never outruns anybody.", { head: 2, hands: 1, speed: -2, power: -1 }],
      ["Chalk", 84, 73, 192, "receiver", "Turns exactly where he said he would.", { routes: 3, speed: -2, moves: -1 }],
      ["Detention", 44, 74, 228, "receiver", "If he gets his arms round you, you stay there.", { tackle: 2, power: 1, moves: -2, speed: -1 }],
    ],
  ),
  team(
    { id: "moving", name: "Moving Day", ab: "MOV", c: "#d9622b", c2: "#262a33", level: 2, about: "They carry sofas all week. You're lighter than a sofa.", strength: "Size. They run through you and fall forward.", weakness: "Get them sideways: they can't turn." },
    [
      ["Clipboard", 10, 76, 232, "thrower", "Stands in there with a man hanging on him.", { power: 2, arm: 1, moves: -2, speed: -1 }],
      ["Piano", 77, 76, 338, "snapper", "It takes three to move him.", { block: 3, power: 1, speed: -3, moves: -1 }],
      ["Dolly", 34, 71, 236, "runner", "Head down, legs going.", { power: 3, moves: -2, hands: -1 }],
      ["Top Floor", 88, 78, 246, "receiver", "Throw it high. Nobody else is up there.", { hands: 2, power: 1, speed: -2, routes: -1 }],
      ["Bubble Wrap", 52, 74, 244, "receiver", "The hits you hear from the street.", { tackle: 3, power: 1, cover: -3, moves: -1 }],
    ],
  ),
  team(
    { id: "cold", name: "Cold Storage", ab: "ICE", c: "#5fb6d6", c2: "#173042", level: 3, about: "They work in a freezer. Nothing gets them going.", strength: "They cover. You'll throw to somebody who isn't open.", weakness: "They can't score in a hurry. Get ahead early." },
    [
      ["Thermostat", 9, 75, 212, "thrower", "Never forces one.", { head: 3, arm: -1, moves: -2 }],
      ["Freezer Door", 72, 77, 312, "snapper", "When it's his turn to rush, it's a long night.", { rush: 3, power: 1, hands: -2, speed: -2 }],
      ["Frostbite", 26, 71, 204, "runner", "Hits harder without the ball than with it.", { tackle: 2, cover: 1, moves: -2, hands: -1 }],
      ["Black Ice", 21, 73, 194, "receiver", "You think you're open. You're not.", { cover: 3, hands: -1, routes: -2 }],
      ["Popsicle", 5, 74, 200, "receiver", "Skinny, and in every passing lane.", { cover: 2, speed: 1, power: -3 }],
    ],
  ),
  team(
    { id: "double", name: "Double Parked", ab: "DBL", c: "#c5283d", c2: "#f4f4f2", level: 4, about: "Two brothers, two cousins and a man they gave a lift once.", strength: "Whoever throws has all night. They don't let anybody in.", weakness: "The fifth man. He's nice, but throw at him." },
    [
      ["Hazards", 3, 74, 214, "thrower", "Give him time and he'll find somebody.", { arm: 2, aim: 1, speed: -2, moves: -1 }],
      ["Handbrake", 75, 76, 326, "snapper", "Stops everything.", { block: 3, rush: 1, speed: -2, hands: -2 }],
      ["Spare", 32, 72, 224, "runner", "Would sooner block for you than carry it.", { block: 3, power: 1, speed: -2, moves: -2 }],
      ["Meter", 80, 75, 208, "receiver", "Knows exactly how long he has.", { routes: 2, hands: 1, speed: -1, tackle: -2 }],
      ["Passenger", 16, 71, 182, "receiver", "Everybody likes him. Everybody throws at him.", { hands: 2, speed: 1, cover: -3 }],
    ],
  ),
  team(
    { id: "bus", name: "Last Bus", ab: "BUS", c: "#f2b705", c2: "#1f2430", level: 5, about: "Five people who have run for it every night of their lives.", strength: "Speed, all five. One missed tackle and it's over.", weakness: "They drop it, and they don't like being hit." },
    [
      ["Transfer", 7, 73, 194, "thrower", "Runs first, throws second.", { speed: 2, moves: 1, aim: -2, head: -1 }],
      ["Back Seat", 66, 74, 254, "snapper", "Light for a big man, and gone before you look.", { speed: 3, block: -2, power: -1 }],
      ["Express", 1, 69, 178, "runner", "Makes no stops.", { speed: 3, power: -2, hands: -1 }],
      ["Overtime", 11, 72, 184, "receiver", "Runs deep every time. Every single time.", { speed: 3, hands: -2, routes: -1 }],
      ["Exact Change", 22, 71, 186, "receiver", "Quick enough to be wrong and still get there.", { speed: 1, cover: 2, tackle: -2, power: -1 }],
    ],
  ),
  team(
    { id: "cross", name: "Crosswalk", ab: "XNG", c: "#2f8f5b", c2: "#f4f4f2", level: 6, about: "Somebody is always coming from the left.", strength: "Short, quick, over the middle, until you're dizzy.", weakness: "They hardly ever go deep. Sit on the short ones." },
    [
      ["Signal", 4, 72, 198, "thrower", "The ball is out before you've counted two.", { aim: 2, head: 1, arm: -3 }],
      ["Curb", 61, 74, 276, "snapper", "Blocks for one, then he's open. He's always open.", { hands: 2, routes: 1, block: -2, power: -1 }],
      ["Jaywalk", 23, 70, 192, "runner", "Goes where nobody told him to.", { moves: 3, power: -2, head: -1 }],
      ["Zebra", 13, 72, 190, "receiver", "Two steps and he's away from you.", { routes: 2, moves: 1, power: -2, tackle: -1 }],
      ["Left Turn", 81, 73, 196, "receiver", "Catches it in traffic.", { hands: 2, head: 1, speed: -3 }],
    ],
  ),
  team(
    { id: "fuse", name: "Short Fuse", ab: "FUS", c: "#7a4fd0", c2: "#ffd447", level: 7, about: "Quiet until the count is over. Then it's very loud.", strength: "They blitz every time they're allowed to, and he gets there fast.", weakness: "When he comes early, nobody is standing in the middle." },
    [
      ["Matches", 8, 73, 206, "thrower", "One throw a game nobody else would try.", { arm: 3, head: -2, aim: -1 }],
      ["Boom Box", 90, 75, 296, "snapper", "Two steps and he's on you.", { rush: 3, speed: 1, block: -2, hands: -2 }],
      ["Sparks", 2, 70, 196, "runner", "Different way every time.", { moves: 2, speed: 1, head: -2, block: -1 }],
      ["Countdown", 55, 74, 238, "receiver", "Leaves when the light does.", { rush: 2, speed: 1, cover: -2, routes: -1 }],
      ["Dud", 87, 76, 218, "receiver", "He isn't one. Ask anybody he scored on.", { hands: 2, power: 1, speed: -2, routes: -1 }],
    ],
  ),
  team(
    { id: "keys", name: "The Keyholders", ab: "KEY", c: "#15171c", c2: "#39d0a0", level: 8, about: "They open the gate and they turn off the lights. It's their lot.", strength: "No weak man, and they've seen your play before.", weakness: "When it matters, it goes to Night Shift. Everybody in the lot knows." },
    [
      ["Master Key", 6, 75, 216, "thrower", "Opens everybody.", { aim: 1, head: 2, speed: -2, power: -1 }],
      ["Padlock", 70, 76, 308, "snapper", "Shuts his man down on both sides of the ball.", { block: 1, rush: 1, hands: -1, speed: -1 }],
      ["Night Shift", 0, 72, 208, "runner", "The one they go to.", { moves: 1, hands: 2, tackle: -2, block: -1 }],
      ["Gatepost", 85, 77, 226, "receiver", "Tall, and always at the gate when it closes.", { hands: 1, power: 1, speed: -1, moves: -1 }],
      ["Deadbolt", 24, 72, 200, "receiver", "Your best man, all game, by himself.", { cover: 2, tackle: 1, routes: -2, arm: -1 }],
    ],
  ),
];
export const footballTeam = (id: string): FootballTeam => FOOTBALL_TEAMS.find((t) => t.id === id) ?? FOOTBALL_TEAMS[0]!;
