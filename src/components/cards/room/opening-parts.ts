/** Small pieces of the Cards 4 opening: a card with real rounded edges, table shadows and the smoke from a torn pack. */
import * as THREE from "three";

/** Yellow light on a dark stage reads as olive: lean it towards amber. Other colours stay as they are. */
export function amber(c: THREE.Color): THREE.Color {
  if (c.r >= c.g && c.g > c.b) { const y = Math.min(1, c.g / Math.max(0.01, c.r)); c.g *= 1 - 0.34 * y; c.b *= 1 - 0.45 * y; }
  return c;
}

/** A rounded card. Material groups: 0 face, 1 back, 2 edge. */
export function cardShape(w: number, h: number, d: number, r: number, seg = 6): THREE.BufferGeometry {
  const rim: Array<[number, number]> = [];
  for (const [cx, cy, a0] of [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 90], [-w / 2 + r, -h / 2 + r, 180], [w / 2 - r, -h / 2 + r, 270]] as const) {
    for (let k = 0; k <= seg; k += 1) { const a = ((a0 + (90 * k) / seg) * Math.PI) / 180; rim.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  }
  const n = rim.length, pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const cap = (z: number, s: 1 | -1) => {
    const c = pos.length / 3; pos.push(0, 0, z); nor.push(0, 0, s); uv.push(0.5, 0.5);
    for (const [x, y] of rim) { pos.push(x, y, z); nor.push(0, 0, s); uv.push(s * (x / w) + 0.5, y / h + 0.5); }
    for (let i = 0; i < n; i += 1) { const a = c + 1 + i, b = c + 1 + ((i + 1) % n); if (s > 0) idx.push(c, a, b); else idx.push(c, b, a); }
  };
  cap(d / 2, 1); cap(-d / 2, -1);
  const e = pos.length / 3;
  rim.forEach(([x, y], i) => {
    const [px, py] = rim[(i + n - 1) % n]!, [qx, qy] = rim[(i + 1) % n]!, l = Math.hypot(qx - px, qy - py) || 1;
    for (const z of [d / 2, -d / 2]) { pos.push(x, y, z); nor.push((qy - py) / l, -(qx - px) / l, 0); uv.push(0, 0); }
  });
  for (let i = 0; i < n; i += 1) { const a = e + i * 2, b = e + ((i + 1) % n) * 2; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.addGroup(0, n * 3, 0); g.addGroup(n * 3, n * 3, 1); g.addGroup(n * 6, n * 6, 2);
  return g;
}

let shadeTex: THREE.DataTexture | null = null;
function softBox(): THREE.DataTexture {
  if (shadeTex) return shadeTex;
  const n = 64, d = new Uint8Array(n * n * 4), f = (x: number) => { const k = Math.max(0, Math.min(1, (1 - Math.abs((x / (n - 1)) * 2 - 1)) / 0.42)); return k * k * (3 - 2 * k); };
  for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) d[(y * n + x) * 4 + 3] = Math.round(255 * f(x) * f(y));
  shadeTex = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); shadeTex.magFilter = shadeTex.minFilter = THREE.LinearFilter; shadeTex.needsUpdate = true;
  return shadeTex;
}

/** The shadow of something above the table: small and dark when it lies there, wide and faint higher up. */
export class Shade {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private y: number;
  constructor(w: number, h: number, y: number) {
    this.y = y;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.25, h * 1.25), new THREE.MeshBasicMaterial({ map: softBox(), color: 0x000000, transparent: true, opacity: 0, depthWrite: false }));
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1;
  }
  /** flat: 1 when the thing lies flat, 0 when it's held up facing you. */
  follow(o: THREE.Object3D, scale: number, flat: number) {
    const up = Math.max(0, o.position.y - this.y), near = Math.max(0, 1 - up / 0.5);
    this.mesh.visible = flat > 0.02 && near > 0;
    if (!this.mesh.visible) return;
    this.mesh.position.set(o.position.x, this.y, o.position.z + up * 0.12);
    const x = new THREE.Vector3(1, 0, 0).applyQuaternion(o.quaternion);
    this.mesh.rotation.set(-Math.PI / 2, Math.atan2(-x.z, x.x), 0);
    this.mesh.scale.setScalar(scale * (1 + up * 1.6));
    this.mesh.material.opacity = 0.85 * near * near * flat;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** Frames across (and down) the smoke sheet. */
export const SMOKE_GRID = 6;

/** A puff of real simulated smoke, played once from its sheet and lit in the opening's colour. */
export class SmokePlume {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private tex: THREE.Texture;
  private t = -1;
  constructor(sheet: ImageBitmap) {
    const t = new THREE.Texture(sheet); t.flipY = false; t.format = THREE.RedFormat; t.unpackAlignment = 1; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    this.tex = t;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { map: { value: t }, f: { value: 0 }, fade: { value: 0 }, color: { value: new THREE.Color(1, 1, 1) } },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D map; uniform float f, fade; uniform vec3 color;
        float at(float k) { k = min(k, ${SMOKE_GRID * SMOKE_GRID - 1}.0); vec2 c = vec2(mod(k, ${SMOKE_GRID}.0), floor(k / ${SMOKE_GRID}.0)); vec2 u = clamp(vec2(vUv.x, 1.0 - vUv.y), 0.01, 0.99); return texture2D(map, (u + c) / ${SMOKE_GRID}.0).r; }
        void main() { float d = pow(mix(at(floor(f)), at(floor(f) + 1.0), fract(f)), 1.7); float low = 1.0 - smoothstep(0.0, 0.75, vUv.y);
          float a = d * fade; gl_FragColor = vec4(color * a * (0.10 + 0.95 * low * low), a * 0.10); }`,
    }));
    this.mesh.visible = false; this.mesh.renderOrder = 4;
  }
  start(at: THREE.Vector3, facing: THREE.Quaternion, size = 1) {
    this.t = 0; this.mesh.visible = true; this.mesh.quaternion.copy(facing); this.mesh.scale.setScalar(size);
    this.mesh.position.copy(at).add(new THREE.Vector3(0, 0.2 * size, size > 1 ? 0 : 0.03).applyQuaternion(facing));
  }
  update(dt: number, color: THREE.Color) {
    if (this.t < 0) return;
    this.t += dt;
    const long = 1.5, u = this.t / long;
    if (u >= 1) { this.t = -1; this.mesh.visible = false; return; }
    const m = this.mesh.material.uniforms;
    m["f"]!.value = u * (SMOKE_GRID * SMOKE_GRID - 1); m["fade"]!.value = Math.min(1, u * 9) * Math.pow(1 - u, 1.3);
    amber((m["color"]!.value as THREE.Color).copy(color));
  }
  dispose() { this.tex.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** Shreds of the torn wrapper: thin foil that tumbles, flashes in the lamps and flutters down. One draw call. */
export class Shards {
  readonly mesh: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private p: Float32Array; private v: Float32Array; private r: Float32Array; private w: Float32Array; private age: Float32Array; private life: Float32Array; private size: Float32Array;
  private next = 0; private alive = false;
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private at = new THREE.Vector3(); private sc = new THREE.Vector3();
  constructor(readonly n: number, env: THREE.Texture | null) {
    const g = new THREE.BufferGeometry();
    // a torn scrap, bent along its middle so it never vanishes edge-on
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -0.35, 0.18, 0.1, -0.55, -0.1, 1, -0.1, 0.2, 0.7, 0.5, 0.12, -0.1, 0.4, -0.12, -0.8, 0.45, 0.16], 3)); g.setIndex([0, 1, 4, 0, 4, 5, 1, 2, 3, 1, 3, 4]); g.computeVertexNormals();
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.22, envMap: env, envMapIntensity: 1.7, side: THREE.DoubleSide, flatShading: true, emissive: 0xffffff, emissiveIntensity: 0.03 }), n);
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 2;
    const f = () => new Float32Array(n), f3 = () => new Float32Array(n * 3);
    this.p = f3(); this.v = f3(); this.r = f3(); this.w = f3(); this.age = f().fill(9); this.life = f().fill(1); this.size = f();
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
  }
  burst(at: THREE.Vector3, count: number, colors: THREE.ColorRepresentation[], dir: THREE.Vector3, speed: number, wide = 0.1) {
    const c = new THREE.Color(), R = () => Math.random() - 0.5;
    for (let k = 0; k < count; k += 1) {
      const i = this.next; this.next = (this.next + 1) % this.n; const s = speed * (0.35 + Math.random() * 0.9);
      for (let a = 0; a < 3; a += 1) { this.p[i * 3 + a] = at.getComponent(a) + R() * (a === 0 ? wide : 0.012); this.v[i * 3 + a] = (dir.getComponent(a) + R() * 1.25) * s; this.r[i * 3 + a] = Math.random() * 6.3; this.w[i * 3 + a] = R() * 22; }
      this.age[i] = 0; this.life[i] = 1.1 + Math.random() * 1.1; this.size[i] = 0.0024 + Math.random() * Math.random() * 0.0085;
      this.mesh.setColorAt(i, c.set(colors[k % colors.length]!));
    }
    this.mesh.instanceColor!.needsUpdate = true; this.alive = true; this.mesh.visible = true;
  }
  update(dt: number) {
    if (!this.alive) return;
    let any = false; const drag = Math.pow(0.16, dt);
    for (let i = 0; i < this.n; i += 1) {
      const u = (this.age[i]! += dt) / this.life[i]!;
      if (u < 1) {
        any = true;
        for (let a = 0; a < 3; a += 1) { this.v[i * 3 + a]! *= drag; this.r[i * 3 + a]! += this.w[i * 3 + a]! * dt; }
        this.v[i * 3 + 1]! -= 0.95 * dt; this.v[i * 3]! += Math.sin(this.age[i]! * 7 + i) * 0.35 * dt;
        for (let a = 0; a < 3; a += 1) this.p[i * 3 + a]! += this.v[i * 3 + a]! * dt;
      }
      const k = u < 1 ? this.size[i]! * Math.min(1, (1 - u) * 4) : 0;
      this.q.setFromEuler(this.e.set(this.r[i * 3]!, this.r[i * 3 + 1]!, this.r[i * 3 + 2]!));
      this.mesh.setMatrixAt(i, this.m.compose(this.at.fromArray(this.p, i * 3), this.q, this.sc.setScalar(k)));
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.alive = any; this.mesh.visible = any;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}

/** Makes a material show its picture exactly as painted: the stage's film curve is undone first, so it isn't applied twice. */
export function asPainted(m: THREE.MeshStandardMaterial) {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      vec3 unFilm(vec3 c) {
        const mat3 I = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777), O = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
        vec3 y = clamp(inverse(O) * min(c, vec3(0.84)), 0.0, 0.96), a = 1.0 - 0.983729 * y, b = 0.0245786 - 0.432951 * y, k = -(0.000090537 + 0.238081 * y);
        return max(inverse(I) * ((-b + sqrt(max(b * b - 4.0 * a * k, 0.0))) / (2.0 * a)), 0.0) * 0.6; }`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance *= unFilm(texture2D(emissiveMap, vEmissiveMapUv).rgb);");
  };
  m.customProgramCacheKey = () => "cards4-painted";
}
