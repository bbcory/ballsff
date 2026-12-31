/**
 * City · something to do on Field Street: a kid with a ball on the road. Stand near, tap, and they run one of the chalk
 * plays while you wind up; tap again to throw, so that it meets them at the ring. They run back and toss it to you. Three
 * caught in a row and the tailgate jumps up. Walk off whenever you like. While nobody plays it is one standing figure and
 * a ball: nothing is worked out each picture.
 */
import * as THREE from "three";
import type { PeopleLight } from "@/components/park/courts/people";
import type { Keep } from "@/components/park/courts/kit";
import { type Athlete, BI, lengthOf } from "@/components/rebuild/athlete/athlete";
import { tailgateCheer } from "@/components/rebuild/gameday/audio/rooms";
import { along, CHEER, flight, HOME, judged, longOf, OFF, PLAYS, RUN, type Play } from "./catch-plays";
import { didToday } from "@/lib/city/coins";
import { beat } from "./best";
import { CityFigures, strideOf, type Spot } from "./figures";
import { FIGURES, type FigurePose } from "./people";

type C2 = CanvasRenderingContext2D;
/** The plays as a kid chalks them on the road: a cross where they start, a line, an arrowhead. Painted in feet. */
export function chalkPlays(c: C2) {
  c.save();
  c.lineWidth = 0.28;
  c.lineCap = "round";
  c.lineJoin = "round";
  const line = (pts: readonly (readonly [number, number])[]) => {
    c.beginPath();
    pts.forEach(([x, z], i) => (i ? c.lineTo(x, z) : c.moveTo(x, z)));
    c.stroke();
  };
  PLAYS.forEach((p, i) => {
    c.strokeStyle = ["rgba(250,244,226,0.85)", "rgba(255,206,110,0.85)", "rgba(150,226,218,0.85)"][i]!;
    c.setLineDash([1.6, 1]);
    line(p.path);
    c.setLineDash([]);
    const [x, z, turn] = along(p, longOf(p));
    line([[x - 1.6 * Math.sin(turn + 0.6), z - 1.6 * Math.cos(turn + 0.6)], [x, z], [x - 1.6 * Math.sin(turn - 0.6), z - 1.6 * Math.cos(turn - 0.6)]]);
  });
  c.strokeStyle = "rgba(250,244,226,0.85)";
  const [x, z] = HOME;
  line([[x - 1.3, z - 1.3], [x + 1.3, z + 1.3]]);
  line([[x + 1.3, z - 1.3], [x - 1.3, z + 1.3]]);
  c.restore();
}

export interface Me {
  x: number;
  z: number;
  heading: number;
}
export interface Catch {
  group: THREE.Group;
  /** What the button says now, or null when there is none. */
  offers(me: Me): string | null;
  /** The button was tapped. */
  tap(me: Me, t: number): void;
  /** On to the moment `t`; what to say over the street, or null. `ath`: his body, for the throw and the ball in his hand. */
  tick(me: Me, t: number, ath: Athlete | null): string | null;
  /** Whether a play is on (the camera comes over his shoulder). */
  playing(): boolean;
  /** Where the kid stands, for walking round them. */
  kid(): [number, number];
}

type State = { is: "idle" } | { is: "run"; play: Play; from: number; thrown?: Throw } | { is: "back"; from: number; start: [number, number] } | { is: "toss"; from: number };
interface Throw {
  at: number;
  long: number;
  from: THREE.Vector3;
  to: THREE.Vector3;
  as: "caught" | "early" | "late";
}
/** The game's own one-handed overhand pass: how far into it the arm is back, and where the ball leaves the hand. */
const PASS = "p_one", BACK = 8 / 21, GONE = 13 / 21;
/** As large as the others that fly about the street: half again, it was as wide as the kid's chest. */
const BIG = 1;

/** A football, long and pointed, its nose along +z: brown leather, a white band by each end and the laces on top. */
function football(night: boolean, keep: Keep): THREE.Group {
  const paint = (color: string) => keep(new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  const LONG = 0.82, FAT = 0.4;
  const wide = (z: number) => FAT * Math.pow(Math.max(0, 1 - (z / LONG) ** 2), 0.9);
  const skin = (a: number, b: number, out: number, from = 0, round = Math.PI * 2) =>
    keep(new THREE.LatheGeometry(Array.from({ length: 13 }, (_, i) => a + ((b - a) * i) / 12).map((z) => new THREE.Vector2(wide(z) * out, z)), 14, from, round).rotateX(Math.PI / 2));
  const ball = new THREE.Group();
  const leather = paint(night ? "#4a2110" : "#5a2712"), lit = paint(night ? "#7a3a1e" : "#94431f"), white = paint(night ? "#d9d4c8" : "#fbf6ea");
  // (Lit from above and dark below, or it lies flat: a half each.)
  ball.add(new THREE.Mesh(skin(-LONG, LONG, 1, Math.PI / 2, Math.PI), lit), new THREE.Mesh(skin(-LONG, LONG, 1, -Math.PI / 2, Math.PI), leather), new THREE.Mesh(skin(0.42, 0.52, 1.03), white), new THREE.Mesh(skin(-0.52, -0.42, 1.03), white));
  const lace = (w: number, l: number, z: number) => {
    const m = new THREE.Mesh(keep(new THREE.BoxGeometry(w, 0.04, l)), white);
    m.position.set(0, wide(z) + 0.012, z);
    ball.add(m);
  };
  lace(0.04, 0.6, 0);
  for (const z of [-0.22, -0.07, 0.07, 0.22]) lace(0.2, 0.045, z);
  return ball;
}

export function streetCatch(o: {
  light: PeopleLight;
  keep: Keep;
  night: boolean;
  /** Those at the tailgate: who, where and which way, and how to take the sitting ones out of the picture while they stand. */
  crowd?: { light: PeopleLight; spots: Spot[]; hide(yes: boolean): void };
}): Catch {
  const { keep } = o;
  const found = FIGURES.find((f) => f.id === "twin-a")!;
  const look = { ...found, size: found.size * 1.15, shirt: "#2f6fd0", night: { shirt: "#2f6fd0" } };
  const group = new THREE.Group();
  const figs = new CityFigures([{ look, x: HOME[0], y: 0, z: HOME[1], turn: 0, pose: "walk" }], o.light, keep, o.night, true);
  const ball = football(o.night, keep);
  const ring = new THREE.Mesh(keep(new THREE.RingGeometry(1.7, 2.3, 32).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: "#ffc648", transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })));
  const under = new THREE.Mesh(keep(new THREE.CircleGeometry(1.2, 20).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false })));
  ring.visible = false;
  ring.renderOrder = 2;
  ball.scale.setScalar(BIG);
  // A short trail behind a thrown ball.
  const trail = Array.from({ length: 7 }, (_, i) => new THREE.Mesh(keep(new THREE.IcosahedronGeometry(0.34 - i * 0.035, 1)), keep(new THREE.MeshBasicMaterial({ color: "#fff1d0", transparent: true, opacity: 0.55 - i * 0.07, depthWrite: false, toneMapped: false }))));
  for (const m of trail) m.visible = false;
  // The tailgate on its feet, arms up, and somebody's drink going over: not drawn until there is something to cheer.
  const up = new THREE.Group();
  const cup = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.26, 0.18, 0.55, 10)), keep(new THREE.MeshBasicMaterial({ color: "#d8412f" })));
  const drops = Array.from({ length: 9 }, () => new THREE.Mesh(keep(new THREE.IcosahedronGeometry(0.11, 0)), keep(new THREE.MeshBasicMaterial({ color: "#f0a83a" }))));
  if (o.crowd) up.add(new CityFigures(o.crowd.spots.map((s) => ({ ...s, pose: "cheer" as string as FigurePose })), o.crowd.light, keep, o.night, false).group);
  const cheering = new THREE.Group();
  cheering.add(up, cup, ...drops);
  cheering.visible = false;
  group.add(figs.group, ball, ring, under, ...trail, cheering);
  let cheered = -1;
  const CHEERS = 3.2;
  // (From his left: the tailgate is on that side of the street.)
  const cheer = (t: number) => ((cheered = t), (cheering.visible = true), o.crowd?.hide(true), tailgateCheer(-0.6));
  const cheers = (t: number) => {
    if (cheered < 0) return;
    const s = t - cheered;
    if (s > CHEERS) return void ((cheered = -1), (cheering.visible = false), o.crowd?.hide(false));
    up.position.y = Math.abs(Math.sin(s * 8)) * 0.45;
    const from = o.crowd?.spots[2] ?? o.crowd?.spots[0];
    if (!from) return;
    const k = Math.min(1.1, s);
    cup.position.set(from.x + 1.2 + k * 1.6, Math.max(0.65, 7.2 + k * 3 - k * k * 9), from.z + k * 0.6);
    cup.rotation.set(k * 6, 0, k * 9);
    drops.forEach((d, i) => {
      const a = i * 0.7, v = 1 + (i % 3) * 0.6;
      d.position.set(from.x + 1.2 + k * (1.6 + Math.cos(a) * v), Math.max(0.55, 7.2 + k * (3 + Math.sin(a) * v * 2) - k * k * 9), from.z + k * Math.sin(a) * v);
      d.visible = s < 1.3;
    });
  };
  /** Where his throwing hand is, or about where it would be. */
  const hand = (me: Me, ath: Athlete | null, out: THREE.Vector3): THREE.Vector3 => {
    const bone = ath?.bones[BI.fingn];
    if (bone) return bone.getWorldPosition(out);
    return out.set(me.x + Math.sin(me.heading) * 1.1, 4.4, me.z + Math.cos(me.heading) * 1.1);
  };
  /** Whether the ball is his just now. */
  let mine = false;
  let armed: Athlete | null = null;
  const lower = () => {
    if (armed?.playing === PASS) armed.stop();
    armed = null;
  };
  const tmp = new THREE.Vector3();
  const noTrail = () => trail.forEach((m) => (m.visible = false));
  const stride = strideOf(look);
  let state: State = { is: "idle" };
  let at: [number, number] = [HOME[0], HOME[1]];
  /** Caught in a row, past the cheers: what the best is counted from. */
  let run = 0;
  let streak = 0, turnOf = 0, said: string | null = null, until = 0;
  const say = (words: string, t: number, long = 1.8) => ((said = words), (until = t + long));

  const stand = (x: number, z: number, turn: number, gone: number | null) => {
    at = [x, z];
    figs.walker(0, x, z, turn, gone === null ? -1 : gone / stride, gone === null ? 0 : 1);
    under.position.set(x, 0.05, z);
  };
  /** In their hands, or under their arm. */
  const holds = (turn: number) => ball.position.set(at[0] + Math.sin(turn) * 0.9, 2.7, at[1] + Math.cos(turn) * 0.9);
  const home = () => (stand(HOME[0], HOME[1], 0, null), mine ? undefined : (holds(0), ball.rotation.set(0, Math.PI / 2, 0)));
  home();
  const near = (me: Me, far: number) => Math.hypot(me.x - HOME[0], me.z - HOME[1]) < far;
  const goBack = (t: number) => {
    state = { is: "back", from: t, start: [at[0], at[1]] };
    ring.visible = false;
    mine = false;
    lower();
    noTrail();
  };

  /** Somebody asked for a play: the tap is answered in the next picture, where his body is known. */
  let wants = false;
  return {
    group,
    playing: () => state.is !== "idle",
    kid: () => at,
    offers: (me) => (state.is === "idle" ? (near(me, 17) ? "Play catch" : null) : state.is === "run" && !state.thrown ? "Throw!" : null),
    tap(me, t) {
      if (state.is === "idle" && near(me, 17)) {
        const play = PLAYS[turnOf++ % PLAYS.length]!;
        state = { is: "run", play, from: t };
        const [x, z] = along(play, play.spot);
        ring.position.set(x, 0.07, z);
        ring.visible = true;
        me.heading = Math.atan2(x - me.x, z - me.z);
        wants = true;
        say(`${play.name}!`, t, 1.4);
      } else if (state.is === "run" && !state.thrown) {
        const [x, z] = along(state.play, state.play.spot);
        me.heading = Math.atan2(x - me.x, z - me.z);
        // (The arm comes through first: the ball leaves the hand a moment after the tap.)
        const lag = armed ? (GONE - BACK) * lengthOf(PASS, true) : 0;
        armed?.play(PASS, lengthOf(PASS, true) * (1 - BACK), { from: BACK, to: 1, in: 0.02, out: 0.25 });
        state.thrown = { at: t + lag, long: flight([me.x, me.z], state.play), from: new THREE.Vector3(me.x + Math.sin(me.heading), 6.2, me.z + Math.cos(me.heading)), to: new THREE.Vector3(x, 3.2, z), as: judged([me.x, me.z], state.play, t + lag - state.from) };
      }
    },
    tick(me, t, ath) {
      if (said && t > until) said = null;
      cheers(t);
      if (state.is === "idle") {
        if (mine) {
          // Walked off with it: the kid has another.
          if (!near(me, 26)) ((mine = false), lower(), home());
          else (hand(me, ath, ball.position), ball.rotation.set(-0.35, me.heading - 0.9, 0.5));
        }
        return said;
      }
      if (state.is === "toss") {
        const k = (t - state.from) / 0.55;
        if (k >= 1) ((state = { is: "idle" }), (mine = true), noTrail(), hand(me, ath, ball.position));
        else {
          const turn = Math.atan2(me.x - HOME[0], me.z - HOME[1]);
          tmp.set(at[0] + Math.sin(turn) * 0.9, 3, at[1] + Math.cos(turn) * 0.9);
          ball.position.lerpVectors(tmp, hand(me, ath, new THREE.Vector3()), k);
          ball.position.y += 4 * k * (1 - k) * 2.2;
          ball.rotation.set((k - 0.5) * -0.8, turn, t * 16);
        }
        return said;
      }
      if (state.is === "back") {
        const [sx, sz] = state.start, far = Math.hypot(HOME[0] - sx, HOME[1] - sz), gone = (t - state.from) * RUN * 0.8;
        if (gone >= far) {
          stand(HOME[0], HOME[1], Math.atan2(me.x - HOME[0], me.z - HOME[1]), null);
          state = near(me, 26) ? { is: "toss", from: t } : { is: "idle" };
          if (state.is === "idle") home();
        } else {
          const k = gone / far, turn = Math.atan2(HOME[0] - sx, HOME[1] - sz);
          stand(sx + (HOME[0] - sx) * k, sz + (HOME[1] - sz) * k, turn, gone);
          holds(turn);
        }
        return said;
      }
      const { play, from, thrown } = state;
      // (Walked off, and nothing in the air: they give up and come back.)
      if (!thrown && !near(me, 30)) return (goBack(t), said);
      const gone = Math.max(0, t - from - OFF) * RUN, done = gone >= longOf(play);
      const [x, z, turn] = along(play, gone);
      stand(x, z, gone > 0 ? turn : Math.atan2(me.x - x, me.z - z), gone > 0 && !done ? gone : null);
      if (wants) {
        // He sets his feet and takes his arm back while they run.
        wants = false;
        armed = ath;
        ath?.play(PASS, lengthOf(PASS, true) * BACK, { from: 0, to: BACK, in: 0.15, hold: true });
      }
      if (!thrown) {
        // Until it is thrown the ball is in your hand.
        hand(me, ath, ball.position);
        ball.rotation.set(-0.35, me.heading - 0.9, 0.5);
        if (t - from > OFF + longOf(play) / RUN + 0.6) ((streak = run = 0), goBack(t));
        return said;
      }
      if (t < thrown.at) {
        hand(me, ath, ball.position);
        thrown.from.copy(ball.position);
        return said;
      }
      const k = (t - thrown.at) / thrown.long;
      const high = 2 + thrown.from.distanceTo(thrown.to) * 0.1;
      const flies = (q: number, out: THREE.Vector3) => (out.lerpVectors(thrown.from, thrown.to, q), (out.y += 4 * q * (1 - q) * high), out);
      if (k < 1) {
        flies(k, ball.position);
        // Nose along its way, turning about it: a spiral.
        ball.lookAt(flies(Math.min(1, k + 0.03), tmp).add(group.position));
        ball.rotateZ(t * 26);
        trail.forEach((m, i) => {
          const q = k - (i + 1) * 0.028;
          m.visible = q > 0;
          if (q > 0) flies(q, m.position);
        });
        return said;
      }
      noTrail();
      const after = t - thrown.at - thrown.long;
      if (thrown.as === "caught") {
        holds(done ? Math.atan2(me.x - x, me.z - z) : turn);
        if (ring.visible) {
          ring.visible = false;
          streak++;
          const word = ["One!", "Two!", "Three!"][streak - 1]!;
          if (run + 1 >= 5) didToday("caught:five");
          say(beat("catch", ++run) && run > 1 ? `${word} Your best: ${run} in a row` : word, t, 1.3);
          if (streak >= CHEER) ((streak = 0), cheer(t));
        }
        if (after > 0.9) goBack(t);
      } else {
        const hop = Math.abs(Math.sin(after * 7)) * Math.max(0, 1.6 - after * 1.6);
        ball.position.set(thrown.to.x + (thrown.to.x - thrown.from.x) * 0.02 * after * 6, 0.45 + hop + Math.max(0, 2.5 - after * 12), thrown.to.z + (thrown.to.z - thrown.from.z) * 0.02 * after * 6);
        if (ring.visible) {
          ring.visible = false;
          streak = run = 0;
        }
        if (after > 1.1) goBack(t);
      }
      return said;
    },
  };
}
