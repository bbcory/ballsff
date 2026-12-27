/**
 * Rebuild NBA · Gameday — the little bursts that sell a moment: a ring off the rim on a make, a star where a shot
 * was blocked, dust off the floor when somebody lands. A fixed pool, drawn once each, nothing allocated while playing.
 * Fixed paint (it is light, not app theme).
 */
import { emptied } from "@/components/rebuild/gameday/let-go";
import * as THREE from "three";

export type FxKind = "ring" | "star" | "puff" | "glow";

function paint(kind: FxKind): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const c = cv.getContext("2d")!;
  c.translate(64, 64);
  if (kind === "ring") {
    const g = c.createRadialGradient(0, 0, 40, 0, 0, 62);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.55, "rgba(255,255,255,1)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(-64, -64, 128, 128);
  } else if (kind === "star") {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 30);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(-64, -64, 128, 128);
    c.fillStyle = "rgba(255,255,255,0.95)";
    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4);
      const len = i % 2 ? 36 : 62;
      c.beginPath();
      c.moveTo(0, -5);
      c.lineTo(len, 0);
      c.lineTo(0, 5);
      c.fill();
    }
  } else {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 62);
    g.addColorStop(0, kind === "glow" ? "rgba(255,255,255,1)" : "rgba(255,255,255,0.75)");
    g.addColorStop(kind === "glow" ? 0.3 : 0.5, kind === "glow" ? "rgba(255,255,255,0.4)" : "rgba(255,255,255,0.3)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(-64, -64, 128, 128);
  }
  return new THREE.CanvasTexture(cv);
}

interface Live {
  o: THREE.Mesh | THREE.Sprite;
  m: THREE.MeshBasicMaterial | THREE.SpriteMaterial;
  t: number;
  T: number;
  s0: number;
  s1: number;
  a: number;
  vy: number;
  spin: number;
}

export class Fx {
  readonly group = new THREE.Group();
  private trash: { dispose(): void }[] = [];
  private tex: Record<FxKind, THREE.CanvasTexture>;
  private flat: Live[] = [];
  private bill: Live[] = [];
  /** Over 1 = the light in a burst is brighter than white, so it glows (the New picture). */
  bright = 1;
  private plane = new THREE.PlaneGeometry(1, 1);

  constructor() {
    this.tex = { ring: paint("ring"), star: paint("star"), puff: paint("puff"), glow: paint("glow") };
    this.trash.push(this.plane, ...Object.values(this.tex));
    for (let i = 0; i < 10; i++) {
      const m = new THREE.MeshBasicMaterial({ map: this.tex.ring, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
      const o = new THREE.Mesh(this.plane, m);
      o.rotation.x = -Math.PI / 2;
      o.visible = false;
      o.renderOrder = 4;
      this.group.add(o);
      this.trash.push(m);
      this.flat.push({ o, m, t: 0, T: 0, s0: 1, s1: 1, a: 1, vy: 0, spin: 0 });
    }
    for (let i = 0; i < 22; i++) {
      const m = new THREE.SpriteMaterial({ map: this.tex.puff, transparent: true, depthWrite: false, toneMapped: false });
      const o = new THREE.Sprite(m);
      o.visible = false;
      o.renderOrder = 4;
      this.group.add(o);
      this.trash.push(m);
      this.bill.push({ o, m, t: 0, T: 0, s0: 1, s1: 1, a: 1, vy: 0, spin: 0 });
    }
  }

  /**
   * One burst. `ring` lies flat (on the floor, or level with the rim); the rest face the camera. It grows from
   * `s0` to `s1` feet across over `T` seconds and fades.
   */
  spawn(kind: FxKind, x: number, y: number, z: number, color: number, s0: number, s1: number, T: number, a = 1, vy = 0) {
    const pool = kind === "ring" ? this.flat : this.bill;
    let f = pool.find((p) => p.t >= p.T);
    if (!f) f = pool.reduce((best, p) => (p.t / p.T > best.t / best.T ? p : best), pool[0]!);
    f.t = 0;
    f.T = T;
    f.s0 = s0;
    f.s1 = s1;
    f.a = a;
    f.vy = vy;
    f.spin = kind === "star" ? (x * 7 + z * 3) % 3 : 0;
    f.m.map = this.tex[kind];
    f.m.color.setHex(color);
    if (kind !== "puff") f.m.color.multiplyScalar(this.bright);
    f.m.blending = kind === "puff" ? THREE.NormalBlending : THREE.AdditiveBlending;
    f.m.needsUpdate = true;
    f.o.position.set(x, y, z);
    f.o.visible = true;
  }

  tick(dt: number) {
    for (const pool of [this.flat, this.bill]) {
      for (const f of pool) {
        if (f.t >= f.T) continue;
        f.t += dt;
        const u = Math.min(1, f.t / f.T);
        if (u >= 1) {
          f.o.visible = false;
          continue;
        }
        const e = 1 - (1 - u) * (1 - u);
        const s = f.s0 + (f.s1 - f.s0) * e;
        f.o.scale.set(s, s, 1);
        f.o.position.y += f.vy * dt;
        f.m.opacity = f.a * (1 - u) * (u < 0.12 ? u / 0.12 : 1);
        if (f.spin) (f.m as THREE.SpriteMaterial).rotation = f.spin + u * 0.6;
      }
    }
  }

  dispose() {
    for (const t of this.trash) (t.dispose(), emptied(t));
  }
}
