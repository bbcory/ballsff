/**
 * Receiver against corner on the screen (rebuild/play/duel.ts): the least that has to be drawn. His body is the thing to read; this is one small mark in
 * the grass under him, the hands coming when he is square in your face, and one word when something was won or lost.
 */
import type { PlaySim } from "@/lib/rebuild/play/sim";
import { FIELD_W } from "@/lib/rebuild/play/design";
import { DUEL, GUARD } from "@/lib/rebuild/play/duel";
import type { CamWant } from "./stage3d";

interface Stage {
  project(x: number, y: number, up: number): [number, number, number, boolean];
  headOf(id: string): [number, number, number, boolean] | null | undefined;
  ballAt?(): [number, number, number, boolean];
}
const WHITE = "#ffffff", GOLD = "#ffd447", RED = "#ff5a4f", GREEN = "#5dff9b", INK = "rgba(6, 10, 22, 0.8)";

/** Is this the duel's screen right now: from the line-up until the ball is somebody's. */
export const inDuel = (s: PlaySim | null | undefined): boolean => !!s?.oo && !s.result && (s.phase === "pre" || s.phase === "motion" || s.phase === "live" || (s.phase === "air" && s.ball.air?.to === s.oo.me));

/**
 * A little to one side, so the two of them are next to each other in the picture and never one behind the other: the man in front of him, from that
 * man's side; the man behind him, from the free side. (`near` = the one the camera is behind, `other` = the other one; both in the way the camera looks.)
 */
const beside = (dx: number, dy: number, lean: number): number => {
  const k = Math.max(-1, Math.min(1, (Math.abs(dx) > 0.25 ? dx : lean || dx) / 0.5));
  const near = Math.max(0, 1 - Math.max(0, Math.abs(dx) - 1.4) / 1.6);
  return 0.36 * k * Math.max(-1, Math.min(1, dy / 0.8)) * near;
};

/**
 * A man who stood off, or stands square in front of him: he comes straight at him, so the camera goes far round to the wide side, and stays there until
 * he is past. (Far enough that he is beside him whichever way he opens: at 0.62 a man who opened away from the camera was right behind him.)
 */
const OVER = 1.05;
const over = (s: PlaySim, me: { x: number; y: number }, foe: { x: number; y: number }) =>
  s.phase !== "air" && foe.y > me.y - 0.3 && (s.oo!.stance.up ? s.oo!.stance.side === 0 && Math.abs(foe.x - me.x) < 0.7 : Math.abs(foe.x - me.x) < 1.6);

/** Close behind him, his man big in front of him; a little farther back and up when the ball is coming, so he sees where. */
/**
 * The camera stands a step to the side the field is wider on, looking across the two of them, so neither stands behind the other and his
 * hips can be read: further round the closer they stand, less while the ball is up. (Park game's; one camera for career and Park.)
 */
const SIDE = { least: 0.42, near: 0.4, over: 1.4, reach: 6, air: 0.5, middle: FIELD_W / 2, clear: 0.45, close: 3 };
/** `a`: the man the camera stands behind. `b`: the other one. `flip`: the camera looks back toward the passer (the corner's side). */
function swing(s: PlaySim, a: { x: number; y: number }, b: { x: number; y: number } | undefined, flip = false): number {
  const far = b ? Math.min(SIDE.reach, Math.hypot(a.x - b.x, a.y - b.y)) : SIDE.reach;
  let turn = (a.x < SIDE.middle ? 1 : -1) * (SIDE.least + SIDE.near * (1 - far / SIDE.reach)) * (s.phase === "air" ? SIDE.air : 1);
  // Standing close, a man shaded to the far side would be exactly behind the other one from here: never look down the line between them.
  if (b && far < SIDE.close && s.phase !== "air") {
    const line = -Math.atan2(b.x - a.x, Math.max(0.2, flip ? a.y - b.y : b.y - a.y));
    if (Math.abs(turn - line) < SIDE.clear) turn = line + SIDE.clear * (Math.abs(line + SIDE.clear) <= Math.abs(line - SIDE.clear) ? 1 : -1);
  }
  return turn;
}
/** `near`: how far off the ball is when half of the change to its shot has happened; `dot`: the farthest (yards) the camera may be asked to go from him; the others are yards for each yard it is off. */
const BALL = { most: 32, near: 4, out: 0.22, up: 0.4, z: 0.45, aside: 1, fits: 6, speed: 11, ramp: 0.5, stands: 30, dot: 46 };

export function duelShot(s: PlaySim, wide: boolean): CamWant {
  if (s.oo!.guard) {
    // The corner: behind him, looking at the man he has and the passer past him. Whoever is deeper is the one the camera stays behind; never in the stands.
    const c = s.byId.get(s.oo!.foe)!, r = s.byId.get(s.oo!.me)!, up = s.phase === "air";
    const deep = Math.max(c.y, r.y), room = 113 - s.o.los - deep;
    const want = (wide ? 5.4 : 6.8) + (up ? 1.6 : 0), back = Math.max(3.2, Math.min(want, room));
    return { fx: (c.x + r.x) / 2, fy: deep, back, height: (wide ? 2.7 : 3.5) + (up ? 0.9 : 0) + (want - back) * 0.6 + (s.phase === "pre" || s.phase === "motion" ? SIDE.over : 0), ahead: 6, flip: true, lift: 0, speed: s.phase === "pre" ? 5 : 9, pan: 1, orbit: swing(s, c, r, true) };
  }
  const me = s.byId.get(s.oo!.me)!, foe = s.byId.get(s.oo!.foe), air = s.phase === "air";
  // (A man he has left behind him stays in the picture: his hips are what comes next.)
  const left = foe && s.phase === "live" ? Math.max(0, Math.min(4.2, me.y - foe.y + 1.6)) : 0;
  const [near, height] = air ? [wide ? 7.6 : 9, wide ? 3.6 : 4.6] : [wide ? 5.6 : 7, wide ? 2.7 : 3.5];
  const shot: CamWant = { fx: me.x, fy: me.y, back: near + left, height: height + left * 0.28, ahead: air ? 7 : foe && over(s, me, foe) ? 2.5 : 6.5, flip: false, lift: 0, speed: s.phase === "pre" ? 5 : 9, pan: 1, orbit: !foe ? 0 : over(s, me, foe) ? (me.x < FIELD_W / 2 ? OVER : -OVER) : beside(foe.x - me.x, foe.y - me.y, s.oo!.hips) };
  // (Which way the phone was held at the snap: turning it in the middle of a play changes nothing before the next one.)
  const was = before.get(s), flat = was && s.phase !== "pre" && s.phase !== "motion" ? was.wide : wide;
  // (Held upright the camera stays behind him as ever: drawn back far enough to see the ball there, he was a dot.)
  if (air && s.ball.air) return flat ? withBall(s, me, shot) : shot;
  before.set(s, { wide: flat, yaw: Math.atan2(Math.sin(shot.orbit ?? 0) * shot.back, Math.cos(shot.orbit ?? 0) * shot.back + shot.ahead) });
  return shot;
}

/** As it was on the last picture before the ball was in the air: the way the phone was held at the snap, and which way the receiver's camera faced (radians from straight downfield). */
const before = new WeakMap<PlaySim, { wide: boolean; yaw: number; far?: boolean }>();

/**
 * Phone held sideways only. The ball on its way to him comes from behind this camera and from the side. So the camera goes back to behind the two of them,
 * looks between them and goes higher the farther off the ball still is, and comes down to him again as it arrives (the Lot's
 * camera frames them the same way, freeCam). Never into the stands.
 */
function withBall(s: PlaySim, me: { x: number; y: number }, shot: CamWant): CamWant {
  const b = s.ball, t = Math.min(1, b.air!.t / BALL.ramp), w = t * t * (3 - 2 * t);
  const far = Math.min(BALL.most, Math.hypot(b.x - me.x, b.y - me.y)), k = far / (far + BALL.near);
  const wide = Math.max(0, Math.abs(b.x - me.x) - BALL.fits) * BALL.aside, back = shot.back + far * BALL.out + wide, fy = Math.max(Math.min(me.y, b.y), back - BALL.stands - s.o.los);
  const mix = (from: number, to: number) => from + (to - from) * w;
  let fx = mix(shot.fx, me.x + (b.x - me.x) * 0.5), at = mix(shot.fy, fy), B = mix(shot.back, back), high = mix(shot.height, shot.height + far * BALL.up + b.z * BALL.z + wide * 0.6);
  const A = mix(shot.ahead, shot.ahead * (1 - k) + (shot.ahead * 0.5 + far * 0.5) * k);
  // (The way it faced before the throw, kept: the swing round him that gives that same heading from this far back.)
  const rec = before.get(s), yaw = rec?.yaw ?? 0, orbit = yaw + Math.asin(Math.max(-1, Math.min(1, (A / B) * Math.sin(yaw))));
  // (Settled once, as the ball leaves: a throw that would draw the camera so far off that he is a dot keeps the camera behind him to the end.)
  const off = Math.hypot(back * Math.sin(yaw) + (b.x - me.x) * 0.5, me.y - fy + back * Math.cos(yaw), shot.height + far * BALL.up + b.z * BALL.z + wide * 0.6);
  if (rec && rec.far === undefined) rec.far = off > BALL.dot;
  if (rec?.far) return shot;
  return { ...shot, fx, fy: at, back: B, height: high, ahead: A, orbit, speed: BALL.speed };
}

const WORD: Record<string, [string, string]> = { by: ["BY HIM", GREEN], jammed: ["HELD UP", RED], even: ["EVEN", WHITE], open: ["OPEN", GREEN], step: ["HALF A STEP", WHITE], covered: ["HE'S ON YOU", RED], trip: ["TOO SOON", RED] };
/** The same moments from the corner. */
const HIS: Record<string, [string, string]> = { held: ["GOT HIM", GREEN], beaten: ["BY YOU", RED], read: ["IN HIS POCKET", GREEN], bit: ["YOU BIT", RED], wrong: ["WRONG WAY", RED], jumpy: ["NOTHING THERE", RED], late: ["TOO LATE", RED] };

/** The back against the man in the hole: his screen from the line-up until a moment after it is decided. */
export const inHole = (s: PlaySim | null | undefined): boolean => !!s?.gap && !s.result && (s.phase === "pre" || s.phase === "motion" || (s.phase === "run" && (!s.gap.said || s.t - s.gap.said.at < 0.6)));
/** Close behind him and high enough to look over his own line at the man who waits. */
export function holeShot(s: PlaySim, wide: boolean): CamWant {
  const me = s.byId.get(s.gap!.me)!, foe = s.byId.get(s.gap!.foe)!, pre = s.phase !== "run";
  // (A step beside him, so his own back isn't in front of the man he reads.)
  const off = s.gap!.x < FIELD_W / 2 ? 1.5 : -1.5;
  return { fx: me.x * 0.35 + s.gap!.x * 0.65 + off, fy: me.y, back: wide ? 5.6 : 7.4, height: wide ? 5 : 6.2, ahead: Math.max(4, foe.y - me.y), flip: false, lift: 0, speed: pre ? 4 : 7, pan: 1, orbit: 0 };
}
const AT_HOLE: Record<string, [string, string]> = { through: ["THROUGH", GREEN], there: ["HE'S THERE", RED], soon: ["TOO SOON", RED], late: ["TOO LATE", RED], straight: ["HIT IT", WHITE] };
export function drawHole(c: CanvasRenderingContext2D, st: Stage, s: PlaySim, w: number, h: number) {
  const g = s.gap, me = g && s.byId.get(g.me), foe = g && s.byId.get(g.foe);
  if (!g || !me || !foe || s.result) return;
  c.save();
  const l = s.holeOn ? g.show : null;
  if (l) {
    // Beside him on the side he shows: open while it is only his shoulders, gold as his hips go too.
    const real = l.real && s.t >= l.sinks, p = [[1.1, -0.9], [2.9, 0], [1.1, 0.9], [1.6, 0]].map(([x, y]) => st.project(foe.x + l.way * x!, foe.y + y!, 0));
    if (p.every((q) => q[3])) {
      c.lineJoin = "round";
      c.beginPath();
      p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
      c.closePath();
      c.lineWidth = 8;
      c.strokeStyle = INK;
      c.stroke();
      if (real) (c.fillStyle = GOLD), c.fill();
      c.lineWidth = 4;
      c.strokeStyle = real ? GOLD : WHITE;
      c.stroke();
    }
  }
  const age = g.said ? s.t - g.said.at : 9;
  if (g.said && age < 0.5) {
    const [word, color] = AT_HOLE[g.said.k]!, head = st.headOf(me.id), size = Math.round(Math.min(34, h * 0.07)) * (1 + Math.max(0, 0.12 - age) * 2.5);
    const x = Math.max(90, Math.min(w - 90, head?.[3] ? head[0] : w / 2)), y = Math.max(84, (head?.[3] ? head[1] : h * 0.4) - 22 - age * 16);
    c.globalAlpha = Math.min(1, (0.5 - age) * 5);
    c.font = `800 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    c.textAlign = "center";
    c.lineJoin = "round";
    c.lineWidth = 6;
    c.strokeStyle = INK;
    const text = g.said.k === "through" && g.said.grade === 2 ? "RIGHT THROUGH" : word;
    c.strokeText(text, x, y);
    c.fillStyle = color;
    c.fillText(text, x, y);
  }
  c.restore();
}

/** Where the ball has been on its way to him, on the screen: its tail. */
const tails = new WeakMap<PlaySim, { t: number; at: [number, number][] }>();
/** The ball in the air can always be found: a light round it and a tail behind it. */
function drawBall(c: CanvasRenderingContext2D, st: Stage, s: PlaySim, w: number, h: number) {
  const b = st.ballAt?.();
  if (!b?.[3]) return;
  let tail = tails.get(s);
  if (!tail) tails.set(s, (tail = { t: -1, at: [] }));
  if (s.t !== tail.t) (tail.t = s.t), tail.at.push([b[0], b[1]]), tail.at.length > 16 && tail.at.shift();
  c.lineCap = "round";
  for (let i = 1; i < tail.at.length; i++) {
    const k = i / tail.at.length, [x0, y0] = tail.at[i - 1]!, [x1, y1] = tail.at[i]!;
    if (Math.hypot(x1 - x0, y1 - y0) > w * 0.3) continue;
    c.globalAlpha = 0.75 * k;
    c.strokeStyle = GOLD;
    c.lineWidth = 2 + 7 * k;
    c.beginPath();
    c.moveTo(x0, y0), c.lineTo(x1, y1);
    c.stroke();
  }
  // Over the top of the picture or off its side: the light waits at the edge, where it will come in.
  const x = Math.max(14, Math.min(w - 14, b[0])), y = Math.max(74, Math.min(h - 14, b[1])), r = Math.max(9, Math.min(26, b[2] * 0.3));
  const g = c.createRadialGradient(x, y, r * 0.3, x, y, r * 2);
  g.addColorStop(0, "rgba(255, 236, 150, 0.75)");
  g.addColorStop(1, "rgba(255, 212, 71, 0)");
  c.globalAlpha = 1;
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r * 2, 0, Math.PI * 2);
  c.fill();
  c.lineWidth = 2.5;
  c.strokeStyle = WHITE;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.stroke();
}

/** Park says "early" and "late" for everything his thumb does, in both sports; the other games keep their words. */
export const parkWord = (t: string): string => (t === "TOO SOON" || t === "TOO EARLY" ? "EARLY" : t === "TOO LATE" ? "LATE" : t);
/** Park: the word for a beaten man stands over him; is it he himself, "BROKE HIS ANKLES!" over his own head would read as his doing. */
export function overMe(e: string, text: string, me: string | undefined): string {
  const [k, kind, , beaten] = e.split(":");
  return k === "beat" && kind !== "dodge" && !!me && beaten === me ? "HE GOT BY YOU" : text;
}
export function drawDuel(c: CanvasRenderingContext2D, st: Stage, s: PlaySim, w: number, h: number, park = false) {
  const oo = s.oo;
  if (!oo || s.result) return;
  const foe = s.byId.get(oo.foe), me = s.byId.get(oo.me);
  if (!foe || !me) return;
  c.save();
  if (s.phase === "air" && s.ball.air?.to === me.id) drawBall(c, st, s, w, h);
  if (oo.guard && s.phase === "live") {
    // What the receiver shows, on the grass beside him on the side he looks to: an open arrow while it is only his head, real or not; filled in gold as
    // his hips go too, and then it is real. (Off the line there is no fake: gold at once.)
    const l = oo.lean, t = s.t, off = !oo.line && t > oo.off.at - GUARD.lean ? oo.off.way : 0;
    const way = l && !l.answered ? l.way : off, real = off !== 0 || (!!l && l.real && t >= l.sinks);
    if (way) {
      const p = [[1.7, -1], [3.5, 0], [1.7, 1], [2.2, 0]].map(([x, y]) => st.project(me.x + way * x!, me.y + 0.2 + y!, 0));
      if (p.every((q) => q[3])) {
        c.globalAlpha = 1;
        c.lineJoin = "round";
        c.beginPath();
        p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
        c.closePath();
        c.lineWidth = 8;
        c.strokeStyle = INK;
        c.stroke();
        if (real) (c.fillStyle = GOLD), c.fill();
        c.lineWidth = 4;
        c.strokeStyle = real ? GOLD : WHITE;
        c.stroke();
      }
    }
  }
  if (!oo.guard && s.phase !== "air" && s.phase !== "run") {
    // Under him: which way he is open. A wedge on the grass on that side; two short bars while he is square.
    const way = oo.line || s.phase === "live" && !oo.stance.up ? oo.hips : oo.stance.side, fresh = oo.hips !== 0 && s.t - oo.since < DUEL.fresh[0];
    const at = (dx: number, dy: number) => st.project(foe.x + dx, foe.y + dy, 0);
    const p = way === 0 ? [at(-0.7, -0.5), at(0.7, -0.5), at(0.7, -0.78), at(-0.7, -0.78)] : [at(way * 0.55, -0.55), at(way * 1.5, 0), at(way * 0.55, 0.55)];
    if (p.every((x) => x[3])) {
      c.beginPath();
      p.forEach((x, i) => (i ? c.lineTo(x[0], x[1]) : c.moveTo(x[0], x[1])));
      c.closePath();
      c.globalAlpha = fresh ? 0.95 : 0.6;
      c.fillStyle = fresh ? GOLD : WHITE;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = INK;
      c.stroke();
    }
    // Square in his face: the hands come. A ring closes on his chest; the flick belongs where it meets.
    if (!oo.line && oo.stance.up && oo.stance.side === 0 && s.phase === "live") {
      const left = oo.punch - s.t, q = st.project(foe.x, foe.y, 1.35);
      if (left < DUEL.tell + 0.08 && left > -0.12 && q[3]) {
        const r = Math.max(9, q[2] * 0.42), open = Math.max(0, left / (DUEL.tell + 0.08));
        c.globalAlpha = 1;
        c.lineWidth = 4;
        c.strokeStyle = left < DUEL.punchWin[0] ? GOLD : WHITE;
        c.beginPath();
        c.arc(q[0], q[1], r * (1 + open * 1.5), 0, Math.PI * 2);
        c.stroke();
      }
    }
  }
  // What came of it, over his own head and gone in a moment.
  const got = oo.guard ? (oo.said ? { k: oo.said.k as string, at: oo.said.at, g: oo.said.grade } : null) : oo.last && (!oo.line || oo.last.at >= oo.line.at) ? { k: oo.last.says as string, at: oo.last.at, g: oo.last.grade } : oo.line && oo.line.at > 0 ? { k: oo.line.says as string, at: oo.line.at, g: 0 } : null;
  const age = got ? s.t - got.at : 9;
  if (got && age < 0.75 && s.phase !== "run") {
    const [word, color] = (oo.guard ? HIS : WORD)[got.k] ?? ["", WHITE], head = st.headOf(oo.guard ? foe.id : me.id), size = Math.round(Math.min(34, h * 0.07)) * (1 + Math.max(0, 0.12 - age) * 2.5);
    const x = Math.max(90, Math.min(w - 90, head?.[3] ? head[0] : w / 2)), y = Math.max(84, (head?.[3] ? head[1] : h * 0.4) - 22 - age * 16);
    c.globalAlpha = Math.min(1, (0.75 - age) * 4);
    c.font = `800 ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`;
    c.textAlign = "center";
    c.lineJoin = "round";
    c.lineWidth = 6;
    c.strokeStyle = INK;
    const text = got.k === "open" && got.g === 2 ? "WIDE OPEN" : park ? parkWord(word) : word;
    c.strokeText(text, x, y);
    c.fillStyle = color;
    c.fillText(text, x, y);
  }
  c.restore();
}
