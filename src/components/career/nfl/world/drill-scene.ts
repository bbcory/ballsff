/**
 * Career · Football practice, new look: who stands on the field in each drill and what they do when he presses. Pictures only: the reps, the
 * time he has and the score are lib/career/nfl/world/drills.ts, as ever. Stand-ins the 3D stage can pose, like the kicking unit (kick-unit.ts).
 *
 * Yards: x across the field (0 to 40, 20 = the middle), y from the line of scrimmage, upfield.
 */
import type { Rep } from "@/lib/career/nfl/world/drills";
import type { PlaySim, Pose } from "@/lib/rebuild/play/sim";
import type { Player } from "@/lib/rebuild/types";

/** What he did, and how long ago. */
export interface Act { ok: boolean; pick?: string | undefined; t: number }
export interface Man { id: string; role: string; side: "o" | "d"; x: number; y: number; vx: number; vy: number; dir: number; pose: Pose; p: Player }
export interface Shot { fx: number; fy: number; back: number; height: number; ahead: number; flip: boolean; orbit?: number }
export interface Scene {
  sim: PlaySim;
  shot: Shot;
  cones: [number, number][];
  /** The blocking sled, where it is now. */
  sled: { x: number; y: number } | null;
  /** A loaded bar in his hands, and a bench behind him. */
  bar: boolean;
  /** He is on defense: his colors go on that side, and it is seen the other way. */
  onD: boolean;
  /** One picture further. `t`: seconds since the rep began, `cue`: seconds since its cue showed (below 0 = not yet), `taps`: how many so far. */
  step: (dt: number, t: number, cue: number, act: Act | null, taps: number) => void;
}
/** Seconds what he did is seen before the next rep. */
export const SEEN: Record<Rep["kind"], number> = { timing: 1.1, react: 0.85, read: 1.1, rhythm: 0.9 };
/** What it was, in a word or two. */
const WORDS: Record<string, [string, string]> = {
  "qb-read": ["Right", "Wrong look"], "qb-release": ["On the money", "Off target"], "rb-hole": ["Through the hole", "Stuffed"], cuts: ["Sharp cut", "Wrong way"], hands: ["Caught", "Dropped"],
  routes: ["Clean break", "Wrong route"], sled: ["Whistle", "Whistle"], getoff: ["First off the ball", "Late"], keys: ["Right", "Wrong read"], mirror: ["Stayed with him", "He got away"],
  forty: ["Through the line", "Through the line"], bench: ["Time", "Time"], vert: ["Up there", "Came up early"], broad: ["Stuck it", "Came up short"], cone: ["Sharp turn", "Wrong way"], shuttle: ["Sharp turn", "Wrong way"],
};
export const wordFor = (drill: string, ok: boolean) => (WORDS[drill] ?? ["Good", "Missed"])[ok ? 0 : 1];

const TURN = Math.PI;
/** From a man to the sled's pads when he is on them (yards). */
const REACH = 0.75;
/** The way a pick goes across the field (a drill is seen from behind him, so left is left). */
const way = (pick: string | undefined) => (pick === "Left" || pick === "Out" ? -1 : 1);

export function drillScene(drill: string, rep: Rep, me: Player, n = 0): Scene {
  const onD = drill === "getoff" || drill === "keys" || drill === "mirror", ents: Man[] = [];
  const add = (id: string, role: string, side: "o" | "d", x: number, y: number, j: string, dir = side === "o" ? 0 : TURN, pose: Pose = "set") => {
    const m = { id, role, side, x, y, vx: 0, vy: 0, dir, pose, p: (id === "me-1" ? me : { n: "", j }) as Player, ab: null, stun: 0, react: 0, rest: 0 } as unknown as Man;
    ents.push(m);
    return m;
  };
  // (Out of sight where nobody needs one.)
  const ball = { x: 20, y: -70, z: 0, held: null as string | null, air: null as unknown };
  /** The two lines, `off` yards to one side. */
  const line = (off = 0) => {
    for (let i = 0; i < 5; i++) add(`OL${i}`, `OL${i}`, "o", 16 + off + i * 2, -0.7, String(61 + i * 3));
    for (let i = 0; i < 4; i++) if (!(drill === "getoff" && i === 0)) add(`DL${i}`, `DL${i}`, "d", 17 + off + i * 2, 0.9, String(90 + i));
  };
  const at = (id: string) => ents.find((e) => e.id === id)!;
  /** He goes that way at that speed (yards a second); standing still he keeps facing where he did. */
  const go = (e: Man, vx: number, vy: number, dt: number, pose: Pose = "run", face?: number) => {
    // (Nobody starts or stops at once.)
    const k = Math.min(1, dt * 9);
    (e.vx += (vx - e.vx) * k), (e.vy += (vy - e.vy) * k);
    (e.x += e.vx * dt), (e.y += e.vy * dt);
    e.pose = pose;
    e.dir = face ?? (Math.hypot(e.vx, e.vy) > 0.6 ? Math.atan2(e.vx, e.vy) : e.dir);
  };
  /** A ball on its way from one place to another. */
  const fly = (from: [number, number], to: [number, number], t: number, dur: number, peak: number) => {
    const k = Math.min(1, t / dur);
    ball.held = null;
    (ball.x = from[0] + (to[0] - from[0]) * k), (ball.y = from[1] + (to[1] - from[1]) * k), (ball.z = 1.6 + 4 * peak * k * (1 - k));
    // (No ring at his feet in the catching drill: he knows where it comes.)
    ball.air = k < 1 ? { x0: from[0], y0: from[1], x1: to[0], y1: drill === "hands" ? -400 : to[1], t, dur, peak, to: "", kind: "lob" } : null;
    return k >= 1;
  };
  if (/^(getoff|keys|qb-read|rb-hole)$/.test(drill)) ball.y = -0.6;
  let phase: PlaySim["phase"] = drill === "hands" ? "live" : "pre", cones: [number, number][] = [], sled: Scene["sled"] = null;
  let shot: Shot = { fx: 20, fy: -3.5, back: 6.2, height: 4.2, ahead: 9, flip: false };
  let step: Scene["step"] = () => undefined;

  if (drill === "rb-hole") {
    line();
    const lb = add("LB1", "LB1", "d", 20, 5.5, "54"), him = add("me-1", "RB", "o", 20, -6.5, me.j ?? "");
    ball.held = "me-1";
    step = (dt, _t, _c, act) => {
      if (!act) return;
      phase = "run";
      for (const e of ents) if (e !== him && e !== lb) go(e, act.ok ? (e.x < 20.2 ? -1.5 : 1.5) : 0, act.ok ? 0 : e.side === "d" ? -0.5 : 0, dt, e.side === "o" ? "block" : "rush", e.side === "o" ? 0 : TURN);
      go(lb, 0, act.ok ? 1.5 : -3, dt, "run", TURN);
      go(him, 0, act.ok ? 7.5 : him.y < -2.2 ? 5 : 0, dt);
    };
  } else if (drill === "hands") {
    const coach = add("QB", "QB", "o", 20, 13, "7", TURN), him = add("me-1", "WR1", "o", 20, 0, me.j ?? "");
    ball.held = "QB";
    shot = { fx: 20.6, fy: 0.6, back: 5.4, height: 3.4, ahead: 8, flip: false };
    step = (dt, _t, _c, act) => {
      if (!act) return;
      phase = "air";
      const there = fly([coach.x, coach.y - 0.6], act.ok ? [20.2, 0.5] : [21.6, -4], act.t, act.ok ? 0.5 : 0.7, 0.5);
      if (act.t > 0.14) him.pose = "catch";
      if (there && act.ok) ball.held = "me-1";
      if (there && !act.ok) ball.z = 0.15;
      go(coach, 0, 0, dt, "throw", TURN);
      go(him, 0, act.ok && there ? 3 : 0, dt, act.ok && there ? "run" : "catch", 0);
    };
  } else if (drill === "qb-release") {
    line();
    const man = add("WR1", "WR1", "o", 29, 9, "11"), him = add("me-1", "QB", "o", 20, -5, me.j ?? "");
    add("CB1", "CB1", "d", 31.5, 11, "24");
    ball.held = "me-1";
    shot = { fx: 22.4, fy: -3.4, back: 6.6, height: 4.6, ahead: 12, flip: false };
    step = (dt, _t, _c, act) => {
      phase = act ? "air" : "live";
      for (const e of ents) if (/^(OL|DL)/.test(e.id)) go(e, 0, 0, dt, e.side === "o" ? "block" : "rush", e.side === "o" ? 0 : TURN);
      go(at("CB1"), 0, 0, dt, "cover", TURN);
      go(man, act ? 1.5 : 0, act ? 2.5 : 0, dt, act && act.t > 0.45 ? "catch" : "run", act ? Math.PI * 1.15 : 0);
      go(him, 0, 0, dt, "throw", 0.55);
      if (!act) return;
      const there = fly([20.4, -4.8], act.ok ? [30, 11] : [34.5, 17], act.t, 0.75, act.ok ? 1.6 : 3);
      if (there && act.ok) ball.held = "WR1";
      if (there && !act.ok) ball.z = 0.15;
    };
  } else if (drill === "cuts" || drill === "cone" || drill === "shuttle") {
    const him = add("me-1", me.p === "WR" || me.p === "TE" ? "WR1" : "RB", "o", 20, -5, me.j ?? "");
    cones = [[20, 1.6], [15.5, 4], [24.5, 4], [17.5, 7.5], [22.5, 7.5]];
    if (drill === "cuts" && me.p === "RB") ball.held = "me-1";
    shot = { fx: 20, fy: -1.5, back: 6.4, height: 4, ahead: 8, flip: false };
    step = (dt, t, _c, act) => {
      phase = "run";
      if (act?.pick) go(him, way(act.pick) * 6.5, 3, dt);
      else go(him, 0, t < 0.75 ? 6 : Math.max(0, (0.3 - him.y) * 1.2), dt);
    };
  } else if (drill === "routes") {
    const him = add("me-1", "WR1", "o", 19, -4, me.j ?? ""), corner = add("CB1", "CB1", "d", 19.6, 4, "24", TURN, "cover");
    cones = [[19, 1.8]];
    shot = { fx: 19.3, fy: -1.5, back: 6.8, height: 4.4, ahead: 9, flip: false };
    step = (dt, t, _c, act) => {
      phase = "live";
      const to: [number, number] = act?.pick === "Post" ? [3.4, 6] : [way(act?.pick) * 6.8, 0.6];
      if (act?.pick) go(him, to[0], to[1], dt);
      else go(him, 0, t < 0.75 ? 5.5 : Math.max(0, (0.6 - him.y) * 1.2), dt);
      // (Beaten by a right one, there with a wrong one.)
      if (act?.pick) go(corner, act.ok ? -to[0] * 0.25 : to[0] * 0.9, act.ok ? 2 : to[1], dt, act.ok ? "cover" : "run", act.ok ? TURN : undefined);
      else go(corner, 0, t < 0.9 ? 2 : 0, dt, "cover", TURN);
    };
  } else if (drill === "mirror") {
    const him = add("me-1", "CB1", "d", 20, 0, me.j ?? "", 0, "cover"), man = add("WR1", "WR1", "o", 20, 4.2, "11", TURN);
    const cue = rep.kind === "react" ? way(rep.cue) : 1;
    shot = { fx: 20, fy: 0.3, back: 5.6, height: 3.5, ahead: 7, flip: false };
    step = (dt, _t, c, act) => {
      phase = "live";
      go(man, c >= 0 && c < 0.9 ? cue * 4 : 0, 0, dt, "run", TURN);
      go(him, act?.pick ? way(act.pick) * 4 : 0, 0, dt, "cover", 0);
    };
  } else if (drill === "getoff") {
    // (He is the end of the line, shoulder to shoulder with the next man.)
    line(2.3);
    ball.x = 22.3;
    const him = add("me-1", "DL0", "d", 20, 1, me.j ?? ""), qb = add("QB", "QB", "o", 22.3, -5, "9");
    shot = { fx: 20, fy: 0.8, back: 5.8, height: 3.7, ahead: 7, flip: true };
    step = (dt, _t, c, act) => {
      if (c >= 0 || act) {
        phase = "live";
        ball.held = c >= 0 ? "QB" : null;
        if (c >= 0) for (const e of ents) if (e !== him && e !== qb) go(e, 0, e.side === "o" ? -0.8 : -0.4, dt, e.side === "o" ? "block" : "rush", e.side === "o" ? 0 : TURN);
      }
      if (act) go(him, act.ok ? 1.2 : 0, act.ok ? -7 : act.pick ? -1 : -0.6, dt, "rush", TURN);
    };
  } else if (drill === "keys") {
    line();
    const him = add("me-1", "LB1", "d", 20, 5, me.j ?? "", TURN, "cover"), qb = add("QB", "QB", "o", 20, -4.6, "9"), rb = add("RB", "RB", "o", 22, -5.4, "28"), te = add("TE", "TE", "o", 26, -0.7, "86");
    const says = rep.kind === "read" ? rep.shows : "", run = rep.kind === "read" && rep.right === "Run", fake = /fakes the handoff/.test(says), pull = /guard pulls/.test(says) ? "OL1" : /pulling center/.test(says) ? "OL2" : null;
    shot = { fx: 20, fy: 4.6, back: 5.8, height: 4.8, ahead: 9, flip: true };
    ball.held = "QB";
    step = (dt, t, _c, act) => {
      // (The first second of the play, and there it stops until he has called it.)
      const on = act || t < 1.15;
      phase = "live";
      for (const e of ents) {
        if (/^OL/.test(e.id)) go(e, on && run ? (e.id === pull ? -3.4 : pull ? 0.5 : -0.4) : 0, on ? (run ? (e.id === pull ? -0.9 : 1) : fake ? 0 : -1.6) : 0, dt, run && e.id === pull ? "run" : "block", run && e.id === pull ? undefined : 0);
        else if (/^DL/.test(e.id)) go(e, 0, on ? (run ? -0.2 : -1) : 0, dt, "rush", TURN);
      }
      go(te, 0, on && !run ? 4.5 : on ? 0.6 : 0, dt, run ? "block" : "run", 0);
      if (run) (ball.held = t > 0.5 ? "RB" : "QB"), go(rb, on ? -3 : 0, on ? 2.6 : 0, dt), go(qb, 0, 0, dt, "set", 0);
      else go(rb, on && fake ? -2.6 : 0, on && fake ? 2 : 0, dt, fake ? "run" : "block", fake ? undefined : 0), go(qb, 0, on ? -2 : 0, dt, t < 0.6 && fake ? "run" : "throw", t < 0.6 && fake ? TURN : 0);
      if (act) go(him, run === act.ok ? -1.6 : 0, run === act.ok ? -4.5 : 4, dt, "run", TURN);
      else go(him, 0, 0, dt, "cover", TURN);
    };
  } else if (drill === "qb-read") {
    line();
    const says = rep.kind === "read" ? rep.shows : "", bail = /bailing/.test(says), rolls = /rolls down/.test(says), out = /walked out/.test(says);
    const him = add("me-1", "QB", "o", 20, -5, me.j ?? "");
    add("WR1", "WR1", "o", 7, 0, "11"), add("WR2", "WR2", "o", 33, 0, "17");
    const c1 = add("CB1", "CB1", "d", 7, bail ? 3 : 1.8, "24", TURN, "cover"), c2 = add("CB2", "CB2", "d", 33, bail ? 3 : 1.8, "21", TURN, "cover");
    add("LB1", "LB1", "d", 17, 4.6, "54", TURN, "cover"), add("LB2", "LB2", "d", out ? 30 : 23, 4.6, "52", TURN, "cover");
    const deep: [number, number][] = /middle of the field/.test(says) ? [[20, 14], [25, 6]] : rolls ? [[14, 12], [26, 12]] : out ? [[13, 14], [24, 6]] : /wide, shoulders/.test(says) ? [[9, 12], [31, 12]] : /level at 10/.test(says) ? [[14, 10], [26, 10]] : [[14.5, 12], [25.5, 12]];
    const [s1, s2] = deep.map(([x, y], i) => add(`S${i + 1}`, `S${i + 1}`, "d", x, y, i ? "32" : "29", TURN, "cover")) as [Man, Man];
    shot = { fx: 20, fy: -5, back: 5.8, height: 6, ahead: 14, flip: false };
    step = (dt, t) => {
      go(him, 0, 0, dt, "set", 0);
      if (rolls) go(s2, 0, t > 0.5 && s2.y > 5.5 ? -5 : 0, dt, "cover", TURN), go(s1, t > 0.5 && s1.x < 20 ? 4.5 : 0, 0, dt, "cover", TURN);
      if (bail) for (const c of [c1, c2]) go(c, 0, t > 0.5 && c.y < 7 ? 3.6 : 0, dt, "cover", TURN);
    };
  } else if (drill === "sled" || drill === "forty") {
    const par = rep.kind === "rhythm" ? rep.par : 30, run = drill === "forty", from = run ? -20 : -2, him = add("me-1", me.p === "TE" || me.p === "RB" ? "TE" : "DL0", "o", 20, from, me.j ?? "", 0, run ? "set" : "block");
    if (!run) sled = { x: 20, y: from + REACH };
    if (run) cones = [0, 10, 20].flatMap((y): [number, number][] => [[17.5, y - 20], [22.5, y - 20]]).concat([[17.5, 20], [22.5, 20]]);
    shot = { fx: run ? 20 : 19.4, fy: from, back: run ? 6.4 : 5.8, height: 3.7, ahead: 7, flip: false, orbit: run ? 0.25 : 0.75 };
    step = (dt, _t, _c, _act, taps) => {
      phase = taps ? "live" : "pre";
      const to = from + (run ? 40 : 11) * Math.min(1.15, taps / par), v = Math.max(0, Math.min(run ? 10 : 5, (to - him.y) * 4));
      go(him, 0, v, dt, taps && run ? "run" : run ? "set" : "block", 0);
      if (sled) sled.y = him.y + REACH;
      shot.fy = him.y;
    };
  } else {
    // The bench and the two jumps: him alone, in front of everybody. (The jump itself is a move of the stage's: drill-field.tsx.)
    const him = add("me-1", me.p, "o", 20, -2, me.j ?? "");
    shot = { fx: 20, fy: -2, back: 5, height: 2.8, ahead: 5, flip: false, orbit: 0.5 };
    // (The bench: every tap is one press, the bar out and back again.)
    let had = 0, out = 0;
    if (drill === "bench") {
      shot = { fx: 20, fy: -2, back: 4.8, height: 2.6, ahead: 4, flip: false, orbit: 0.8 };
      step = (dt, _t, _c, _act, taps) => {
        phase = "live";
        if (taps > had) (had = taps), (out = 0.16);
        out = Math.max(0, out - dt);
        go(him, 0, 0, dt, out > 0 ? "block" : "drop", 0);
      };
    } else step = (dt, _t, _c, act) => {
      phase = act ? "live" : "pre";
      go(him, 0, drill === "broad" && act && act.t < 0.5 ? (act.ok ? 6 : 3) : 0, dt, "set", 0);
    };
  }
  // (Where he goes across the field, the picture goes with him, a little behind.)
  if (/^(cuts|cone|shuttle|routes|mirror)$/.test(drill)) {
    const own = step, from = ents.find((e) => e.id === "me-1")!, x0 = from.x;
    step = (dt, t, cue, act, taps) => {
      const was = from.x;
      own(dt, t, cue, act, taps);
      if (Math.abs(from.x - x0) < 9) shot.fx += (from.x - was) * (drill === "mirror" ? 1 : 0.85);
    };
  }
  // (A new rep starts from its own spot: a hair to one side each time, so two in a row never look like one picture that jumped.)
  shot.fx += ((n % 3) - 1) * 0.35;
  const byId = new Map(ents.map((e) => [e.id, e])), mine = byId.get("me-1")!;
  const fake = { o: { los: shot.flip ? 22 : 30, look: "man", play: { read: "" } }, ents, byId, ball, get phase() { return phase; }, result: null, userDef: null, targets: [], rings: {}, skill: [], qb: byId.get("QB") ?? mine, events: [], pressure: 0, free: null, t: 0,
    // (What the stage asks a real down.)
    carrier: () => (ball.held ? byId.get(ball.held) : undefined), blockMan: () => null, guide: () => null, routePath: () => [], runPath: () => [], rushes: () => false, zoneOf: () => null, hunters: () => [], feetIn: () => true, mightLand: () => false };
  return { sim: fake as unknown as PlaySim, shot, get cones() { return cones; }, get sled() { return sled; }, bar: drill === "bench", step, onD };
}
