/**
 * Rebuild NBA · Gameday — the defense and rebounding takeovers' own pictures: one each, half a second, told apart by shape without the name. Only the picture.
 * Defense is violet, rebounding orange. Normal blending (added light of a cold color turns pink on the wood). Made the first time there is something to show.
 *
 * wall: Lockdown, a wall of blue light between his man and the basket. hand: Rim Protector, his arm alight, and a ring stands where he hits the ball.
 * streak: Nightmare, a dark streak from his hand to the ball, both ends bright.
 * back: Second Chance, the ball trails a line back to him. burst: Board Boss, rings going out from the grab, lying flat high in the air.
 */
import * as THREE from "three";
import { CT } from "@/lib/rebuild/nba/play/court";
import type { Sight } from "@/lib/rebuild/nba/play/takeovers/base";

type Pic = Extract<Sight, { k: "pic" }>;
/** A man as drawn: where his hands are. */
interface Armed {
  handAt(out: THREE.Vector3, right?: boolean): THREE.Vector3;
}
const VIOLET = "#7b4dff", DARK = "#33106e", ORANGE = "#ff7a1a";

function art(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  draw(cv.getContext("2d")!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** A pane of blue light, thin in the middle of it, with a few bright seams. See-through. */
const pane = () => art(256, 208, (c) => {
  const g = c.createLinearGradient(0, 0, 0, 208);
  g.addColorStop(0, "rgba(20,90,255,0.35)");
  g.addColorStop(0.55, "rgba(30,110,255,0.62)");
  g.addColorStop(1, "rgba(60,160,255,0.95)");
  c.fillStyle = g;
  c.fillRect(0, 0, 256, 208);
  c.shadowColor = "#4aa0ff";
  c.shadowBlur = 16;
  c.strokeStyle = "#ffffff";
  c.lineWidth = 9;
  c.beginPath();
  for (const [x, y, u, v] of [[0, 204, 256, 204], [0, 14, 256, 14], [62, 14, 74, 204], [176, 14, 162, 204], [74, 112, 162, 96]] as const) (c.moveTo(x, y), c.lineTo(u, v));
  c.stroke();
});
/** A soft spot of light: white at its heart, violet at its edge. */
const spot = () => art(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.3, "rgba(178,140,255,0.95)");
  g.addColorStop(1, "rgba(123,77,255,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});
/** A ring going out, its color with a white heart. */
const hoop = (color: string) => art(256, 256, (c) => {
  c.strokeStyle = color;
  c.lineWidth = 40;
  c.beginPath();
  c.arc(128, 128, 104, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = "#ffffff";
  c.lineWidth = 14;
  c.stroke();
});

/** A ribbon from one place to another, turned to the camera: `wide` at its head (the far end of `b`), a point at `a`. */
function ribbon(color: string): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const g = new THREE.BufferGeometry(), idx: number[] = [];
  for (let i = 1; i <= 24; i++) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(25 * 6), 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  m.frustumCulled = false;
  m.renderOrder = 4;
  return m;
}
const way = new THREE.Vector3(), eye = new THREE.Vector3(), side = new THREE.Vector3(), at = new THREE.Vector3();
function lay(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, wide: number, sag: number, cam: THREE.Camera, thin = 0.12) {
  const p = m.geometry.getAttribute("position") as THREE.BufferAttribute;
  way.copy(b).sub(a);
  eye.copy(cam.position).sub(a);
  side.crossVectors(way, eye).normalize();
  for (let i = 0; i <= 24; i++) {
    const u = i / 24, r = wide * (thin + (1 - thin) * u);
    at.copy(a).addScaledVector(way, u);
    at.y += Math.sin(u * Math.PI) * sag;
    p.setXYZ(i * 2, at.x + side.x * r, at.y + side.y * r, at.z + side.z * r);
    p.setXYZ(i * 2 + 1, at.x - side.x * r, at.y - side.y * r, at.z - side.z * r);
  }
  p.needsUpdate = true;
}

export class TakeoverPics {
  private group = new THREE.Group();
  private wall: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
  private lights: THREE.Sprite[] = [];
  private shock: THREE.Sprite | null = null;
  private lit = new THREE.Vector3();
  private tip = new THREE.Vector3();
  private lines = new Map<string, ReturnType<typeof ribbon>>();
  private rings: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private grab = new THREE.Vector3();
  private head = new THREE.Vector3();
  private tail = new THREE.Vector3();
  private was: Pic["pic"] | "hit" | "" = "";
  constructor(scene: THREE.Scene, private wx: (x: number) => number, private wz: (y: number) => number) {
    scene.add(this.group);
  }
  private line(key: string, color: string) {
    let m = this.lines.get(key);
    if (!m) this.group.add((m = ribbon(color))), this.lines.set(key, m);
    m.visible = true;
    return m;
  }
  private sprite(map: THREE.Texture) {
    const q = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
    q.renderOrder = 5;
    this.group.add(q);
    return q;
  }
  /** The `i`th spot of light, at `p`. */
  private glow(i: number, p: THREE.Vector3, size: number, a: number) {
    const q = (this.lights[i] ??= this.sprite(spot()));
    q.visible = true;
    q.position.copy(p);
    q.scale.set(size, size, 1);
    q.material.opacity = a;
  }
  /** His hand nearer to `to`, or a place over him if there is nobody drawn. */
  private handOf(rig: Armed | undefined, man: { x: number; y: number }, to: THREE.Vector3 | null): THREE.Vector3 {
    if (!rig) return this.tip.set(this.wx(man.x), 6, this.wz(man.y));
    const l = rig.handAt(this.tip, false), r = rig.handAt(this.lit, true);
    // (No ball to go by: the hand that is up.)
    if (to ? r.distanceTo(to) < l.distanceTo(to) : r.y > l.y) l.copy(r);
    return l;
  }
  show(list: readonly Sight[], men: readonly { x: number; y: number }[], cam: THREE.Camera, ball: THREE.Vector3, rigs: readonly Armed[]) {
    for (const c of this.group.children) c.visible = false;
    const s = list.find((q): q is Pic => q.k === "pic");
    if (!s) return void (this.was = "");
    const man = men[s.e];
    // (Full at once, and gone over its last third; the wall stays on, fainter, while the dribble is dead.)
    const a = Math.max(0, Math.min(1, (1 - s.at) * 3));
    if (s.pic === "wall") {
      if (!this.wall) {
        this.wall = new THREE.Mesh(new THREE.PlaneGeometry(8, 7), new THREE.MeshBasicMaterial({ map: pane(), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
        this.wall.renderOrder = 4;
        this.group.add(this.wall);
      }
      const d = Math.hypot(CT.rimX - s.x, CT.rimY - s.y) || 1, x = s.x + ((CT.rimX - s.x) / d) * 2.2, y = s.y + ((CT.rimY - s.y) / d) * 2.2;
      // (It flashes where he bumps into it, then stands there quietly while his dribble is dead.)
      const bump = Math.max(0, 1 - s.at * 2.5), up = Math.min(1, 0.4 + s.at * 5);
      this.wall.visible = true;
      this.wall.material.opacity = 0.7 + 0.3 * bump;
      this.wall.position.set(this.wx(x), 3.5 * up, this.wz(y));
      this.wall.scale.set(1 + 0.1 * bump, up, 1);
      this.wall.lookAt(this.wx(s.x), this.wall.position.y, this.wz(s.y));
      if (bump > 0) this.glow(0, at.set(this.wx(s.x + (x - s.x) * 0.85), 3.6, this.wz(s.y + (y - s.y) * 0.85)), 2.5 + 3.5 * bump, bump);
    } else if (s.pic === "hand" && man) {
      const hand = this.handOf(rigs[s.e], man, null);
      this.head.copy(hand);
      // (Down his arm: the hand brightest.)
      this.tail.set(this.wx(man.x), Math.max(3.5, this.head.y - 2.8), this.wz(man.y));
      this.glow(0, this.head, 3.4, a);
      for (let i = 1; i < 4; i++) this.glow(i, at.copy(this.head).lerp(this.tail, i / 4), 2.6 - i * 0.35, a * (1 - i * 0.15));
      if (s.hit) {
        if (this.was !== "hit") this.grab.copy(ball);
        this.shock ??= this.sprite(hoop(VIOLET));
        const size = 2 + 8 * (1 - (1 - s.at) ** 2.4);
        this.shock.visible = true;
        this.shock.position.copy(this.grab);
        this.shock.scale.set(size, size, 1);
        this.shock.material.opacity = a;
      }
    } else if (s.pic === "streak" && man) {
      this.head.copy(ball);
      this.tail.copy(this.handOf(rigs[s.e], man, this.head));
      for (const [key, color, w, order] of [["rim", VIOLET, 1.05, 3.5], ["dark", DARK, 0.68, 4]] as const) {
        const m = this.line(key, color);
        m.renderOrder = order;
        m.material.opacity = a;
        // (Bowed high when the ball is close, so it is a streak and not a dot.)
        lay(m, this.tail, this.head, w, Math.max(1, 5 - this.tail.distanceTo(this.head) * 0.6), cam, 0.85);
      }
      this.glow(0, this.tail, 2.6, a);
      this.glow(1, this.head, 2.6, a);
    } else if (s.pic === "back" && man) {
      this.tail.set(this.wx(man.x), 1, this.wz(man.y));
      this.head.copy(ball);
      // (Thick at him, a point at the ball: it is coming back.)
      const m = this.line("back", ORANGE), glint = this.line("glint", "#ffffff");
      m.material.opacity = a * 0.92;
      glint.material.opacity = a;
      lay(m, this.head, this.tail, 1.3, 4, cam);
      lay(glint, this.head, this.tail, 0.3, 4, cam);
    } else if (s.pic === "burst") {
      if (this.was !== "burst") this.grab.copy(ball);
      if (!this.rings.length) {
        const ring = hoop(ORANGE);
        for (let i = 0; i < 2; i++) {
          // (Lying flat where he catches it: the one that stands to the camera is another takeover's.)
          const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ring, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false }));
          q.renderOrder = 5;
          this.rings.push(q);
          this.group.add(q);
        }
      }
      this.rings.forEach((q, i) => {
        const u = Math.max(0, s.at - i * 0.18), size = 3 + 15 * (1 - (1 - u) ** 2.4);
        q.visible = u > 0 || i === 0;
        q.position.copy(this.grab);
        q.scale.set(size, 1, size);
        q.material.opacity = a;
      });
    }
    this.was = s.pic === "hand" && s.hit ? "hit" : s.pic;
  }
  /** Made ahead, and not seen yet (takeover-ready.ts). Gives back what is new. */
  prepare(list: readonly Sight[], cam: THREE.Camera): THREE.Object3D[] {
    const had = new Set(this.group.children);
    for (const s of list) this.show([s], [{ x: 25, y: 20 }], cam, new THREE.Vector3(0, 8, 10), []);
    this.show([], [], cam, this.head, []);
    return this.group.children.filter((c) => !had.has(c));
  }
  /** Nothing left on the screen. */
  get still(): boolean {
    return !this.group.children.some((c) => c.visible);
  }
  dispose() {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
      if (!m.material) return;
      if (!(o instanceof THREE.Sprite)) m.geometry.dispose();
      m.material.map?.dispose();
      m.material.dispose();
    });
  }
}
