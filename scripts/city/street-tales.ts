/**
 * City · where the scenes of his career happen on Coral Street, as data for street-tale.ts: who, where they and he stand, what the camera
 * looks at. Feet; x to the court, -z to the sea.
 */
import * as THREE from "three";
import { type Athlete, BI } from "@/components/rebuild/athlete/athlete";
import type { FromHome } from "@/lib/city/from-home";
import { loadPrints, loadStreet, piecesOf } from "@/components/park/clothes/wear";
import type { TownRoom, TownScene } from "@/lib/career/tale/in-town";
import { asParent } from "./city-home";
import { ghostly } from "./ghost";
import { alive } from "./full";
import { setLou } from "./lou-stand";
import { type Arm, setArm, WAYS } from "./stances";
import { FIGURES, type FullPerson, FULL, wear } from "./people";
import { PANEL, SQUARE, type Shown, TOP, steps } from "./wall-panel";
import type { Doing, Place } from "./street-tale";
import { GUEST, GUESTS } from "./tale-cast";
import { CityFigures } from "./figures";

const R = Math.PI / 2;
export const PLACES: Partial<Record<TownRoom, Place>> = {
  // At the counter, beside Dee. The board is round the corner, on the side one comes from.
  LOU: {
    sign: "LOU",
    mark: [14.2, 9.6, 1],
    him: { x: 12.4, z: -1.5, turn: R - 0.35 },
    near: 7.5,
    after: R,
    by: [-5, 7, 8],
    // (Whoever has come for it stands beside him: tale-cast.ts.)
    who: { lou: "lou", quade: "tv", parent: "guest", ray: "guest", agent: "guest", "Ms. Orr": "guest" },
    body: { lou: "city-lou", parent: GUEST, ray: GUEST, agent: GUEST, "Ms. Orr": GUEST },
    seen: [
      { says: /wiped off Lou's board|back (up )?on the board|writes "resting"|wipes the board around/, shot: "board" },
      { says: /^You have to think about it/, shot: "you" },
      { says: /^(He thinks|They write something on a napkin|He nods a whole lot|He really is asking|Ray looks over)/, shot: "guest" },
      { says: /^They lean back and look down/, shot: "guest" },
      { says: /the same (fish|sandwich), I swear|^It's the same fish/, shot: "fish" },
      { says: /hands you the sandwich/, shot: "all" },
      { says: /^The (big )?screen|^They play the old clip|^You're a lot smaller up there|^He says "three years,"|^A very long pause|^He says it again on Thursday/, shot: "tv" },
      { says: /^Lou turns the sound down/, shot: "lou" },
      { says: /^Your sandwich is painted on|^Lou stares at that paint/, shot: "board" },
      { says: /^She turns back to the last page/, shot: "guest" },
    ],
    shots: {
      all: { from: [8.4, 5.2, -9.5], to: [14.2, 5.3, 1], deg: 34, up: { deg: 60 } },
      lou: { from: [8.9, 6.7, 0.6], to: [16.4, 5.9, 1.9], deg: 27 },
      // (Sideways he stands to the left: his answers are on the right.)
      you: { from: [16.6, 6.6, -0.4], to: [12.4, 5.7, -2.9], deg: 44, up: { to: [12.2, 5.7, -1.6], deg: 60 } },
      guest: { from: [7, 6.2, -3.6], to: [12.9, 5.5, 2.3], deg: 28, up: { from: [6.4, 6.2, -2.6], deg: 46 } },
      // Sideways as `all` has it. Upright that one is his back: there it looks past him at the screen, with Lou beside it.
      tv: { from: [8.4, 5.2, -9.5], to: [14.2, 5.3, 1], deg: 34, up: { from: [5.6, 4.7, 2], to: [15.4, 6.4, 0], deg: 62 } },
      // Sideways the board; upright it is Lou's face (the board was just shown, and from it they are turned away).
      fish: { from: [15.6, 4.3, 12.4], to: [18, 2.2, 6.2], deg: 34, up: { from: [8.9, 6.7, 0.6], to: [16.4, 5.9, 1.9], deg: 38 } },
      board: { from: [15.6, 4.3, 12.4], to: [18, 2.2, 6.2], deg: 34, up: { from: [15.4, 5, 17], to: [17.7, 3.8, 4], deg: 58 } },
    },
  },
  // By the court's fence, going left by herself.
  JUNIE: {
    sign: "JUNIE",
    mark: [13.2, 8.2, -17.5],
    him: { x: 7.2, z: -17, turn: R },
    near: 7,
    after: R,
    who: { junie: "junie" },
    body: { junie: "tale-junie" },
    seen: [{ says: /^She shows you|^She('s| is) still there|^She waits/, shot: "play" }],
    shots: {
      all: { from: [6, 5.4, -29.5], to: [10.4, 3.6, -17.5], deg: 34, up: { to: [9.8, 3.6, -17.3], deg: 72 } },
      junie: { from: [6, 5.5, -20.3], to: [13.2, 4.3, -17.5], deg: 26 },
      you: { from: [12.4, 4.6, -15.6], to: [7.2, 5.2, -17.2], deg: 36, up: { deg: 54 } },
      play: { from: [7.2, 4.9, -24.4], to: [13, 2.5, -17.3], deg: 36, up: { deg: 56 } },
    },
  },
  // Across the lane, on his steps by the grey end wall; he stands at the kerb.
  "THE WALL": {
    sign: "THE WALL",
    mark: [PANEL.x + 7, 14, -97],
    him: { x: -8.6, z: -70.4, turn: Math.PI + 0.62 },
    near: 6,
    after: Math.PI + 0.35,
    who: { "The painter": "painter" },
    body: { "The painter": "tale-painter" },
    seen: [{ says: /chalked out|^Vickery's already up there|^The next day there's a helmet/, shot: "panel" }, { says: /one square half done|^The painter (spends a long time|asks their shoe size)|^Okay, the gate/, shot: "square" }],
    shots: {
      all: { from: [-3.4, 7.4, -61], to: [-24, 5.8, -90], deg: 34, up: { deg: 58 } },
      painter: { from: [-22.4, 7.4, -87.4], to: [-28.4, 7.6, -97.4], deg: 34, up: { from: [-31, 6.8, -79], to: [-30.2, 6.4, -99.8], deg: 76 } },
      you: { from: [-12.2, 6.2, -75.4], to: [-8.8, 5.6, -70.6], deg: 40, up: { deg: 56 } },
      square: { from: [SQUARE.x + 6, 6.4, -80], to: [SQUARE.x + 0.8, 6, -99.8], deg: 36, up: { from: [SQUARE.x + 2, 6.8, -79], deg: 80 } },
      panel: { from: [-29.5, 6.4, -80], to: [-33.4, 6, -99.8], deg: 36, up: { from: [-33, 6.8, -79], to: [-33.3, 6.4, -99.8], deg: 80 } },
    },
  },
  // Up on the balcony over his own door, on the phone, with him down on the pavement.
  "YOUR PLACE": {
    sign: "YOUR PLACE",
    // ("The night before your first game.")
    evening: true,
    mark: [-20.6, 21.6, -25.6],
    him: { x: -17.2, z: -24.6, turn: -R },
    near: 6.5,
    after: -R,
    who: { parent: "parent" },
    body: { parent: "tale-parent" },
    seen: [{ says: /^(It's the|The) night before/, shot: "all" }, { says: /pot lid|long pause/, shot: "parent" }],
    shots: {
      all: { from: [-2.4, 6.6, -38], to: [-19.6, 9.6, -24.6], deg: 46, up: { from: [2, 7, -36], deg: 66 } },
      parent: { from: [-15.6, 18.4, -22.6], to: [-22.5, 18.3, -26], deg: 33 },
      you: { from: [-22.6, 7.2, -26], to: [-17.2, 5.6, -24.8], deg: 38, up: { from: [-22.4, 7.2, -22], deg: 52 } },
    },
  },
};

/** At the court's fence by the street: the man with the tape along it, Lou calling over from his stand. */
PLACES["THE COURT"] = {
  sign: "THE COURT",
  mark: [13.2, 9, -13.6],
  him: { x: 7.4, z: -13.2, turn: R },
  near: 6,
  after: R,
  who: { "Man with a tape": "man", lou: "lou" },
  body: { "Man with a tape": GUEST, lou: "city-lou" },
  shots: {
    all: { from: [5.4, 5.8, -25.4], to: [10.8, 4.6, -13.4], deg: 34, up: { to: [10.4, 4.6, -13.4], deg: 68 } },
    man: { from: [6, 6, -17.4], to: [13, 5.4, -13.4], deg: 30, up: { deg: 46 } },
    lou: { from: [8.9, 6.7, 0.6], to: [16.4, 5.9, 1.9], deg: 27 },
    you: { from: [12.6, 6, -10.8], to: [7.4, 5.5, -13.2], deg: 38, up: { deg: 56 } },
  },
};

/** On Field Street's pavement, up from the Lot's gate: Junie at the fence, the little ones on the field behind her. */
PLACES["THE LOT"] = {
  part: "field",
  sign: "THE LOT",
  mark: [21.6, 8.4, -92.5],
  him: { x: 15.4, z: -91, turn: R + 0.2 },
  near: 6,
  after: Math.PI,
  who: { Junie: "junie" },
  body: { Junie: GUEST },
  seen: [{ says: /^The Lot has hard dirt|^You're a lineman for an hour|^She points at a kid/, shot: "all" }],
  shots: {
    all: { from: [8.6, 7.2, -98], to: [20.8, 4.3, -92.2], deg: 40, up: { from: [8, 7.6, -80.6], to: [22, 3.6, -94], deg: 64 } },
    junie: { from: [15.4, 5.7, -87.4], to: [21.6, 4.2, -92.6], deg: 27, up: { deg: 44 } },
    you: { from: [21.8, 5.4, -94.6], to: [15.2, 5.4, -91.2], deg: 38, up: { deg: 56 } },
  },
};
/** Before the Cage's fence on Hoops Street, down from its gate: Junie, grown, with her ball. */
PLACES["THE CAGE"] = {
  part: "hoops",
  sign: "THE CAGE",
  // (She close to the fence: whoever walks by has the pavement.)
  mark: [23, 9.4, -104.5],
  him: { x: 16.6, z: -102.8, turn: R + 0.2 },
  near: 6,
  after: Math.PI,
  who: { junie: "junie" },
  body: { junie: GUEST },
  seen: [{ says: /^(That's your move|She doesn't say it|She doesn't smile|She folds the form)/, shot: "junie" }],
  shots: {
    all: { from: [9.6, 7, -108.4], to: [22.4, 4.9, -104.4], deg: 40, up: { deg: 62 } },
    junie: { from: [15.8, 6, -99.6], to: [23, 5.4, -104.6], deg: 28, up: { deg: 46 } },
    you: { from: [23, 6, -106.4], to: [16.4, 5.5, -103], deg: 38, up: { deg: 56 } },
  },
};

/** Before his own door, by himself: his phone rings, and he answers it, or reads. Whoever is on it is only heard. */
PLACES["YOUR PHONE"] = {
  sign: "YOUR PHONE",
  // (One step to the side of the door, not in it: standing there would open it.)
  mark: [-17.2, 9.4, -19.2],
  him: { x: -17.2, z: -19.2, turn: R - 0.4 },
  near: 5.5,
  after: R - 0.3,
  who: {},
  others: "you",
  body: {},
  shots: {
    all: { from: [-3.4, 6.6, -11.4], to: [-17.8, 5.6, -19.6], deg: 36, up: { deg: 60 } },
    you: { from: [-10.4, 6.1, -16.2], to: [-16.9, 5.6, -20.1], deg: 36, up: { to: [-17.3, 5.6, -19.2], deg: 54 } },
  },
};

/** A phone at the ear: where the right hand is for it (heights), and the thing itself in the hand. */
const EAR: [number, number, number] = [-0.085, 0.915, 0.05];
export function phone(ath: Athlete): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.68, 0.33), new THREE.MeshStandardMaterial({ color: "#20242c", roughness: 0.35 }));
  m.userData["moves"] = true;
  ath.root.add(m);
  m.position.set((EAR[0] - 0.004) * ath.H, (EAR[1] + 0.02) * ath.H, (EAR[2] - 0.012) * ath.H);
  m.rotation.set(0.35, 0, -0.12);
  return m;
}
/** Where the wrist is for it, from the head's own joint (heights): before the jaw, not at the ear itself, or the arm would have to fold shut. */
const WRIST = new THREE.Vector3(-0.142, -0.035, 0.092);
/** The same for his own head, which is larger: further out and back, or the hand is before his eye. */
const HIS = new THREE.Vector3(-0.172, -0.05, 0.05);
const _at = new THREE.Vector3();
/**
 * The right arm up with the phone, `k` of the way from how it hangs: the elbow down and a little forward, the turn of the palm spread along the forearm, the fingers up behind the
 * phone. (Pulled there by the wrist alone the elbow folded into a corner, and the sleeve and the wrist stood open.)
 */
export function toEar(ath: Athlete, k = 1, wrist = WRIST): void {
  if (k <= 0) return;
  ath.root.updateMatrixWorld(true);
  ath.root.worldToLocal(ath.bones[BI.head]!.localToWorld(_at.copy(wrist).multiplyScalar(ath.H))).divideScalar(ath.H);
  armTo(ath, 1, { at: [_at.x, _at.y, _at.z], elbow: [-0.45, -1, 0.35], palm: [1, 0.05, -0.25], along: [0.2, 0.94, -0.28] }, k);
}
/** One arm there, `k` of the way from how it is. */
function armTo(ath: Athlete, s: 0 | 1, to: Arm, k: number): void {
  const arm = (s ? [BI.armn, BI.foren, BI.twistn, BI.handn] : [BI.armp, BI.forep, BI.twistp, BI.handp]).map((i) => ath.bones[i]!), was = arm.map((b) => b.quaternion.clone());
  setArm(ath, s, to);
  if (k < 1) arm.forEach((b, i) => b.quaternion.copy(was[i]!.slerp(b.quaternion, k)));
  ath.root.updateMatrixWorld(true);
}
/** His own arm with it: the phone lies in the hand, between palm and ear, wherever his head and hand go. */
export function calls(ath: Athlete, it: THREE.Mesh, k: number): void {
  // (Fingers round it.)
  ath.shape[1] = k > 0 ? "fist" : "easy";
  if (ath.hasFingers) (ath as unknown as { fingers(k: number): void }).fingers(1);
  toEar(ath, k, HIS);
  inHand(ath, it, k);
}
/** The same, read: held before his chest, his head down to it. */
export function reads(ath: Athlete, it: THREE.Mesh, k: number): void {
  ath.shape[1] = k > 0 ? "fist" : "easy";
  if (ath.hasFingers) (ath as unknown as { fingers(k: number): void }).fingers(1);
  if (k > 0) armTo(ath, 1, { at: [-0.05, 0.655, 0.205], elbow: [-0.6, -1, 0.05], palm: [0.15, 0.45, -1], along: [0.3, 0.85, 0.3] }, k);
  for (const [b, by] of [[BI.neck, 0.14], [BI.head, 0.24]] as const) ath.bones[b]!.quaternion.premultiply(_down.setFromAxisAngle(_side, by * k));
  ath.root.updateMatrixWorld(true);
  inHand(ath, it, k);
}
const _down = new THREE.Quaternion(), _side = new THREE.Vector3(1, 0, 0);
function inHand(ath: Athlete, it: THREE.Mesh, k: number): void {
  // (The other arm hangs: ready to play, as the game has it, its hand floated before his hip.)
  if (k > 0) armTo(ath, 0, WAYS.easy.arms[0], k);
  if (it.parent !== ath.root) ath.root.add(it);
  const [mid, out] = [new THREE.Vector3(), new THREE.Vector3()];
  ath.palm(1, mid, out);
  const along = ath.bones[BI.fingn]!.getWorldPosition(new THREE.Vector3()).sub(ath.bones[BI.handn]!.getWorldPosition(new THREE.Vector3())).normalize();
  const flat = out.clone().addScaledVector(along, -out.dot(along)).normalize();
  // (The box is thin across x, long along y.)
  const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(flat, along, flat.clone().cross(along)));
  it.quaternion.copy(ath.root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(turn));
  it.position.copy(ath.root.worldToLocal(mid.addScaledVector(flat, 0.07).addScaledVector(along, 0.24)));
  it.updateMatrixWorld(true);
}
/** Somebody who is only there while a scene waits (or somebody of the street, doing something else for once): `instead` is not drawn then. */
export interface Cast { room: TownRoom; /** Made for this scene alone. */ scene?: string; /** Only in the evening. */ night?: true | undefined; step(dt: number, speed: number, side?: number): void; gone(): void; ath: ReturnType<typeof alive>["ath"]; instead?: string; at: { x: number; y: number; z: number; turn: number }; /** Feet a second to her own left. */ side: number; thing?: THREE.Object3D }
const [CREAM, CORAL, SAND, TEAL] = ["#f3e6cc", "#e8735a", "#d8c39a", "#1f8f95"];
const from = (id: string, more: Partial<FullPerson>): FullPerson => ({ ...FULL.find((p) => p.id === id)!, ...more });
const CAST: Partial<Record<TownRoom, { at: [number, number, number, number]; who(home: FromHome | null): FullPerson; instead?: string; /** What stands there with them, on the ground. */ with?(): THREE.Object3D }>> = {
  "YOUR PLACE": { at: [-22.3, 13.5, -26.5, R - 0.3], instead: "city-dad", who: (home) => {
    const { walks: _w, reach: _r, ...p } = asParent(from("city-dad", {}), home ?? { name: "Dad", pass: "", tap: "" });
    // (The phone at the ear, in the right hand.)
    return { ...p, id: "tale-parent", holds: null, reach: [null, EAR] };
  } },
  "THE WALL": {
    at: [PANEL.x + 7.4, 0.5 + TOP, -97.6, R + 0.1],
    who: () => {
      const { serves: _s, reach: _r, apron: _a, walrus: _w, tilt: _t, ...p } = from("city-lou", {});
      const on = wear(["tee", CREAM, CORAL], ["jeans", CREAM, SAND], ["runner", SAND, CORAL, CREAM], ["cap", TEAL, CREAM]);
      // (Not Lou in other clothes: another head, skin and hair.)
      return { ...p, id: "tale-painter", name: "The painter", size: 0.96, holds: null, day: on, night: on, head: 1, look: { skin: "#6b4028", hero: { head: "a", face: { age: 0.35, smile: 0.35, nlen: 0.3, jaw: -0.2 }, frame: "lean", hair: { style: "locs", color: "#15110f" }, beard: { style: "goatee", color: "#15110f" }, brow: { style: 7, color: "#15110f" }, eye: "#35231a" } }, reach: [[0.29, 0.8, 0.02], null] } as FullPerson;
    },
    with: () => steps(),
  },
  JUNIE: { at: [13.2, 0.5, -17.5, -R], instead: "city-junie", who: () => { const { tilt: _t, ...p } = from("city-junie", { id: "tale-junie", holds: "dribble" }); return p; } },
};
export async function cast(s: TownScene, night: boolean, into: THREE.Object3D, home: FromHome | null, guest: FullPerson | null = null): Promise<Cast | null> {
  const { room } = s, g = GUESTS[s.show.id];
  if (g && !guest) return null;
  const c = g ? { at: g.at, who: () => guest!, ...(g.instead ? { instead: g.instead } : {}), ...(g.tools ? { with: toolbox } : g.kids ? { with: () => nine(night) } : {}) } : CAST[room];
  if (!c) return null;
  const p = c.who(home);
  await loadStreet(1, piecesOf(night ? p.night : p.day)).then(loadPrints);
  const one = alive(p, night, 1), [x, y, z, turn] = c.at;
  one.ath.root.position.set(x, y, z);
  one.ath.root.rotation.y = turn;
  one.step(1 / 60, 0);
  if (p.reach?.[1] === EAR) toEar(one.ath), phone(one.ath);
  ghostly(one.ath.root);
  const thing = c.with?.();
  if (thing) {
    thing.position.set(x, 0.5, z);
    // (Its front to the wall; a box at his feet, on the side away from the counter.)
    if (g?.kids) thing.position.set(0, 0, 0);
    else if (g) thing.position.add(new THREE.Vector3(-1.5, 0, 0.6)), (thing.rotation.y = 0.5);
    else thing.rotation.y = Math.PI;
  }
  into.add(one.ath.root);
  return { room, ...(g ? { scene: s.show.id } : {}), night: s.night, ath: one.ath, step: one.step, gone: () => (one.ath.root.removeFromParent(), thing?.removeFromParent(), one.gone()), at: { x, y, z, turn }, side: 0, ...(thing ? { thing } : {}), ...(c.instead ? { instead: c.instead } : {}) };
}

/** Nine of them on the hard dirt, all smaller than she is, the town's own background figures. */
function nine(night: boolean): THREE.Object3D {
  const small = FIGURES.filter((f) => f.age < 13), how = ["pocket", "walk", "fold"] as const;
  const at: [number, number, number][] = [[37, -84, 2.2], [41, -90, -0.6], [44, -83, 1.4], [39, -97, 0.4], [47, -95, -1.8], [52, -88, 3], [43, -103, 0.9], [55, -99, -1.2], [50, -106, 2.6]];
  return new CityFigures(at.map(([x, z, turn], i) => ({ look: small[i % small.length]!, x, y: 0.5, z, turn, pose: how[i % 3]! })), null, (o) => o, night).group;
}
/** A steel toolbox with a red lid, straight from the yard. */
function toolbox(): THREE.Object3D {
  const g = new THREE.Group();
  for (const [w, h, d, y, c] of [[1.5, 0.55, 0.72, 0.28, "#5d6673"], [1.56, 0.2, 0.78, 0.64, "#c8423a"], [0.7, 0.07, 0.1, 0.86, "#20242c"]] as const) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
    m.position.y = y;
    m.castShadow = true;
    g.add(m);
  }
  return g;
}
/** What a scene has at hand on the street. */
export interface Props {
  /** His last name. */
  name: string;
  cast: Cast | null;
  /** The panel on the wall, painted this far. */
  paints(p: Shown, k: number): void;
}
/** What is done in a scene besides talking. */
export function doing(s: TownScene & { /** On the phone at home. */ calls?: boolean }, p: Props): { does?(d: Doing): void; holds?(): boolean; ends?(): void; /** Done to his own body, after it has been moved. */ him?(ath: Athlete, dt: number): void } {
  const his = `THE ${p.name}`;
  if (s.show.id === "nba.town.board" || s.show.id === "nba.town.earned-back") {
    // The board: a cloth goes over the name that is on it, and the other one is chalked in its place.
    const [was, now, big] = s.show.id === "nba.town.board" ? [his, "THE SUNNY", false] : ["THE SUNNY", his, true];
    let [t, on] = [0, false];
    return {
      does(d) {
        on ||= !!d.line && d.since > 1;
        if (!on || t > 3.4) return;
        t += d.dt;
        if (t < 1.2) setLou(was, { wiped: Math.min(1, t / 0.9) });
        else setLou(now, { big, part: Math.min(1, (t - 1.2) / 2) });
      },
      holds: () => t < 3.2,
      ends: () => setLou(now, { big }),
    };
  }
  if (s.show.id === "nfl.board.resting") {
    // He writes it when it is said, not before; it stays (in-town.ts).
    let t = -1;
    return {
      does(d) {
        if (d.pick !== "down" || !/writes "resting"/.test(d.line?.t ?? "") || t >= 1.6) return;
        t = Math.max(0, t) + d.dt;
        setLou(his, { under: "resting", below: Math.min(1, Math.max(0, (t - 0.4) / 1.1)) });
      },
      holds: () => t >= 0 && t < 1.5,
    };
  }
  if (s.room === "THE WALL") {
    // (Vickery, small, is on it already or he isn't: the narrator says so.)
    const small = s.show.beats.some((b) => b.t.startsWith("Vickery's already up there")), of = (pick: string) => (s.show.id === "nfl.lastpanel.a" ? `${pick === "choose" ? "helmet" : pick}${small ? "+v" : ""}` : pick) as Shown;
    let k = 0;
    return {
      does(d) {
        if (!d.pick || k >= 1) return;
        k = Math.min(1, k + d.dt / 3.2);
        p.paints(of(d.pick), k);
      },
      holds: () => k > 0 && k < 1,
    };
  }
  if (s.show.id === "nba.eat.asked" || s.room === "YOUR PHONE" || s.calls) {
    const holds = s.text ? reads : calls;
    // His own phone, up to his ear, and away again when it is over.
    let k = 0, it: THREE.Mesh | null = null, over = false;
    return {
      him(ath, dt) {
        k = Math.min(1, Math.max(0, k + (over ? -dt : dt) * 2));
        it ??= phone(ath);
        // (In his hand from the pocket on, not out of the air at his ear.)
        it.visible = k > 0.25;
        holds(ath, it, k * k * (3 - 2 * k));
        if (over && k === 0) it.removeFromParent();
      },
      ends: () => void ((over = true), it?.removeFromParent()),
    };
  }
  if (s.show.id === "nba.junie.left" && p.cast) {
    // "Show me": over to her other hand with the shoulder down, a step left; and back, and once more.
    const [ath, at] = [p.cast.ath, p.cast.at];
    let t = -1, did = -1;
    return {
      does(d) {
        if (d.pick !== "show") return;
        if (t < 0) t = 0;
        t += d.dt;
        const n = Math.floor(t / 1.5), u = (t % 1.5) / 1.5;
        if (n > did && n < 3) ((did = n), ath.dribbleMove("cross", 0.42));
        const way = n % 2 ? -1 : 1, on = n < 3 ? Math.sin(Math.PI * Math.min(1, u * 1.15)) : 0;
        p.cast!.side = on * way * 4.2;
        // (Her left, as she stands.)
        at.x += Math.cos(at.turn) * p.cast!.side * d.dt;
        at.z -= Math.sin(at.turn) * p.cast!.side * d.dt;
      },
      holds: () => t >= 0 && t < 3,
      ends: () => void (p.cast!.side = 0),
    };
  }
  return {};
}
