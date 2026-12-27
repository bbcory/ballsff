/**
 * Park football: one down. It is the big game's own down (rebuild/play/sim.ts) with most of its men taken off: throws, catches, coverage, moves and
 * hits are exactly that game's arcade rules. New here is only what happens at the ball: no line, and a count. Until it is over the free
 * man of the defense guards the middle; then he may come. So it is throw early into a crowd, or wait until he leaves it and have him in your face.
 * Nothing in the engine knows about this.
 */
import type { Rng } from "@/lib/games/rng";
import type { Lineup } from "@/lib/rebuild/depth";
import type { ArcadeStart } from "@/lib/rebuild/play/arcade";
import type { Route } from "@/lib/rebuild/play/design";
import { DT, PlaySim, type Ent } from "@/lib/rebuild/play/sim";
import type { Player } from "@/lib/rebuild/types";
import type { Man, ParkPlay } from "./plays";

/** Man coverage starts this many yards off, and the defense is this much sharper than in the big game (its `ease`): there is no line to buy anybody time. */
const [OFF, LEAN] = [3, -4];
const LATE = 0.35;
const AT_BALL: [number, number, boolean] = [20.8, 1.2, false];
/** On a blitz he starts this far off the ball: long enough to be seen coming, and thrown over. */
const BLITZ = 1.5;
/** The Lot is about the man with the ball and the man in front of him: just running into each other is a tackle, a move at the right moment is worth more. */
const [GRIP, MOVES] = [0.24, 0.44];
export type ParkLook = "man" | "zone" | "blitz";
/** Who plays, by men a side. The first name of the defense is the rusher. */
export const MEN: Record<5 | 6 | 7, { o: Man[]; line: string[]; d: string[] }> = {
  5: { o: ["QB", "TE", "WR1", "WR2", "SLOT"], line: [], d: ["LB1", "CB1", "CB2", "CB3", "LB2"] },
  6: { o: ["QB", "TE", "WR1", "WR2", "SLOT", "RB"], line: [], d: ["LB1", "CB1", "CB2", "CB3", "LB2", "S2"] },
  // (Seven: one who only blocks, and one who stays deep.)
  7: { o: ["QB", "TE", "WR1", "WR2", "SLOT", "RB"], line: ["OL3"], d: ["LB1", "CB1", "CB2", "CB3", "LB2", "S2", "S1"] },
};
const COVERS: Record<string, Man> = { CB1: "WR1", CB2: "WR2", CB3: "SLOT", LB2: "TE", S2: "RB" };
/** Zone: two deep, the rest under. [across, yards, deep] */
const ZONE: Record<string, [number, number, boolean]> = { CB1: [11, 13, true], CB2: [29, 13, true], CB3: [29, 6, false], LB2: [11, 6, false], S2: [20, 6, false], S1: [20, 17, true], LB1: [20, 5, false] };

/** Seven or fewer men with every rating, as the engine wants its two lineups. `men[0]` throws, `men[1]` snaps; on defense the snapper rushes. */
export function lineupOf(men: Player[]): Lineup {
  const m = (i: number) => men[i % men.length] as Player;
  const off = (i: number): Player => ({ ...m(0), id: `off-${i}`, n: "" });
  return { QB: m(0), RB: [men[5] ?? off(13)], WR: [m(2), m(3), m(4)], TE: [m(1)], OT: [off(0), off(1)], IOL: [off(2), men[6] ?? off(3), off(4)], EDGE: [off(5), off(6)], IDL: [off(7), off(8)], LB: [m(1), m(0)], CB: [m(2), m(3), m(4)], S: [men[6] ?? off(9), men[5] ?? off(10)], K: off(11), P: off(12), rating: new Map() } as Lineup;
}

export interface ParkDownOptions {
  off: Lineup;
  def: Lineup;
  play: ParkPlay;
  look: ParkLook;
  men: 5 | 6 | 7;
  count: number;
  los: number;
  rng: Rng;
  heat: ArcadeStart;
  /** He is the receiver with a man on him (rebuild/play/duel.ts), by player id, and which way his last breaks went. A pass he runs a route on, nothing else. */
  duel?: { me: string; seen: readonly (-1 | 1)[] } | undefined;
  /** A try for one: until the count is over the free man stands at the ball and guards nothing. */
  easy?: boolean;
  /** How hard the defense sits on the short throw (rules.ts `sitsOn`). A person can see it: they stand closer. */
  sits?: 0 | 1 | 2;
  /** How far off his man a man in man coverage lines up, and how the engine leans (under 0: the defense is sharper). */
  off5?: number;
  ease?: number;
  /** What a tackle is worth more (or less) here, and a move that fits. */
  grip?: number;
  moves?: number;
  /** A computer side's head (brain/): called first in every step, to press what a thumb would. Left out, a down is exactly what it was. */
  think?: (down: ParkDown) => void;
}
export class ParkDown {
  readonly sim: PlaySim;
  readonly rusher: Ent;
  private readonly snapper: Ent;
  private out = false;
  private sent = false;
  /** Seconds after the snap that the ball left his hand, or null. */
  threw: number | null = null;

  constructor(readonly o: ParkDownOptions) {
    const M = MEN[o.men];
    const none = Object.fromEntries([...Object.values(o.off).flat(), ...Object.values(o.def).flat()].filter((p): p is Player => !!p && typeof p === "object" && "id" in p).map((p) => [p.id, null]));
    const sim = (this.sim = new PlaySim({ off: o.off, def: o.def, play: o.play.play, look: o.look === "zone" ? "zone" : "man", los: o.los, rng: o.rng, arcade: o.heat, cleanHands: true, abilities: none, ease: o.ease ?? LEAN, perks: Object.fromEntries(Object.keys(none).map((id) => [id, { tackle: o.grip ?? GRIP, juke: o.moves ?? MOVES, spin: o.moves ?? MOVES, truck: o.moves ?? MOVES }])) }));
    // Everybody the Lot has no room for goes home.
    const stays = (e: Ent) => (e.side === "o" ? (M.o as string[]).includes(e.role) || M.line.includes(e.role) : M.d.includes(e.role));
    sim.ents = sim.ents.filter(stays);
    sim.byId = new Map(sim.ents.map((e) => [e.id, e]));
    Object.assign(sim, { skill: sim.skill.filter(stays) });
    sim.targets = sim.targets.filter(stays);
    for (const e of sim.ents) for (const k of ["mark", "blk", "eng", "man"] as const) delete e[k];
    const put = (e: Ent, x: number, y: number) => Object.assign(e, { x, y, sx: x, sy: y });
    for (const e of sim.ents) if (e.side === "o") (M.line.includes(e.role) ? put(e, 22.5, -1) : put(e, ...o.play.at[e.role as Man]));
    this.snapper = sim.at("o", "TE");
    this.rusher = sim.at("d", M.d[0]!);
    const wide = o.look !== "zone", sits = o.sits ?? 0;
    for (const e of sim.ents) {
      if (e.side !== "d") continue;
      const his = COVERS[e.role] && sim.ents.find((x) => x.side === "o" && x.role === COVERS[e.role]);
      if (e === this.rusher) put(e, 20.8, o.look === "blitz" ? BLITZ : o.easy ? 1.2 : 4);
      else if (wide && his) (put(e, his.x + (his.x < 20 ? 0.6 : -0.6), his === this.snapper ? 3.5 : Math.max(2.5, his.y + (o.off5 ?? OFF)) - sits * 0.6), (e.man = his.id));
      else {
        const z = ZONE[e.role]!;
        put(e, z[0], (z[2] ? 11 : 6) - sits);
      }
      e.pose = "set";
      // A pitch: with no line to look over they need a moment to see that it isn't a pass.
      if (o.play.play.kind === "run") e.readAt = (e.readAt || 0.4) + LATE;
    }
    // Sitting on it, everybody in a zone plays it closer too.
    const spot = (role: string) => { const z = o.easy && role === this.rusher.role ? AT_BALL : ZONE[role]; return z && sits ? ([z[0], z[1] - sits * (z[2] ? 1.5 : 1), z[2]] as [number, number, boolean]) : z; };
    sim.zoneOf = (e) => (wide && e.role !== "S1" && e.role !== this.rusher.role ? undefined : spot(e.role));
    // Who is coming, for the men who block and for the one who throws: he, and only from the count on.
    sim.rushes = (e) => e.role === this.rusher.role && this.left <= 0;
    if (o.duel) sim.meetMan(o.duel);
    // One man, all game: nobody is switched to somebody else.
    sim.switchDef = () => false;
  }
  /** Seconds until he may come. */
  get left() {
    return this.o.look === "blitz" ? 0 : Math.max(0, this.o.count - this.sim.t);
  }
  step() {
    this.o.think?.(this);
    const { sim, rusher: r, snapper: s, o } = this;
    const live = sim.phase === "live" && o.play.play.kind === "pass";
    if (live && !this.sent && this.left <= 0) {
      this.sent = true;
      Object.assign(r, { pose: "rush", free: true, winAt: 0 });
    }
    if (live && !this.out && o.play.out !== null && o.play.snapper && sim.t >= o.play.out && !s.eng) {
      this.out = true;
      Object.assign(s, { sx: s.x, sy: s.y, wp: 0, done: false });
      (sim.routes as Record<string, Route>)["TE"] = o.play.snapper;
      sim.targets.push(s);
      sim.rings[s.id] = 1;
    }
    if (live && this.o.sits && sim.t < o.count) {
      // They have seen the quick one: each is between his man and the ball until the count is over, and late for whoever goes past him.
      for (const e of sim.ents) {
        const his = e.side === "d" && e.man && e !== r ? sim.byId.get(e.man) : undefined;
        if (his && his.y < 9 && e.beat <= 0) [e.jumpT, e.jumpD] = [0.12, this.o.sits === 2 ? 1 : 0.8];
      }
    }
    sim.step(DT);
    if (this.threw === null && sim.phase === "air") this.threw = sim.t;
    if (live && !this.sent && r.y < 0.8) r.y = 0.8;
    // And the man who throws may not run before it either.
    if (live && sim.phase === "live" && this.left > 0 && sim.qb.y > -1) sim.qb.y = -1;
  }
}
