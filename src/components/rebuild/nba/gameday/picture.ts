/**
 * Rebuild NBA · Gameday — the New picture: lights that glow and a film-style color finish. The scene is drawn once into
 * a buffer that can hold light brighter than white, what is brighter than white is blurred small and laid back over it,
 * and one last pass does the exposure, color and lens. Three tiny passes and one full one, so a phone can carry it.
 *
 * Off unless picked in the game's settings (look.ts). Also here: the arena's own reflections (what metal, glass
 * and skin mirror) and the wood detail for the floor, so everything the New picture adds is in one place.
 */
import * as THREE from "three";

const VERT = "varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

export class Picture {
  private scene = new THREE.Scene();
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: THREE.Mesh;
  private full: THREE.WebGLRenderTarget;
  private small: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget][] = [];
  private pick: THREE.ShaderMaterial;
  private blur: THREE.ShaderMaterial;
  private last: THREE.ShaderMaterial;
  private geo = new THREE.PlaneGeometry(2, 2);
  private size = new THREE.Vector2();
  /** 0–1: how loud it is, and a kick on a dunk. Both lift the glow. */
  loud = 0;
  kick = 0;
  /** false: the small passes are left out and nothing glows (the City on a slow phone). */
  glow = true;
  /** How bright a spot must be before it starts to glow. */
  cut = 1;

  /** A phone that can't keep up, in the middle of a game: no glow and no smoothed edges, but the same buffer. (Without it everything would be drawn
   *  straight onto the screen, and for that every paint in the place is built again: seconds of a game that stands still.) */
  light() {
    this.glow = false;
    if (!this.full.samples) return;
    this.full.dispose();
    this.full.samples = 0;
  }

  /** Whether this phone can draw into a buffer that holds bright light. */
  static can(r: THREE.WebGLRenderer): boolean {
    return r.capabilities.isWebGL2 && (r.extensions.has("EXT_color_buffer_half_float") || r.extensions.has("EXT_color_buffer_float"));
  }

  /** `finish` = another last pass (same inputs) in place of the film one below. */
  constructor(samples: number, finish?: string) {
    const rt = (depth: boolean, s = 0) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: depth, samples: s, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.full = rt(true, samples);
    for (let i = 0; i < 3; i++) this.small.push([rt(false), rt(false)]);
    const mat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
    // Only what is brighter than a lit white jersey glows.
    this.pick = mat(
      `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float cut;
      vec3 g(vec2 o) { vec3 c = min(max(texture2D(t, vUv + o * px).rgb, vec3(0.0)), vec3(12.0)); float l = max(c.r, max(c.g, c.b)); return c * smoothstep(cut, cut + 0.7, l) / (1.0 + l * 0.12); }
      void main() { gl_FragColor = vec4((g(vec2(-1.0, -1.0)) + g(vec2(1.0, -1.0)) + g(vec2(-1.0, 1.0)) + g(vec2(1.0, 1.0))) * 0.25, 1.0); }`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 1 } },
    );
    this.blur = mat(
      `varying vec2 vUv; uniform sampler2D t; uniform vec2 d;
      void main() {
        vec3 c = texture2D(t, vUv).rgb * 0.227;
        c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * 0.316;
        c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * 0.0703;
        gl_FragColor = vec4(c, 1.0);
      }`,
      { t: { value: null }, d: { value: new THREE.Vector2() } },
    );
    this.last = mat(
      finish ??
        `varying vec2 vUv; uniform sampler2D t; uniform sampler2D a; uniform sampler2D b; uniform sampler2D c; uniform float k; uniform float e; uniform float n;
      vec3 fit(vec3 v) { vec3 x = v * (v + 0.0245786) - 0.000090537; vec3 y = v * (0.983729 * v + 0.4329510) + 0.238081; return x / y; }
      vec3 film(vec3 v) {
        const mat3 i = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
        const mat3 o = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
        return clamp(o * fit(i * (v / 0.6)), 0.0, 1.0);
      }
      void main() {
        vec3 v = texture2D(t, vUv).rgb;
        v += (texture2D(a, vUv).rgb * 0.45 + texture2D(b, vUv).rgb * 0.5 + texture2D(c, vUv).rgb * 0.6) * k;
        v = film(v * e * 1.13);
        // To the screen's own scale, then the color finish on top of what the eye sees.
        v = mix(v * 12.92, 1.055 * pow(max(v, 0.0), vec3(0.41667)) - 0.055, step(0.0031308, v));
        float l = dot(v, vec3(0.299, 0.587, 0.114));
        v = mix(vec3(l), v, 1.0);
        // A little more depth: darks go down and cool, lights stay warm.
        v = mix(v, v * v * (3.0 - 2.0 * v), 0.1);
        v += vec3(-0.012, 0.0, 0.022) * (1.0 - smoothstep(0.0, 0.45, l)) + vec3(0.004, 0.002, -0.001) * smoothstep(0.45, 1.0, l);
        // The lens: corners fall away.
        vec2 q = vUv - 0.5;
        v *= 1.0 - smoothstep(0.32, 0.86, length(q * vec2(1.0, 0.86))) * 0.52;
        // A grain too fine to see, so dark walls don't band.
        v += (fract(sin(dot(gl_FragCoord.xy + n, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0 * 1.6;
        gl_FragColor = vec4(v, 1.0);
      }`,
      { t: { value: null }, a: { value: null }, b: { value: null }, c: { value: null }, k: { value: 1 }, e: { value: 1 }, n: { value: 0 } },
    );
    this.quad = new THREE.Mesh(this.geo, this.last);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  /** Where the game is drawn first. (A paint built ahead of its first picture has to be built for this, not for the screen.) */
  get target(): THREE.WebGLRenderTarget {
    return this.full;
  }
  resize(r: THREE.WebGLRenderer) {
    r.getDrawingBufferSize(this.size);
    this.full.setSize(this.size.x, this.size.y);
    this.small.forEach((p, i) => p.forEach((t) => t.setSize(Math.max(4, Math.round(this.size.x / (4 << i))), Math.max(4, Math.round(this.size.y / (4 << i))))));
  }

  private pass(r: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    r.setRenderTarget(to);
    r.render(this.scene, this.cam);
  }

  render(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera) {
    r.setRenderTarget(this.full);
    r.render(scene, cam);
    const shadows = r.shadowMap.needsUpdate;
    r.shadowMap.needsUpdate = false;
    let from = this.full.texture;
    this.small.forEach(([a, b], i) => {
      if (!this.glow) return;
      if (i === 0) {
        this.pick.uniforms["t"]!.value = from;
        this.pick.uniforms["cut"]!.value = this.cut;
        (this.pick.uniforms["px"]!.value as THREE.Vector2).set(1 / this.size.x, 1 / this.size.y);
        this.pass(r, this.pick, a);
        from = a.texture;
      }
      const d = this.blur.uniforms["d"]!.value as THREE.Vector2;
      this.blur.uniforms["t"]!.value = from;
      d.set(1 / a.width, 0);
      this.pass(r, this.blur, b);
      this.blur.uniforms["t"]!.value = b.texture;
      d.set(0, 1 / a.height);
      this.pass(r, this.blur, a);
      from = a.texture;
    });
    const u = this.last.uniforms;
    u["t"]!.value = this.full.texture;
    u["a"]!.value = this.small[0]![0].texture;
    u["b"]!.value = this.small[1]![0].texture;
    u["c"]!.value = this.small[2]![0].texture;
    u["k"]!.value = this.glow ? 0.62 + this.loud * 0.25 + this.kick * 0.45 : 0;
    u["e"]!.value = r.toneMappingExposure;
    u["n"]!.value = (u["n"]!.value as number) >= 60 ? 0 : (u["n"]!.value as number) + 1;
    this.pass(r, this.last, null);
    r.shadowMap.needsUpdate = shadows;
  }

  dispose() {
    this.full.dispose();
    for (const p of this.small) for (const t of p) t.dispose();
    for (const m of [this.pick, this.blur, this.last]) m.dispose();
    this.geo.dispose();
  }
}

/** What shiny things mirror: rows of lamps in a dark building, a glowing ribbon board, warm wood underneath. */
/** (The whole target comes back: throwing only its picture away leaves its frame on a surface that goes on to the next court.) */
export function arenaEnv(r: THREE.WebGLRenderer, team: THREE.Color): THREE.WebGLRenderTarget {
  const s = new THREE.Scene();
  const trash: { dispose(): void }[] = [];
  const put = (g: THREE.BufferGeometry, color: THREE.Color, x: number, y: number, z: number, side: THREE.Side = THREE.DoubleSide) => {
    const m = new THREE.MeshBasicMaterial({ color, side });
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    s.add(o);
    trash.push(g, m);
    return o;
  };
  const grey = (v: number) => new THREE.Color(v, v, v * 1.06);
  put(new THREE.SphereGeometry(40, 24, 12), grey(0.42), 0, 0, 0, THREE.BackSide);
  put(new THREE.CylinderGeometry(24, 18, 9, 32, 1, true), team.clone().multiplyScalar(0.35).add(new THREE.Color(0.1, 0.1, 0.11)), 0, 5, 0);
  put(new THREE.CylinderGeometry(24, 24, 1.6, 32, 1, true), team.clone().multiplyScalar(1.4).add(new THREE.Color(0.7, 0.7, 0.75)), 0, 10.5, 0);
  put(new THREE.CircleGeometry(30, 24).rotateX(-Math.PI / 2), new THREE.Color(0.42, 0.36, 0.3), 0, -2.5, 0);
  for (let z = -12; z <= 12; z += 6) for (let x = -12; x <= 12; x += 4) put(new THREE.PlaneGeometry(2.3, 0.9).rotateX(Math.PI / 2), new THREE.Color(9, 8.5, 7.6), x, 17, z);
  const pm = new THREE.PMREMGenerator(r);
  const t = pm.fromScene(s, 0.02);
  pm.dispose();
  for (const o of trash) o.dispose();
  return t;
}

/** Wood worked out on the graphics chip: every board sits a hair differently, with grain, tight gaps and worn varnish. */
export const WOOD_VERT: [string, string][] = [
  ["#include <common>", "#include <common>\nvarying vec3 vFl;"],
  ["#include <begin_vertex>", "#include <begin_vertex>\nvFl = (modelMatrix * vec4(position, 1.0)).xyz;"],
];
export const WOOD_HEAD = `
varying vec3 vFl;
float wH(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float wN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wH(i), wH(i + vec2(1.0, 0.0)), f.x), mix(wH(i + vec2(0.0, 1.0)), wH(i + vec2(1.0, 1.0)), f.x), f.y); }
/** x, y = tilt of the varnish; z = how worn it is; w = grain and gaps (a darkening). */
vec4 wood(vec3 p) {
  bool on = abs(p.x) < 25.0;
  float bx = (p.x + 25.01) / 0.27;
  float col = floor(bx), fx = fract(bx);
  float bz = p.z / 7.0 + wH(vec2(col, 3.7)) * 9.0;
  float id = wH(vec2(col, floor(bz)));
  float far = 1.0 - smoothstep(0.25, 1.1, fwidth(bx));
  float gap = (1.0 - smoothstep(0.0, 0.09, min(fx, 1.0 - fx))) * far;
  float joint = (1.0 - smoothstep(0.0, 0.006, min(fract(bz), 1.0 - fract(bz)))) * far;
  float grain = (wN(vec2(p.x * 34.0 + id * 40.0, p.z * 1.3)) * 0.6 + wN(vec2(p.x * 90.0, p.z * 3.1 + id * 9.0)) * 0.4 - 0.5) * far;
  float worn = wN(p.xz * 0.21) * 0.6 + wN(p.xz * 0.9 + 7.0) * 0.4;
  vec2 tilt = vec2((id - 0.5) * 0.02 * far + (fx - 0.5) * 0.028 * far + grain * 0.014, (wH(vec2(id, col)) - 0.5) * 0.02 * far);
  return on ? vec4(tilt, worn, grain * 0.16 - max(gap, joint) * 0.17) : vec4((wN(p.xz * 2.0) - 0.5) * 0.008, 0.0, worn, 0.0);
}`;

/** On fire, for real: tongues of flame round his feet and sparks going up. One draw a player, moved on the graphics chip. */
export class Flames {
  readonly group = new THREE.Group();
  private geo = new THREE.InstancedBufferGeometry();
  private mats: THREE.ShaderMaterial[] = [];
  private was: { x: number; z: number; k: number }[] = [];

  constructor() {
    const quad = new THREE.PlaneGeometry(1, 1);
    this.geo.setIndex(quad.getIndex());
    this.geo.setAttribute("position", quad.getAttribute("position"));
    this.geo.setAttribute("uv", quad.getAttribute("uv"));
    const N = 46;
    const seed = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      seed[i * 2] = (i * 0.61803) % 1;
      // The last few are sparks.
      seed[i * 2 + 1] = i < 30 ? 0 : 1;
    }
    this.geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 2));
    this.geo.instanceCount = N;
    for (let i = 0; i < 3; i++) {
      const m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        // Covers what is behind it a little as well as lighting it: plain added light turns pale over bright wood.
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        toneMapped: false,
        uniforms: { t: { value: i * 5 }, v: { value: new THREE.Vector2() }, k: { value: 0 } },
        vertexShader: `attribute vec2 aSeed; uniform float t; uniform vec2 v; varying vec2 vUv; varying float vL; varying float vS; varying float vR;
        void main() {
          vUv = uv; vS = aSeed.y; vR = aSeed.x;
          float r2 = fract(aSeed.x * 17.31), r3 = fract(aSeed.x * 43.7);
          vL = fract(t * mix(1.5 + r2 * 0.8, 0.55 + r2 * 0.4, aSeed.y) + aSeed.x * 9.0);
          float an = aSeed.x * 6.2832 * 5.0 + floor(t * 1.5 + aSeed.x * 9.0);
          float rad = mix(0.75 + r3 * 0.45, 0.4 + r3 * 1.1, aSeed.y);
          vec3 c = vec3(cos(an) * rad * (1.0 - vL * 0.35 * (1.0 - aSeed.y)), 0.0, sin(an) * rad);
          c.y = mix(0.25 + vL * (1.5 + r2 * 1.3), 0.4 + vL * (4.5 + r2 * 3.0), aSeed.y);
          c.x += sin(t * 5.0 + aSeed.x * 40.0) * 0.12 * (1.0 + aSeed.y * 2.0) * vL;
          c.xz -= v * vL * mix(0.22, 0.4, aSeed.y);
          vec2 s = mix(vec2(0.95, 1.6) * (1.0 - vL * 0.55) * (0.75 + r3 * 0.5), vec2(0.13 + r3 * 0.07), aSeed.y);
          vec4 p = modelViewMatrix * vec4(c, 1.0);
          p.xy += position.xy * s;
          gl_Position = projectionMatrix * p;
        }`,
        fragmentShader: `uniform float t; uniform float k; varying vec2 vUv; varying float vL; varying float vS; varying float vR;
        void main() {
          vec2 q = vUv * 2.0 - 1.0;
          float fade = smoothstep(0.0, 0.12, vL) * (1.0 - smoothstep(0.45, 1.0, vL)) * k;
          if (vS > 0.5) {
            float d = 1.0 - smoothstep(0.1, 1.0, length(q));
            gl_FragColor = vec4(vec3(6.0, 2.0, 0.3) * d * fade, d * fade);
            return;
          }
          // A tongue: round at the bottom, licked to a point at the top.
          float up = vUv.y;
          q.x += sin(up * 5.0 - t * 11.0 + vR * 30.0) * 0.26 * up;
          float w = mix(0.8, 0.06, pow(up, 0.85)) * smoothstep(0.0, 0.22, up);
          float d = 1.0 - smoothstep(w * 0.25, w + 0.02, abs(q.x));
          d = pow(d * (1.0 - smoothstep(0.7, 1.0, up)), 0.75);
          vec3 c = mix(vec3(0.95, 0.05, 0.0), vec3(1.75, 0.36, 0.01), d * (1.0 - up) * (1.0 - vL * 0.8));
          gl_FragColor = vec4(c * d * fade, d * fade * 0.94);
        }`,
      });
      const o = new THREE.Mesh(this.geo, m);
      o.frustumCulled = false;
      o.visible = false;
      o.renderOrder = 5;
      o.layers.enable(1);
      this.group.add(o);
      this.mats.push(m);
      this.was.push({ x: 0, z: 0, k: 0 });
    }
  }

  /** Where the hot players stand this frame (up to three). */
  tick(dt: number, hot: { x: number; z: number }[]) {
    this.group.children.forEach((o, i) => {
      const w = this.was[i]!;
      const u = this.mats[i]!.uniforms;
      const h = hot[i];
      w.k = Math.max(0, Math.min(1, w.k + (h ? dt * 3 : -dt * 2)));
      o.visible = w.k > 0.01;
      if (!o.visible) return;
      if (h) {
        const v = u["v"]!.value as THREE.Vector2;
        if (dt > 0 && Math.hypot(h.x - w.x, h.z - w.z) < 4) v.lerp(new THREE.Vector2((h.x - w.x) / dt, (h.z - w.z) / dt).clampLength(0, 22), Math.min(1, dt * 8));
        else v.set(0, 0);
        w.x = h.x;
        w.z = h.z;
        o.position.set(h.x, 0, h.z);
      }
      u["t"]!.value = (u["t"]!.value as number) + dt;
      u["k"]!.value = w.k;
    });
  }

  dispose() {
    this.geo.dispose();
    for (const m of this.mats) m.dispose();
  }
}
