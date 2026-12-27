/**
 * Football's picture: the surfaces (normal and roughness maps made here, so nothing extra is downloaded), rounded-edge
 * shapes, the night-stadium reflections, and what happens to the picture after it is drawn: glow round the lights, blur
 * behind a close-up, and color grading. stage3d.ts and stadium3d.ts use it; basketball has its own.
 *
 * Everything after the drawing is done in one place (`Finish`) and in as few steps as possible, because on a phone
 * every full-screen step costs. How much of it runs is the level in pace.ts.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

import type { Tier } from "./pace";

// ---------------------------------------------------------------- surfaces

const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** Heights that wrap round at the edges. */
class Heights {
  a: Float32Array;
  constructor(readonly n: number, v = 0) {
    this.a = new Float32Array(n * n).fill(v);
  }
  at(x: number, y: number) {
    const m = this.n - 1;
    return this.a[(y & m) * this.n + (x & m)]!;
  }
  set(x: number, y: number, v: number) {
    const m = this.n - 1;
    this.a[(y & m) * this.n + (x & m)] = v;
  }
  /** Soft lumps, `cells` across. */
  lumps(cells: number, k: number, seed: number) {
    const r = rng(seed);
    const g = Array.from({ length: cells * cells }, () => r());
    const s = (t: number) => t * t * (3 - 2 * t);
    for (let y = 0; y < this.n; y++)
      for (let x = 0; x < this.n; x++) {
        const [u, v] = [(x / this.n) * cells, (y / this.n) * cells];
        const [i, j] = [Math.floor(u), Math.floor(v)];
        const [fu, fv] = [s(u - i), s(v - j)];
        const c = (a: number, b: number) => g[((j + b) % cells) * cells + ((i + a) % cells)]!;
        this.a[y * this.n + x]! += (((c(0, 0) * (1 - fu) + c(1, 0) * fu) * (1 - fv) + (c(0, 1) * (1 - fu) + c(1, 1) * fu) * fv) - 0.5) * k;
      }
    return this;
  }
}
/** Red and green: which way the surface leans. Blue: how high. Alpha: how rough. */
function surface(h: Heights, lean: number, rough: (v: number) => number): THREE.DataTexture {
  const n = h.n;
  const d = new Uint8Array(n * n * 4);
  const b = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const [dx, dy] = [(h.at(x - 1, y) - h.at(x + 1, y)) * lean, (h.at(x, y - 1) - h.at(x, y + 1)) * lean];
      const l = Math.hypot(dx, dy, 1);
      const v = h.at(x, y);
      d.set([b((dx / l) * 0.5 + 0.5), b((dy / l) * 0.5 + 0.5), b(v), b(rough(v))], (y * n + x) * 4);
    }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
type Name = "grass" | "leather" | "concrete" | "cloth" | "vinyl";
const made = new Map<Name, THREE.DataTexture>();
/** Made once and shared by every field: a new one starts with every down. */
function map(name: Name): THREE.DataTexture {
  const old = made.get(name);
  if (old) return old;
  const r = rng(name.length * 97 + 5);
  let t: THREE.DataTexture;
  if (name === "grass") {
    // Thousands of blades, each a little ridge leaning its own way.
    const h = new Heights(512, 0.1);
    for (let i = 0; i < 15000; i++) {
      let [x, y] = [r() * 512, r() * 512];
      const a = -Math.PI / 2 + (r() - 0.5) * 1.5;
      const [len, top] = [7 + r() * 12, 0.35 + r() * 0.6];
      for (let k = 0; k < len; k++) {
        const v = top * (0.35 + 0.65 * (k / len));
        const [i0, j0] = [Math.round(x), Math.round(y)];
        if (v > h.at(i0, j0)) h.set(i0, j0, v);
        if (v * 0.7 > h.at(i0 + 1, j0)) h.set(i0 + 1, j0, v * 0.7);
        x += Math.cos(a);
        y += Math.sin(a);
      }
    }
    t = surface(h, 1.5, (v) => 0.95 - v * 0.38);
  } else if (name === "leather") {
    // Pebbles: raised dots close together.
    const h = new Heights(256, 0.12);
    const cell = 10.24;
    for (let j = 0; j < 25; j++)
      for (let i = 0; i < 25; i++) {
        const [cx, cy, R] = [(i + 0.5 + (j % 2) * 0.5 + (r() - 0.5) * 0.35) * cell, (j + 0.5 + (r() - 0.5) * 0.35) * cell, 4.3 + r() * 1.1];
        for (let y = -6; y <= 6; y++)
          for (let x = -6; x <= 6; x++) {
            const q = 1 - (x * x + y * y) / (R * R);
            const [px, py] = [Math.round(cx + x), Math.round(cy + y)];
            if (q > 0) h.set(px, py, Math.max(h.at(px, py), 0.12 + 0.75 * Math.sqrt(q)));
          }
      }
    t = surface(h, 2.2, (v) => 0.72 - v * 0.3);
  } else if (name === "concrete") {
    const h = new Heights(256, 0.5).lumps(4, 0.35, 3).lumps(16, 0.2, 4).lumps(64, 0.16, 5).lumps(128, 0.12, 6);
    // Form lines, the way poured panels meet.
    for (let i = 0; i < 256; i++) for (const k of [0, 1]) (h.set(k, i, 0.1), h.set(i, k, 0.1));
    t = surface(h, 2.4, (v) => 0.72 + v * 0.26);
  } else if (name === "cloth") {
    const h = new Heights(64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) h.set(x, y, 0.5 + 0.25 * Math.sin((x / 64) * Math.PI * 16) * ((y >> 2) % 2 ? 1 : -1) + 0.2 * Math.cos((y / 64) * Math.PI * 32));
    t = surface(h, 0.9, (v) => 0.92 - v * 0.14);
  } else {
    const h = new Heights(128, 0.5).lumps(32, 0.3, 8).lumps(64, 0.3, 9);
    t = surface(h, 0.8, (v) => 0.38 + v * 0.2);
  }
  t.name = name;
  made.set(name, t);
  return t;
}
/** A field is going away: let go of its copies of the maps (the pictures themselves are kept for the next one). */
export const releaseMaps = () => made.forEach((t) => t.dispose());

/** A physically based surface with one of the maps above worked in, `times` across each way. */
export function pbr(name: Name, o: THREE.MeshStandardMaterialParameters, times: number | readonly [number, number] = 1, lean = 1): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...o });
  const t = map(name);
  // (Its own copy of the repeat, sharing the one picture.)
  const rep = new THREE.Vector2(...(typeof times === "number" ? [times, times] : times));
  m.normalMap = t;
  m.normalScale.set(lean, lean);
  const k = o.roughness ?? 1;
  m.onBeforeCompile = (sh) => {
    sh.uniforms["uTimes"] = { value: rep };
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec2 uTimes; vec4 srf;")
      .replace("#include <roughnessmap_fragment>", `srf = texture2D( normalMap, vNormalMapUv * uTimes ); float roughnessFactor = clamp( srf.a * ${k.toFixed(3)}, 0.04, 1.0 );`)
      .replace("#include <normal_fragment_maps>", "vec2 sn = ( srf.xy * 2.0 - 1.0 ) * normalScale; normal = normalize( tbn * vec3( sn, sqrt( max( 0.05, 1.0 - dot( sn, sn ) ) ) ) );");
  };
  m.customProgramCacheKey = () => `fb-pbr-${k.toFixed(3)}`;
  return m;
}

/**
 * Turf: the painted field with real blades worked into it. The blades lean, so the grass catches the floodlights and
 * the mowed stripes come from the way each one was rolled, as they do on a real field; white paint sits on the tips.
 */
export function turfMaterial(paint: THREE.Texture | null, color = 0xffffff): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: paint, color, roughness: 0.9, metalness: 0, envMapIntensity: 0.55 });
  m.defines = { ...m.defines, BLADES: "1" };
  m.onBeforeCompile = (sh) => {
    sh.uniforms["uGrass"] = { value: map("grass") };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vTurf;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvTurf = position.xy;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vTurf;\nuniform sampler2D uGrass;\nvec4 gA, gB; float onPaint;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        gA = texture2D( uGrass, vTurf * 0.36 );
        gB = texture2D( uGrass, vTurf.yx * 0.094 + 0.37 );
        float big = texture2D( uGrass, vTurf * 0.0113 + 0.11 ).b + texture2D( uGrass, vTurf.yx * 0.031 ).b;
        float low = min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) );
        onPaint = smoothstep( 0.3, 0.62, low );
        // Down between the blades it is dark; the tips are lighter and yellower.
        float tip = gA.b * 0.62 + gB.b * 0.38;
        vec3 deep = diffuseColor.rgb * mix( vec3( 0.42, 0.5, 0.42 ), vec3( 1.5, 1.42, 1.18 ), smoothstep( 0.12, 0.8, tip ) );
        diffuseColor.rgb = mix( deep * ( 0.86 + 0.2 * big ), diffuseColor.rgb * ( 0.76 + 0.34 * tip ), onPaint );`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix( 0.62 + 0.36 * gA.a, 0.74, onPaint );")
      .replace(
        "#include <normal_fragment_maps>",
        `#ifdef BLADES
        {
          float far = length( vViewPosition );
          vec2 lean = ( gA.xy * 2.0 - 1.0 ) * smoothstep( 52.0, 6.0, far ) * 0.85 + ( gB.xy * 2.0 - 1.0 ) * 0.5 * smoothstep( 90.0, 20.0, far );
          lean *= mix( 1.0, 0.5, onPaint );
          // Five yards one way, five the other.
          lean.y += ( mod( floor( ( vTurf.y + 60.0 ) / 5.0 ), 2.0 ) * 2.0 - 1.0 ) * 0.11;
          vec3 e = normalize( ( viewMatrix * vec4( 1.0, 0.0, 0.0, 0.0 ) ).xyz ), f = normalize( ( viewMatrix * vec4( 0.0, 0.0, -1.0, 0.0 ) ).xyz );
          normal = normalize( normal + e * lean.x + f * lean.y );
        }
        #endif`,
      );
  };
  m.customProgramCacheKey = () => "fb-turf";
  return m;
}

/** A box whose edges are rounded off, so they catch the light the way a real one's do. */
export const bevel = (w: number, h: number, d: number, r = 0.04, steps = 2) => new RoundedBoxGeometry(w, h, d, steps, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

/** Rounds off how light falls on a low-detail shape: corners that meet at one spot share one direction. */
export function rounded(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.getAttribute("position");
  const n = g.getAttribute("normal") as THREE.BufferAttribute;
  const sum = new Map<string, [number, number, number]>();
  const key = (i: number) => `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`;
  for (let i = 0; i < p.count; i++) {
    const s = sum.get(key(i)) ?? [0, 0, 0];
    sum.set(key(i), [s[0] + n.getX(i), s[1] + n.getY(i), s[2] + n.getZ(i)]);
  }
  for (let i = 0; i < p.count; i++) {
    const s = sum.get(key(i))!;
    const l = Math.hypot(...s) || 1;
    n.setXYZ(i, s[0] / l, s[1] / l, s[2] / l);
  }
  n.needsUpdate = true;
  return g;
}

/**
 * Football cloth on the modelled player (athlete/hero.ts paints him; this only adds to it, so basketball is untouched):
 * folds in the jersey and pants that move the light around, and a satin sheen on the pants. If the player's own shader
 * is ever rewritten and these lines aren't found, he simply goes without.
 */
export function footballCloth(root: THREE.Object3D) {
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (!m || Array.isArray(m) || !m.isMeshStandardMaterial || !m.customProgramCacheKey().startsWith("hero-body")) return;
    const [paint, key] = [m.onBeforeCompile, m.customProgramCacheKey()];
    m.onBeforeCompile = function (this: THREE.Material, sh, r) {
      paint.call(this, sh, r);
      const at = "normal = normalize( tbn * mapNn );";
      const end = "diffuseColor.rgb = col;";
      if (!sh.fragmentShader.includes(at) || !sh.fragmentShader.includes(end) || !sh.fragmentShader.includes("float vn(")) return;
      sh.fragmentShader = sh.fragmentShader
        .replace("float under( float x", "float fold = 0.0; float under( float x")
        .replace(
          end,
          `if ( kind == 8 || kind == 2 || kind == 7 ) {
          // Long creases across, broken up by smaller ones.
          vec2 f = vMapUv * ( kind == 8 ? vec2( 3.2, 4.2 ) : vec2( 9.0, 15.0 ) );
          float w = vn( f * 0.45 + 3.1 );
          float a = vn( f + w * 2.6 ), b = vn( f * 2.1 + 7.7 );
          fold = kind == 8 ? ( a * 0.8 + b * 0.25 ) * 0.011 : ( abs( a - 0.5 ) * 1.5 + b * 0.32 ) * 0.0085;
          col *= mix( kind == 8 ? 0.93 : 0.88, 1.02, smoothstep( 0.0, 0.42, abs( a - 0.5 ) * 1.5 + b * 0.3 ) );
          if ( kind == 8 ) rough = 0.5;
        }
        ${end}`,
        )
        .replace(
          at,
          `${at}
        if ( fold != 0.0 ) {
          vec3 dx = dFdx( - vViewPosition ), dy = dFdy( - vViewPosition );
          vec3 r1 = cross( dy, normal ), r2 = cross( normal, dx );
          float det = dot( dx, r1 );
          vec3 g = sign( det ) * ( dFdx( fold ) * r1 + dFdy( fold ) * r2 );
          normal = normalize( abs( det ) * normal - g * 3.0 * smoothstep( 40.0, 12.0, length( vViewPosition ) ) );
        }`,
        );
    };
    m.customProgramCacheKey = () => `${key}-fb`;
    m.needsUpdate = true;
  });
}

/** The beam under a bank of floodlights: brightest at the lamps, gone before it reaches the grass, with no hard edge. */
export function beamMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: "varying float vDown; varying vec3 vN, vV; void main() { vDown = uv.y; vec4 p = modelViewMatrix * vec4( position, 1.0 ); vN = normalMatrix * normal; vV = - p.xyz; gl_Position = projectionMatrix * p; }",
    fragmentShader: "varying float vDown; varying vec3 vN, vV; void main() { float e = abs( dot( normalize( vN ), normalize( vV ) ) ); gl_FragColor = vec4( vec3( 0.8, 0.88, 1.0 ) * 0.085 * pow( clamp( vDown, 0.0, 1.0 ), 2.4 ) * smoothstep( 0.05, 0.9, e ), 1.0 ); }",
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

/** What shiny things reflect: a dark sky, banks of floodlights, the glowing boards, a full house and the grass. */
export function nightRoom(renderer: THREE.WebGLRenderer): THREE.Texture {
  const s = new THREE.Scene();
  const add = (g: THREE.BufferGeometry, color: number, k: number, x = 0, y = 0, z = 0, side: THREE.Side = THREE.BackSide) => {
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side }));
    m.position.set(x, y, z);
    s.add(m);
    return m;
  };
  add(new THREE.SphereGeometry(100, 24, 16), 0x2a3a63, 0.55);
  add(new THREE.CylinderGeometry(70, 40, 34, 32, 1, true), 0x39415a, 0.6, 0, 14);
  add(new THREE.CylinderGeometry(41, 41, 2.2, 32, 1, true), 0xbfd2ff, 1.6, 0, -1.5);
  add(new THREE.CylinderGeometry(56, 56, 2, 32, 1, true), 0xcfdcff, 1.2, 0, 14);
  add(new THREE.CircleGeometry(60, 32), 0x3f6a34, 0.5, 0, -3, 0, THREE.DoubleSide).rotation.x = -Math.PI / 2;
  for (const sx of [-1, 1]) for (const z of [-45, -16, 16, 45]) add(new THREE.BoxGeometry(2, 5, 15), 0xfff4dc, 34, sx * 56, 40, z, THREE.FrontSide);
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(s, 0.012).texture;
  pm.dispose();
  s.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) (m.geometry.dispose(), (m.material as THREE.Material).dispose());
  });
  return t;
}

// ---------------------------------------------------------------- after the drawing

const VERT = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }";
const pass = (frag: string, uniforms: Record<string, unknown>, blend: THREE.Blending = THREE.NoBlending) =>
  new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: `varying vec2 vUv;\n${frag}`,
    uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])),
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    blending: blend,
    transparent: blend !== THREE.NoBlending,
  });

/** A close-up: how far away the man in focus is (0 = not a close-up), and how much blur (0 to 1). */
export interface Focus {
  at: number;
  k: number;
}

export class Finish {
  private scene: THREE.WebGLRenderTarget | null = null;
  private steps: THREE.WebGLRenderTarget[] = [];
  private depth: THREE.WebGLRenderTarget | null = null;
  private soft: THREE.WebGLRenderTarget | null = null;
  private quad = new FullScreenQuad();
  private flat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  private size = new THREE.Vector2(1, 1);
  private tier: Tier;
  private kind: THREE.TextureDataType;
  /** The light parts of the picture, a little at a time so one bright dot doesn't flicker. */
  private bright = pass(
    `uniform sampler2D t; uniform vec2 px;
    vec3 tap( vec2 o ) { vec3 c = min( texture2D( t, vUv + o * px ).rgb, vec3( 24.0 ) ); float l = max( c.r, max( c.g, c.b ) ); float k = clamp( l - 1.25, 0.0, 1.1 ); c *= max( k * k / 2.2, l - 1.8 ) / max( l, 1e-4 ); return c / ( 1.0 + 0.25 * l ); }
    void main() { gl_FragColor = vec4( ( tap( vec2( -1.0, -1.0 ) ) + tap( vec2( 1.0, -1.0 ) ) + tap( vec2( -1.0, 1.0 ) ) + tap( vec2( 1.0, 1.0 ) ) ) * 0.25, 1.0 ); }`,
    { t: null, px: new THREE.Vector2() },
  );
  private down = pass(
    `uniform sampler2D t; uniform vec2 px;
    void main() { vec4 c = texture2D( t, vUv ) * 4.0; c += texture2D( t, vUv + px * vec2( -1.0, -1.0 ) ) + texture2D( t, vUv + px * vec2( 1.0, -1.0 ) ) + texture2D( t, vUv + px * vec2( -1.0, 1.0 ) ) + texture2D( t, vUv + px ); gl_FragColor = c / 8.0; }`,
    { t: null, px: new THREE.Vector2() },
  );
  private up = pass(
    `uniform sampler2D t; uniform vec2 px; uniform float k;
    void main() { vec4 c = texture2D( t, vUv + px * vec2( -2.0, 0.0 ) ) + texture2D( t, vUv + px * vec2( 2.0, 0.0 ) ) + texture2D( t, vUv + px * vec2( 0.0, 2.0 ) ) + texture2D( t, vUv + px * vec2( 0.0, -2.0 ) );
    c += 2.0 * ( texture2D( t, vUv + px * vec2( -1.0, 1.0 ) ) + texture2D( t, vUv + px ) + texture2D( t, vUv + px * vec2( 1.0, -1.0 ) ) + texture2D( t, vUv - px ) ); gl_FragColor = c / 12.0 * k; }`,
    { t: null, px: new THREE.Vector2(), k: 1 },
    THREE.AdditiveBlending,
  );
  /** Blur by distance from the man in focus. Alpha says how blurred each spot is. */
  private lens = pass(
    `#include <packing>
    uniform sampler2D t, d; uniform vec2 px; uniform float near, far, at, k;
    float away( vec2 u ) { return - perspectiveDepthToViewZ( unpackRGBAToDepth( texture2D( d, u ) ), near, far ); }
    float coc( float z ) { float o = z - at; return k * ( o > 0.0 ? smoothstep( 1.6, 26.0, o ) : smoothstep( 1.4, 4.5, - o ) ); }
    void main() {
      float z0 = away( vUv ), c0 = coc( z0 ); vec3 sum = min( texture2D( t, vUv ).rgb, vec3( 12.0 ) ); float w = 1.0, most = c0;
      for ( int i = 1; i < 23; i ++ ) {
        float r = sqrt( float( i ) / 22.0 ), a = float( i ) * 2.399963; vec2 u = vUv + vec2( cos( a ), sin( a ) ) * r * 11.0 * px;
        float z = away( u ), c = coc( z );
        // Something sharp never smears into what is behind it; something blurred in front spreads over it.
        float g = z < z0 - 0.6 ? smoothstep( r - 0.25, r, c ) : smoothstep( r - 0.25, r, min( c, max( c0, 0.02 ) ) );
        sum += min( texture2D( t, u ).rgb, vec3( 12.0 ) ) * g; w += g; if ( z < z0 - 0.6 ) most = max( most, c * g );
      }
      gl_FragColor = vec4( sum / w, most );
    }`,
    { t: null, d: null, px: new THREE.Vector2(), near: 0.5, far: 600, at: 10, k: 1 },
  );
  /**
   * The last step: glow and blur go in, then the picture is graded. Film curve, cool shadows and warm lights, greens
   * pulled back from neon so the uniforms are the strongest color on the field, corners a touch darker, and a grain too
   * fine to see that stops the night sky from banding.
   */
  private grade = pass(
    `uniform sampler2D t, glow, soft; uniform float glowK, softOn, expo, seed; uniform vec2 res;
    vec3 film( vec3 c ) {
      const mat3 a = mat3( 0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777 );
      const mat3 b = mat3( 1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602 );
      c = a * ( c * expo / 0.6 ); c = ( c * ( c + 0.0245786 ) - 0.000090537 ) / ( c * ( 0.983729 * c + 0.4329510 ) + 0.238081 ); return clamp( b * c, 0.0, 1.0 );
    }
    void main() {
      vec3 c = texture2D( t, vUv ).rgb;
      if ( softOn > 0.5 ) { vec2 o = 2.6 / res; vec4 s = 0.25 * ( texture2D( soft, vUv + o ) + texture2D( soft, vUv - o ) + texture2D( soft, vUv + vec2( o.x, - o.y ) ) + texture2D( soft, vUv + vec2( - o.x, o.y ) ) ); c = mix( c, s.rgb, smoothstep( 0.04, 0.3, s.a ) ); }
      if ( glowK > 0.0 ) c += texture2D( glow, vUv ).rgb * glowK;
      vec2 q = vUv - 0.5; c *= 1.0 - dot( q, q ) * 0.42;
      c = film( c );
      float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
      // Greens: less neon, a little warmer and deeper.
      float g = smoothstep( 0.0, 0.16, c.g - max( c.r, c.b ) );
      c = mix( c, mix( vec3( l ), c, 0.8 ) * vec3( 1.05, 0.95, 0.86 ), g );
      // Cool in the shade, warm in the light.
      c *= mix( vec3( 0.93, 0.99, 1.1 ), vec3( 1.025, 1.0, 0.955 ), smoothstep( 0.02, 0.55, l ) );
      c = mix( vec3( l ), c, 1.06 );
      c = clamp( c, 0.0, 1.0 );
      c = mix( c * 12.92, 1.055 * pow( c, vec3( 1.0 / 2.4 ) ) - 0.055, step( 0.0031308, c ) );
      // A gentle S: deeper darks, the whites left alone.
      c = mix( c, c * c * ( 3.0 - 2.0 * c ), 0.2 );
      c += ( fract( sin( dot( vUv * res + seed, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - 0.5 ) * 0.012;
      gl_FragColor = vec4( c, 1.0 );
    }`,
    { t: null, glow: null, soft: null, glowK: 0.5, softOn: 0, expo: 1, seed: 0, res: new THREE.Vector2(1, 1) },
  );

  constructor(private readonly renderer: THREE.WebGLRenderer, tier: Tier) {
    this.tier = tier;
    // Bright lights need more than the usual 0 to 1 of a picture. (A phone that can't store that still gets the rest.)
    this.kind = renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float") ? THREE.HalfFloatType : THREE.UnsignedByteType;
  }
  /** Another finish for the picture (the arcade look's): GLSL that takes the light in `c` to the color on the screen. */
  /** The grade as it was written, and the finish that is on it now. */
  private plain = "";
  private finished = "";
  regrade(finish: string) {
    // (The field is kept from game to game and asked at every one. Written over what was there last time, the text grew by a line each time: a new
    // program compiled at every game, and every old one kept.)
    if (finish === this.finished) return;
    this.finished = finish;
    const f = (this.plain ||= this.grade.fragmentShader);
    const [a, b] = [f.indexOf("vec2 q = vUv - 0.5;"), f.indexOf("c += ( fract( sin(")];
    this.grade.dispose();
    this.grade.fragmentShader = f.slice(0, a) + finish + "\n" + f.slice(b);
    this.grade.needsUpdate = true;
  }
  private target(w: number, h: number, o: THREE.RenderTargetOptions = {}) {
    const t = new THREE.WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), { type: this.kind, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false, ...o });
    return t;
  }
  private drop() {
    for (const t of [this.scene, this.depth, this.soft, ...this.steps]) t?.dispose();
    this.scene = this.depth = this.soft = null;
    this.steps = [];
  }
  /** Size in real pixels. */
  resize(w: number, h: number, tier = this.tier) {
    if (w === this.size.x && h === this.size.y && tier === this.tier && this.scene) return;
    this.drop();
    this.size.set(w, h);
    this.tier = tier;
    this.scene = this.target(w, h, { depthBuffer: true, samples: Math.min(tier.edges, this.renderer.capabilities.maxSamples) });
    for (let i = 0; i < tier.glow; i++) this.steps.push(this.target(w / 2 ** (i + 2), h / 2 ** (i + 2)));
  }
  private run(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.renderer.setRenderTarget(to);
    this.quad.render(this.renderer);
  }
  private readonly hidden: THREE.Object3D[] = [];
  /** What the scene is drawn into first: a paint built ahead has to be built for this, not for the screen. */
  get first(): THREE.WebGLRenderTarget | null {
    return this.scene;
  }
  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, focus: Focus, exposure: number, glow: number, clock: number) {
    const r = this.renderer;
    const from = this.scene;
    if (!from) return;
    r.info.reset();
    r.setRenderTarget(from);
    r.render(scene, camera);
    // What the scene cost, before the full-screen steps below are counted.
    this.cost = { draws: r.info.render.calls, triangles: r.info.render.triangles };
    const clears = r.autoClear;
    r.autoClear = false;
    const g = this.grade.uniforms as Record<string, { value: unknown }>;
    const px = (m: THREE.ShaderMaterial, t: THREE.WebGLRenderTarget, k = 1) => (m.uniforms["px"]!.value as THREE.Vector2).set(k / t.width, k / t.height);
    // Blur, only on a close-up: how far everything is, then a lens-shaped smear.
    const blur = this.tier.blur && focus.k > 0.02 && focus.at > 0;
    if (blur) {
      this.depth ??= this.target(this.size.x / 3, this.size.y / 3, { type: THREE.UnsignedByteType, depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      this.soft ??= this.target(this.size.x / 2, this.size.y / 2);
      scene.traverseVisible((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if ((o as THREE.Sprite).isSprite || (o as THREE.Points).isPoints || (m && !Array.isArray(m) && m.transparent)) this.hidden.push(o);
      });
      for (const o of this.hidden) o.visible = false;
      const [shade, color, a] = [r.shadowMap.autoUpdate, r.getClearColor(new THREE.Color()), r.getClearAlpha()];
      r.shadowMap.autoUpdate = false;
      scene.overrideMaterial = this.flat;
      r.setClearColor(0xffffff, 1);
      r.setRenderTarget(this.depth);
      r.clear();
      r.render(scene, camera);
      scene.overrideMaterial = null;
      r.setClearColor(color, a);
      r.shadowMap.autoUpdate = shade;
      for (const o of this.hidden) o.visible = true;
      this.hidden.length = 0;
      const u = this.lens.uniforms as Record<string, { value: unknown }>;
      u["t"]!.value = from.texture;
      u["d"]!.value = this.depth.texture;
      u["near"]!.value = camera.near;
      u["far"]!.value = camera.far;
      u["at"]!.value = focus.at;
      u["k"]!.value = focus.k;
      // The same blur on any phone, whatever its pixels.
      (u["px"]!.value as THREE.Vector2).set(this.size.y / 780 / this.size.x, 1 / 780);
      this.run(this.lens, this.soft);
    }
    if (this.steps.length) {
      const s = this.steps;
      this.bright.uniforms["t"]!.value = from.texture;
      px(this.bright, from);
      this.run(this.bright, s[0]!);
      for (let i = 1; i < s.length; i++) {
        this.down.uniforms["t"]!.value = s[i - 1]!.texture;
        px(this.down, s[i - 1]!);
        this.run(this.down, s[i]!);
      }
      for (let i = s.length - 1; i > 0; i--) {
        this.up.uniforms["t"]!.value = s[i]!.texture;
        px(this.up, s[i]!);
        this.run(this.up, s[i - 1]!);
      }
      g["glow"]!.value = s[0]!.texture;
    }
    g["t"]!.value = from.texture;
    g["soft"]!.value = blur ? this.soft!.texture : null;
    g["softOn"]!.value = blur ? 1 : 0;
    g["glowK"]!.value = this.steps.length ? glow / this.steps.length : 0;
    g["expo"]!.value = exposure;
    g["seed"]!.value = (clock * 61) % 97;
    (g["res"]!.value as THREE.Vector2).copy(this.size);
    this.run(this.grade, null);
    r.autoClear = clears;
  }
  cost = { draws: 0, triangles: 0 };
  dispose() {
    this.drop();
    for (const m of [this.bright, this.down, this.up, this.lens, this.grade, this.flat]) m.dispose();
    this.quad.dispose();
  }
}
