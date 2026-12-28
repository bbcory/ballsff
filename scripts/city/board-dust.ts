/**
 * City · a little dust off the skateboard: where his foot pushes, where the tail drags, where he lands. Two dozen soft dots, one draw, and none at all
 * while nothing flies; a phone that has let go of the light in the air (pace.ts `FINE.beams`) has none.
 */
import * as THREE from "three";
import { FINE } from "./pace";
import { daylight } from "./town-day";

const MANY = 24;
/** The street's dust by day and by night. */
const DAY = new THREE.Color(0.62, 0.5, 0.4), NIGHT = new THREE.Color(0.13, 0.12, 0.17);
interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; long: number; big: number; hot?: boolean }

export class BoardDust {
  readonly mesh: THREE.Points;
  private readonly puffs: Puff[] = [];
  private readonly pos = new THREE.BufferAttribute(new Float32Array(MANY * 3), 3);
  private readonly own = new THREE.BufferAttribute(new Float32Array(MANY * 3), 3);
  private readonly mat: THREE.ShaderMaterial;
  constructor() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", this.pos), geo.setAttribute("aOwn", this.own);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTall: { value: 800 }, uDust: { value: new THREE.Color() } },
      vertexShader: `attribute vec3 aOwn; uniform float uTall; varying float vK; varying float vHot;
      void main() {
        vec4 v = viewMatrix * vec4(position, 1.0);
        vK = aOwn.y * smoothstep(3.0, 7.0, -v.z), vHot = aOwn.z;
        gl_Position = projectionMatrix * v;
        gl_PointSize = min(aOwn.x * projectionMatrix[1][1] * uTall * 0.5 / max(-v.z, 1.0), 120.0);
      }`,
      fragmentShader: `uniform vec3 uDust; varying float vK; varying float vHot;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        gl_FragColor = vec4(mix(uDust, mix(vec3(1.6, 0.62, 0.16), vec3(2.2, 1.7, 0.9), vHot * (1.0 - r)), step(0.01, vHot)), vK * (1.0 - smoothstep(0.25, 1.0, r)));
      }`,
    });
    this.mesh = new THREE.Points(geo, this.mat);
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.renderOrder = 4;
    this.mesh.onBeforeRender = (r) => void (this.mat.uniforms["uTall"]!.value = r.getRenderTarget()?.height ?? r.domElement.height);
  }
  /** `n` of them from a place on the ground, going along with (vx, vz) for a moment. */
  puff(x: number, y: number, z: number, n: number, vx = 0, vz = 0, big = 1) {
    if (!FINE.beams) return;
    for (let i = 0; i < n; i++) {
      if (this.puffs.length >= MANY) this.puffs.shift();
      const a = Math.random() * 6.283, k = 0.4 + Math.random() * 1.1;
      this.puffs.push({ x: x + Math.sin(a) * 0.15, y: y + 0.08, z: z + Math.cos(a) * 0.15, vx: vx + Math.sin(a) * k, vy: 0.35 + Math.random() * 0.6, vz: vz + Math.cos(a) * k, t: 0, long: 0.4 + Math.random() * 0.3, big: big * (0.35 + Math.random() * 0.3) });
    }
  }
  /** Sparks off steel: small, quick, gone. They fly back along (vx, vz) and fall. */
  sparks(x: number, y: number, z: number, n: number, vx: number, vz: number) {
    if (!FINE.beams) return;
    for (let i = 0; i < n; i++) {
      if (this.puffs.length >= MANY) this.puffs.shift();
      const w = () => (Math.random() - 0.5) * 5;
      this.puffs.push({ x, y, z, vx: vx * (0.3 + Math.random() * 0.5) + w(), vy: 1 + Math.random() * 3.4, vz: vz * (0.3 + Math.random() * 0.5) + w(), t: 0, long: 0.2 + Math.random() * 0.22, big: 0.13 + Math.random() * 0.1, hot: true });
    }
  }
  step(dt: number) {
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i]!;
      if ((p.t += dt) >= p.long) { this.puffs.splice(i, 1); continue; }
      const slow = Math.exp((p.hot ? -1 : -4) * dt);
      if (p.hot) p.vy -= 26 * dt;
      (p.vx *= slow), (p.vz *= slow), (p.vy *= slow);
      (p.x += p.vx * dt), (p.y += p.vy * dt), (p.z += p.vz * dt);
    }
    this.mesh.visible = this.puffs.length > 0;
    if (!this.mesh.visible) return;
    for (let i = 0; i < MANY; i++) {
      const p = this.puffs[i], k = p ? p.t / p.long : 0;
      this.pos.setXYZ(i, p?.x ?? 0, p?.y ?? -99, p?.z ?? 0);
      if (p?.hot) this.own.setXYZ(i, p.big * (1 - 0.6 * k), 1 - k * k, 1 - 0.7 * k);
      else this.own.setXYZ(i, p ? p.big * (0.7 + 1.3 * k) : 0, p ? 0.42 * Math.min(1, k * 8) * (1 - k) : 0, 0);
    }
    this.pos.needsUpdate = this.own.needsUpdate = true;
    (this.mat.uniforms["uDust"]!.value as THREE.Color).lerpColors(DAY, NIGHT, daylight.n.value);
  }
}
