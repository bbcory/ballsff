/**
 * Football's few seconds before the first snap (arcade look only; opening.tsx says when): his team out of the tunnel, in a
 * ring, and both teams jogging to where the first play lines up. Only numbers: where each man is and which way he faces, and
 * where the camera is. The real down is never touched: the stage draws a stand-in with the same men, as it does for a replay,
 * and the last picture is the real line-up, so the game goes on from it without a jump.
 */
import { FIELD_W } from "@/lib/rebuild/play/design";
import type { Ent, PlaySim } from "@/lib/rebuild/play/sim";
import type { CamWant } from "../stage3d";
import type { Cue, Show, Shot } from "./opening";

const HALF = FIELD_W / 2;
/** The corner arches the teams run out of (arcade-stadium.ts TUNNELS): how far across, and how far past midfield. */
const ARCH = { across: HALF + 3.19, along: 62.35, out: [0.758, 0.652] as const };
/** Seconds of each shot. Together under the six there may be at most. */
export const TIMES = { tunnel: 2.4, ring: 1.7, line: 1.7 } as const;
/** Every move it shows. Without all of them it doesn't play. */
export const MOVES = ["pgTunnel", "pgCrowd", "pgRing", "pgSpeech"] as const;

/** What each man coming out does with his arms, and how far into it he starts. */
const ARMS: readonly (readonly [(typeof MOVES)[number], number] | null)[] = [["pgTunnel", 0], null, ["pgCrowd", 0], ["pgTunnel", 0.4], null, ["pgCrowd", 0.35], null];

interface Place {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: number;
}
const smooth = (u: number) => {
  const k = Math.max(0, Math.min(1, u));
  return k * k * (3 - 2 * k);
};
/** A down's stand-in: the same men, in places of its own. A new one is a new shot (the stage puts everybody there at once). */
function standIn(sim: PlaySim, plain: boolean): { view: PlaySim; ents: Ent[] } {
  const ents = sim.ents.map((e) => {
    const o = Object.create(e) as Ent;
    // (No star's ring on the grass until the game is on the screen.)
    if (plain) o.ab = null;
    return o;
  });
  const byId = new Map(ents.map((e) => [e.id, e]));
  const view = Object.create(sim) as PlaySim;
  const own = (value: unknown) => ({ value, writable: true });
  Object.defineProperties(view, {
    ents: own(ents),
    byId: own(byId),
    userDef: own(null),
    qb: own(byId.get(sim.qb.id)),
    ball: own({ ...sim.ball, x: HALF, y: 0, held: null, air: null }),
    // (Nobody corrects his way to a spot of the sim's in this phase, and nobody runs a route.)
    phase: own("motion"),
    result: own(null),
    events: own([]),
    targets: own([]),
    mover: own(null),
    motion: own(null),
    pressure: own(0),
  });
  return { view, ents };
}

/** `atHome` = it is his own building: the arches and screens at one end are the home team's, at the other the visitors'. */
export function footballShow(sim: PlaySim, side: "o" | "d", atHome = true): Show {
  const los = sim.o.los;
  // (His own end: behind his offense, or the one his defense guards.)
  const nearEnd = side === "o";
  const mine = (e: Ent) => e.side === side;
  // ── out of the tunnel, in two staggered files ─────────────────────────────
  // (His team's own arch, and the corner with his team's own screen beside it.)
  const end = atHome ? 1 : -1;
  const sx = 1;
  const arch = { x: HALF + sx * ARCH.across, y: 50 - end * ARCH.along - los };
  const out = [-sx * ARCH.out[0], end * ARCH.out[1]] as const;
  const RUN = 6.4;
  const tunnel = (e: Ent, i: number, t: number): Place => {
    // (A body's width of grass between any two, nobody quite in step with the next, and they fan out a little as they come.)
    const across = (i % 2 ? 1 : -1) * (1.3 + 0.15 * (i % 3));
    const pace = RUN * (1 + 0.012 * ((i * 2) % 5) - 0.024);
    const far = 1.9 - i * 1.55 + pace * t;
    const wide = across * (1 + Math.max(0, far - 4) * 0.07);
    return { x: arch.x + out[0] * far - out[1] * wide, y: arch.y + out[1] * far + out[0] * wide, vx: out[0] * pace, vy: out[1] * pace, dir: Math.atan2(out[0], out[1]) };
  };
  // ── the ring ──────────────────────────────────────────────────────────────
  const mid = { x: HALF, y: Math.max(14, Math.min(86, los + (side === "o" ? -13 : 13))) - los };
  const ring = (_: Ent, i: number): Place => {
    if (i === 0) return { ...mid, vx: 0, vy: 0, dir: 0.4 };
    const a = (i / 10) * Math.PI * 2;
    return { x: mid.x + Math.sin(a) * 2.75, y: mid.y + Math.cos(a) * 2.75, vx: 0, vy: 0, dir: a + Math.PI };
  };
  // Everybody who isn't in the picture waits at the far end.
  const away = (e: Ent, i: number): Place => ({ x: 4 + (i % 11) * 3.2, y: (nearEnd ? 82 : 18) - los + (i % 3) * 2, vx: 0, vy: 0, dir: nearEnd ? Math.PI : 0 });
  // ── to the line ───────────────────────────────────────────────────────────
  const line = (e: Ent, i: number, t: number): Place => {
    const back = e.side === "o" ? -1 : 1;
    const from = { x: HALF + (e.x - HALF) * 0.8, y: e.y + back * (3.6 + (i % 4) * 0.35) };
    // (Each a little after the next; everybody is there with a third of a second to spare.)
    const [t0, T] = [(i % 5) * 0.05, 1.1];
    const at = (s: number) => smooth((s - t0) / T);
    const [k, k2] = [at(t), at(t + 0.02)];
    const [dx, dy] = [e.x - from.x, e.y - from.y];
    const go = k < 1;
    return { x: from.x + dx * k, y: from.y + dy * k, vx: go ? (dx * (k2 - k)) / 0.02 : 0, vy: go ? (dy * (k2 - k)) / 0.02 : 0, dir: e.dir };
  };

  const shot = (T: number, place: (e: Ent, i: number, t: number) => Place, all: boolean, cam: (t: number) => CamWant | null, cues: Cue[]): Shot => {
    const { view, ents } = standIn(sim, !all);
    const team = ents.filter(mine);
    const rest = ents.filter((e) => !mine(e));
    const real = sim.ents;
    return {
      T,
      view,
      cues,
      cam,
      step(t) {
        const put = (e: Ent, p: Place, there: boolean) => {
          Object.assign(e, p);
          e.pose = there ? "set" : "run";
        };
        if (all) ents.forEach((e, i) => { const p = place(real[i]!, i, t); put(e, p, !p.vx && !p.vy); });
        else {
          team.forEach((e, i) => put(e, place(e, i, t), false));
          rest.forEach((e, i) => put(e, away(e, i), false));
        }
      },
    };
  };
  const team = sim.ents.filter(mine);
  const face = Math.atan2(out[0], -out[1]);
  const base = { flip: false, lift: 0, speed: 4, pan: 1 };
  return [
    shot(
      TIMES.tunnel,
      tunnel,
      false,
      // Low, in front of them and a step to the side, giving ground as they come.
      (t) => ({ ...base, fx: arch.x + out[0] * (2.5 + t * 2.4), fy: arch.y + out[1] * (2.5 + t * 2.4), back: 11.5 + t * 1.2, height: 1.9 + t * 0.35, ahead: 0, lookUp: 2.2, orbit: face + sx * 0.3 }),
      // (Fists up, just running, or an arm for the crowd: nobody near another doing the same at the same time.)
      team.flatMap((e, i) => {
        const act = ARMS[i % ARMS.length];
        return act ? [{ id: e.id, move: act[0], at: 0.05 + (i % 4) * 0.13, flip: i % 2 === 0, top: true, in: 0.25, from: act[1] }] : [];
      }),
    ),
    shot(
      TIMES.ring,
      ring,
      false,
      (t) => ({ ...base, fx: mid.x, fy: mid.y, back: 8.6 - t * 0.7, height: 5.4 - t * 1.1, ahead: 0, lookUp: 1.5, orbit: -0.9 + t * 0.32 }),
      team.map((e, i) => ({ id: e.id, move: i ? "pgRing" : "pgSpeech", at: 0, flip: false, top: false, in: 0.01 })),
    ),
    // The game's own camera from here: the high shot every down opens on, coming in behind his team.
    shot(TIMES.line, line, true, () => null, []),
  ];
}
