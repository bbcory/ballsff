/**
 * City · the scenes of his career that happen at home, told in the room behind Number 14 (his-room.ts): who has come and where they are, where he
 * stands, what the camera looks at. As data for street-tale.ts, like street-tales.ts. Feet from the doorway: x to the television, -z to the window.
 *
 * Never more than two people come: whoever else speaks is only heard, as somebody on the phone is.
 */
import * as THREE from "three";
import { BI } from "@/components/rebuild/athlete/athlete";
import { loadPrints, loadStreet, piecesOf } from "@/components/park/clothes/wear";
import type { TownScene } from "@/lib/career/tale/in-town";
import { alive } from "./full";
import { ghostly } from "./ghost";
import { turnIn } from "./notice";
import type { P3, Place, View } from "./street-tale";
import type { FullPerson } from "./people";

/** How somebody is there: on their feet, on a chair or the sofa, there with a leg up, or flat on the floor. */
type How = "stands" | "sits" | "legup" | "lies";
interface Comes { /** The career's name for them. */ who: string; at: [number, number, number]; how?: How; /** A hand on something (heights, right hand). */ hand?: P3 }
interface Spec { comes: readonly [Comes] | readonly [Comes, Comes]; him: Place["him"]; all: View; /** Pictures of its own, and the lines that have them. */ shots?: Record<string, View>; seen?: Place["seen"]; thing?: () => THREE.Object3D; /** His phone is at his ear from the first line. */ calls?: true; /** How far round them the camera goes, away from his shoulder (radians). */ off?: number }

const R = Math.PI / 2;
const EYES: Record<How, number> = { stands: 5.75, sits: 4.15, legup: 3.95, lies: 1 };
/** Somebody at `p`, seen from beside whoever they talk to at `q`: `deg` wide, turned `off` round them. */
function at(p: { x: number; z: number; y: number }, q: { x: number; z: number }, off: number, deg: number): View {
  const way = Math.atan2(q.x - p.x, q.z - p.z) + off, far = 7.6;
  // (Never through a wall: the room is what it is, and then he is seen from a little nearer the middle.)
  const from: P3 = [Math.max(-7.4, Math.min(7.4, p.x + Math.sin(way) * far)), p.y + 0.35, Math.max(-13.3, Math.min(-0.6, p.z + Math.cos(way) * far))];
  return { from, to: [p.x, p.y - 0.35, p.z], deg, up: { deg: deg * 1.5 } };
}

// ── what stands there only for a scene ──
const box = (g: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number, color: string, turn = 0) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.75 }));
  m.position.set(x, y, z);
  m.rotation.y = turn;
  g.add(m);
  return m;
};
const round = (g: THREE.Group, r: number, h: number, x: number, y: number, z: number, color: string, top = r) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(top, r, h, 16), new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
  m.position.set(x, y, z);
  g.add(m);
};
/** An ironing board with a white shirt on it and the iron. */
const board = () => {
  const g = new THREE.Group();
  box(g, 3.9, 0.1, 1.05, 0, 2.95, 0, "#8fb3c4");
  box(g, 0.09, 3.6, 0.09, -0.2, 1.5, 0.3, "#8b919c").rotation.z = 0.72;
  box(g, 0.09, 3.6, 0.09, -0.2, 1.5, -0.3, "#8b919c").rotation.z = -0.72;
  box(g, 1.9, 0.05, 1.3, -0.5, 3.02, 0.05, "#fbf7ee");
  box(g, 0.6, 0.05, 0.5, 0.55, 3.03, 0.5, "#efe9dc", 0.4);
  box(g, 0.75, 0.22, 0.36, -0.35, 3.16, -0.1, "#c8423a");
  box(g, 0.5, 0.08, 0.1, -0.35, 3.42, -0.1, "#20242c");
  g.position.set(-3.7, 0, -6.1);
  g.rotation.y = 0.32;
  return g;
};
/** A low table before the sofa: what a leg goes up on. */
const low = () => {
  const g = new THREE.Group();
  box(g, 1.5, 0.14, 2.4, 0, 1.3, 0, "#b5814c");
  for (const x of [-0.6, 0.6]) for (const z of [-1, 1]) box(g, 0.13, 1.24, 0.13, x, 0.62, z, "#7d5530");
  g.position.set(5.95, 0, -2.2);
  return g;
};
/** Two coffees and a napkin gone soft, on the table under the lamp. */
const coffees = () => {
  const g = new THREE.Group();
  for (const [x, z] of [[-0.5, 0.35], [0.75, 0.55]] as const) round(g, 0.13, 0.46, x, 0.23, z, "#f3ead8", 0.17), round(g, 0.18, 0.05, x, 0.48, z, "#5b3a2a");
  box(g, 0.75, 0.02, 0.75, -0.1, 0.02, -0.55, "#fbf7ee", 0.35);
  box(g, 0.42, 0.01, 0.04, -0.1, 0.035, -0.6, "#4a5670", 0.35);
  box(g, 0.3, 0.01, 0.04, -0.06, 0.035, -0.48, "#4a5670", 0.35);
  g.position.set(0.5, 2.5, -7.9);
  return g;
};

// ── the places in the room ──
/** From the bed's corner across the table to the kitchen; from the kitchen to the sofa and the television. */
const KITCHEN: View = { from: [-5.6, 5.9, -2.2], to: [1.9, 3.1, -11], deg: 44, up: { from: [-3.4, 6.6, -1], deg: 72 } };
const FRONT: View = { from: [-5.4, 6.3, -11.6], to: [4.4, 3.4, -4.4], deg: 48, up: { from: [-3.8, 6.8, -12.6], deg: 74 } };
const TV: View = { from: [0.2, 5.9, -2.1], to: [7.6, 3.6, -2.4], deg: 38, up: { deg: 60 } };
const TABLE: View = { from: [-2.6, 6, -3.4], to: [0.5, 2.5, -7.9], deg: 36, up: { deg: 52 } };
const COOKS: [number, number, number] = [3.5, -10.9, -R], TALKS = { x: -2.3, z: -10.6, turn: R };
const NIGHT = (tay: boolean): Spec => ({
  comes: tay ? [{ who: "parent", at: [5.6, -5.4, -2.6] }, { who: "tay", at: [1, -4.2, 2.3] }] : [{ who: "parent", at: [5.4, -5.2, -2.5] }],
  him: { x: 4.7, z: -9, turn: 0 },
  all: FRONT,
  shots: { tv: TV },
  seen: [{ says: /^(The (first hour|front room)|Saturday afternoon|They read the last name|The first night went by|It's past midnight|It's been an hour)/, shot: "tv" }],
});
export const AT_HOME: Readonly<Record<string, Spec>> = {
  // Football.
  "nfl.call.days": { comes: [{ who: "parent", at: COOKS }], him: TALKS, all: KITCHEN, shots: { table: TABLE }, seen: [{ says: /The phone lies in the middle of the table/, shot: "table" }] },
  "nfl.call.night-first": NIGHT(false),
  "nfl.call.night-second": NIGHT(false),
  "nfl.call.night-third": NIGHT(false),
  "nfl.call.night-none": NIGHT(false),
  "nfl.couch.friday": { comes: [{ who: "crandall", at: [3.75, -2.3, R], how: "legup" }], him: { x: 4.5, z: -5.9, turn: -0.2 }, all: { from: [7.3, 5.3, -5.4], to: [3.9, 2.7, -2.9], deg: 54, up: { deg: 76 } }, thing: low, off: -0.9 },
  "nfl.lastcoffee.a": { comes: [{ who: "agent", at: [-1.35, -7.9, R], how: "sits" }], him: { x: 2, z: -5.2, turn: -2.25 }, all: KITCHEN, off: 0.9, thing: coffees, shots: { table: TABLE }, seen: [{ says: /^There's a napkin on the table|^Your first contract, gone soft/, shot: "table" }] },
  "nfl.bestfirst.a": { comes: [{ who: "parent", at: COOKS }], him: TALKS, all: KITCHEN, calls: true },
  // Basketball.
  "nba.call.iron": { comes: [{ who: "parent", at: [-4.1, -7.5, 0.32], hand: [-0.09, 0.51, 0.2] }], him: { x: -0.9, z: -4.3, turn: -2.35 }, all: { from: [4.6, 6, -7.4], to: [-3.6, 3.3, -5.6], deg: 44, up: { deg: 66 } }, thing: board },
  "nba.call.night-top": NIGHT(true),
  "nba.call.night-first": NIGHT(true),
  "nba.call.night-late": NIGHT(true),
  "nba.call.night-none": NIGHT(true),
  "nba.grape.kitchen": { comes: [{ who: "dez", at: COOKS }], him: TALKS, all: KITCHEN, seen: [{ says: /in your kitchen in his socks/, shot: "dez" }] },
  "nba.ceiling.nearby": { comes: [{ who: "tay", at: [0.4, -4.9, R], how: "lies" }], him: { x: -0.4, z: -2.4, turn: -2.1 }, all: { from: [4, 7.6, -9.4], to: [-3, 1.2, -5.2], deg: 44, up: { deg: 66 } } },
  "nba.mvp.one": { comes: [{ who: "parent", at: [6, -7, -2.5] }], him: { x: 3.4, z: -10.8, turn: 0.9 }, off: 0.55, all: KITCHEN, calls: true },
};
/** The place a scene has in the room, worked out once: whoever comes from beside him, him from beside the first of them. */
const made = new Map<string, Place>();
export function homePlace(id: string): Place | null {
  const s = AT_HOME[id], had = made.get(id);
  if (!s || had) return had ?? null;
  const heads = s.comes.map((c) => { const how = c.how ?? "stands"; return { who: c.who, x: c.at[0] - (how === "lies" ? 5.3 * Math.sin(c.at[2]) : 0), z: c.at[1], y: EYES[how] * (c.who === "parent" ? 0.9 : 1), how }; });
  const one = heads[0]!, him = { ...s.him, y: 5.75 };
  const place: Place = {
    sign: "YOUR PLACE",
    mark: [-20.2, 10.2, -22.3],
    him: s.him,
    near: 0,
    after: Math.PI,
    who: Object.fromEntries(heads.map((h) => [h.who, h.who])),
    body: Object.fromEntries(heads.map((h) => [h.who, `home-${h.who}`])),
    // (Heard and not there: on the phone he is looked at, in the room all of them are.)
    others: s.calls ? "you" : "all",
    ...(s.seen ? { seen: s.seen } : {}),
    shots: {
      all: s.all,
      you: at(him, one, one.how === "lies" ? 0.5 : -0.4, 30),
      ...Object.fromEntries(heads.map((h, i) => [h.who, h.how === "lies" ? { from: [h.x + 2.4, 7.2, h.z - 3.4] as P3, to: [h.x + 0.4, 1, h.z] as P3, deg: 36, up: { deg: 54 } } : at(h, him, s.off ?? (i ? 0.35 : 0.4), 30)])),
      ...s.shots,
    },
  };
  made.set(id, place);
  return place;
}

/** Whoever has come for a scene, in the room; gone again when he leaves it. */
export interface Visit { place: Place; step(dt: number): void; /** What is said now: the television goes off when somebody turns it off. */ hears(t: string): void; gone(): void; calls: boolean; /** What he may not walk through meanwhile. */ boxes: { name: string; x0: number; x1: number; z0: number; z1: number }[] }
export async function visit(s: TownScene, night: boolean, into: THREE.Object3D, person: (who: string) => FullPerson | null): Promise<Visit | null> {
  const spec = AT_HOME[s.show.id], place = homePlace(s.show.id);
  if (!spec || !place) return null;
  const all: { step(dt: number): void; gone(): void }[] = [], boxes: Visit["boxes"] = [];
  const gone = () => all.forEach((x) => x.gone());
  try {
    for (const c of spec.comes) {
      const how = c.how ?? "stands", who = person(c.who);
      if (!who) return gone(), null;
      const p: FullPerson = { ...who, id: `home-${c.who}`, ...(how === "sits" || how === "legup" ? { pose: "b_sit", pack: "nba-offball" as const, way: undefined as never } : {}), ...(c.hand ? { reach: [null, c.hand] as [null, P3] } : {}) };
      if (how === "sits" || how === "legup") delete p.way;
      await loadStreet(1, piecesOf(night ? p.night : p.day)).then(loadPrints);
      const one = alive(p, night, 1), { root, bones } = one.ath, [x, z, turn] = c.at;
      root.rotation.order = "YXZ";
      root.position.set(x, how === "lies" ? 0.62 : 0, z);
      root.rotation.set(0, turn, 0);
      one.step(1 / 60, 0);
      root.rotation.x = how === "lies" ? -R : 0;
      root.updateMatrixWorld(true);
      // (Flat on his back he looks at nobody but the ceiling: of what a body does standing only the mouth is left.)
      const flat = how === "lies" ? bones.map((b) => b.quaternion.clone()) : null, leg = [0, 1].map((k) => bones[BI.thighn + k]!), bent = leg.map((b) => b.quaternion.clone()), side = new THREE.Vector3();
      // (The same paint as on the street, so it is worked out once. Nobody thins away in here: corner.ts has that off in the room.)
      ghostly(root);
      into.add(root);
      all.push({
        step(dt) {
          one.step(dt, 0);
          if (flat) bones.forEach((b, i) => b.quaternion.copy(flat[i]!));
          if (how === "legup") {
            // The bad leg out straight, its heel on the low table. (From how it was each time, or it goes on rising.)
            leg.forEach((b, i) => b.quaternion.copy(bent[i]!));
            root.updateMatrixWorld(true);
            side.set(1, 0, 0).applyQuaternion(root.quaternion);
            turnIn(leg[0]!, side, -0.1);
            leg[0]!.updateWorldMatrix(false, true);
            turnIn(leg[1]!, side, -1.25);
          }
          root.updateMatrixWorld(true);
        },
        gone: () => (root.removeFromParent(), one.gone()),
      });
      boxes.push(how === "lies" ? { name: c.who, x0: x - 6.6, x1: x + 0.4, z0: z - 1, z1: z + 1 } : { name: c.who, x0: x - 0.8, x1: x + 0.8, z0: z - 0.8, z1: z + 0.8 });
    }
  } catch (e) {
    gone();
    throw e;
  }
  const thing = spec.thing?.();
  if (thing) {
    into.add(thing);
    thing.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(thing), o = new THREE.Vector3();
    into.getWorldPosition(o);
    if (b.min.y - o.y < 0.5) boxes.push({ name: "a thing", x0: b.min.x - o.x, x1: b.max.x - o.x, z0: b.min.z - o.z, z1: b.max.z - o.z });
    all.push({ step: () => undefined, gone: () => (thing.removeFromParent(), thing.traverse((m) => { const x = m as THREE.Mesh; x.geometry?.dispose(); (x.material as THREE.Material | undefined)?.dispose(); })) });
  }
  let off: THREE.Mesh | null = null;
  const hears = (t: string) => {
    if (off || !/turns it off\.$/.test(t)) return;
    const m = (off = new THREE.Mesh(new THREE.BoxGeometry(0.02, 2.24, 3.04), new THREE.MeshBasicMaterial({ color: "#14161d" })));
    m.position.set(7.475, 3.5, -2.3);
    into.add(m);
    all.push({ step: () => undefined, gone: () => (m.removeFromParent(), m.geometry.dispose(), (m.material as THREE.Material).dispose()) });
  };
  return { place, hears, calls: !!spec.calls, boxes, step: (dt) => all.forEach((x) => x.step(dt)), gone };
}
