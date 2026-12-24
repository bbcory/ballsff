/**
 * The new player: one modelled man (skin with real relief, eyes, brows, lashes, grown hair, a simulated uniform, shoes) on
 * the same 25 joints as athlete.ts, so every recorded move works on him unchanged. Made by scripts/athlete/hero.
 *
 * Colors in here are paint, not app theme, so they are fixed values. Lengths are heights.
 */
import * as THREE from "three";
import type { Appearance } from "@/lib/rebuild/nba/play/appearance";
import { type Athlete, type Build, shaper } from "./athlete";
import { HERO, HERO_PARTS } from "./hero-data";

type PartName = keyof typeof HERO_PARTS;
interface Part {
  v: number;
  p: Int16Array;
  uv: Int16Array;
  ix: Uint16Array;
  n: Int8Array;
  bi: Uint8Array;
  bw: Uint8Array;
  /** How open to the light; where hair grows; where a beard grows (on the cards: 1 = a brow). */
  ao: Uint8Array;
  a: Uint8Array;
  b: Uint8Array;
}
let parts: Record<PartName, Part> | null = null;
let pics: { skin: THREE.Texture; relief: THREE.Texture; cards: THREE.Texture; grow: THREE.Texture } | null = null;
let wait: Promise<void> | null = null;
const at = (n: string) => `/rebuild-data/hero/${n.replace(".", `-${HERO.version}.`)}`;

export const heroReady = () => !!parts && !!pics;
export function loadHero(): Promise<void> {
  return (wait ??= (async () => {
    try {
      const tl = new THREE.TextureLoader();
      const [bin, skin, relief, cards, grow] = await Promise.all([
        fetch(at("man.bin")).then((r) => {
          if (!r.ok) throw new Error(`hero ${r.status}`);
          return r.arrayBuffer();
        }),
        tl.loadAsync(at("skin.webp")),
        tl.loadAsync(at("relief.webp")),
        tl.loadAsync(at("cards.webp")),
        tl.loadAsync(at("grow.webp")),
      ]);
      skin.colorSpace = THREE.SRGBColorSpace;
      for (const t of [skin, relief, cards, grow]) t.anisotropy = 4;
      const out = {} as Record<PartName, Part>;
      for (const k of Object.keys(HERO_PARTS) as PartName[]) {
        const { v, t, at: from } = HERO_PARTS[k];
        let o: number = from;
        const cut = (n: number) => bin.slice(o, (o += n));
        out[k] = { v, p: new Int16Array(cut(v * 6)), uv: new Int16Array(cut(v * 4)), ix: new Uint16Array(cut(t * 6)), n: new Int8Array(cut(v * 3)), bi: new Uint8Array(cut(v * 4)), bw: new Uint8Array(cut(v * 4)), ao: new Uint8Array(cut(v)), a: new Uint8Array(cut(v)), b: new Uint8Array(cut(v)) };
      }
      parts = out;
      pics = { skin, relief, cards, grow };
    } catch (e) {
      wait = null;
      throw e;
    }
  })());
}

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const smooth = (t: number) => {
  const k = clamp(t);
  return k * k * (3 - 2 * k);
};

// ── shapes ──────────────────────────────────────────────────────────────────

class Shape {
  p: number[] = [];
  n: number[] = [];
  uv: number[] = [];
  bi: number[] = [];
  bw: number[] = [];
  /** openness, a, b */
  k: number[] = [];
  ix: number[] = [];
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("skinIndex", new THREE.Uint8BufferAttribute(this.bi, 4));
    g.setAttribute("skinWeight", new THREE.Uint8BufferAttribute(this.bw, 4, true));
    g.setAttribute("kk", new THREE.Float32BufferAttribute(this.k, 3));
    g.setIndex(this.ix);
    return g;
  }
}
type Put = ReturnType<typeof shaper>;
/** Adds a part in his build. `uv` places its picture in a shared one. */
function add(g: Shape, d: Part, put: Put, uv: (s: number, t: number) => [number, number], kk?: (i: number) => [number, number, number]) {
  const o = g.p.length / 3;
  const v = [0, 0, 0];
  for (let i = 0; i < d.v; i++) {
    put(d.p[i * 3]! / 30000, d.p[i * 3 + 1]! / 30000, d.p[i * 3 + 2]! / 30000, d.bi, d.bw, i * 4, v);
    g.p.push(v[0]!, v[1]!, v[2]!);
    g.n.push(d.n[i * 3]! / 127, d.n[i * 3 + 1]! / 127, d.n[i * 3 + 2]! / 127);
    g.uv.push(...uv(d.uv[i * 2]! / 20000, d.uv[i * 2 + 1]! / 20000));
    for (let q = 0; q < 4; q++) (g.bi.push(d.bi[i * 4 + q]!), g.bw.push(d.bw[i * 4 + q]!));
    g.k.push(...(kk ? kk(i) : ([d.ao[i]! / 255, d.a[i]! / 255, d.b[i]! / 255] as const)));
  }
  for (const i of d.ix) g.ix.push(i + o);
}
const same = (s: number, t: number): [number, number] => [s, t];

// ── materials ───────────────────────────────────────────────────────────────

const HEAD_VERT = ["#include <common>", "#include <common>\nattribute vec3 kk; varying vec3 vK;"] as const;
const BODY_VERT = ["#include <begin_vertex>", "#include <begin_vertex>\nvK = kk;"] as const;
const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p + n * 17.3)); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }`;

/** Light goes a little way into skin: the edge of a shadow is soft and red. */
const SOFT = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  "reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );",
  `float nl = dot( geometryNormal, directLight.direction );
   vec3 wrap = vec3( 0.20, 0.10, 0.07 );
   vec3 soft = max( vec3( 0.0 ), ( vec3( nl ) + wrap ) / ( 1.0 + wrap ) );
   reflectedLight.directDiffuse += soft * directLight.color * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );`,
);

function skinMat(tone: string, hair: string, scalpK: number, beardK: number) {
  const c = new THREE.Color(tone);
  c.multiplyScalar(1 / 0.42);
  const m = new THREE.MeshStandardMaterial({ map: pics!.skin, normalMap: pics!.relief, normalScale: new THREE.Vector2(0.85, 0.85), color: c, roughness: 0.55, metalness: 0, envMapIntensity: 0.75 });
  const u = { hairC: { value: new THREE.Color(hair) }, grow: { value: new THREE.Vector2(scalpK, beardK) }, growT: { value: pics!.grow } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace(...HEAD_VERT).replace(...BODY_VERT);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vK; uniform vec3 hairC; uniform vec2 grow; uniform sampler2D growT; float oily;${NOISE}`)
      .replace("#include <lights_physical_pars_fragment>", SOFT)
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
         vec3 rel = texture2D( normalMap, vNormalMapUv ).xyz;
         oily = rel.b;
         // Hair roots seen through what's growing.
         float gr = 0.72 + 0.5 * vn( vMapUv * 900.0 );
         float root = clamp( max( texture2D( growT, vMapUv ).r * grow.x, texture2D( growT, vMapUv ).g * grow.y ) * gr, 0.0, 0.94 );
         diffuseColor.rgb = mix( diffuseColor.rgb, hairC * 0.9, root );
         float open = mix( 0.42, 1.0, vK.x );
         diffuseColor.rgb *= mix( vec3( open, open * open, open * open ), vec3( open ), 0.55 );`,
      )
      .replace("#include <roughnessmap_fragment>", `float roughnessFactor = clamp( mix( 0.66, 0.36, smoothstep( 0.25, 0.62, oily ) ) + root * 0.3, 0.05, 1.0 );`)
      .replace(
        "#include <normal_fragment_maps>",
        `vec3 mapN; mapN.xy = rel.xy * 2.0 - 1.0;
         vec2 pq = vMapUv * 1500.0; float e0 = vn( pq ); mapN.xy += vec2( vn( pq + vec2( 0.7, 0.0 ) ) - e0, vn( pq + vec2( 0.0, 0.7 ) ) - e0 ) * 0.30 * smoothstep( 9.0, 2.0, length( vViewPosition ) );
         mapN.xy *= normalScale; mapN.z = sqrt( max( 0.05, 1.0 - dot( mapN.xy, mapN.xy ) ) );
         normal = normalize( tbn * mapN );`,
      );
  };
  m.customProgramCacheKey = () => "hero-skin";
  return m;
}
/** Things with a picture and baked shade. */
function clothMat(map: THREE.Texture, trim: string) {
  const m = new THREE.MeshStandardMaterial({ map, normalMap: weave(), roughness: 0.84, metalness: 0, envMapIntensity: 0.35, side: THREE.DoubleSide });
  m.normalScale.set(0.55, 0.55);
  const u = { trim: { value: new THREE.Color(trim) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace(...HEAD_VERT).replace(...BODY_VERT);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vK; uniform vec3 trim;")
      .replace("#include <map_fragment>", "#include <map_fragment>\n diffuseColor.rgb = mix( trim, diffuseColor.rgb, smoothstep( 0.20, 0.225, vK.y ) );\n diffuseColor.rgb *= mix( 0.38, 1.0, vK.x ) * ( 1.0 - 0.35 * exp( - pow( ( vK.y - 0.235 ) * 60.0, 2.0 ) ) );")
      // The cut edge and the far side of loose cloth sit in shade.
      .replace("#include <opaque_fragment>", "if ( ! gl_FrontFacing ) outgoingLight *= 0.45;\n float edge = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 4.0 ); outgoingLight += diffuseColor.rgb * edge * 0.22;\n#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => "hero-cloth";
  return m;
}
let _weave: THREE.Texture | null = null;
/** Knitted mesh, as bumps: one small tile everybody's cloth shares. */
function weave(): THREE.Texture {
  if (_weave) return _weave;
  const S = 64;
  const d = new Uint8Array(S * S * 4);
  const hgt = (x: number, y: number) => {
    const [u, v] = [(((x % S) + S) % S) / S, (((y % S) + S) % S) / S];
    const hole = (a: number, b: number) => Math.exp(-(((u - a) * 2.6) ** 2 + ((v - b) * 3.4) ** 2) * 9);
    return -(hole(0.25, 0.25) + hole(0.75, 0.75)) + 0.18 * Math.sin(v * Math.PI * 16);
  };
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const n = new THREE.Vector3((hgt(x - 1, y) - hgt(x + 1, y)) * 2.4, (hgt(x, y - 1) - hgt(x, y + 1)) * 2.4, 1).normalize();
      d.set([n.x * 127 + 128, n.y * 127 + 128, n.z * 127 + 128, 255], (y * S + x) * 4);
    }
  const t = (_weave = new THREE.DataTexture(d, S, S));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(150, 150);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
const eyePics = new Map<string, THREE.Texture>();
function eyePic(iris: string): THREE.Texture {
  const had = eyePics.get(iris);
  if (had) return had;
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const x = c.getContext("2d")!;
  const g0 = x.createRadialGradient(S / 2, S / 2, S * 0.12, S / 2, S / 2, S * 0.42);
  g0.addColorStop(0, "#e9e2da");
  g0.addColorStop(0.6, "#dccfc5");
  g0.addColorStop(1, "#b98a7c");
  x.fillStyle = g0;
  x.fillRect(0, 0, S, S);
  let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  x.lineWidth = 0.8;
  for (let i = 0; i < 46; i++) {
    let a = r() * 6.283;
    let q = S * (0.44 - r() * 0.05);
    x.strokeStyle = `rgba(150,50,40,${0.1 + r() * 0.18})`;
    x.beginPath();
    x.moveTo(S / 2 + Math.cos(a) * q, S / 2 + Math.sin(a) * q);
    for (let k = 0; k < 9; k++) {
      a += (r() - 0.5) * 0.09;
      q -= S * 0.022 * r();
      x.lineTo(S / 2 + Math.cos(a) * q, S / 2 + Math.sin(a) * q);
    }
    x.stroke();
  }
  const R = S * 0.128;
  const base = new THREE.Color(iris);
  const hex = (k: number) => `#${base.clone().multiplyScalar(k).getHexString()}`;
  const g = x.createRadialGradient(S / 2, S / 2, R * 0.3, S / 2, S / 2, R * 1.08);
  g.addColorStop(0, hex(0.7));
  g.addColorStop(0.35, hex(1.5));
  g.addColorStop(0.75, hex(0.95));
  g.addColorStop(0.93, "#120a07");
  g.addColorStop(1, "rgba(18,10,7,0)");
  x.fillStyle = g;
  x.beginPath();
  x.arc(S / 2, S / 2, R * 1.08, 0, 7);
  x.fill();
  for (let i = 0; i < 150; i++) {
    const a = r() * 6.283;
    x.strokeStyle = r() > 0.5 ? `rgba(255,190,120,${r() * 0.16})` : `rgba(0,0,0,${r() * 0.3})`;
    x.lineWidth = 0.7 + r();
    x.beginPath();
    x.moveTo(S / 2 + Math.cos(a) * R * 0.4, S / 2 + Math.sin(a) * R * 0.4);
    x.lineTo(S / 2 + Math.cos(a + 0.04) * R * (0.7 + r() * 0.25), S / 2 + Math.sin(a + 0.04) * R * (0.7 + r() * 0.25));
    x.stroke();
  }
  x.fillStyle = "#040303";
  x.beginPath();
  x.arc(S / 2, S / 2, R * 0.4, 0, 7);
  x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  eyePics.set(iris, t);
  return t;
}
function eyeMat(iris: string) {
  const m = new THREE.MeshStandardMaterial({ map: eyePic(iris), roughness: 0.07, metalness: 0, envMapIntensity: 1.1 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace(...HEAD_VERT).replace(...BODY_VERT);
    // The lids shade the ball, more at the top.
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vK;").replace("#include <map_fragment>", "#include <map_fragment>\n diffuseColor.rgb *= mix( 0.16, 0.92, smoothstep( 0.05, 0.75, vK.x ) ) * mix( 1.0, 0.5, smoothstep( 0.53, 0.64, vMapUv.y ) );");
  };
  m.customProgramCacheKey = () => "hero-eye";
  return m;
}
function cardMat(brow: string) {
  const m = new THREE.MeshStandardMaterial({ alphaMap: pics!.cards, transparent: true, depthWrite: false, roughness: 0.8, envMapIntensity: 0.3, side: THREE.DoubleSide, color: "#ffffff" });
  const u = { browC: { value: new THREE.Color(brow) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace(...HEAD_VERT).replace(...BODY_VERT);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vK; uniform vec3 browC;").replace("#include <alphamap_fragment>", "#include <alphamap_fragment>\n diffuseColor.rgb = mix( vec3( 0.006, 0.004, 0.003 ), browC * 0.8, vK.y ); diffuseColor.a = clamp( diffuseColor.a * 1.25, 0.0, 1.0 );");
  };
  m.customProgramCacheKey = () => "hero-card";
  return m;
}

// ── hair that grows: thin layers over the scalp, each a slice through the strands ───────────────────────────────

interface Growth {
  /** Longest strand, in heights (0.001 = about 2 mm). */
  len: number;
  layers: number;
  /** Strands across the head's picture. */
  many: number;
  /** 0 straight up, 1 tightly curled. */
  curl: number;
  /** Shorter toward the ears and neck: 1 = a skin fade. */
  fade: number;
  thick: number;
  /** How solid it looks from far away. */
  dens?: number;
}
export const GROWTH: Record<string, Growth> = {
  buzz: { len: 0.0016, layers: 5, many: 760, curl: 0.4, fade: 0.35, thick: 1 },
  short: { len: 0.0054, layers: 14, many: 520, curl: 1, fade: 1, thick: 1 },
  curly: { len: 0.0125, layers: 18, many: 300, curl: 1, fade: 0.95, thick: 1.1 },
  afro: { len: 0.027, layers: 24, many: 330, curl: 1, fade: 0.1, thick: 1.1 },
};
const BEARD: Record<string, Growth & { cut: number }> = {
  stubble: { len: 0.0008, layers: 3, many: 820, curl: 0.2, fade: 0, thick: 0.8, dens: 0.22, cut: 0.35 },
  goatee: { len: 0.0022, layers: 6, many: 700, curl: 0.7, fade: 0, thick: 1, cut: 0.3 },
  circle: { len: 0.0022, layers: 6, many: 700, curl: 0.7, fade: 0, thick: 1, cut: 0.3 },
  beard: { len: 0.0030, layers: 8, many: 660, curl: 0.8, fade: 0, thick: 1, cut: 0.3 },
  full: { len: 0.0062, layers: 12, many: 560, curl: 1, fade: 0, thick: 1.1, cut: 0.25 },
  huge: { len: 0.0125, layers: 16, many: 460, curl: 1, fade: 0, thick: 1.1, cut: 0.25 },
};
function grown(put: Put, which: "a" | "b", w: Growth): THREE.BufferGeometry | null {
  const d = parts!.skin;
  const mask = d[which];
  const ids = new Map<number, number>();
  const tri: number[] = [];
  for (let i = 0; i < d.ix.length; i += 3) {
    const t = [d.ix[i]!, d.ix[i + 1]!, d.ix[i + 2]!];
    if (Math.max(mask[t[0]!]!, mask[t[1]!]!, mask[t[2]!]!) < 12) continue;
    for (const k of t) {
      if (!ids.has(k)) ids.set(k, ids.size);
      tri.push(ids.get(k)!);
    }
  }
  if (!tri.length) return null;
  const g = new Shape();
  const v = [0, 0, 0];
  const keys = [...ids.keys()];
  for (let q = 1; q <= w.layers; q++) {
    const t = q / w.layers;
    const o = g.p.length / 3;
    for (const i of keys) {
      const [x, y, z] = [d.p[i * 3]! / 30000, d.p[i * 3 + 1]! / 30000, d.p[i * 3 + 2]! / 30000];
      const [nx, ny, nz] = [d.n[i * 3]! / 127, d.n[i * 3 + 1]! / 127, d.n[i * 3 + 2]! / 127];
      // A fade: nearly nothing by the ears and neck, full length on top.
      const up = which === "a" ? 1 - w.fade * (1 - smooth((y - 0.938 + (z < -0.01 ? 0.008 : 0)) / 0.036)) * 0.93 : 1;
      const L = w.len * up * (0.3 + 0.7 * (mask[i]! / 255));
      put(x + nx * L * t, y + ny * L * t + (which === "a" ? 0 : -L * t * 0.35), z + nz * L * t, d.bi, d.bw, i * 4, v);
      g.p.push(v[0]!, v[1]!, v[2]!);
      g.n.push(nx, ny, nz);
      g.uv.push(d.uv[i * 2]! / 20000, d.uv[i * 2 + 1]! / 20000);
      for (let k = 0; k < 4; k++) (g.bi.push(d.bi[i * 4 + k]!), g.bw.push(d.bw[i * 4 + k]!));
      g.k.push(t, mask[i]! / 255, up);
    }
    for (const k of tri) g.ix.push(k + o);
  }
  const geo = g.build();
  if (g.p.length / 3 > 65535) geo.setIndex(new THREE.Uint32BufferAttribute(g.ix, 1));
  return geo;
}
function hairMat(color: string, w: Growth, beard: boolean) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, envMapIntensity: 0.22, alphaToCoverage: true });
  const u = { many: { value: w.many }, curl: { value: w.curl }, thick: { value: w.thick }, dens: { value: w.dens ?? 1 }, growT: { value: pics!.grow }, which: { value: beard ? 1 : 0 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace(...HEAD_VERT).replace("#include <begin_vertex>", "#include <begin_vertex>\nvK = kk; vU = uv;").replace("varying vec3 vK;", "varying vec3 vK; varying vec2 vU;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vK; varying vec2 vU; uniform float many, curl, thick, dens, which; uniform sampler2D growT;${NOISE}`)
      .replace(
        "#include <map_fragment>",
        `float t = vK.x;
         vec2 q = vU * many;
         // Strands wander as they rise: curls.
         q += curl * 0.85 * t * ( vec2( vn( q * 0.55 + t * 2.3 ), vn( q * 0.55 + 31.0 - t * 2.1 ) ) - 0.5 ) * 2.2;
         vec2 id = floor( q ); vec2 f = fract( q ) - 0.5; vec2 r = h22( id );
         f -= ( r - 0.5 ) * 0.55;
         float tall = 0.45 + 0.55 * r.y; float clump = 0.5 + 0.5 * vn( vU * many * 0.17 ); tall *= mix( 0.7, 1.25, clump );
         vec2 gm = texture2D( growT, vU ).rg; float gk = mix( gm.x, gm.y, which ); float here = smoothstep( 0.30, 0.55, gk + ( r.x - 0.5 ) * 0.22 );
         float wide = 0.62 * thick * ( 1.0 - 0.72 * t / max( tall, 0.05 ) );
         float px = max( fwidth( vU.x ), fwidth( vU.y ) ) * many;
         float dd = length( f ); float strand = t > tall ? 0.0 : 1.0 - smoothstep( wide - 0.10 - px * 0.5, wide + px * 0.5, dd );
         float cover = ( 1.0 - smoothstep( clump - 0.16, clump + 0.16, t ) ) * dens;
         strand = mix( strand, cover, smoothstep( 0.35, 1.1, px ) );
         diffuseColor.a = strand * mix( here, smoothstep( 0.15, 0.7, gk ), smoothstep( 0.35, 1.1, px ) );
         if ( diffuseColor.a < 0.04 ) discard;
         // Deep between the strands is dark, tips catch light.
         diffuseColor.rgb *= mix( 0.30, 1.0, t ) * ( 0.75 + 0.5 * r.x ) * ( 0.35 + 1.3 * vn( vU * many * 0.24 ) );`,
      );
  };
  m.customProgramCacheKey = () => "hero-hair";
  return m;
}

// ── the uniform's picture ───────────────────────────────────────────────────

const A = 2048;
type Rect = [number, number, number, number];
const JERSEY: Rect = [0, 0, 2048, 1130];
const SHORTS: Rect = [0, 1140, 1390, 700];
const SHOE: Rect = [1400, 1140, 640, 700];
const BAND: Rect = [0, 1850, 2048, 90];
const into = (r: Rect) => (s: number, t: number): [number, number] => [(r[0] + 3 + clamp(s) * (r[2] - 6)) / A, 1 - (r[1] + 3 + (1 - clamp(t)) * (r[3] - 6)) / A];
export interface Kit {
  body: string;
  edge: string;
  ink: string;
  word: string;
  num: string;
  name: string;
  shoe: string;
  accent: string;
  sole: string;
  sock: string;
}
const shade = (hex: string, k: number) => {
  const c = new THREE.Color(hex);
  if (k <= 1) c.multiplyScalar(k);
  else c.lerp(new THREE.Color("#ffffff"), k - 1);
  return `#${c.getHexString()}`;
};
export function paintKit(k: Kit): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = cv.height = A;
  const c = cv.getContext("2d")!;
  const inside = ([x, y, w, h]: Rect, f: (w: number, h: number) => void) => {
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    c.translate(x, y);
    f(w, h);
    c.restore();
  };
  const stitch = (path: () => void, color: string) => {
    c.save();
    c.strokeStyle = color;
    c.lineWidth = 2;
    c.setLineDash([8, 5]);
    c.beginPath();
    path();
    c.stroke();
    c.restore();
  };
  /** Letters cut from twill and sewn on: an outline layer, a face layer, a stitch, a little thickness. */
  const sewn = (t: string, x: number, y: number, px: number, max: number, face: string, back: string | null) => {
    c.save();
    c.font = `900 ${px}px "Arial Narrow", "Helvetica Neue", ui-sans-serif, system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    c.shadowColor = "rgba(0,0,0,0.45)";
    c.shadowBlur = 5;
    c.shadowOffsetY = 3;
    if (back) {
      c.lineWidth = px * 0.13;
      c.strokeStyle = back;
      c.strokeText(t, x, y, max);
    }
    c.fillStyle = face;
    c.fillText(t, x, y, max);
    c.shadowColor = "transparent";
    c.lineWidth = 1.6;
    c.setLineDash([6, 4]);
    c.strokeStyle = "rgba(0,0,0,0.22)";
    c.strokeText(t, x, y, max);
    c.restore();
  };
  inside(JERSEY, (w, h) => {
    c.fillStyle = k.body;
    c.fillRect(0, 0, w, h);
    // Side panels, set in with a seam.
    for (const x of [0, w / 2, w]) {
      c.fillStyle = k.edge;
      c.fillRect(x - 66, 0, 132, h);
      c.fillStyle = shade(k.body, 0.86);
      c.fillRect(x - 48, 0, 96, h);
      for (const s of [-1, 1]) stitch(() => (c.moveTo(x + s * 74, 0), c.lineTo(x + s * 74, h)), "rgba(0,0,0,0.3)");
    }
    const out = k.edge === k.ink ? shade(k.body, 0.55) : k.edge;
    sewn(k.word, w * 0.25, h * 0.35, 118, 560, k.ink, out);
    sewn(k.num, w * 0.25, h * 0.61, 330, 430, k.ink, out);
    sewn(k.name, w * 0.75, h * 0.29, 96, 640, k.ink, null);
    sewn(k.num, w * 0.75, h * 0.6, 430, 560, k.ink, out);
  });
  inside(SHORTS, (w, h) => {
    c.fillStyle = k.body;
    c.fillRect(0, 0, w, h);
    for (const x of [0, w / 2, w]) {
      c.fillStyle = k.edge;
      c.fillRect(x - 58, 0, 116, h);
      c.fillStyle = shade(k.body, 0.86);
      c.fillRect(x - 40, 0, 80, h);
    }
    c.fillStyle = k.edge;
    c.fillRect(0, h - 34, w, 34);
    stitch(() => (c.moveTo(0, h - 40), c.lineTo(w, h - 40)), "rgba(0,0,0,0.35)");
  });
  inside(BAND, (w, h) => {
    c.fillStyle = k.edge;
    c.fillRect(0, 0, w, h);
    c.fillStyle = k.body;
    c.fillRect(0, h * 0.36, w, h * 0.28);
    c.fillStyle = "rgba(0,0,0,0.16)";
    for (let x = 0; x < w; x += 7) c.fillRect(x, 0, 2.5, h);
  });
  inside(SHOE, (w, h) => {
    const X = (v: number) => v * w;
    const Y = (v: number) => v * h;
    const lining = shade(k.accent, 0.55);
    c.fillStyle = k.shoe;
    c.fillRect(0, 0, w, h);
    // Knit upper.
    c.fillStyle = "rgba(0,0,0,0.10)";
    for (let y = 0; y < h; y += 7) for (let x = (y / 7) % 2 ? 4 : 0; x < w; x += 8) c.fillRect(x, y, 4, 3);
    // A panel that sweeps up from the toe to the heel on both sides.
    for (const s of [0, 1]) {
      c.save();
      if (s) {
        c.translate(w, 0);
        c.scale(-1, 1);
      }
      c.fillStyle = k.accent;
      c.beginPath();
      c.moveTo(X(0.05), Y(0.30));
      c.quadraticCurveTo(X(0.2), Y(0.52), X(0.40), Y(0.86));
      c.quadraticCurveTo(X(0.27), Y(0.80), X(0.19), Y(0.70));
      c.lineTo(X(0.02), Y(0.40));
      c.fill();
      c.restore();
    }
    // Toe cap.
    c.fillStyle = shade(k.shoe, 0.88);
    c.beginPath();
    c.ellipse(X(0.5), Y(1.0), X(0.24), Y(0.13), 0, 0, 7);
    c.fill();
    stitch(() => c.ellipse(X(0.5), Y(1.0), X(0.25), Y(0.14), 0, 3.3, 6.1), "rgba(0,0,0,0.4)");
    // Lining and tongue.
    c.fillStyle = lining;
    c.fillRect(X(0.2), Y(0.08), X(0.7), Y(0.36));
    c.fillStyle = shade(k.shoe, 0.8);
    c.fillRect(X(0.41), Y(0.48), X(0.18), Y(0.33));
    c.lineCap = "round";
    for (let i = 0; i < 7; i++) {
      const y = 0.52 + i * 0.042;
      const half = 0.13 - i * 0.009;
      c.strokeStyle = "rgba(0,0,0,0.4)";
      c.lineWidth = 15;
      c.beginPath();
      c.moveTo(X(0.5 - half), Y(y + 0.012));
      c.lineTo(X(0.5 + half), Y(y + (i % 2 ? 0.03 : 0)));
      c.stroke();
      c.strokeStyle = k.sole;
      c.lineWidth = 10;
      c.beginPath();
      c.moveTo(X(0.5 - half), Y(y));
      c.lineTo(X(0.5 + half), Y(y + (i % 2 ? 0.018 : -0.012)));
      c.stroke();
    }
    // Midsole all the way round, then the bottom.
    c.strokeStyle = k.sole;
    c.lineWidth = 44;
    c.beginPath();
    c.moveTo(X(0.0), Y(0.28));
    c.lineTo(X(0.15), Y(0.68));
    c.quadraticCurveTo(X(0.3), Y(0.99), X(0.5), Y(1.0));
    c.quadraticCurveTo(X(0.7), Y(0.99), X(0.85), Y(0.68));
    c.lineTo(X(1), Y(0.28));
    c.stroke();
    c.fillStyle = shade(k.accent, 0.8);
    c.fillRect(X(0.24), 0, X(0.76), Y(0.27));
    // Sock: ribbed.
    c.fillStyle = k.sock;
    c.fillRect(X(0.76), Y(0.845), X(0.24), Y(0.155));
    c.fillStyle = "rgba(0,0,0,0.13)";
    for (let x = 0.76; x < 1; x += 0.011) c.fillRect(X(x), Y(0.845), 2.5, Y(0.155));
  });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ── the man ─────────────────────────────────────────────────────────────────

export interface HeroLook {
  ap: Appearance;
  kit: Kit;
  build: Build;
  iris?: string;
}
/** Puts him on a skeleton. Returns his meshes and a way to throw him away. */
export function makeHero(ath: Athlete, l: HeroLook): { meshes: THREE.SkinnedMesh[]; dispose(): void } {
  const d = parts!;
  const put = shaper(l.build);
  const own: { dispose(): void }[] = [];
  const meshes: THREE.SkinnedMesh[] = [];
  const hang = (g: THREE.BufferGeometry, m: THREE.Material, shadow = true) => {
    const mesh = new THREE.SkinnedMesh(g, m);
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.layers.enable(1);
    ath.bindHeights(mesh);
    meshes.push(mesh);
    own.push(g, m);
    return mesh;
  };
  const g0 = new Shape();
  add(g0, d.skin, put, same);
  const top = l.ap.hair.style === "bald" ? null : (GROWTH[l.ap.hair.style] ?? GROWTH["short"]!);
  const low = l.ap.face.style === "none" ? null : (BEARD[l.ap.face.style] ?? BEARD["stubble"]!);
  hang(g0.build(), skinMat(l.ap.skin, l.ap.hair.color, top ? 0.97 : 0.1, low ? (l.ap.face.style === "stubble" ? 0.26 : 0.72) : 0.05));
  const g1 = new Shape();
  add(g1, d.eyes, put, same);
  hang(g1.build(), eyeMat(l.iris ?? "#4a2a16"), false);
  const g2 = new Shape();
  add(g2, d.cards, put, same);
  hang(g2.build(), cardMat(l.ap.hair.color), false).renderOrder = 2;
  const g3 = new Shape();
  add(g3, d.jersey, put, into(JERSEY));
  add(g3, d.shorts, put, into(SHORTS));
  add(g3, d.band, put, into(BAND));
  add(g3, d.shoes, put, into(SHOE));
  const map = paintKit(l.kit);
  own.push(map);
  hang(g3.build(), clothMat(map, l.kit.edge));
  for (const [w, which, color] of [[top, "a", l.ap.hair.color], [low, "b", l.ap.face.color]] as const) {
    const g = w && grown(put, which, w);
    if (g) hang(g, hairMat(color, w, which === "b"), false);
  }
  return {
    meshes,
    dispose() {
      for (const m of meshes) m.removeFromParent();
      for (const o of own) o.dispose();
    },
  };
}
