// The bar (docs/arcade-moves-catalog.md), measured. Every move is played through the game's own Athlete at 60 frames a second, on a
// slight, an ordinary and a big man, both ways round, all the way through and cut off part of the way.
//   bun scripts/athlete/bar.ts nba-dribble            a whole pack          bun scripts/athlete/bar.ts nba-dribble m_snatch   one move
//   bun scripts/athlete/bar.ts core-nba | core-nfl    the core              bun scripts/athlete/bar.ts all                    every pack there is
// One line a move, PASS or FAIL and why; ends with an error if any fails. Also writes phone/bar/<pack>.json for the catalogue page.
// What it cannot see: whether a move reads, or looks good. Look at it in a real game too.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import * as THREE from "three";
const ROOT = new URL("../../", import.meta.url).pathname.replace(/^\/(\w:)/, "$1").replace(/%20/g, " ");
const store = new Map<string, string>();
Object.assign(globalThis, { window: { location: { search: "?arcade=1" }, localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } }, fetch: async (u: string) => new Response(readFileSync(`${ROOT}public${u}`)) });
const { Athlete, BI, Drive, hostOf, jointsOf, lengthOf, loadAthletes, shaper, wristOf } = await import("../../src/components/rebuild/athlete/athlete");
const { BONES, JOINTS } = await import("../../src/components/rebuild/athlete/athlete-data");
const { packClip, readPack, want } = await import("../../src/components/rebuild/athlete/packs");
const { PACKS } = await import("../../src/components/rebuild/athlete/packs/index");
const { ARCADE: HOOPS } = await import("../../src/components/rebuild/athlete/arcade-moves-data");
const { footballRows } = await import("../../src/components/rebuild/athlete/football-set");
const { ARCADE_FILES, ARCADE_LEVELS } = await import("../../src/components/rebuild/athlete/arcade-data");
const { buildOf } = await import("../../src/lib/rebuild/nba/play/appearance");
const { padBuild } = await import("../../src/components/rebuild/gameday/body3d");
type Sport = "nba" | "nfl";
type Build = ReturnType<typeof padBuild>;

// ── what passes ─────────────────────────────────────────────────────────────
/** Heights and seconds. */
export const BAR = {
  /** A hand, foot or head changing speed this fast is a jerk (heights a second, a second: the meter's own line). */
  jerk: 338,
  /** Jerks in a whole play-through, and at any one cut. */
  jerks: 0,
  /** Any joint this far in one frame is a jump (football's own check; a basketball player's hand may whip a little faster). */
  jump: { nba: 0.2, nfl: 0.16 },
  /** A planted foot. */
  slide: 0.25,
  /** How deep the middle of a forearm, wrist or hand may be in his body, head or legs. */
  deep: 0.008,
  /** The middle of one shin or foot from the middle of the other. */
  legs: 0.045,
  /** From either palm to the ball's skin, while both hands have it. */
  ball: 0.03,
  /** Hips, chest, head or either hand dead still for this long (seconds). */
  still: 0.45,
  /** The most a wrist may bend toward the palm, back, sideways, and twist (degrees). */
  wrist: { in: 90, back: 85, side: 60, twist: 110 },
  /** The middle of one shoe from the middle of the other, at one height. */
  feet: 0.05,
  /** Nearer than this to another move at its strongest moment (heights, a joint, on average): the same picture. */
  alike: 0.045,
};

// ── the arcade body, to poke at ─────────────────────────────────────────────
interface Lump {
  p: Float32Array;
  n: Float32Array;
}
const NB = BONES.length;
export function meshOf(sport: Sport, build: Build): Lump[] {
  const put = shaper(build);
  const by: number[][] = Array.from({ length: NB }, () => []);
  const nor: number[][] = Array.from({ length: NB }, () => []);
  const out = [0, 0, 0];
  for (const [level, names] of (sport === "nba" ? [[2, ["skin", "jersey", "shorts"]]] : [[2, ["skin"]], [5, ["fjersey", "fpants", "helmet"]]]) as [number, string[]][]) {
    const b = readFileSync(`${ROOT}public/rebuild-data/arcade/${ARCADE_FILES[level]}`);
    const bin = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
    for (const name of names) {
      const part = ARCADE_LEVELS[level]![name];
      if (!part) continue;
      let o = part.at;
      const cut = (n: number) => bin.slice(o, (o += n));
      const { v, t } = part;
      const p = new Int16Array(cut(v * 6));
      cut(v * 4);
      cut(t * 6);
      const n = new Int8Array(cut(v * 3));
      const bi = new Uint8Array(cut(v * 4));
      const bw = new Uint8Array(cut(v * 4));
      for (let i = 0; i < v; i++) {
        let top = 0;
        for (let k = 1; k < 4; k++) if (bw[i * 4 + k]! > bw[i * 4 + top]!) top = k;
        const at = hostOf(bi[i * 4 + top]!);
        put(p[i * 3]! / 30000, p[i * 3 + 1]! / 30000, p[i * 3 + 2]! / 30000, bi, bw, i * 4, out);
        by[at]!.push(out[0]!, out[1]!, out[2]!);
        nor[at]!.push(n[i * 3]! / 127, n[i * 3 + 1]! / 127, n[i * 3 + 2]! / 127);
      }
    }
  }
  return by.map((p, i) => ({ p: Float32Array.from(p), n: Float32Array.from(nor[i]!) }));
}
const NEAR = 8;
const _d = new Float32Array(NEAR);
const _i = new Int32Array(NEAR);
/** How far inside a lump a point (standing mesh) is; 0 outside. The nearest corners all have to agree that it is inside. */
function inside(l: Lump, x: number, y: number, z: number): number {
  _d.fill(1e9);
  for (let i = 0; i < l.p.length; i += 3) {
    const d = (l.p[i]! - x) ** 2 + (l.p[i + 1]! - y) ** 2 + (l.p[i + 2]! - z) ** 2;
    if (d >= _d[NEAR - 1]!) continue;
    let k = NEAR - 1;
    while (k > 0 && _d[k - 1]! > d) [_d[k], _i[k]] = [_d[k - 1]!, _i[--k]!];
    [_d[k], _i[k]] = [d, i];
  }
  // (Nobody is so thick that his middle is further than this from his skin.)
  if (_d[0]! > 0.0081 || _d[NEAR - 1]! > 1) return 0;
  let least = 9;
  for (let k = 0; k < NEAR; k++) {
    const i = _i[k]!;
    const d = (l.p[i]! - x) * l.n[i]! + (l.p[i + 1]! - y) * l.n[i + 1]! + (l.p[i + 2]! - z) * l.n[i + 2]!;
    // (Behind the open end of a leg or a sleeve the skin is beside him, not in front.)
    if (d < 0.35 * Math.sqrt(_d[k]!)) return 0;
    least = Math.min(least, d);
  }
  return Math.min(least, Math.sqrt(_d[0]!));
}

// ── one man, one move ───────────────────────────────────────────────────────
const H = 6.5;
const dt = 1 / 60;
const BALL_R = 0.39 / H;
const WATCH = [["left hand", BI.handp], ["right hand", BI.handn], ["left foot", BI.footp], ["right foot", BI.footn], ["head", BI.head]] as const;
const POSED = [BI.chest, BI.head, BI.forep, BI.foren, BI.handp, BI.handn, BI.shinp, BI.shinn, BI.footp, BI.footn];
const PARTS = [["body", [BI.hips, BI.spine, BI.chest]], ["head", [BI.neck, BI.head]], ["thigh", [BI.thighp, BI.thighn]]] as const;
interface Man {
  name: string;
  sport: Sport;
  ath: InstanceType<typeof Athlete>;
  /** Another just like him who has done nothing yet: what one move leaves on him must not decide how the next one does. */
  fresh: () => InstanceType<typeof Athlete>;
  body: Lump[];
  rest: THREE.Vector3[];
}
/** How the game carries him, frame by frame: left, ahead, and how far it has turned him. */
type Go = readonly (readonly number[])[];
interface Seen {
  /** The most a wrist is bent toward and away from the palm, sideways, and twisted (degrees), and when. */
  wrist: Record<"in" | "back" | "side" | "twist", { d: number; at: string }>;
  /** The longest an empty arm is held out straight and still, and an empty hand bent back (seconds). */
  plank: { d: number; at: string };
  cocked: { d: number; at: string };
  /** The nearest his feet come to each other, and his shins. */
  feet: { d: number; at: string };
  jerks: { part: string; g: number; at: string }[];
  jump: number;
  slide: number[];
  deep: { d: number; at: string };
  legs: { d: number; at: string };
  ball: { d: number; at: string };
  still: number;
}
const none = () => ({ d: 0, at: "" });
const nothing = (): Seen => ({ wrist: { in: none(), back: none(), side: none(), twist: none() }, plank: none(), cocked: none(), feet: { d: 9, at: "" }, jerks: [], jump: 0, slide: [], deep: { d: 0, at: "" }, legs: { d: 1, at: "" }, ball: { d: 0, at: "" }, still: 0 });
const v = new THREE.Vector3();
const w = new THREE.Vector3();
const M = new THREE.Matrix4();
const ARMS = [{ side: "left", a: BI.armp, s: 0 }, { side: "right", a: BI.armn, s: 1 }] as const;
const wristNow: [number, number, number] = [0, 0, 0];
const deg = THREE.MathUtils.radToDeg;
const more = (x: { d: number; at: string }, d: number, at: string) => void (d > x.d && ((x.d = d), (x.at = at)));
/** Plays it and watches. `cut`: how far through he is told to stop, or to do `then` instead. */
function play(m: Man, id: string, o: { mirror: boolean; loop: boolean; vel?: readonly [number, number]; cut?: number; then?: string; look?: boolean; down?: boolean; rest?: boolean; go?: Go; two?: boolean }): Seen {
  const ath = m.fresh();
  const s = nothing();
  const drive = new Drive();
  drive.look = 0;
  ath.stop();
  ath.root.position.set(0, 0, 0);
  ath.root.rotation.y = 0;
  const arc = m.sport === "nba";
  const T = lengthOf(id as never, arc);
  const all = o.loop ? Math.max(1, Math.min(3, T * 1.5)) : T;
  const flip = o.mirror ? -1 : 1;
  const [vl, vf] = o.loop && o.vel ? [o.vel[0] * flip, o.vel[1]] : [0, 0];
  let turned = false;
  const held = [0, 1].map(() => ({ p: new THREE.Vector3(), plank: 0, cocked: 0 }));
  const mine = [!o.go, !o.go];
  const past = WATCH.map(() => [] as THREE.Vector3[]);
  const was = Array.from({ length: NB }, () => new THREE.Vector3());
  const toe = [new THREE.Vector3(), new THREE.Vector3()];
  const quiet = [0, 0, 0, 0, 0];
  const calm = [BI.hips, BI.chest, BI.head, BI.handp, BI.handn].map((b) => [b, new THREE.Vector3()] as const);
  let gone = false;
  let [goL, goF] = [0, 0];
  let had: [number, number] | null = null;
  // Two men share the ground they are drawn on, and the game says where on it each of them is and which way he faces (Going.from).
  const stood = (): [number, number, number] => {
    const h = ath.bones[0]!;
    ath.root.updateMatrixWorld(true);
    const p = h.getWorldPosition(new THREE.Vector3()).sub(ath.root.position).divideScalar(H);
    const d = new THREE.Vector3(0, 0, 1).applyQuaternion(h.getWorldQuaternion(new THREE.Quaternion()));
    return [p.x, p.z, Math.atan2(d.x, d.z)];
  };
  let from: [number, number, number] | null = null;
  if (o.two) {
    ath.play(id as never, T, { mirror: o.mirror, hold: true, in: 1e-4 });
    ath.seek(0);
    ath.move({ dt: 1, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: true, clock: 0, seed: 0.3, arcade: "light" });
    ath.finish(drive, dt, true);
    from = stood();
    ath.stop();
  }
  // (A cut in free football, ck, is picked by the foot he comes in on: turned over, he comes in half a stride later.)
  const before = 40 + (/^ck[A-Z]/.test(id) && o.mirror ? 14 : 0);
  const total = before + Math.round((o.cut === undefined ? all : all * o.cut) * 60) + 45;
  for (let f = 0; f < total; f++) {
    const t = (f - before) * dt;
    // (The corner of nfl-lay is laid out in his dive already when he has the man: he comes into it from there, as in the game.)
    if (f === before - 17 && /^(ly(?!Wrap|Ride|Wheel|Two|Scoop)[A-Z]\w*b|ls[A-Z]\w*|lnShed)$/.test(id)) ath.play("ovLunge" as never, 34 / 30 / 0.95, { mirror: o.mirror });
    if (f === before) ath.play(id as never, T, { mirror: o.mirror, hold: o.loop || !!o.down, ...(o.rest ? { in: 0.4 } : /^(ly(?!Wrap|Ride|Wheel|Two|Scoop)[A-Z]\w*b|ls[A-Z]\w*|lnShed)$/.test(id) ? { in: 0.12 } : {}) });
    if (f > before && o.loop && !gone) ath.seek((t / T) % 1);
    const end = o.cut === undefined ? o.loop && t >= all : t >= all * o.cut;
    if (f > before && end && !gone) {
      gone = true;
      if (o.two) from = stood();
      if (/^(bk|pf)_/.test(id)) ath.gentle = 0.4;
      if (o.then && !o.go) ath.play(o.then as never, undefined, { mirror: o.mirror });
      // (Off the floor he is given longer, as the game gives him: player3d.ts.)
      else ath.quit(/^(bk|pf)_/.test(id) ? 0.4 : 0.2);
    }
    let [ml, mf] = [vl, vf];
    if (o.go) {
      // Carried and turned as the game would: he comes into it at the speed it starts with, and goes on at the speed he has when it ends.
      const G = o.go;
      const last = G.length - 1;
      const at = (x: number, k: number) => {
        const i = Math.max(0, Math.min(last - 1, Math.floor(x)));
        return G[i]![k]! + (G[i + 1]![k]! - G[i]![k]!) * (x - i) * (k === 2 ? Number(x > 0 && x < last) : 1);
      };
      const x = t * 30;
      const i = Math.max(0, Math.min(last - 1, Math.floor(x)));
      if (!gone) {
        [goL, goF] = [(G[i + 1]![0]! - G[i]![0]!) * 30 * flip, (G[i + 1]![1]! - G[i]![1]!) * 30];
        ath.root.rotation.y = (x >= last ? G[last]![2]! : at(x, 2)) * flip;
        ath.root.position.set(at(x, 0) * flip * H, 0, at(x, 1) * H);
      } else {
        ath.root.position.addScaledVector(v.set(goL, 0, goF), dt * H);
        // (A turn in free football, ck: the rules go on turning him, whatever is drawn.)
        if (/^ck[A-Z]/.test(id)) ath.root.rotation.y = (x >= last ? G[last]![2]! : at(x, 2)) * flip;
      }
      const y = ath.root.rotation.y;
      [ml, mf] = [goL * Math.cos(y) - goF * Math.sin(y), goL * Math.sin(y) + goF * Math.cos(y)];
    } else ath.root.position.addScaledVector(v.set(ml, 0, mf), dt * H);
    ath.root.updateMatrixWorld(true);
    ath.move({ dt, vf: mf, vl: ml, af: 0, al: 0, low: false, ball: false, snap: f === 0, clock: f * dt, seed: 0.3, ...(arc ? { hoops: true, stand: "idle" as never } : { arcade: "light" as const }), ...(from ? { from } : {}) });
    // (The game does the same: a made move turns his hips as it was drawn.)
    if (!arc) ath.turning = !!ath.playing || turned;
    else {
      // (player3d.ts: a finish turns him as drawn from a tenth of a second in, and a dribble move whips his arms as drawn.)
      const own = !gone && t > 0 && !!ath.playing;
      ath.turning = own && (/^(bk|pf)_/.test(id) || (/^[dl]_/.test(id) && t > (id.startsWith("l_spin") ? 0 : 0.1)));
      ath.soft = !(own && (/^m_/.test(id) || (/^[dl]_/.test(id) && t > 0.1)));
    }
    turned = !!ath.playing;
    ath.finish(drive, dt, f === 0);
    // (What each game does last with his arms.)
    // (Hands turned to a ball they hold keep their turn, as in player3d.ts.)
    const on = ath.holding();
    if (arc) ath.flow(dt, f === 0, [!!on && on[0]! > 0.3, !!on && on[1]! > 0.3]);
    else {
      ath.quick = ath.playing ? 24 : 15;
      ath.steady(dt, !ath.playing ? 7.5 : /^(th|sw|cl|kk|rl)/.test(ath.playing) ? 17 : 12, [f < 2, f < 2]);
    }
    ath.root.updateMatrixWorld(true);
    const inIt = f > before && !gone && ath.inMove > 0.9;
    const u = Math.max(0, Math.min(1, t / T));
    const where = `${m.name}${o.mirror ? " mirrored" : ""} ${gone ? "after the cut" : `frame ${Math.round(u * T * 30)}`}`;
    WATCH.forEach(([part, b], i) => {
      const h = past[i]!;
      h.push(ath.bones[b]!.getWorldPosition(new THREE.Vector3()).sub(ath.root.position).divideScalar(H));
      if (h.length > 3) h.shift();
      if (h.length < 3 || f < before) return;
      const g = v.copy(h[2]!).sub(h[1]!).sub(w.copy(h[1]!).sub(h[0]!)).length() * 3600;
      if (g > BAR.jerk) s.jerks.push({ part, g: Math.round(g), at: where });
    });
    for (let b = 0; b < NB; b++) {
      ath.bones[b]!.getWorldPosition(v).sub(ath.root.position).divideScalar(H);
      if (f >= before && v.distanceTo(was[b]!) > 0.16 && process.env.JUMP) console.log("jump", id, b, f - before, v.distanceTo(was[b]!).toFixed(2));
      if (f >= before) s.jump = Math.max(s.jump, v.distanceTo(was[b]!));
      was[b]!.copy(v);
    }
    [BI.toep, BI.toen].forEach((b, i) => {
      ath.bones[b]!.getWorldPosition(v).divideScalar(H);
      // (Only in the move itself: how he runs before and after is not its doing.)
      // (On the run, the foot he comes in on was put down by the stride before.)
      if (f > before && !ath.held[i]) mine[i] = true;
      if (inIt && mine[i] && ath.held[i] && v.y < 0.03 && toe[i]!.y < 0.03) s.slide.push(Math.hypot(v.x - toe[i]!.x, v.z - toe[i]!.z) * 60);
      toe[i]!.copy(v);
    });
    if (!o.look || !inIt) continue;
    calm.forEach(([b, p], i) => {
      ath.bones[b]!.getWorldPosition(v).sub(ath.root.position).divideScalar(H);
      // (Lying where the move left him is not frozen.)
      quiet[i] = v.distanceTo(p) < 0.0004 && t < T ? quiet[i]! + dt : 0;
      s.still = Math.max(s.still, quiet[i]!);
      p.copy(v);
    });
    if (f % 2) continue;
    // Limbs against the rest of him, in the standing mesh each part belongs to.
    for (const [side, a] of [["left", BI.armp], ["right", BI.armn]] as const) {
      const [fore, hand, fing] = [a + 1, a + 3, a + 4].map((b) => ath.bones[b]!.getWorldPosition(new THREE.Vector3())) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      const pts = [["elbow", v.copy(fore).lerp(hand, 0.05).clone()], ["forearm", v.copy(fore).lerp(hand, 0.3).clone()], ["forearm", v.copy(fore).lerp(hand, 0.6).clone()], ["wrist", hand], ["hand", v.copy(hand).lerp(fing, 0.8).clone()], ["fingers", v.copy(hand).lerp(fing, 1.55).clone()]] as const;
      for (const [part, bones] of PARTS)
        for (const b of bones) {
          M.copy(ath.bones[b]!.matrixWorld).invert();
          for (const [n, p] of pts) {
            w.copy(p).applyMatrix4(M).divideScalar(H).add(m.rest[b]!);
            const d = inside(m.body[b]!, w.x, w.y, w.z);
            if (d > s.deep.d) s.deep = { d, at: `${side} ${n} in ${part}, ${where}` };
          }
        }
    }
    // His wrists, and what an empty arm is doing.
    const gripNow = ath.holding();
    for (const A of ARMS) {
      wristOf(A.s as 0 | 1, ath.bones[A.a + 3]!.quaternion, wristNow);
      const [tw, bend, side] = wristNow.map(deg) as [number, number, number];
      // (A hand on the ball is turned to it by the game (hug): what is drawn there is not what is seen.)
      if (!gripNow || gripNow[A.s]! < 0.3) {
        more(s.wrist.twist, Math.abs(tw), `${A.side} wrist, ${where}`);
        more(s.wrist[bend > 0 ? "in" : "back"], Math.abs(bend), `${A.side} wrist, ${where}`);
        more(s.wrist.side, Math.abs(side), `${A.side} wrist, ${where}`);
      }
      const [sh, el, wr] = [A.a, A.a + 1, A.a + 3].map((b) => ath.bones[b]!.getWorldPosition(new THREE.Vector3())) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      const up = el.clone().sub(sh).normalize();
      const fo = wr.clone().sub(el).normalize();
      const now = wr.clone().sub(ath.root.position).divideScalar(H);
      const fast = held[A.s]!.p.distanceTo(now) / (2 * dt);
      held[A.s]!.p.copy(now);
      const empty = !gripNow || gripNow[A.s]! < 0.3;
      // Out from the shoulder by most of its length, whether or not it is moving.
      const arm = el.distanceTo(sh) + wr.distanceTo(el);
      const out = empty && Math.hypot(wr.x - sh.x, wr.z - sh.z) > 0.8 * arm && up.dot(fo) > 0.8;
      held[A.s]!.plank = out ? held[A.s]!.plank + 2 * dt : 0;
      more(s.plank, held[A.s]!.plank, `${A.side} arm, ${where}`);
      held[A.s]!.cocked = empty && bend < -50 && fast < 0.6 ? held[A.s]!.cocked + 2 * dt : 0;
      more(s.cocked, held[A.s]!.cocked, `${A.side} hand, ${where}`);
    }
    {
      // Wide shoes: the middle and the front of each, when they are at one height.
      const F = [[BI.footp, BI.toep], [BI.footn, BI.toen]].map(([a, b]) => [0.25, 0.7, 1.15].map((k) => { const p = ath.bones[a!]!.getWorldPosition(new THREE.Vector3()); p.y -= 0.02 * H; const t = ath.bones[b!]!.getWorldPosition(new THREE.Vector3()); return p.lerp(t, k); })) as [THREE.Vector3[], THREE.Vector3[]];
      for (const a of F[0]) for (const b of F[1]) if (Math.abs(a.y - b.y) < 0.035 * H) { const d = a.distanceTo(b) / H; if (d < s.feet.d) s.feet = { d, at: where }; }
    }
    const seg = (b: number, c: number, k: number) => ath.bones[b]!.getWorldPosition(new THREE.Vector3()).lerp(ath.bones[c]!.getWorldPosition(v), k);
    const [L, R] = [[BI.shinp, BI.footp, BI.toep], [BI.shinn, BI.footn, BI.toen]].map(([x, y, z]) => [seg(x!, y!, 0.35), seg(x!, y!, 0.7), seg(x!, y!, 1), seg(y!, z!, 0.6), seg(y!, z!, 1)]) as [THREE.Vector3[], THREE.Vector3[]];
    for (const a of L) for (const b of R) {
      const d = a.distanceTo(b) / H;
      if (d < s.legs.d) s.legs = { d, at: where };
    }
    // The game puts the ball where his palms are, not where it was drawn. So: with both hands on it, do both really touch it?
    const grip = ath.holding();
    const kept = grip && had && Math.min(...grip, ...had) > 0.7;
    had = grip;
    if (kept) {
      const c = new THREE.Vector3();
      const at = [0, 1].map((i) => {
        const p = ath.palm(i as 0 | 1, new THREE.Vector3(), w).divideScalar(H);
        c.addScaledVector(p, 0.5).addScaledVector(w, BALL_R / 2);
        return p;
      });
      const d = Math.max(...at.map((p) => Math.abs(p.distanceTo(c) - BALL_R)));
      if (d > s.ball.d) s.ball = { d, at: where };
    }
  }
  return s;
}

// ── a pack ──────────────────────────────────────────────────────────────────
interface Move {
  id: string;
  name: string;
  loop: boolean;
  vel?: readonly [number, number];
  like?: string;
  two: boolean;
  go?: Go;
}
export interface Verdict {
  id: string;
  name: string;
  pass: boolean;
  why: string[];
  got: Record<string, number>;
}
const BUILDS = [padBuild(-0.2), padBuild(0.35), padBuild(1.15)];
const men: Partial<Record<Sport, Man[]>> = {};
export function menOf(sport: Sport): Man[] {
  return (men[sport] ??= ((sport === "nba" ? [["slight man", buildOf(73, 168)], ["ordinary man", buildOf(79, 215)], ["big man", buildOf(84, 290)]] : [["slight man", padBuild(-0.2)], ["ordinary man", padBuild(0.35)], ["big man", padBuild(1.15)]]) as [string, Build][]).map(([name, build], i) => {
    const fresh = () => {
      const ath = new Athlete(H, build, sport === "nba" ? "arcade" : null, sport === "nba");
      if (sport === "nfl") ath.pad(BUILDS[i]!);
      return ath;
    };
    return { name, sport, fresh, ath: fresh(), body: meshOf(sport, build), rest: jointsOf(build) };
  }));
}
/** Where his joints are, frame by frame, for telling two moves apart. */
function pictures(m: Man, id: string): Float32Array[] {
  const out: Float32Array[] = [];
  const d = new Drive();
  d.look = 0;
  m.ath.stop();
  m.ath.root.position.set(0, 0, 0);
  m.ath.root.rotation.y = 0;
  m.ath.play(id as never, 1, { hold: true, in: 1e-4 });
  for (let i = 0; i <= 14; i++) {
    m.ath.seek(i / 14);
    m.ath.move({ dt: 1, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: true, clock: 0, seed: 0.3, ...(m.sport === "nba" ? { hoops: true, stand: "idle" as never } : { arcade: "light" as const }) });
    m.ath.finish(d, dt, true);
    m.ath.root.updateMatrixWorld(true);
    const hip = m.ath.bones[0]!.getWorldPosition(new THREE.Vector3());
    const p = new Float32Array(POSED.length * 3);
    POSED.forEach((b, k) => m.ath.bones[b]!.getWorldPosition(v).sub(w.set(hip.x, 0, hip.z)).divideScalar(H).toArray(p, k * 3));
    out.push(p);
  }
  return out;
}
/** Whether it leaves him lying down. */
function lies(sport: Sport, id: string): boolean {
  const { ath } = menOf(sport)[1]!;
  ath.stop();
  ath.play(id as never, 1, { hold: true, in: 1e-4 });
  ath.seek(1);
  ath.move({ dt: 1, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: true, clock: 0, seed: 0.3, ...(sport === "nba" ? { hoops: true, stand: "idle" as never } : { arcade: "light" as const }) });
  ath.finish(new Drive(), dt, true);
  return ath.bones[0]!.position.y < 0.3 * H;
}
/** Moves that are meant to be hardly anything: a passer turning his head to look a man off; somebody just standing there and listening.
 *  j_hooksweep is the core's j_hook on purpose, with him coming up again after it: a game plays the one or the other. */
const SLIGHT = new Set(["qbLookL", "qbLookR", "tl_easy", "tl_hips", "j_hooksweep"]);
/** Held, and what begins or ends in it: those have to look like it there, and are not held against it. It must still look like nothing else, and
 *  they must still be themselves. */
const HELD_BY: Record<string, readonly string[]> = { b_sit: ["b_react", "b_up"], tl_sit: ["tl_down", "tl_off", "tl_lace"], tl_down: ["tl_sit"], tl_towel: ["tl_off"] };
/** The pieces of one dive (dv the dive, dg he lies there, du up again) begin and end in each other's pose; and several dives may end in one pose he lies in. */
const piece = (id: string) => /^d[vguq]([A-Z]\w*)$/.exec(id)?.[1] ?? id;
const SWAP = [0, 1, 3, 2, 5, 4, 7, 6, 9, 8];
const apart = (a: Float32Array, b: Float32Array, flip: boolean) => {
  let s = 0;
  for (let i = 0; i < 10; i++) {
    const j = (flip ? SWAP[i]! : i) * 3;
    s += Math.hypot(a[i * 3]! - b[j]! * (flip ? -1 : 1), a[i * 3 + 1]! - b[j + 1]!, a[i * 3 + 2]! - b[j + 2]!);
  }
  return s / 10;
};

export function judge(sport: Sport, list: Move[], only?: Set<string>): Verdict[] {
  const three = menOf(sport);
  const shots = new Map(list.map((m) => [m.id, pictures(three[1]!, m.id)]));
  for (const m of list) if (m.like && !shots.has(m.like)) shots.set(m.like, pictures(three[1]!, m.like));
  const other = sport === "nba" ? "g_high" : "clRoar";
  return list.filter((m) => !only || only.has(m.id)).map((m) => {
    const why: string[] = [];
    const s = nothing();
    const slides: number[] = [];
    const take = (x: Seen) => {
      s.jerks.push(...x.jerks);
      s.jump = Math.max(s.jump, x.jump);
      slides.push(x.slide.length > 5 ? x.slide.reduce((a, b) => a + b, 0) / x.slide.length : 0);
      if (x.deep.d > s.deep.d) s.deep = x.deep;
      if (x.legs.d < s.legs.d) s.legs = x.legs;
      if (x.ball.d > s.ball.d) s.ball = x.ball;
      s.still = Math.max(s.still, x.still);
      for (const k of ['in', 'back', 'side', 'twist'] as const) more(s.wrist[k], x.wrist[k].d, x.wrist[k].at);
      more(s.plank, x.plank.d, x.plank.at);
      more(s.cocked, x.cocked.d, x.cocked.at);
      if (x.feet.d < s.feet.d) s.feet = x.feet;
    };
    // (Also one that goes round while he lies there: out of that he gets up by a move of its own, never straight to his feet; and lying he may be still.)
    const down = lies(sport, m.id);
    const o = { loop: m.loop && !down, down, rest: m.loop && down, ...(m.go ? { go: m.go } : {}), ...(m.two && sport === "nfl" ? { two: true } : {}), ...(m.vel ? { vel: m.vel } : {}) };
    for (const man of three) for (const mirror of [false, true]) take(play(man, m.id, { ...o, mirror, look: true }));
    // (Off his feet at the end: he stays there, and nobody cuts a fall short.)
    // (Nor clFence, the flip off the Lot's fence, by its own name and no other: it starts in one place only, after a score, and stage3d.ts lets nothing take him out
    // of it until the next play sets him up afresh. Whoever starts it anywhere else has to take this out again.)
    // (Getting up after a dive, du and dq: the rules let nothing else begin before he is off the ground.)
    // (Nor the roll out of a beaten dive, lsRoll, before he is right side up: as long as the rules have him off his balance nothing else begins.)
    if (!down && m.id !== "clFence") for (const cut of /^d[uq][A-Z]/.test(m.id) ? [0.8] : m.id === "lsRoll" ? [0.6, 0.8] : [0.2, 0.5, 0.8]) {
      take(play(three[1]!, m.id, { ...o, mirror: false, cut }));
      // (A fall from a dribble move, bk_, is taken back only in its first moments, by a press that was late online; one from a dunk, pf_, never is.
      // Later only a whistle ends it, and then he just gets up.)
      const fell = /^(bk|pf)_/.test(m.id);
      if (!m.two) take(play(three[1]!, m.id, { ...o, mirror: true, cut, ...(fell && (cut > 0.2 || m.id.startsWith("pf_")) ? {} : { then: other }) }));
    }
    const slide = Math.max(...slides);
    // The moment that is most its own, and the nearest anybody else comes to it.
    let own = 0;
    let near = "";
    for (const a of shots.get(m.id)!) {
      let least = 9;
      let who = "";
      for (const [id, l] of shots) {
        if (id === m.id || (m.two && id.slice(0, -1) === m.id) || piece(id) === piece(m.id) || (/^dg[A-Z]/.test(m.id) && /^dv[A-Z]/.test(id)) || HELD_BY[m.id]?.includes(id)) continue;
        for (const b of l) for (const flip of [false, true]) {
          const d = apart(a, b, flip);
          if (d < least) [least, who] = [d, id];
        }
      }
      if (least > own) [own, near] = [least, who];
    }
    const worst = s.jerks.sort((a, b) => b.g - a.g)[0];
    if (s.jerks.length > BAR.jerks) why.push(`${s.jerks.length} jerks, worst ${worst!.part} ${worst!.g} (${worst!.at})`);
    // (Flat out he covers 0.073 in a frame himself, 0.02 more than at the fastest run these limits were made with, and the foot in the air goes twice as fast as he does.)
    if (s.jump > BAR.jump[sport] + (m.id.startsWith("goFull") ? 0.025 : 0)) why.push(`a joint jumps ${s.jump.toFixed(2)} in a frame`);
    // (Football's spins and jukes: here each runs at the speed it was drawn for, and a foot the game holds is pulled along. In real downs it is the held foot that slides less:
    //  0.57 against 1.15 in jukes, 120 downs. So they have more room here, it is not for this bar to switch them off.)
    if (slide > (/^(spin|juke)\d/.test(m.id) && sport === "nfl" ? 0.5 : BAR.slide)) why.push(`planted feet slide ${slide.toFixed(2)}`);
    if (s.deep.d > BAR.deep) why.push(`${s.deep.at}: ${(s.deep.d * 78).toFixed(1)} in deep`);
    if (s.legs.d < BAR.legs) why.push(`legs through each other (${s.legs.at})`);
    if (s.ball.d > BAR.ball) why.push(`ball ${(s.ball.d * 78).toFixed(1)} in between a hand and the ball (${s.ball.at})`);
    if (!down && s.still > BAR.still) why.push(`part of him frozen for ${s.still.toFixed(1)} s`);
    const w = s.wrist;
    if (w.in.d > BAR.wrist.in) why.push(`${w.in.at}: folded ${Math.round(w.in.d)} degrees`);
    if (w.back.d > BAR.wrist.back) why.push(`${w.back.at}: bent back ${Math.round(w.back.d)} degrees`);
    if (w.side.d > BAR.wrist.side) why.push(`${w.side.at}: bent sideways ${Math.round(w.side.d)} degrees`);
    if (w.twist.d > BAR.wrist.twist) why.push(`${w.twist.at}: twisted ${Math.round(w.twist.d)} degrees`);
    if (!down && s.feet.d < BAR.feet) why.push(`shoes through each other (${s.feet.at})`);
    if (own < BAR.alike && list.length > 1 && !SLIGHT.has(m.id)) why.push(`looks like ${near}`);
    return { id: m.id, name: m.name, pass: !why.length, why, got: { jerks: s.jerks.length, worst: worst?.g ?? 0, jump: +s.jump.toFixed(3), slide: +slide.toFixed(2), deep: +s.deep.d.toFixed(3), legs: +s.legs.d.toFixed(3), ball: +s.ball.d.toFixed(3), still: +s.still.toFixed(2), wIn: Math.round(s.wrist.in.d), wBack: Math.round(s.wrist.back.d), wSide: Math.round(s.wrist.side.d), wTwist: Math.round(s.wrist.twist.d), plank: +s.plank.d.toFixed(2), cocked: +s.cocked.d.toFixed(2), feet: +s.feet.d.toFixed(3), own: +own.toFixed(3) } };
  });
}
/** One of two or more men in a move: tkSide1 and tkSide1b, not rxClub. */
const paired = (id: string, all: object) => {
  const first = /[bcd]$/.test(id) && id.slice(0, -1) in all ? id.slice(0, -1) : id;
  return `${first}b` in all;
};
export async function movesOf(pack: string): Promise<[Sport, Move[]]> {
  if (pack === "core-nba") {
    // (Its dunks and layups are carried by the game as the packs' are: arcade_build.py says how far.)
    const go = JSON.parse(readFileSync(`${ROOT}scripts/athlete/go/core-nba.json`, "utf8")) as Record<string, Go>;
    return ["nba", Object.entries(HOOPS).map(([id, c]) => ({ id, name: id, loop: c.loop, ...(Math.hypot(...c.v) > 0.05 ? { vel: c.v } : {}), ...(go[id] ? { go: go[id]! } : {}), two: false }))];
  }
  if (pack === "core-nfl") return ["nfl", Object.entries(footballRows()).filter(([id]) => !id.startsWith("go")).map(([id, r]) => ({ id, name: id, loop: !!r[2], two: paired(id, footballRows()) }))];
  const p = PACKS[pack as keyof typeof PACKS];
  if (!p) throw new Error(`no such pack: ${pack}. There are: ${Object.keys(PACKS).join(", ")}`);
  if (!p.file) return [pack.slice(0, 3) as Sport, []];
  // (The corner's dive, which nfl-lay goes on from, is another file's.)
  if (pack === "nfl-lay") await want("nfl-over" as never);
  if (!(await want(pack as never))) throw new Error(`${pack}: its file could not be read`);
  const b = readFileSync(`${ROOT}public/rebuild-data/athlete/pack-${pack}-${p.file}.bin`);
  const f = readPack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
  const sport = pack.slice(0, 3) as Sport;
  const way = `${ROOT}scripts/athlete/go/${pack}.json`;
  const go = (existsSync(way) ? JSON.parse(readFileSync(way, "utf8")) : {}) as Record<string, Go>;
  return [sport, Object.entries(f.moves).map(([id, r]) => ({ id, name: r.name || id, loop: !!packClip(id, sport)!.loop, ...(r.v ? { vel: r.v } : {}), ...(go[id] ? { go: go[id]! } : {}), like: p.like[id]!, two: !r.name || f.moves[`${id}b`] !== undefined }))];
}

if (import.meta.main) {
  const [what = "all", ...ids] = process.argv.slice(2);
  await loadAthletes("nba");
  await loadAthletes("nfl");
  let bad = 0;
  for (const pack of what === "all" ? Object.keys(PACKS) : what === "nba" || what === "nfl" ? Object.keys(PACKS).filter((p) => p.startsWith(what)) : [what]) {
    const [sport, list] = await movesOf(pack);
    if (!list.length) continue;
    const t = performance.now();
    const r = judge(sport, list, ids.length ? new Set(ids) : undefined);
    for (const x of r) console.log(`${x.pass ? "PASS" : "FAIL"}  ${x.id.padEnd(12)} ${x.why.join("; ")}`);
    if (process.env.STATS) for (const x of r) console.log('STAT', pack, x.id, JSON.stringify(x.got));
    const no = r.filter((x) => !x.pass).length;
    bad += no;
    console.log(`${pack}: ${r.length - no} of ${r.length} pass (${((performance.now() - t) / 1000).toFixed(0)} s)`);
    // (Only measuring: nothing is written.)
    if (process.env.STATS) continue;
    if (!ids.length && !pack.startsWith("core")) {
      // The game leaves out what fails (all the men of a tackle, if one of them does).
      const f = `${ROOT}src/components/rebuild/athlete/packs/not-yet.ts`;
      const src = readFileSync(f, "utf8");
      const now = JSON.parse(/= (\{[\s\S]*\}) as/.exec(src.replace(/export default/, "="))![1]!.replace(/,(\s*[}\]])/g, "$1")) as Record<string, string[]>;
      const base = (id: string) => (/[bc]$/.test(id) && r.some((x) => x.id === id.slice(0, -1)) ? id.slice(0, -1) : id);
      const off = new Set(r.filter((x) => !x.pass).map((x) => base(x.id)));
      now[pack] = r.filter((x) => off.has(base(x.id))).map((x) => x.id);
      const rows = Object.keys(now).filter((k) => now[k]!.length).sort().map((k) => `  "${k}": ${JSON.stringify(now[k]).replace(/","/g, '", "')},\n`);
      writeFileSync(f, `${src.slice(0, src.indexOf("export default"))}export default {${rows.length ? "\n" : ""}${rows.join("")}} as Readonly<Record<string, readonly string[]>>;\n`);
    }
    if (!ids.length) {
      const dir = `${ROOT}scripts/athlete/phone/bar`;
      mkdirSync(dir, { recursive: true });
      if (!pack.startsWith("core")) writeFileSync(`${dir}/${pack}.json`, `${JSON.stringify(Object.fromEntries(r.map((x) => [x.id, x.why])), null, 1)}\n`);
    }
  }
  process.exit(bad ? 1 : 0);
}
