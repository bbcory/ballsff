/**
 * Park · the computer teams of the squad mode, weakest first. Every name is made up: no real people, places or brands.
 *
 * Each team is three men and a `Brain`. What a team is good at and what beats it are written into both: the men's ratings
 * (what they can do) and the brain (what they think to do). Climbing the ladder they get smarter, not luckier: `LEVEL`
 * sets how well a team waits, sees, moves, helps, rotates and remembers, and the men's feel for the game. Their shooting,
 * legs and size stay in one band from the first team to the last, spent differently by each.
 */
import type { NAttrs, NPos } from "@/lib/rebuild/nba/types";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import type { Brain } from "./brain";
import { parkSquad } from "./squad";

export interface ParkTeam {
  id: string;
  name: string;
  /** Three letters for the scoreboard, and their colors. */
  ab: string;
  c: string;
  c2: string;
  /** 1 (the first team anybody meets) to 8: in the order they are beaten, most often first (scripts/gameday/team-order.ts counts it). */
  level: number;
  /** What it thinks like, where that isn't its place in the order: the level it was made at. */
  mind?: number;
  /** One line each, for the menu: who they are, what they do well, how they are beaten. */
  about: string;
  strength: string;
  weakness: string;
  /** How well they let go of a shot, said openly: it is part of how good they are (`Brain.touch`). */
  shooting: string;
  players: PPlayer[];
  brain: Brain;
}

export type Kind = "guard" | "wing" | "big";
const BASE: Record<Kind, { p: NPos; ht: number; wt: number; a: NAttrs }> = {
  guard: { p: "PG", ht: 74, wt: 185, a: { ins: 72, mid: 76, tp: 77, ft: 80, hnd: 84, pas: 80, orb: 40, drb: 55, idf: 50, pdf: 76, stl: 76, blk: 40, ath: 78, iq: 75 } },
  wing: { p: "SF", ht: 78, wt: 212, a: { ins: 76, mid: 75, tp: 75, ft: 76, hnd: 74, pas: 70, orb: 55, drb: 66, idf: 64, pdf: 76, stl: 70, blk: 55, ath: 80, iq: 75 } },
  big: { p: "C", ht: 82, wt: 246, a: { ins: 82, mid: 66, tp: 52, ft: 66, hnd: 58, pas: 62, orb: 78, drb: 82, idf: 82, pdf: 60, stl: 55, blk: 80, ath: 74, iq: 75 } },
};

type Tweak = Partial<NAttrs> & { ht?: number; wt?: number; us?: number; t3?: number; rim?: number };
export function man(id: string, n: string, j: number, kind: Kind, t: Tweak = {}): PPlayer {
  const b = BASE[kind];
  const { ht, wt, us, t3, rim, ...a } = t;
  return { id, n, j: String(j), p: b.p, ht: ht ?? b.ht, wt: wt ?? b.wt, a: { ...b.a, ...a }, td: { us: us ?? 50, t3: t3 ?? (kind === "big" ? 12 : 42), rim: rim ?? (kind === "big" ? 70 : 45), fd: 40 } };
}

/** What a level is worth: 0 (the first team) to 1 (the last). The early steps are the big ones: a team learns the basics first. */
export const levelOf = (level: number) => Math.pow((level - 1) / 7, 0.45);
/** How a team at this level thinks, before what makes it itself. */
export function LEVEL(level: number): Brain {
  const v = levelOf(level);
  return { patience: 0.5 + v * 0.45, vision: 0.35 + v * 0.6, motion: 0.35 + v * 0.6, help: 0.2 + v * 0.75, rotate: 0.15 + v * 0.8, adapt: v, set: "spread", rate: 0, scheme: "man", touch: 7 - v * 4.5 };
}
/** Feel for the game at each level: how soon a man sees a cut, a shot or a fake. */
const iqOf = (level: number) => Math.round(60 + levelOf(level) * 32);

/** The words for a team's release, from the number the game uses. It never changes during a game. */
export const shootingOf = (touch: number | undefined) =>
  touch === undefined ? "Their shots are worth what their ratings say." : touch > 5.2 ? "They rush their shots: open ones get away from them." : touch > 3.6 ? "They shoot like most people do: some open ones, not all." : "They let go on time. They don't miss many open ones.";

function team(t: Omit<ParkTeam, "players" | "brain" | "shooting"> & { men: [string, Kind, Tweak?][]; brain: Partial<Brain> }): ParkTeam {
  const { men, brain, ...rest } = t;
  const iq = iqOf(t.mind ?? t.level);
  const br: Brain = { ...LEVEL(t.mind ?? t.level), ...brain };
  return { ...rest, shooting: shootingOf(br.touch), players: men.map(([n, kind, tw], k) => man(`${t.id}${k}`, n, [3, 11, 24][k] ?? k, kind, { iq, ...tw })), brain: br };
}

export const PARK_TEAMS: ParkTeam[] = [
  team({
    id: "sunday", name: "Sunday Shift", ab: "SUN", c: "#c9772b", c2: "#f4e3c1", level: 1,
    about: "Three friends who have played here every Sunday for twenty years.",
    strength: "They go after every miss. Give them one shot, not two.",
    weakness: "Nobody helps. Beat your man and the lane is empty.",
    men: [["Pops", "guard", { ath: 58, pdf: 68, stl: 66, tp: 74 }], ["Deacon", "wing", { ath: 60, orb: 76, drb: 74, ins: 78, wt: 228 }], ["Big Earl", "big", { ath: 52, orb: 90, drb: 86, wt: 268, blk: 66, idf: 72 }]],
    // (Their legs are twenty years older too: with ten more, somebody on his first day won 3 of 10 here. Now it is half.)
    brain: { help: 0, rotate: 0, set: "post", rate: 0.35 },
  }),
  team({
    id: "deep", name: "Deep End", ab: "DEP", c: "#1f6fb5", c2: "#e8f4ff", level: 2, mind: 3,
    about: "Small, quick to let it go, and happy out there all day.",
    strength: "All three shoot it. Leave one and it is three.",
    weakness: "Small and soft inside: post them, drive them, take their misses.",
    men: [["Lefty", "guard", { tp: 88, mid: 82, ins: 64, t3: 75, ht: 73, us: 56 }], ["Rain", "wing", { tp: 87, mid: 80, ins: 66, idf: 52, drb: 54, ht: 76, wt: 192, t3: 75 }], ["Net", "wing", { tp: 85, mid: 78, ins: 68, idf: 55, drb: 58, blk: 42, ht: 77, wt: 198, t3: 70 }]],
    brain: { set: "spread", motion: 0.7, vision: 0.6, scheme: "man" },
  }),
  team({
    id: "hands", name: "Quick Hands", ab: "QCK", c: "#2e8b57", c2: "#0f1f17", level: 3, mind: 4,
    about: "They are in your shirt from the moment you have it.",
    strength: "They take the ball: lazy passes and loose dribbles are theirs.",
    weakness: "They gamble. A fake sends them flying and a cut goes behind them.",
    men: [["Ghost", "guard", { stl: 92, pdf: 84, ath: 84, iq: 60 }], ["Flick", "guard", { stl: 90, pdf: 82, tp: 74, ht: 75, iq: 60 }], ["Magpie", "wing", { stl: 86, pdf: 80, blk: 50, idf: 58, iq: 62 }]],
    brain: { scheme: "press", help: 0.25, rotate: 0.3, set: "spread" },
  }),
  team({
    id: "rattlers", name: "Rim Rattlers", ab: "RIM", c: "#b3261e", c2: "#1b1b1b", level: 4, mind: 2,
    about: "Young legs. Everything goes to the rim, hard.",
    strength: "Quick and above the rim: they drive and dunk.",
    weakness: "None of them can shoot. Stay off them and wall up the lane.",
    men: [["Jet", "guard", { ath: 90, ins: 82, tp: 56, mid: 60, hnd: 86, rim: 80, t3: 10, us: 58 }], ["Spring", "wing", { ath: 92, ins: 84, tp: 54, mid: 58, rim: 82, t3: 8 }], ["Hammer", "big", { ath: 84, ins: 86, mid: 54, tp: 40, ft: 55 }]],
    brain: { set: "iso", rate: 0.55, patience: 0.3 },
  }),
  team({
    id: "light", name: "The Lighthouse", ab: "LHT", c: "#e3b23c", c2: "#22313f", level: 5,
    about: "Two guards and the biggest man in the park.",
    strength: "Nothing gets past him at the rim, and they throw it in to him.",
    weakness: "He can't leave the paint. Shoot over them, or pull him out and go.",
    men: [["Skip", "guard", { pas: 86 }], ["Harbor", "wing", { tp: 72 }], ["Beacon", "big", { ht: 86, wt: 285, blk: 94, idf: 92, ins: 88, drb: 88, orb: 82, ath: 56, pdf: 42, us: 62 }]],
    brain: { scheme: "pack", set: "post", rate: 0.7, star: 2, feed: 0.6 },
  }),
  team({
    id: "screen", name: "Screen Door", ab: "SCR", c: "#6a4fb3", c2: "#efe9ff", level: 6,
    about: "Two men who have run the same play together since they were kids.",
    strength: "The pick and roll. Guard it wrong and it is a lay-up every time.",
    weakness: "The third man can't hurt you. Help off him.",
    men: [["Slip", "guard", { hnd: 92, pas: 90, mid: 82, us: 60 }], ["Knock", "wing", { tp: 56, mid: 58, ins: 62, hnd: 62, us: 34, t3: 15 }], ["Hinge", "big", { ins: 88, ath: 82, hnd: 64, us: 56 }]],
    brain: { set: "pick", rate: 0.85, vision: 0.9 },
  }),
  team({
    id: "watch", name: "Night Watch", ab: "NGT", c: "#2b2f4a", c2: "#9fb4ff", level: 7,
    about: "They don't say much. They don't give up much either.",
    strength: "Defense: they help, they get back, they don't bite.",
    weakness: "One man does all their scoring. Take him away and they run out of clock.",
    men: [["Owl", "guard", { pdf: 88, stl: 80, tp: 84, mid: 84, ins: 78, us: 74 }], ["Latch", "wing", { pdf: 90, idf: 76, tp: 62, mid: 62, ins: 68, us: 34, t3: 20 }], ["Lantern", "big", { idf: 90, blk: 86, ins: 70, mid: 54, us: 34, ath: 78 }]],
    brain: { help: 1, rotate: 1, scheme: "switch", set: "iso", rate: 0.5, star: 0, feed: 0.9 },
  }),
  team({
    id: "regulars", name: "The Regulars", ab: "REG", c: "#101010", c2: "#d4af37", level: 8,
    about: "This is their court. Everybody else is visiting.",
    strength: "No holes: they see everything and change what isn't working.",
    weakness: "Late and close, it is always the same man with the ball.",
    men: [["Boss", "guard", { tp: 82, mid: 82, hnd: 88, pas: 86, us: 66 }], ["Sarge", "wing", { tp: 80, pdf: 82, ins: 80 }], ["Doc", "big", { mid: 74, pas: 72, idf: 86, ath: 72 }]],
    brain: { set: "pick", rate: 0.5, star: 0, feed: 0.3, closer: true },
  }),
];

export const parkTeam = (id: string): ParkTeam => PARK_TEAMS.find((t) => t.id === id) ?? PARK_TEAMS[0]!;

/** How a person's computer teammates play: they see him, they help, and they don't hold it. */
export const MATES: Brain = { patience: 0.85, vision: 0.8, motion: 0.75, help: 0.4, rotate: 0.55, adapt: 0.3, set: "spread", rate: 0, scheme: "man", mate: true };

/** The squad a person plays with until he brings his own player: the stand-in and his two teammates (squad.ts). */
export function testSquad(): PPlayer[] {
  return parkSquad();
}
