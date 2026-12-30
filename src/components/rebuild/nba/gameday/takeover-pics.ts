/**
 * Rebuild NBA · Gameday — the defense and rebounding takeovers' own pictures: one each, half a second, told apart by shape without the name. Only the picture.
 * Defense is violet, rebounding orange. Normal blending (added light of a cold color turns pink on the wood). Made the first time there is something to show.
 *
 * wall: Lockdown, a wall between his man and the basket. hand: Rim Protector, a great hand on the ball. streak: Nightmare, a dark streak from him to the ball.
 * back: Second Chance, the ball trails a line back to him. burst: Board Boss, rings going out from the grab, lying flat high in the air.
 */
import * as THREE from "three";
import { CT } from "@/lib/rebuild/nba/play/court";
import type { Sight } from "@/lib/rebuild/nba/play/takeovers/base";

type Pic = Extract<Sight, { k: "pic" }>;
const VIOLET = "#6a4dff", DARK = "#2a0a55", ORANGE = "#ff7a1a", PALE = "#e9e4ff";

function art(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  draw(cv.getContext("2d")!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** Courses of blocks, bright at the joints. */
const bricks = () => art(256, 208, (c) => {
  for (let row = 0; row < 4; row++)
    for (let i = -1; i < 4; i++) {
      const x = i * 76 + (row % 2) * 38 + 4, y = row * 52 + 4;
      c.fillStyle = VIOLET;
      c.fillRect(x, y, 68, 44);
      c.strokeStyle = PALE;
      c.lineWidth = 5;
      c.strokeRect(x, y, 68, 44);
    }
});
/** An open hand, palm out. */
const palm = () => art(256, 256, (c) => {
  const shape = () => {
    c.beginPath();
    c.roundRect(76, 118, 112, 108, 36);
    for (const [x, y, h] of [[78, 52, 100], [106, 26, 126], [134, 30, 122], [162, 56, 96]] as const) c.roundRect(x, y, 26, h, 13);
    c.save();
    c.translate(84, 176);
    c.rotate(-0.85);
    c.roundRect(-15, -86, 30, 92, 15);
    c.restore();
  };
  c.shadowColor = VIOLET;
  c.shadowBlur = 34;
  c.fillStyle = PALE;
  shape();
  c.fill();
  c.fill();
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
function lay(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, wide: number, sag: number, cam: THREE.Camera) {
  const p = m.geometry.getAttribute("position") as THREE.BufferAttribute;
  way.copy(b).sub(a);
  eye.copy(cam.position).sub(a);
  side.crossVectors(way, eye).normalize();
  for (let i = 0; i <= 24; i++) {
    const u = i / 24, r = wide * (0.12 + 0.88 * u);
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
  private hand: THREE.Sprite | null = null;
  private lines = new Map<string, ReturnType<typeof ribbon>>();
  private rings: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private grab = new THREE.Vector3();
  private head = new THREE.Vector3();
  private tail = new THREE.Vector3();
  private was: Pic["pic"] | "" = "";
  constructor(scene: THREE.Scene, private wx: (x: number) => number, private wz: (y: number) => number) {
    scene.add(this.group);
  }
  private line(key: string, color: string) {
    let m = this.lines.get(key);
    if (!m) this.group.add((m = ribbon(color))), this.lines.set(key, m);
    m.visible = true;
    return m;
  }
  show(list: readonly Sight[], men: readonly { x: number; y: number }[], cam: THREE.Camera, ball: THREE.Vector3) {
    for (const c of this.group.children) c.visible = false;
    const s = list.find((q): q is Pic => q.k === "pic");
    if (!s) return void (this.was = "");
    const man = men[s.e];
    // (Full at once, and gone over its last third; the wall stays on, fainter, while the dribble is dead.)
    const a = Math.max(0, Math.min(1, (1 - s.at) * 3));
    if (s.pic === "wall") {
      if (!this.wall) {
        this.wall = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 5.4), new THREE.MeshBasicMaterial({ map: bricks(), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
        this.wall.renderOrder = 4;
        this.group.add(this.wall);
      }
      const d = Math.hypot(CT.rimX - s.x, CT.rimY - s.y) || 1, x = s.x + ((CT.rimX - s.x) / d) * 2.2, y = s.y + ((CT.rimY - s.y) / d) * 2.2;
      this.wall.visible = true;
      this.wall.material.opacity = Math.max(0.45, a * 0.92);
      this.wall.position.set(this.wx(x), 2.7 * Math.min(1, 0.35 + s.at * 4), this.wz(y));
      this.wall.scale.y = Math.min(1, 0.35 + s.at * 4);
      this.wall.lookAt(this.wx(s.x), this.wall.position.y, this.wz(s.y));
    } else if (s.pic === "hand") {
      if (!this.hand) {
        this.hand = new THREE.Sprite(new THREE.SpriteMaterial({ map: palm(), transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
        this.hand.renderOrder = 5;
        this.group.add(this.hand);
      }
      // (It slams in big and flashes once.)
      const size = 4.4 + 3 * Math.max(0, 1 - s.at * 4);
      this.hand.visible = true;
      this.hand.position.copy(ball);
      this.hand.scale.set(size, size, 1);
      this.hand.material.opacity = a * (s.at > 0.2 && s.at < 0.3 ? 0.35 : 1);
    } else if (s.pic === "streak" && man) {
      this.head.copy(ball);
      // (From well behind him, so it is long even when the ball is at his hand.)
      this.tail.set(this.wx(man.x), 4, this.wz(man.y)).sub(this.head).setY(0).setLength(6).add(at.set(this.wx(man.x), 6.5, this.wz(man.y)));
      // (Two claws of it, one over the other, each with a violet edge so the dark reads.)
      for (const [k, sag, w] of [["0", 3.2, 1.3], ["1", 0.6, 0.8]] as const) {
        const under = this.line("edge" + k, VIOLET), m = this.line("claw" + k, DARK);
        under.renderOrder = 3.5;
        under.material.opacity = m.material.opacity = a;
        lay(under, this.tail, this.head, w * 1.45, sag, cam);
        lay(m, this.tail, this.head, w, sag, cam);
      }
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
        const ring = art(256, 256, (c) => {
          c.strokeStyle = ORANGE;
          c.lineWidth = 40;
          c.beginPath();
          c.arc(128, 128, 104, 0, Math.PI * 2);
          c.stroke();
          c.strokeStyle = "#ffffff";
          c.lineWidth = 14;
          c.stroke();
        });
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
    this.was = s.pic;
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
