/**
 * City · something to do on Field Street: a kid with a ball on the road. Stand near, tap, and they run one of the chalk
 * plays; tap again to throw, so that it meets them at the ring. Three caught in a row and the tailgate cheers. Walk off
 * whenever you like. While nobody plays it is one standing figure and a ball: nothing is worked out each picture.
 */
import * as THREE from "three";
import type { PeopleLight } from "@/components/park/courts/people";
import type { Keep } from "@/components/park/courts/kit";
import { along, CHEER, flight, HOME, judged, longOf, OFF, PLAYS, RUN, type Play } from "./catch-plays";
import { CityFigures, strideOf } from "./figures";
import { FIGURES } from "./people";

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
  /** On to the moment `t`; what to say over the street, or null. */
  tick(me: Me, t: number): string | null;
  /** Where the kid stands, for walking round them. */
  kid(): [number, number];
}

type State = { is: "idle" } | { is: "run"; play: Play; from: number; thrown?: Throw } | { is: "back"; from: number; start: [number, number] };
interface Throw {
  at: number;
  long: number;
  from: THREE.Vector3;
  to: THREE.Vector3;
  as: "caught" | "early" | "late";
}

export function streetCatch(o: { light: PeopleLight; keep: Keep; night: boolean; leather: THREE.Material; shape: THREE.BufferGeometry }): Catch {
  const { keep } = o;
  const look = { ...FIGURES.find((f) => f.id === "twin-a")!, shirt: "#f0b84a", night: { shirt: "#f0b84a" } };
  const group = new THREE.Group();
  const figs = new CityFigures([{ look, x: HOME[0], y: 0, z: HOME[1], turn: 0, pose: "walk" }], o.light, keep, o.night, true);
  const ball = new THREE.Mesh(o.shape, o.leather);
  const ring = new THREE.Mesh(keep(new THREE.RingGeometry(1.7, 2.3, 32).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: "#ffc648", transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })));
  const under = new THREE.Mesh(keep(new THREE.CircleGeometry(1.2, 20).rotateX(-Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false })));
  ring.visible = false;
  ring.renderOrder = 2;
  group.add(figs.group, ball, ring, under);
  const stride = strideOf(look);
  let state: State = { is: "idle" };
  let at: [number, number] = [HOME[0], HOME[1]];
  let streak = 0, turnOf = 0, said: string | null = null, until = 0;
  const say = (words: string, t: number, long = 1.8) => ((said = words), (until = t + long));

  const stand = (x: number, z: number, turn: number, gone: number | null) => {
    at = [x, z];
    figs.walker(0, x, z, turn, gone === null ? -1 : gone / stride, gone === null ? 0 : 1);
    under.position.set(x, 0.05, z);
  };
  /** In their hands, or under their arm. */
  const holds = (turn: number) => ball.position.set(at[0] + Math.sin(turn) * 0.9, 2.7, at[1] + Math.cos(turn) * 0.9);
  const home = () => (stand(HOME[0], HOME[1], 0, null), holds(0), ball.rotation.set(0, Math.PI / 2, 0));
  home();
  const near = (me: Me, far: number) => Math.hypot(me.x - HOME[0], me.z - HOME[1]) < far;
  const goBack = (t: number) => {
    state = { is: "back", from: t, start: [at[0], at[1]] };
    ring.visible = false;
  };

  return {
    group,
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
        say(`${play.name}! Throw so it meets them at the ring`, t, 2.4);
      } else if (state.is === "run" && !state.thrown) {
        const [x, z] = along(state.play, state.play.spot);
        me.heading = Math.atan2(x - me.x, z - me.z);
        state.thrown = { at: t, long: flight([me.x, me.z], state.play), from: new THREE.Vector3(me.x + Math.sin(me.heading), 5.6, me.z + Math.cos(me.heading)), to: new THREE.Vector3(x, 3, z), as: judged([me.x, me.z], state.play, t - state.from) };
      }
    },
    tick(me, t) {
      if (said && t > until) said = null;
      if (state.is === "idle") return said;
      if (state.is === "back") {
        const [sx, sz] = state.start, far = Math.hypot(HOME[0] - sx, HOME[1] - sz), gone = (t - state.from) * RUN * 0.8;
        if (gone >= far) ((state = { is: "idle" }), home());
        else {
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
      if (!thrown) {
        // Until it is thrown the ball is yours.
        ball.position.set(me.x + Math.sin(me.heading) * 1.1, 4.4, me.z + Math.cos(me.heading) * 1.1);
        ball.rotation.set(0, me.heading, 0);
        if (t - from > OFF + longOf(play) / RUN + 0.6) (say("Too long", t), (streak = 0), goBack(t));
        return said;
      }
      const k = (t - thrown.at) / thrown.long;
      if (k < 1) {
        ball.position.lerpVectors(thrown.from, thrown.to, k);
        ball.position.y += 4 * k * (1 - k) * (2 + thrown.from.distanceTo(thrown.to) * 0.1);
        ball.rotation.set((k - 0.5) * -0.9, Math.atan2(thrown.to.x - thrown.from.x, thrown.to.z - thrown.from.z), t * 14);
        return said;
      }
      const after = t - thrown.at - thrown.long;
      if (thrown.as === "caught") {
        holds(done ? Math.atan2(me.x - x, me.z - z) : turn);
        if (ring.visible) {
          ring.visible = false;
          streak++;
          if (streak >= CHEER) ((streak = 0), say("The tailgate: WOOOO! Three in a row!", t, 3.2));
          else say(`Caught! ${streak} in a row`, t);
        }
        if (after > 0.9) goBack(t);
      } else {
        const hop = Math.abs(Math.sin(after * 7)) * Math.max(0, 1.6 - after * 1.6);
        ball.position.set(thrown.to.x + (thrown.to.x - thrown.from.x) * 0.02 * after * 6, 0.45 + hop + Math.max(0, 2.5 - after * 12), thrown.to.z + (thrown.to.z - thrown.from.z) * 0.02 * after * 6);
        if (ring.visible) {
          ring.visible = false;
          streak = 0;
          say(thrown.as === "early" ? "Too early" : "Too late", t);
        }
        if (after > 1.1) goBack(t);
      }
      return said;
    },
  };
}
