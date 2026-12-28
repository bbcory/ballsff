/**
 * People who talk to each other (a career's scenes): how they stand or sit, and the small things they do while something is said. For anybody built as an
 * Athlete, players and everybody else. A scene says one word and calls `frame` instead of the body's own move and finish:
 *
 *   await want("nba-talk");
 *   const t = new Talker(ath, 0.3);
 *   t.does("folded"); t.does("nod"); t.speaks(true);
 *   t.frame(dt);
 *
 * (Nothing that presses him into another way of standing may come after it, like `standTall`: that is what froze him.)
 */
import * as THREE from "three";
import { type AnyMove, type Athlete, BI, Drive } from "./athlete";
import { has, ready } from "./packs";

/** Stays until the next one. */
export const HOLDS = ["easy", "folded", "hips", "phone", "sit", "towel"] as const;
/** Done once, over whichever of those he is in. */
export const ONCE = ["nod", "no", "shrug", "away", "chin", "open"] as const;
export type Hold = (typeof HOLDS)[number];
export type Once = (typeof ONCE)[number];
export type Does = Hold | Once;
export const isDoes = (w: string): w is Does => (HOLDS as readonly string[]).includes(w) || (ONCE as readonly string[]).includes(w);

/** His head for a moment: down (+), to his left (+), tipped to his left shoulder (+), in radians, `u` of the way through. */
type Head = readonly [down: number, left: number, tip: number];
const bump = (u: number, a: number, b: number) => {
  const e = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
  return e(u / a) * e((1 - u) / b);
};
const HEAD: Partial<Record<Once, { T: number; at: (u: number, side: number) => Head }>> = {
  nod: { T: 1.05, at: (u) => [0.24 * Math.sin(u * Math.PI * 4) ** 2 * (u < 0.5 ? 1 : 0.6), 0, 0] },
  no: { T: 1.25, at: (u) => [0.05 * bump(u, 0.2, 0.3), 0.36 * Math.sin(u * Math.PI * 4) * bump(u, 0.15, 0.4), 0] },
  away: { T: 2.6, at: (u, s) => [0.1 * bump(u, 0.17, 0.2), 0.85 * s * bump(u, 0.17, 0.2), 0] },
  chin: { T: 1.15, at: (u, s) => [-0.3 * bump(u, 0.22, 0.5), 0.42 * s * bump(u, 0.18, 0.4), 0.06 * s * bump(u, 0.2, 0.4)] },
  shrug: { T: 1.2, at: (u, s) => [0, 0, 0.16 * s * bump(u, 0.3, 0.4)] },
};
const MOVE: Partial<Record<Once, string>> = { shrug: "tl_shrug", open: "tl_open" };
const SEATED = (h: Hold) => h === "sit" || h === "towel";
/** Down on the bench or up off it, seconds. */
const DOWN = 0.85;

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

export class Talker {
  /** How he stands or sits now. */
  hold: Hold = "easy";
  private readonly d = new Drive();
  private clock = 0;
  private first = true;
  private talking = 0;
  private pace = 0;
  private loud = false;
  private once: { id: Once; t: number; side: number } | null = null;
  /** Going down or getting up: seconds left, and what he does then. */
  private moving = 0;
  private then: Hold | null = null;
  /** When he next moves a hand by himself while he speaks. */
  private hand: number;
  /** Since when he has been standing or sitting this way. */
  private since = -1;
  /** The towel is on its way from his head to the bench, or lies there. */
  private off = false;
  /** A move of its own drawing is on: what comes after it follows at once. */
  private acting = false;
  private phone: THREE.Mesh | null = null;
  private towel: THREE.Mesh | null = null;
  private laid: THREE.Mesh | null = null;

  /** `seed` 0…1: two people never do it in time with each other. */
  constructor(readonly ath: Athlete, private readonly seed = 0) {
    this.hand = 0.8 + seed;
    this.stand();
  }

  /** `side`: which way he looks away or points with his chin, 1 his left, -1 his right. */
  does(w: Does, side: 1 | -1 = this.open ?? (this.seed < 0.5 ? 1 : -1)) {
    if ((HOLDS as readonly string[]).includes(w)) return this.holds(w as Hold);
    const id = w as Once, move = MOVE[id];
    this.once = { id, t: 0, side };
    // (Sitting, or with something in his hands, his arms stay where they are: his head says it.)
    if (move && !SEATED(this.hold) && this.hold !== "phone" && this.moving <= 0 && has(move, "nba")) this.ath.play(move as AnyMove, undefined, { in: 0.2, out: 0.3 });
  }
  /** The side on which whoever watches stands, where one is known: looking away he turns there, so his face stays in the picture. */
  open: 1 | -1 | undefined;
  /** He is saying something just now. */
  get speaking() {
    return this.loud;
  }
  /** He is the one speaking: his head goes with the words, and now and then a hand. */
  speaks(on: boolean) {
    if (on && !this.loud) this.hand = this.clock + 0.5 + this.seed;
    this.loud = on;
  }

  /** A move of his own drawing, done once, and how he stands or sits after it (career's seat before a game: the towel off, a shoe laced). False if it isn't there. */
  acts(move: string, T: number, then: Hold): boolean {
    if (this.moving > 0 || !has(move, "nba")) return false;
    this.ath.play(move as AnyMove, T, { in: 0.16, out: 0.24 });
    this.moving = T - 0.24;
    this.then = then;
    this.off ||= move === "tl_off";
    this.acting = true;
    return true;
  }

  private holds(h: Hold) {
    if (this.then ? h === this.then : h === this.hold) return;
    // Between standing and sitting he really goes down, or gets up: never one melting into the other. On the very first picture he is already there.
    const now = this.hold;
    if (this.moving > 0) { this.then = h; return; }
    if (!this.first && SEATED(h) !== SEATED(now) && has("tl_down", "nba")) {
      const down = SEATED(h);
      this.ath.play("tl_down" as AnyMove, DOWN, { from: down ? 0 : 1, to: down ? 1 : 0, in: 0.12, out: 0.22 });
      this.moving = DOWN - 0.22;
      this.then = h;
      return;
    }
    this.hold = h;
    this.stand();
  }
  private stand() {
    this.since = this.first ? -1 : this.clock;
    this.ath.base(ready(`tl_${this.hold}`, "nba") as AnyMove, false, this.seed);
  }

  /** One picture of him. `speed`: he walks (feet a second; whoever calls moves him). */
  frame(dt: number, speed = 0) {
    const { ath } = this;
    this.clock += dt;
    if (this.moving > 0 && (this.moving -= dt) <= 0 && this.then) {
      const h = this.then;
      this.then = null;
      // (He may have been told something else on the way: first he arrives, then he does that.)
      const down = !this.acting && ath.playing !== null && SEATED(h) === SEATED(this.hold);
      this.acting = false;
      this.hold = down ? (SEATED(h) ? "easy" : "sit") : h;
      this.stand();
      if (down) this.holds(h);
    }
    if (this.loud && this.clock >= this.hand) {
      this.hand = this.clock + 2.4 + 1.7 * Math.abs(Math.sin(this.clock * 7.3 + this.seed * 9));
      if (this.hold === "easy" && !this.once && !ath.playing && this.moving <= 0) this.does("open");
    }
    this.pace += (speed - this.pace) * Math.min(1, dt * 7);
    ath.move({ dt, vf: this.pace < 0.05 ? 0 : this.pace / ath.H, vl: 0, af: 0, al: 0, low: false, ball: false, snap: this.first, clock: this.clock + this.seed * 7, seed: this.seed });
    this.d.look = 0;
    ath.finish(this.d, dt, this.first);
    this.head(dt);
    this.things();
    this.first = false;
  }

  /** Over what he is doing: his head, shared out between neck and head. */
  private head(dt: number) {
    const t = this.clock + this.seed * 11, o = this.once;
    this.talking += ((this.loud ? 1 : 0) - this.talking) * (1 - Math.exp(-6 * dt));
    let [x, y, z]: number[] = [0, 0, 0];
    const k = this.talking;
    x = k * (0.045 * Math.sin(t * 6.1) * Math.sin(t * 1.7) + 0.02 * Math.sin(t * 9.7));
    y = k * 0.07 * Math.sin(t * 2.3) * Math.sin(t * 0.9 + 1);
    z = k * 0.03 * Math.sin(t * 1.9 + 2);
    if (o) {
      const h = HEAD[o.id];
      o.t += dt;
      const T = h?.T ?? 1;
      if (h) {
        const [a, b, c] = h.at(Math.min(1, o.t / T), o.side);
        x += a;
        y += b;
        z -= c;
      }
      if (o.t >= T) this.once = null;
    }
    _q.setFromEuler(_e.set(x * 0.4, y * 0.45, z * 0.4, "YXZ"));
    this.ath.bones[BI.neck]!.quaternion.premultiply(_q);
    _q.setFromEuler(_e.set(x * 0.6, y * 0.55, z * 0.6, "YXZ"));
    this.ath.bones[BI.head]!.quaternion.premultiply(_q);
    this.ath.root.updateMatrixWorld(true);
  }

  /** The phone in his hand and the towel over his head, there as long as he needs them. */
  private things() {
    const { ath } = this, H = ath.H;
    if (this.hold === "phone") {
      this.phone ??= thing(ath.root, new THREE.BoxGeometry(0.056 * H, 0.112 * H, 0.009 * H), 0x15181e);
      // Out of his fingers, its face to his eyes.
      ath.root.worldToLocal(ath.bones[BI.fingn]!.getWorldPosition(_a));
      ath.root.worldToLocal(ath.bones[BI.head]!.getWorldPosition(_b));
      _b.sub(_a).normalize();
      this.phone.position.copy(_a).addScaledVector(_b, 0.03 * H);
      this.phone.position.y += 0.055 * H;
      this.phone.quaternion.setFromUnitVectors(_a.set(0, 0, 1), _b);
    }
    if (this.phone) this.phone.visible = this.hold === "phone" && this.clock - this.since > 0.22;
    if (this.hold === "towel") this.towel ??= thing(ath.headAnchor, cloth(H), 0xf1ede2);
    if (this.towel) this.towel.visible = (this.hold === "towel" || this.off) && !this.laid;
    // (Pulled off: from his head into his hand, and out of it on the bench beside him, where it stays.)
    if (this.towel && this.off && (ath.playing as string | null) === "tl_off") {
      const u = ath.through, t = this.towel;
      if (u > 0.27 && u < 0.74) {
        if (t.parent !== ath.root) ath.root.add(t);
        ath.root.worldToLocal(ath.bones[BI.fingn]!.getWorldPosition(t.position));
        const k = Math.min(1, (u - 0.27) / 0.2);
        t.position.y -= (0.13 - 0.06 * k) * H;
        t.rotation.set(0.3 * k, 0.6 * k, 0.5 * k);
        t.scale.set(1 - 0.45 * k, 1 - 0.35 * k, 1 - 0.5 * k);
      } else if (u >= 0.74 && !this.laid) {
        // (Let go: folded once, on the seat beside him.)
        t.visible = false;
        // (It stays there when he goes: it lies in the place he is in, not on him.)
        this.laid = thing(ath.root.parent ?? ath.root, new THREE.BoxGeometry(0.15 * H, 0.022 * H, 0.1 * H), 0xf1ede2);
        this.laid.position.copy(ath.root.localToWorld(_a.set(-0.3 * H, 0.222 * H, -0.2 * H)));
        this.laid.rotation.y = ath.root.rotation.y + 0.35;
      }
    }
  }

  dispose() {
    for (const m of [this.phone, this.towel, this.laid]) {
      m?.removeFromParent();
      m?.geometry.dispose();
      (m?.material as THREE.Material | undefined)?.dispose();
    }
    this.phone = this.towel = this.laid = null;
  }
}

function thing(on: THREE.Object3D, g: THREE.BufferGeometry, color: number) {
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.85, side: THREE.DoubleSide }));
  m.castShadow = m.frustumCulled = false;
  on.add(m);
  return m;
}

/** A towel over a head: round the back and both sides, open at his face, hanging to his shoulders in soft folds. */
function cloth(H: number) {
  const A = 28, R = 12, at: number[] = [], ix: number[] = [];
  for (let r = 0; r <= R; r++) for (let a = 0; a <= A; a++) {
    const u = a / A, v = r / R, turn = (u - 0.5) * Math.PI * 1.5, dome = Math.min(1, v / 0.45), hang = Math.max(0, (v - 0.45) / 0.55);
    const wide = Math.sin(dome * Math.PI * 0.5) * (1 + 0.1 * hang + 0.035 * hang * Math.sin(u * 40));
    at.push(-Math.sin(turn) * 0.118 * wide * H, (0.232 - 0.125 * (1 - Math.cos(dome * Math.PI * 0.5)) - 0.165 * hang) * H, (-Math.cos(turn) * 0.122 * wide + 0.012) * H);
    if (r < R && a < A) { const i = r * (A + 1) + a; ix.push(i, i + 1, i + A + 1, i + 1, i + A + 2, i + A + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
