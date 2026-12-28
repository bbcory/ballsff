/**
 * City · a scene of his career told in FRESH CUTS (cuts.ts): the camera stands where the mirror is and looks at who speaks, the men turn their
 * heads, talk with a hand, shrug and look away, he answers with a button, and then the camera goes round behind him to where the barber's
 * chair is his own again. No cut there.
 *
 * What is said comes from the career, word for word. Here is only who sits where, and what they do with it. Feet, seconds, radians.
 */
import * as THREE from "three";
import { type Athlete, BI } from "@/components/rebuild/athlete/athlete";
import type { Said, TaleShow } from "@/lib/career/tale/engine";
import { he, says, turnIn } from "./notice";

/** Who it is: in the middle chair, with the clippers, in the chair to his left hand (two) and to his right (three). */
export type Who = "you" | "barber" | "two" | "three";
export interface Actor { ath: Athlete; step(dt: number, speed: number): void }
type Act = "shrug" | "away" | "point" | "nod";
interface Beat { act?: Act; /** Where it is seen from, if not from who speaks. */ shot?: Shot; /** The clippers stop. */ stops?: true; write?: boolean; turn?: boolean }
type Shot = Who | "all" | "mirror";

const WHO: Record<string, Who> = { "The barber": "barber", "Man in chair two": "two", "Man in chair three": "three", you: "you" };
export const whoOf = (b: Pick<Said, "id">): Who | null => WHO[b.id] ?? null;

/** What they do with a line of this scene. A line that isn't in here is only said. */
const ACTS: { says: RegExp; do: Beat }[] = [
  { says: /^Fresh Cuts\./, do: { shot: "all" } },
  { says: /^Sit\. Don't talk/, do: { act: "nod" } },
  { says: /^(He's feeling it out|They're saving him)/, do: { act: "shrug" } },
  { says: /^(He stood around|They've seen him)/, do: { act: "away" } },
  { says: /^Anybody scores/, do: { act: "shrug" } },
  { says: /^(Ask him|That's my boy)/, do: { act: "point" } },
  { says: /^All right\. Write/, do: { act: "away" } },
  { says: /writes it on the mirror/, do: { shot: "mirror", write: true } },
  { says: /^The clippers stop/, do: { shot: "you", stops: true } },
  { says: /^Nobody argues/, do: { shot: "all" } },
  { says: /^Well\. He said it/, do: { act: "nod" } },
  { says: /^He turns your head/, do: { shot: "you", turn: true } },
];
export const actOf = (t: string): Beat => ACTS.find((a) => a.says.test(t))?.do ?? {};
/** Which way the camera looks for a line: at who speaks; a line nobody says is seen from where it can be seen. */
export const shotOf = (b: Pick<Said, "id" | "t">): Shot => actOf(b.t).shot ?? whoOf(b) ?? "all";

/** Where the camera stands and what it looks at, for heads this high: `deg` is upright, for a wide picture. */
type View = { from: [number, number, number]; to: [number, number, number]; deg: number };
export function viewOf(shot: Shot, heads: Record<Who, [number, number, number]>, wide: boolean): View {
  const [y, t, h, b] = [heads.you, heads.two, heads.three, heads.barber];
  const v: Record<Shot, View> = {
    all: { from: [0.6, y[1] + 1, -9.4], to: [0, y[1] + 0.05, y[2]], deg: 38 },
    you: { from: [0.9, y[1] + 0.2, -4.4], to: [y[0] - (wide ? 1.15 : 0.1), y[1] - 0.55, y[2]], deg: 29 },
    two: { from: [t[0] - 3.4, t[1] + 0.2, -2.9], to: [t[0] - 0.1, t[1] - 0.45, t[2]], deg: 29 },
    three: { from: [h[0] + 3.4, h[1] + 0.2, -2.9], to: [h[0] + 0.1, h[1] - 0.45, h[2]], deg: 29 },
    barber: { from: [3.4, b[1] - 0.5, -4], to: [b[0] + 0.7, b[1] - 1.1, b[2]], deg: 34 },
    // (From behind him, where the word is seen being written.)
    mirror: { from: [-2.4, 6.9, 10.2], to: [1.2, 5, 0], deg: 32 },
  };
  const at = v[shot];
  // (Held upright one sees less to the sides: further round the lens, and the faces above the words.)
  return wide ? at : { ...at, to: [at.to[0] - (shot === "all" ? 0.4 : 0), at.to[1] - (shot === "all" ? 0.5 : 0.6), at.to[2]], deg: shot === "all" ? 58 : at.deg * 1.35 };
}

const CSS = `#tale{position:absolute;inset:0;z-index:3;cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
  #tale .words{position:absolute;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(620px,calc(100vw - 32px));box-sizing:border-box;padding:10px 40px 12px 18px;border-radius:16px;background:#fff8ec;color:#20242c;font:600 17px/1.35 system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35)}
  #tale .words b{display:block;font-size:12px;letter-spacing:.05em;color:#b8452f;margin-bottom:2px}
  #tale .words.told{background:rgba(27,18,15,.86);color:#f3e6cc;font-style:italic}
  #tale .next{position:absolute;right:14px;bottom:12px;width:10px;height:10px;border-right:3px solid currentColor;border-bottom:3px solid currentColor;transform:rotate(-45deg);opacity:.55}
  #tale .answers{position:absolute;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;width:min(440px,calc(100vw - 32px))}
  #tale .answers button{min-height:48px;padding:8px 16px;border-radius:14px;border:3px solid #e8735a;background:#fff8ec;color:#20242c;font:700 16px/1.25 system-ui,sans-serif;text-align:left}
  #tale .answers button:active{background:#f7d9c9}
  @media (orientation:landscape){#tale .answers{left:auto;right:max(16px,env(safe-area-inset-right));bottom:auto;top:50%;transform:translateY(-50%);width:min(340px,42vw)}}
  #tale .later{position:absolute;left:max(8px,env(safe-area-inset-left));top:max(8px,env(safe-area-inset-top));min-width:64px;min-height:44px;padding:0 14px;border-radius:12px;border:0;background:#f3e6cc;color:#20242c;font:600 14px system-ui,sans-serif}`;

/** The word on the mirror, as far as it is written (0 to 1). In the room only: soap is on the glass. */
export function soap(): { mesh: THREE.Mesh; to(k: number): void; tip(k: number): THREE.Vector3; gone(): void } {
  const [w, h] = [768, 192];
  const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const x = c.getContext("2d")!;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.5), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  mesh.position.set(2.05, 4.55, 0.06);
  mesh.rotation.z = 0.05;
  // By hand: each letter as the strokes it is written in, a box of 1 by 1, y down.
  const L: Record<string, number[][][]> = {
    a: [[[0.85, 0.35], [0.5, 0.25], [0.15, 0.55], [0.4, 0.95], [0.8, 0.7], [0.85, 0.35], [0.9, 0.95]]],
    l: [[[0.5, -0.35], [0.42, 0.5], [0.6, 0.95]]],
    r: [[[0.2, 0.3], [0.25, 0.95], [0.3, 0.55], [0.6, 0.28], [0.85, 0.38]]],
    i: [[[0.5, 0.3], [0.52, 0.95]], [[0.5, -0.02], [0.53, 0.04]]],
    g: [[[0.8, 0.35], [0.45, 0.25], [0.15, 0.55], [0.4, 0.9], [0.8, 0.65], [0.8, 0.3], [0.78, 1.25], [0.45, 1.45], [0.15, 1.25]]],
    h: [[[0.2, -0.35], [0.22, 0.95], [0.28, 0.55], [0.6, 0.28], [0.8, 0.5], [0.82, 0.95]]],
    t: [[[0.5, -0.2], [0.48, 0.75], [0.75, 0.93]], [[0.15, 0.22], [0.85, 0.18]]],
  };
  const lines: [number, number][][] = [];
  let at = 30;
  for (const ch of "all right") {
    const wide = ch === " " ? 44 : "li".includes(ch) ? 58 : 88;
    for (const s of L[ch] ?? []) lines.push(s.map(([a, b]) => [at + a! * wide, 66 + b! * 78]));
    at += wide + 6;
  }
  const long = (s: [number, number][]) => s.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - s[i]![0], p[1] - s[i]![1]), 0);
  const all = lines.reduce((n, s) => n + long(s), 0);
  /** Along what is written, up to `k`: every short piece of it. */
  const along = (k: number, each: (a: [number, number], b: [number, number]) => void) => {
    let left = all * k;
    for (const s of lines) for (let i = 1; i < s.length; i++) {
      const [a, b] = [s[i - 1]!, s[i]!], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (left <= 0) return;
      const u = Math.min(1, left / d);
      each(a, [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
      left -= d;
    }
  };
  return {
    mesh,
    to(k) {
      x.clearRect(0, 0, w, h);
      x.lineCap = x.lineJoin = "round";
      // (Soap: thick, not quite covering, a little ragged.)
      for (const [wide, how] of [[30, 0], [23, 0.55], [15, 0.95]] as const) {
        // (A thin dark edge under it: the window in the glass is as light as soap.)
        x.strokeStyle = how ? `rgba(255,253,246,${how})` : "rgba(70,40,30,.28)";
        x.lineWidth = wide;
        x.beginPath();
        along(k, (a, b) => (x.moveTo(a[0], a[1]), x.lineTo(b[0], b[1])));
        x.stroke();
      }
      map.needsUpdate = true;
    },
    tip(k) {
      let p: [number, number] = lines[0]![0]!;
      along(k, (_, b) => (p = b));
      return mesh.localToWorld(new THREE.Vector3((p[0] / w - 0.5) * 2, (0.5 - p[1] / h) * 0.5, 0));
    },
    gone: () => (map.dispose(), mesh.geometry.dispose(), (mesh.material as THREE.Material).dispose()),
  };
}

const smooth = (u: number) => { const t = Math.min(1, Math.max(0, u)); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const UP = new THREE.Vector3(0, 1, 0);

export interface Stage {
  /** Where its words and buttons go. */
  over: HTMLElement;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** Everything between the mirror's camera and them: the wall, the glass, the room in it. */
  front: readonly THREE.Object3D[];
  people: Record<Who, Actor>;
  /** Where he works: put the barber there (x, z, turned). */
  barber(x: number, z: number, turn: number): void;
  clippers: THREE.Object3D;
  /** How much of the cape is up on him: 1 on, 0 off, and falling between. */
  cape(up: number): void;
  sound(k: "clippers" | "snips" | "cape"): void;
  /** Puts the camera where the room has it. */
  home(): void;
  /** The barber back to where he waits. */
  waits(): void;
}

/** One scene, from "Fresh Cuts." until the chair is his. `step` once a picture while `on`. */
export class CutsTale {
  on = true;
  private readonly el: HTMLDivElement;
  private readonly lamp = new THREE.DirectionalLight("#ffe9cf", 2.1);
  private readonly walls = new THREE.Group();
  private lines: Said[];
  private at = -1;
  private t = 0;
  private since = 0;
  private pick: string | null = null;
  private asking = false;
  private shot: Shot = "all";
  private shotAt = 0;
  private beat: Beat = {};
  private speaker: Who | null = null;
  private clip = 0;
  private quiet = false;
  private buzz = -9;
  private ends = -1;
  private readonly from = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private deg = 30;
  private readonly how = Object.fromEntries((["you", "barber", "two", "three"] as const).map((w) => [w, { shrug: 0, away: 0, point: 0, nod: 0, turn: 0 }])) as Record<Who, Record<Act | "turn", number>>;
  private readonly arms: Record<Who, THREE.Quaternion[]>;
  private readonly word = soap();
  private wrote = 0;
  private arm = 0;
  private readonly spot = { x: -1.55, z: 2.55, turn: Math.PI * 0.6 };
  private static readonly ARMS = [BI.clavp, BI.armp, BI.forep, BI.twistp, BI.handp, BI.clavn, BI.armn, BI.foren, BI.twistn, BI.handn] as number[];

  constructor(private readonly s: Stage, private readonly show: TaleShow, private readonly done: (pick: string) => void) {
    this.lines = show.tale.brief && show.choices?.length ? show.beats.slice(-1) : show.beats;
    this.arms = Object.fromEntries(Object.entries(s.people).map(([w, a]) => [w, CutsTale.ARMS.map((b) => a.ath.bones[b]!.quaternion.clone())])) as Record<Who, THREE.Quaternion[]>;
    this.lamp.position.set(-3, 9, -9);
    this.lamp.target.position.set(0, 4, 3);
    for (const x of [-13, 13]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.3, 12, 12), new THREE.MeshStandardMaterial({ color: "#c9785c", roughness: 0.85 }));
      w.position.set(x, 6, 6);
      w.receiveShadow = true;
      this.walls.add(w);
    }
    // (The floor goes on under the camera: upright one sees that far down.)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 10), new THREE.MeshStandardMaterial({ color: "#8d7b70", roughness: 0.7 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.01, -5);
    this.walls.add(floor);
    s.scene.add(this.lamp, this.lamp.target, this.walls, this.word.mesh);
    this.word.to(0);
    const css = document.createElement("style");
    css.textContent = CSS;
    this.el = document.createElement("div");
    this.el.id = "tale";
    this.el.addEventListener("click", (e) => !(e.target as HTMLElement).closest("button") && this.tap());
    s.over.append(css, this.el);
    s.barber(this.spot.x, this.spot.z, this.spot.turn);
    s.cape(1);
    this.next();
  }

  /** On with it. (Not in the first moment of a line: a tap that was meant for the one before is not lost on this one.) */
  private tap() {
    if (this.asking || this.ends >= 0 || this.since < 0.35) return;
    // (He sees the word written before it goes on.)
    if (this.beat.write && this.wrote < 1) return;
    this.next();
  }
  private next() {
    this.at++;
    this.since = 0;
    const b = this.lines[this.at];
    if (!b) return void (this.show.choices?.length && !this.pick ? this.ask() : this.end());
    this.beat = actOf(b.t);
    this.speaker = whoOf(b);
    this.cut(shotOf(b));
    this.words(b);
  }
  private cut(to: Shot) {
    if (to === this.shot && this.at > 0) return;
    [this.shot, this.shotAt] = [to, this.t];
    // (At the mirror, his back to us and his arm up.)
    if (to === "mirror") Object.assign(this.spot, { x: 1.7, z: 1.4, turn: Math.PI });
  }
  private words(b: Said) {
    const p = document.createElement("div");
    p.className = b.id === "narrator" ? "words told" : "words";
    p.setAttribute("role", "status");
    if (b.id !== "narrator") p.append(Object.assign(document.createElement("b"), { textContent: b.name.toUpperCase() }));
    p.append(b.t, Object.assign(document.createElement("i"), { className: "next" }));
    this.el.replaceChildren(p, this.later());
  }
  private later() {
    if (this.pick || !this.show.choices?.length) return "";
    const b = Object.assign(document.createElement("button"), { className: "later", type: "button", textContent: "Later" });
    b.onclick = () => this.end();
    return b;
  }
  private ask() {
    this.asking = true;
    this.beat = {};
    this.speaker = null;
    this.cut("you");
    const row = document.createElement("div");
    row.className = "answers";
    row.setAttribute("role", "group");
    for (const c of this.show.choices!) {
      const b = Object.assign(document.createElement("button"), { type: "button", textContent: c.t });
      b.dataset["pick"] = c.id;
      b.onclick = () => {
        if (this.pick) return;
        [this.pick, this.asking, this.lines, this.at] = [c.id, false, c.then ?? [], -1];
        // (Kept the moment he says it: closed now, it is still said.)
        this.done(c.id);
        this.next();
      };
      row.append(b);
    }
    this.el.replaceChildren(row, this.later());
  }
  /** Round to behind his chair, or only over to it from the mirror. */
  private end() {
    this.asking = false;
    this.speaker = null;
    this.beat = {};
    this.el.remove();
    this.ends = this.t;
  }
  private over() {
    this.on = false;
    for (const w of Object.keys(this.s.people)) says(`cuts-${w}`, false);
    he.on = false;
    this.s.front.forEach((o) => (o.visible = true));
    this.s.scene.remove(this.lamp, this.lamp.target, this.walls);
    this.s.clippers.visible = false;
    this.s.clippers.scale.setScalar(1);
    this.s.cape(0);
    // (From the mirror he went out of the picture on one side, behind the chairs, and comes back on the other.)
    if (this.shot === "mirror") this.s.barber(-3.7, 2.4, Math.PI * 0.75);
    this.s.waits();
    this.s.home();
  }

  private head(w: Who, out = new THREE.Vector3()) {
    return this.s.people[w].ath.bones[BI.head]!.getWorldPosition(out);
  }
  step(dt: number) {
    if (!this.on) return;
    this.t += dt;
    this.since += dt;
    this.bodies(dt);
    this.film();
  }

  private bodies(dt: number) {
    const { people } = this.s;
    const ease = (now: number, to: number, w: number) => now + (to - now) * (1 - Math.exp(-w * dt));
    // Who each of them looks at: whoever speaks; who speaks, at him, or past him at the other one. While he is asked, all at him.
    const on = this.speaker;
    const target = (w: Who): Who => (w === on ? (w === "you" ? "barber" : "you") : on ?? (this.asking || w !== "you" ? "you" : "barber"));
    // (They run through the whole argument, and stop when it says so, or when he is the one who talks.)
    if (this.beat.stops) this.quiet = true;
    const clips = !this.quiet && on !== "barber" && !this.beat.write && !this.beat.turn && this.shot !== "mirror" && this.ends < 0;
    this.clip = ease(this.clip, clips ? 1 : 0, 5);
    if (clips && this.t - this.buzz > 1.4) (this.s.sound("clippers"), (this.buzz = this.t));
    for (const w of ["you", "barber", "two", "three"] as const) {
      const a = people[w], k = this.how[w];
      // (A line's movement comes a moment after its first word, and goes.)
      const mine = on === w ? this.beat.act : undefined, s = this.since;
      k.shrug = ease(k.shrug, mine === "shrug" && s > 0.35 && s < 1.25 ? 1 : 0, 9);
      k.point = ease(k.point, mine === "point" && s > 0.2 && s < 2 ? 1 : 0, 6);
      k.nod = ease(k.nod, mine === "nod" && s > 0.2 && s < 1.2 ? 1 : 0, 9);
      // (Said it and looks away, until somebody else has the word.)
      k.away = ease(k.away, mine === "away" && s > 1.1 ? 1 : 0, 3.2);
      const t = this.head(target(w), V);
      // (His head turned back to the mirror by the finger, and at the end by himself: he looks straight ahead.)
      const ahead = w === "you" && (this.ends >= 0 || (!!this.beat.turn && s > 0.7));
      // (notice.ts looks at the head of a standing man over a point on the floor.)
      Object.assign(he, { x: t.x, y: t.y - 5.9, z: t.z, vx: 0, vz: 0, on: !ahead });
      says(`cuts-${w}`, on === w);
      CutsTale.ARMS.forEach((i, n) => a.ath.bones[i]!.quaternion.copy(this.arms[w][n]!));
      a.step(dt, 0);
      // (Sitting, a hand that talks stays lower than on the street: over his knee, not before his face.)
      if (w === "two" || w === "three") for (const n of [6, 7]) a.ath.bones[CutsTale.ARMS[n]!]!.quaternion.slerp(this.arms[w][n]!, w === "three" ? 0.6 : 0.4);
      const root = a.ath.root, side = AX.set(1, 0, 0).applyQuaternion(root.quaternion);
      if (k.shrug > 0.01) {
        const fwd = FW.set(0, 0, 1).applyQuaternion(root.quaternion);
        for (const [c, f, dir] of [[BI.clavp, BI.forep, 1], [BI.clavn, BI.foren, -1]] as const) {
          turnIn(a.ath.bones[c]!, fwd, dir * 0.42 * k.shrug);
          a.ath.bones[c]!.updateWorldMatrix(false, true);
          turnIn(a.ath.bones[f]!, side, -0.45 * k.shrug);
        }
        this.tilt(a.ath, fwd, 0.13 * k.shrug);
      }
      if (k.nod > 0.01) this.tilt(a.ath, side, 0.16 * k.nod * Math.max(0, Math.sin(s * 9)));
      if (k.away > 0.01) this.tilt(a.ath, UP, (w === "three" ? 1 : -1) * 1.15 * k.away);
      if (k.point > 0.01) {
        root.updateMatrixWorld(true);
        const at = this.head("you", P).add(V.set(0, 0.1, 0));
        a.ath.stretch(w === "two" ? 0 : 1, at, k.point * 0.9);
      }
    }
    // His head, turned by one finger; the hand that does it.
    const you = this.how.you;
    you.turn = ease(you.turn, this.beat.turn && this.since > 0.7 ? 1 : 0, 2.6);
    if (you.turn > 0.01) this.tilt(people.you.ath, UP, 0.12 * you.turn);
    const barber = people.barber.ath;
    barber.root.updateMatrixWorld(true);
    const tool = this.s.clippers;
    tool.visible = !this.beat.write && !this.beat.turn && this.shot !== "mirror";
    const temple = this.head("you", P);
    if (this.beat.turn) {
      const reach = smooth(this.since / 0.6) * (1 - smooth((this.since - 2.4) / 0.8));
      barber.stretch(0, temple.add(V.set(-0.42 + 0.12 * you.turn, 0.22, -0.3 - 0.1 * you.turn)), reach);
    } else if (this.beat.write || this.shot === "mirror") {
      const k = smooth((this.since - 0.5) / 2.6);
      if (k > this.wrote) ((this.wrote = k), this.word.to(k));
      if (this.ends >= 0) return;
      const wrote = this.wrote >= 1;
      const up = this.beat.write && !wrote ? smooth(this.since / 0.5) : 0;
      this.arm = ease(this.arm, up, wrote ? 5 : 30);
      const at = this.word.tip(this.wrote);
      // (He goes along with what he writes, and steps out of its way when it is done.)
      this.spot.x = ease(this.spot.x, wrote ? 3 : at.x + 0.6, wrote ? 2.4 : 5);
      if (wrote) this.spot.z = ease(this.spot.z, 2.8, 2.4);
      this.s.barber(this.spot.x, this.spot.z, this.spot.turn);
      barber.root.updateMatrixWorld(true);
      barber.stretch(0, at.add(V.set(0, 0, 0.1)), this.arm);
    } else {
      // Clippers on: at the side of his head, up and down. Off: held by, ready.
      const k = this.clip;
      temple.add(V.set(-0.62 - 0.4 * (1 - k), 0.62 + Math.sin(this.t * 2.1) * 0.2 * k - 1.15 * (1 - k), -0.1 - 0.25 * (1 - k) + Math.cos(this.t * 1.4) * 0.12 * k));
      barber.stretch(0, temple, 0.92);
    }
    barber.root.updateMatrixWorld(true);
    barber.palm(0, tool.position);
    tool.position.y += 0.22;
    tool.scale.set(1.3, 1.5, 1.3);
    tool.rotation.set(0, this.spot.turn, -0.5 * this.clip);
  }
  private tilt(ath: Athlete, axis: THREE.Vector3, by: number) {
    for (const [b, k] of [[BI.neck, 0.4], [BI.head, 0.6]] as const) {
      turnIn(ath.bones[b]!, axis, by * k);
      ath.bones[b]!.updateWorldMatrix(false, true);
    }
  }

  /** The heads as they are at the start of a shot: a camera that followed them would never stand still. */
  private stood: { shot: Shot; v: View; wide: boolean } | null = null;
  private film() {
    const { camera, front } = this.s;
    const wide = camera.aspect > 1;
    if (this.ends >= 0) return this.round();
    const behind = this.shot === "mirror";
    front.forEach((o) => (o.visible = behind));
    this.lamp.visible = !behind;
    if (this.stood?.shot !== this.shot || this.stood.wide !== wide) {
      const h = Object.fromEntries((["you", "barber", "two", "three"] as const).map((w) => [w, this.head(w).add(V.set(0, 0.35, 0)).toArray()])) as Record<Who, [number, number, number]>;
      this.stood = { shot: this.shot, v: viewOf(this.shot, h, wide), wide };
    }
    const { from, to, deg } = this.stood.v;
    // A slow step nearer, and no more: a foot in ten seconds.
    const near = 0.07 * (1 - Math.exp(-(this.t - this.shotAt) / 7));
    this.from.set(...from).lerp(V.set(...to), near);
    this.look.set(...to);
    this.deg = deg;
    this.aim(camera);
  }
  private aim(camera: THREE.PerspectiveCamera) {
    camera.position.copy(this.from);
    camera.lookAt(this.look);
    if (camera.fov !== this.deg) ((camera.fov = this.deg), camera.updateProjectionMatrix());
  }
  /** From in front of him round to behind his chair, over the man on the right: two and a half seconds. */
  private round() {
    const { camera, front } = this.s;
    const gone = this.t - this.ends;
    this.s.cape(1 - smooth(gone / 0.55));
    if (this.shot === "mirror") {
      const [u, v] = [smooth(gone / 0.8), smooth((gone - 0.5) / 0.9)];
      this.s.barber(mix(this.spot.x, 6, v), mix(this.spot.z, 4.6, u), Math.PI * (1 - 0.9 * u));
    }
    const k = smooth((this.t - this.ends) / (this.shot === "mirror" ? 1.6 : 2.8));
    const [a, la, da] = [this.from.clone(), this.look.clone(), this.deg];
    this.s.home();
    if (k >= 1) return this.over();
    const [b, db] = [camera.position.clone(), camera.fov];
    const lb = camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(b.z - 2.3).add(b);
    const mid = 2.3;
    const [ta, tb] = [Math.atan2(a.x, a.z - mid), Math.atan2(b.x, b.z - mid)];
    // (Round by his left, where the door is: a full half turn, never across him.)
    const turn = mix(ta < 0 && this.shot !== "mirror" ? ta + Math.PI * 2 : ta, tb, k), far = mix(Math.hypot(a.x, a.z - mid), Math.hypot(b.x, b.z - mid), k);
    camera.position.set(Math.sin(turn) * far, mix(a.y, b.y, k) + (this.shot === "mirror" ? 0 : Math.sin(Math.PI * k) * 2.6), mid + Math.cos(turn) * far);
    camera.lookAt(la.lerp(lb, k));
    camera.fov = mix(da, db, k);
    camera.updateProjectionMatrix();
    const past = camera.position.z > 0.5;
    front.forEach((o) => (o.visible = past));
    if (this.lamp.visible) this.lamp.intensity = 2.1 * (1 - k);
  }
}
const V = new THREE.Vector3(), P = new THREE.Vector3(), AX = new THREE.Vector3(), FW = new THREE.Vector3();
