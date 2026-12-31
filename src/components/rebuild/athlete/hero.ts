/**
 * The new player: one modelled man on the same 25 joints as athlete.ts, so every recorded move works on him unchanged. His
 * face is blended from stored shapes, his skin, eyes, brows and tattoos are painted by one shader together with his
 * uniform and gear (one draw), and his hair and beard are grown over it (one more). Made by scripts/athlete/hero.
 *
 * Three levels of detail: 0 the menus, 1 the man you play, 2 everybody else. Colors in here are paint, not app theme, so
 * they are fixed values. Lengths are heights.
 */
import { oldInk } from "./arcade-ink";
import * as THREE from "three";
import { EDGE, EDGE_GLSL } from "./edge";
import type { GearPick } from "@/lib/career/contract";
import type { Appearance } from "@/lib/rebuild/nba/play/appearance";
import { type Athlete, type Build, shaper, fingerSkin, hostOf } from "./athlete";
import { BONES } from "./athlete-data";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { arcadeReady, arcadeSteps, loadArcade, makeArcade } from "./arcade";
import { BROW_WINDOW, HERO_FILES, HERO_LEVELS, HERO_SHAPES } from "./hero-data";
import { bandOf, sockTop, tailor, wearGear } from "./hero-gear";
import { type FootballKit, helmet, letterJersey, skinUnder } from "./hero-football";
import { growHair, HAIR_GLSL, hairMap, hairMaterial, mapUniforms, NOISE } from "./hero-hair";
import { fleshOf, heroOf, weightsOf } from "./hero-look";
import { clamp, KIND, type Part, Sheet, Skull } from "./hero-mesh";

export type Level = 0 | 1 | 2;
interface Shaped extends Part {
  /** Each stored face shape: which corners, how far. */
  shapes: { at: Uint16Array; d: Int8Array; k: number }[];
  /** The skin tied to finger joints too, for a skeleton that has them (docs/skeleton.md). */
  hands?: { bi: Uint8Array; bw: Uint8Array };
}
type Parts = Record<string, Shaped>;
const men: (Parts | undefined)[] = [];
const waits: (Promise<void> | undefined)[] = [];
interface Pics {
  skin: THREE.Texture;
  relief: THREE.Texture;
  brows: THREE.Texture;
  ink: THREE.Texture | null;
  locks: THREE.Texture | null;
}
/** Big pictures for the menus, small ones for games. */
const pics: (Pics | undefined)[] = [];
const picWait: (Promise<void> | undefined)[] = [];
let lashPic: THREE.Texture | null = null;
const FILES = HERO_FILES as Record<string, string>;
const url = (k: string) => `/rebuild-data/hero/${FILES[k]}`;

export const heroReady = (level: Level = 1, football = false) => (arcadeOn() ? arcadeReady(level, football) : !!men[level] && !!pics[level ? 1 : 0]);
export function loadHero(level: Level = 1, football = false): Promise<void> {
  if (arcadeOn()) return loadArcade(level, football);
  const big = level ? 1 : 0;
  picWait[big] ??= (async () => {
    const tl = new THREE.TextureLoader();
    const [skin, relief, brows, ink, locks, lash] = await Promise.all([tl.loadAsync(url(big ? "skin1k" : "skin")), tl.loadAsync(url(big ? "relief1k" : "relief")), tl.loadAsync(url("brows")), FILES["ink"] ? tl.loadAsync(url("ink")) : null, FILES["locks"] ? tl.loadAsync(url("locks")) : null, big ? null : tl.loadAsync(url("cards"))]);
    skin.colorSpace = THREE.SRGBColorSpace;
    for (const t of [skin, relief, brows, ink, locks, lash]) if (t) t.anisotropy = 4;
    lashPic ??= lash;
    pics[big] = { skin, relief, brows, ink, locks };
  })().catch((e) => {
    picWait[big] = undefined;
    throw e;
  });
  waits[level] ??= fetch(url(`man${level}`))
    .then((r) => {
      if (!r.ok) throw new Error(`hero ${r.status}`);
      return r.arrayBuffer();
    })
    .then((b) => void (men[level] = decode(b, level)))
    .catch((e) => {
      waits[level] = undefined;
      throw e;
    });
  return Promise.all([picWait[big], waits[level]]).then(() => undefined);
}
function decode(bin: ArrayBuffer, level: Level): Parts {
  const out: Parts = {};
  for (const [name, { v, t, at, m }] of Object.entries(HERO_LEVELS[level]!)) {
    let o = at;
    const cut = (n: number) => bin.slice(o, (o += n));
    const p = new Int16Array(cut(v * 6));
    const uv = new Int16Array(cut(v * 4));
    const ix = new Uint16Array(cut(t * 6));
    const n = new Int8Array(cut(v * 3));
    const rest = Float32Array.from(p, (x) => x / 30000);
    const d: Shaped = { v, rest, pos: rest, nor: Float32Array.from(n, (x) => x / 127), uv: Float32Array.from(uv, (x) => x / 20000), ix, bi: new Uint8Array(cut(v * 4)), bw: new Uint8Array(cut(v * 4)), ao: new Uint8Array(cut(v)), a: new Uint8Array(cut(v)), b: new Uint8Array(cut(v)), shapes: [] };
    if (m !== undefined) {
      o = m;
      for (let k = 0; k < HERO_SHAPES.length; k++) {
        const [cnt] = new Uint32Array(cut(4));
        const [s] = new Float32Array(cut(4));
        const ids = new Uint16Array(cut(cnt! * 2));
        d.shapes.push({ at: ids, d: new Int8Array(cut(cnt! * 3)), k: s! / 127 });
        o += (4 - ((o - m) % 4)) % 4;
      }
    }
    if (name === "skin") {
      d.hands = { bi: Uint8Array.from(d.bi), bw: Uint8Array.from(d.bw) };
      fingerSkin(v, (i, k) => rest[i * 3 + k]!, d.hands.bi, d.hands.bw, "eased");
    }
    out[name] = d;
  }
  return out;
}

/** Corners that are the same place (a part is cut where its picture is), for smooth shading after his face changes. */
const welds = new WeakMap<Part, Uint16Array>();
function weld(d: Part): Uint16Array {
  let w = welds.get(d);
  if (!w) {
    w = new Uint16Array(d.v);
    const seen = new Map<string, number>();
    for (let i = 0; i < d.v; i++) {
      const k = `${Math.round(d.rest[i * 3]! * 3e4)},${Math.round(d.rest[i * 3 + 1]! * 3e4)},${Math.round(d.rest[i * 3 + 2]! * 3e4)}`;
      if (!seen.has(k)) seen.set(k, i);
      w[i] = seen.get(k)!;
    }
    welds.set(d, w);
  }
  return w;
}
/** The part with his own face. */
function withFace(d: Shaped, w: Partial<Record<string, number>>, shade: boolean): Part {
  const on = HERO_SHAPES.flatMap((k, i) => (w[k] ? [[d.shapes[i]!, w[k]!] as const] : []));
  if (!on.length || !d.shapes.length) return d;
  const pos = d.rest.slice();
  for (const [s, k] of on) {
    const f = s.k * k;
    for (let j = 0; j < s.at.length; j++) {
      const i = s.at[j]! * 3;
      pos[i] = pos[i]! + s.d[j * 3]! * f;
      pos[i + 1] = pos[i + 1]! + s.d[j * 3 + 1]! * f;
      pos[i + 2] = pos[i + 2]! + s.d[j * 3 + 2]! * f;
    }
  }
  if (!shade) return { ...d, pos };
  // The fine shading he was made with, turned as much as the surface under it turned.
  const to = weld(d);
  const [n0, n1] = [new Float32Array(d.v * 3), new Float32Array(d.v * 3)];
  const face = (p: Float32Array, n: Float32Array, a: number, b: number, c: number) => {
    const [ux, uy, uz] = [p[b * 3]! - p[a * 3]!, p[b * 3 + 1]! - p[a * 3 + 1]!, p[b * 3 + 2]! - p[a * 3 + 2]!];
    const [vx, vy, vz] = [p[c * 3]! - p[a * 3]!, p[c * 3 + 1]! - p[a * 3 + 1]!, p[c * 3 + 2]! - p[a * 3 + 2]!];
    const q = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx] as const;
    for (const i of [a, b, c]) for (let k = 0; k < 3; k++) n[to[i]! * 3 + k]! += q[k as 0]!;
  };
  for (let t = 0; t < d.ix.length; t += 3) {
    const [a, b, c] = [d.ix[t]!, d.ix[t + 1]!, d.ix[t + 2]!];
    face(d.rest, n0, a, b, c);
    face(pos, n1, a, b, c);
  }
  const nor = d.nor.slice();
  for (let i = 0; i < d.v; i++) {
    const w0 = to[i]! * 3;
    const l0 = Math.hypot(n0[w0]!, n0[w0 + 1]!, n0[w0 + 2]!);
    const l1 = Math.hypot(n1[w0]!, n1[w0 + 1]!, n1[w0 + 2]!);
    if (!l0 || !l1) continue;
    const q = [0, 1, 2].map((k) => d.nor[i * 3 + k]! + n1[w0 + k]! / l1 - n0[w0 + k]! / l0) as [number, number, number];
    const l = Math.hypot(...q) || 1;
    for (let k = 0; k < 3; k++) nor[i * 3 + k] = q[k as 0]! / l;
  }
  return { ...d, pos, nor };
}

// ── the paint ───────────────────────────────────────────────────────────────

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
    t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

/** Light goes a little way into skin: the edge of a shadow is soft and red. */
const SOFT = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  "reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );",
  `float nl = dot( geometryNormal, directLight.direction );
   vec3 wrap = vec3( 0.20, 0.10, 0.07 ) * isSkin;
   vec3 soft = max( vec3( 0.0 ), ( vec3( nl ) + wrap ) / ( 1.0 + wrap ) );
   reflectedLight.directDiffuse += soft * directLight.color * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );`,
);
const PLACES = ["armL", "armR", "legL", "legR", "neck", "chest"] as const;

interface Paint {
  skin: string;
  map: ReturnType<typeof hairMap>;
  hair: string;
  beard: string;
  brow: { style: number; color?: string; cut?: string };
  eye: string;
  marks: Record<string, number>;
  ink: Record<string, string>;
  kit: Kit;
  football?: FootballKit | undefined;
}
function bodyMat(level: Level, l: Paint, kit: THREE.Texture) {
  const P = pics[level ? 1 : 0]!;
  const m = new THREE.MeshStandardMaterial({ map: P.skin, normalMap: P.relief, color: "#ffffff", roughness: 0.6, metalness: 0, envMapIntensity: 0.7, side: THREE.DoubleSide });
  const picks = PLACES.map((p) => {
    const i = "abcdef".indexOf(oldInk(l.ink[p]) ?? "-");
    return new THREE.Vector4(i < 0 ? 0 : 1, i < 3 ? 0 : 1, i < 0 ? 0 : i % 3, 0);
  });
  // The palest skins would wash out under arena lights.
  const tone = new THREE.Color(l.skin);
  tone.multiplyScalar(Math.min(1, 0.62 / Math.max(tone.r, tone.g, tone.b)));
  const natural = new THREE.Color(l.beard).getHSL({ h: 0, s: 0, l: 0 });
  const u = {
    ...mapUniforms(l.map),
    kitT: { value: kit },
    weaveT: { value: weave() },
    browT: { value: P.brows },
    inkT: { value: P.ink ?? P.brows },
    inkOn: { value: P.ink ? picks : picks.map(() => new THREE.Vector4()) },
    toneC: { value: tone.multiplyScalar(1 / 0.42) },
    hairC: { value: new THREE.Color(l.hair) },
    beardC: { value: new THREE.Color(l.beard) },
    browC: { value: new THREE.Color(l.brow.color ?? (natural.s > 0.55 && natural.l > 0.2 ? "#241812" : l.beard)) },
    browK: { value: new THREE.Vector3(clamp(l.brow.style, 0, 11), l.brow.cut === "two" ? 2 : l.brow.cut === "one" ? 1 : 0, 0) },
    browW: { value: new THREE.Vector4(...BROW_WINDOW) },
    irisC: { value: new THREE.Color(l.eye) },
    markK: { value: new THREE.Vector4(l.marks["freckles"] ?? 0, l.marks["moles"] ?? 0, l.marks["blush"] ?? 0, l.marks["rough"] ?? 0.45) },
    rootK: { value: new THREE.Vector2(l.map.h.len ? 0.97 : 0.07, l.map.b.root) },
    rootFull: { value: l.map.h.len > 0.003 ? 1 : 0.72 },
    edgeC: { value: new THREE.Color(l.kit.edge) },
    bodyC: { value: new THREE.Color(l.kit.body) },
    sideK: { value: l.kit.side ?? 0 },
    pantsC: { value: new THREE.Color(l.football?.pants ?? "#ffffff") },
    stripeC: { value: new THREE.Color(l.football?.stripe ?? "#ffffff") },
    padded: { value: l.football ? 1 : 0 },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, EDGE, u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 aK; attribute vec4 aR; varying vec4 vK; varying vec4 vR; flat varying int vKind; flat varying int vPlace;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvK = aK; vR = aR; vKind = int( aK.w * 255.0 + 0.5 ); vPlace = int( aR.w + 0.5 );");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec4 vK; varying vec4 vR; flat varying int vKind; flat varying int vPlace; float isSkin = 0.0;
        uniform vec3 uEdge; uniform float uEdgeDark; uniform float uFade; uniform sampler2D kitT, weaveT, browT, inkT; uniform vec4 inkOn[6]; uniform vec3 toneC, hairC, beardC, browC, irisC, edgeC, bodyC, browK; uniform vec4 browW, markK; uniform vec2 rootK; uniform float rootFull; uniform int sideK, padded; uniform vec3 pantsC, stripeC;
        ${NOISE}${HAIR_GLSL}
        float under( float x, float e, float w ) { return 1.0 - smoothstep( e - w, e + w, x ); }`,
      )
      .replace("#include <lights_physical_pars_fragment>", SOFT)
      .replace(
        "#include <map_fragment>",
        `int kind = vKind;
        vec3 mapNn = vec3( 0.0, 0.0, 1.0 ); float rough = 0.8; vec3 col;
        if ( kind == 0 ) {
          isSkin = 1.0;
          float lip = vK.y, ear = vK.z;
          col = texture2D( map, vMapUv ).rgb;
          vec3 rel = texture2D( normalMap, vNormalMapUv ).xyz;
          float lum = dot( toneC, vec3( 0.13, 0.25, 0.04 ) );
          // Lips: a little deeper on dark skin, rosier on light.
          vec3 lipC = mix( vec3( 0.86, 0.70, 0.72 ), vec3( 0.92, 0.56, 0.55 ), smoothstep( 0.05, 0.4, lum ) );
          col *= toneC * mix( vec3( 1.0 ), lipC, smoothstep( 0.25, 0.75, lip ) );
          float az = azOf( vR.xyz ); col *= mix( 1.0, 0.93, smoothstep( 0.86, 0.885, vR.y ) * smoothstep( 0.25, 0.5, lum ) );
          float face = smoothstep( 0.872, 0.89, vR.y ) * ( 1.0 - smoothstep( 0.955, 0.97, vR.y ) ) * ( 1.0 - smoothstep( 52.0, 74.0, az ) );
          if ( face > 0.0 ) {
            vec2 cell = vMapUv * 330.0; vec2 h = h22( floor( cell ) ); vec2 d = fract( cell ) - 0.5 - ( h - 0.5 ) * 0.6;
            float mid = exp( - pow( ( vR.y - 0.925 ) / 0.013, 2.0 ) );
            float spots = ( 1.0 - smoothstep( 0.10, 0.10 + 0.24 * h.y, length( d ) ) ) * step( h.x, 0.6 * markK.x * ( 0.25 + mid ) ) + 0.5 * markK.x * mid * smoothstep( 0.55, 0.8, vn( vMapUv * 700.0 ) );
            col *= mix( vec3( 1.0 ), vec3( 0.62, 0.44, 0.34 ), clamp( spots, 0.0, 1.0 ) * 0.62 * face );
            vec2 c2 = vMapUv * 34.0; vec2 h2 = h22( floor( c2 ) + 7.0 );
            col *= mix( vec3( 1.0 ), vec3( 0.22, 0.14, 0.11 ), ( 1.0 - smoothstep( 0.035, 0.06, length( fract( c2 ) - 0.5 - ( h2 - 0.5 ) * 0.7 ) ) ) * step( h2.x, markK.y * 0.34 ) * face );
            float cheek = exp( - pow( ( vR.y - 0.918 ) / 0.011, 2.0 ) - pow( ( az - 34.0 ) / 15.0, 2.0 ) ) + 0.7 * exp( - pow( ( vR.y - 0.917 ) / 0.006, 2.0 ) - pow( az / 9.0, 2.0 ) );
            col *= mix( vec3( 1.0 ), vec3( 1.10, 0.74, 0.70 ), clamp( cheek, 0.0, 1.0 ) * markK.z * 0.55 );
          }
          // Tattoos sit under the skin: its light still shows.
          int pl = vPlace;
          if ( pl > 0 ) { vec4 on = inkOn[ pl - 1 ]; if ( on.x > 0.0 ) { vec2 iu = vec2( vMapUv.x, vMapUv.y * 0.5 + 0.5 * on.y ); vec3 t = texture2D( inkT, iu ).rgb; float a = on.z < 0.5 ? t.r : on.z < 1.5 ? t.g : t.b; col = mix( col, col * vec3( 0.13, 0.15, 0.18 ) + vec3( 0.002, 0.003, 0.004 ), smoothstep( 0.12, 0.6, a ) * 0.9 ); } }
          float gr = 0.72 + 0.5 * vn( vMapUv * 900.0 );
          float hs = hairAt( vR.xyz, ear ); float fd = fadeAt( vR.xyz );
          float hr = hs * mix( fadeK.z, 1.0, fd * fd ) * mix( fadeK.z * 0.5, 1.0, stripAt( vR.xyz ) );
          if ( patK == 2 ) hr *= mix( 0.25, 1.0, smoothstep( 0.06, 0.2, rowAt( vR.xyz ) ) );
          float br = beardAt( vR.xyz, lip, ear ) * rootK.y;
          float root = clamp( hr * rootK.x * max( gr, rootFull ), 0.0, 0.96 );
          col = mix( col, hairC * 0.85, root );
          col = mix( col, beardC * 0.9, clamp( br * gr * ( 1.0 - root ), 0.0, 0.94 ) );
          vec2 bw = ( vMapUv - browW.xy ) / browW.zw;
          if ( bw.x > 0.01 && bw.x < 0.99 && bw.y > 0.0 && bw.y < 1.0 ) {
            float id = browK.x; vec3 t = texture2D( browT, vec2( ( floor( id / 3.0 + 0.01 ) + bw.x ) * 0.25, bw.y ) ).rgb; float ch = mod( id + 0.01, 3.0 );
            float a = ch < 1.0 ? t.r : ch < 2.0 ? t.g : t.b;
            // A shaved line or two through his left brow.
            if ( browK.y > 0.5 && vR.x > 0.0 ) { float s = abs( vR.x + ( vR.y - 0.952 ) * 0.35 - 0.0232 ); if ( browK.y > 1.5 ) s = min( s, abs( vR.x + ( vR.y - 0.952 ) * 0.35 - 0.0262 ) ); a *= smoothstep( 0.0004, 0.0008, s ); }
            col = mix( col, browC * 0.8, clamp( a * 1.35, 0.0, 0.96 ) );
          }
          float open = mix( 0.42, 1.0, vK.x );
          col *= mix( vec3( open, open * open, open * open ), vec3( open ), 0.55 );
          rough = clamp( mix( 0.68, 0.38, smoothstep( 0.25, 0.62, rel.b ) ) + root * 0.3 - 0.1 * smoothstep( 0.4, 0.8, lip ), 0.05, 1.0 );
          mapNn.xy = rel.xy * 2.0 - 1.0;
          vec2 pq = vMapUv * 1500.0; float e0 = vn( pq );
          mapNn.xy += vec2( vn( pq + vec2( 0.7, 0.0 ) ) - e0, vn( pq + vec2( 0.0, 0.7 ) ) - e0 ) * ( 0.15 + 0.35 * markK.w ) * smoothstep( 9.0, 2.0, length( vViewPosition ) );
          mapNn.xy *= 0.6 + 0.6 * markK.w;
        } else if ( kind == 1 ) {
          // The eye: white with fine veins, iris, pupil, and the lids' shade.
          vec2 e = vMapUv - 0.5; float r = length( e ), an = atan( e.y, e.x );
          col = mix( vec3( 0.80, 0.75, 0.70 ), vec3( 0.48, 0.25, 0.20 ), smoothstep( 0.18, 0.42, r ) * ( 0.55 + 0.45 * smoothstep( 0.62, 0.72, vn( vec2( an * 9.0, r * 22.0 ) ) ) ) );
          float ir = r / 0.128; float fib = 0.62 + 0.76 * vn( vec2( an * 17.0, ir * 2.0 ) );
          vec3 ic = irisC * fib * mix( 2.2, 1.0, smoothstep( 0.35, 0.95, ir ) );
          ic = mix( ic, vec3( 0.006, 0.004, 0.003 ), smoothstep( 0.80, 0.97, ir ) * 0.85 );
          col = mix( ic, col, smoothstep( 0.96, 1.08, ir ) );
          col = mix( vec3( 0.002 ), col, smoothstep( 0.36, 0.42, ir ) );
          col *= mix( 0.16, 0.95, smoothstep( 0.05, 0.75, vK.x ) ) * mix( 1.0, 0.5, smoothstep( 0.53, 0.64, vMapUv.y ) );
          rough = 0.07;
        } else {
          col = kind == 4 || kind == 6 || kind == 10 ? vR.rgb : kind == 8 ? pantsC : texture2D( kitT, vMapUv ).rgb;
          float open = mix( 0.38, 1.0, vK.x );
          if ( kind == 8 ) {
            float s = abs( vK.z - 0.5 ) * 2.0; float fw = max( fwidth( s ) * 0.75, 0.002 );
            col = mix( col, stripeC, sideK == 4 ? 0.0 : sideK == 0 || sideK == 3 ? under( s, 0.34, fw ) - under( s, 0.20, fw ) + under( s, 0.08, fw ) : under( s, 0.22, fw ) );
            open *= 1.0 - 0.4 * exp( - pow( ( vK.y * 0.03 - 0.0035 ) * 1500.0, 2.0 ) );
          } else if ( kind == 7 && padded == 1 ) {
            // Sleeves and collar: two bands in the trim color.
            float ed = vK.y * 0.03, ef = max( fwidth( ed ) * 0.75, 0.00005 );
            float a = 1.0 - smoothstep( 0.0036 - ef, 0.0036 + ef, ed ); if ( sideK != 2 ) a += smoothstep( 0.0066 - ef, 0.0066 + ef, ed ) - smoothstep( 0.0106 - ef, 0.0106 + ef, ed );
            col = mix( col, edgeC, clamp( a, 0.0, 1.0 ) * step( 0.0, 1.0 ) );
          } else if ( kind == 2 || kind == 7 ) {
            // The stripe down his side, and the piping at every open edge.
            float s = kind == 7 ? 1.0 : abs( vK.z - 0.5 ) * 2.0; float fw = max( fwidth( s ) * 0.75, 0.002 );
            float a = sideK == 0 ? under( s, 0.44, fw ) - under( s, 0.30, fw ) : sideK == 1 ? under( s, 0.46, fw ) : sideK == 2 ? under( s, 0.16, fw ) : sideK == 3 ? under( s, 0.52, fw ) - under( s, 0.40, fw ) + under( s, 0.24, fw ) - under( s, 0.12, fw ) : 0.0;
            if ( sideK == 0 ) col = mix( col, bodyC * 0.84, under( s, 0.30, fw ) );
            col = mix( col, edgeC, clamp( a, 0.0, 1.0 ) );
            float ed = vK.y * 0.03, ef = max( fwidth( ed ) * 0.75, 0.00005 );
            col = mix( edgeC, col, smoothstep( 0.0040 - ef, 0.0040 + ef, ed ) );
            open *= 1.0 - 0.35 * exp( - pow( ( ed - 0.0047 ) * 2200.0, 2.0 ) );
          }
          col *= open;
          if ( kind != 3 && kind != 6 && kind < 9 ) { mapNn = texture2D( weaveT, kind == 4 ? vMapUv * 520.0 : vMapUv * 150.0 ).xyz * 2.0 - 1.0; mapNn.xy *= kind == 4 ? 0.3 : 0.55; }
          rough = kind == 3 ? 0.62 : kind == 6 ? 0.34 : kind == 9 ? 0.16 : kind == 10 ? 0.05 : kind == 8 ? 0.7 : 0.84;
          if ( ! gl_FrontFacing ) col *= 0.42;
        }
        diffuseColor.rgb = col;`,
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = rough;")
      .replace("#include <normal_fragment_maps>", "mapNn.z = sqrt( max( 0.05, 1.0 - dot( mapNn.xy, mapNn.xy ) ) );\n normal = normalize( tbn * mapNn );")
      // Loose threads catch the light at the rim of cloth.
      .replace("#include <opaque_fragment>", "if ( kind == 2 || kind == 4 || kind == 5 || kind == 7 ) { float rim = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 4.0 ); outgoingLight += diffuseColor.rgb * rim * 0.2; }\n" + EDGE_GLSL + "#include <opaque_fragment>");
  };
  m.customProgramCacheKey = () => "hero-body-2";
  return m;
}
function lashMat() {
  return new THREE.MeshStandardMaterial({ alphaMap: lashPic!, color: "#050403", transparent: true, depthWrite: false, roughness: 0.8, envMapIntensity: 0.3, side: THREE.DoubleSide });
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
  /** How the stripe down the side is cut (0 to 4). */
  side?: number;
}
const shade = (hex: string, k: number) => {
  const c = new THREE.Color(hex);
  if (k <= 1) c.multiplyScalar(k);
  else c.lerp(new THREE.Color("#ffffff"), k - 1);
  return `#${c.getHexString()}`;
};
export function paintKit(k: Kit, size: number, fb?: FootballKit): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const c = cv.getContext("2d")!;
  c.scale(size / A, size / A);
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
    if (fb) return letterJersey(c, w, h, k.num, k.name, '"Arial Narrow", "Helvetica Neue", ui-sans-serif, system-ui, sans-serif', fb);
    const out = k.edge === k.ink ? shade(k.body, 0.55) : k.edge;
    sewn(k.word, w * 0.25, h * 0.35, 118, 560, k.ink, out);
    sewn(k.num, w * 0.25, h * 0.61, 330, 430, k.ink, out);
    sewn(k.name, w * 0.75, h * 0.29, 96, 640, k.ink, null);
    sewn(k.num, w * 0.75, h * 0.6, 430, 560, k.ink, out);
  });
  inside(SHORTS, (w, h) => {
    c.fillStyle = k.body;
    c.fillRect(0, 0, w, h);
  });
  if (fb?.helmet) c.drawImage(fb.helmet, SHORTS[0], SHORTS[1], SHORTS[2], SHORTS[3]);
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

const PLACE_OF = BONES.map((n) => ({ armp: 1, forep: 1, twistp: 1, armn: 2, foren: 2, twistn: 2, thighp: 3, shinp: 3, thighn: 4, shinn: 4, neck: 5, chest: 6, clavp: 6, clavn: 6, spine: 6 })[n as "neck"] ?? 0);
/** His skin where a football uniform shows it, painted as gloves and socks where it doesn't. */
function padSkin(g: Sheet, p: Part, kit: FootballKit) {
  const ids = [new Map<number, number>(), new Map<number, number>(), new Map<number, number>()];
  const col = [kit.glove, kit.glove, kit.sock].map((h) => new THREE.Color(h));
  for (let t = 0; t < p.ix.length; t += 3) {
    const tri = [p.ix[t]!, p.ix[t + 1]!, p.ix[t + 2]!];
    const y = (p.rest[tri[0]! * 3 + 1]! + p.rest[tri[1]! * 3 + 1]! + p.rest[tri[2]! * 3 + 1]!) / 3;
    const k = skinUnder(y, p.bi[tri[0]! * 4]!, kit, !!kit.helmet);
    if (k < 0) continue;
    for (const i of tri) {
      let n = ids[k]!.get(i);
      if (n === undefined) {
        const [x, yy, z] = [p.pos[i * 3]!, p.pos[i * 3 + 1]!, p.pos[i * 3 + 2]!];
        const [nx, ny, nz] = [p.nor[i * 3]!, p.nor[i * 3 + 1]!, p.nor[i * 3 + 2]!];
        // (Socks go up inside the pants.)
        const o = k === 2 ? 0.0016 - 0.0075 * clamp((p.rest[i * 3 + 1]! - 0.236) / 0.03) : k ? 0.0016 : 0;
        n = k
          ? g.add(x + nx * o, yy + ny * o, z + nz * o, nx, ny, nz, p.uv[i * 2]!, p.uv[i * 2 + 1]!, p.bi, p.bw, i * 4, p.ao[i]!, 255, 255, KIND.gear, col[k]!.r, col[k]!.g, col[k]!.b, 0)
          : g.add(x, yy, z, nx, ny, nz, p.uv[i * 2]!, p.uv[i * 2 + 1]!, p.bi, p.bw, i * 4, p.ao[i]!, p.a[i]!, p.b[i]!, KIND.skin, p.rest[i * 3]!, p.rest[i * 3 + 1]!, p.rest[i * 3 + 2]!, PLACE_OF[hostOf(p.bi[i * 4]!)]!);
        ids[k]!.set(i, n);
      }
      g.ix.push(n);
    }
  }
}
export interface HeroSpec {
  ap: Appearance;
  kit: Kit;
  build: Build;
  gear: GearPick;
  level: Level;
  seed: number;
  /** Football: only his head and neck, over the body in pads. */
  bust?: boolean;
  /** In pads. */
  football?: FootballKit;
  /** One of the few the camera sits behind: in pads he wears the finest helmet. */
  near?: boolean;
}
/** `makeHero` with the new look's man built in portions (`arcadeSteps`); the old one is made in one go. */
export function* heroSteps(ath: Athlete, l: HeroSpec): Generator<undefined, ReturnType<typeof makeHero>> {
  if (arcadeOn()) return yield* arcadeSteps(ath, l);
  return makeHero(ath, l);
}
/** Puts him on a skeleton. Returns his meshes (body, hair, lashes) and a way to throw him away. */
export function makeHero(ath: Athlete, l: HeroSpec): { meshes: THREE.SkinnedMesh[]; dispose(): void } {
  if (arcadeOn()) return makeArcade(ath, l);
  const level = (men[l.level] ? l.level : men[1] ? 1 : men[0] ? 0 : 2) as Level;
  const d = men[level]!;
  // His weight: some of it is a bigger man all over, the rest is flesh where his body type carries it.
  const size = l.football ? ((l.build.chest - 0.97) / 0.27) * 1.65 - 0.4 : (l.build.chest - 1) / 0.27;
  const ease = (v: number) => 1 + (v - 1) * 0.55;
  const { w: body, k: thick } = fleshOf(l.ap.hero ?? {}, size, l.seed, !!l.ap.hero);
  // Pads and a tight jersey hide a waist and hold a belly in.
  if (l.football) for (const [k, v] of [["taper", 0.3], ["thin", 0.45], ["belly", 0.55], ["fat", 0.7], ["soft", 0.6], ["barrel", 0.55], ["pecs", 0.1], ["lats", 0.3], ["thighs", 0.7], ["seat", 0.75], ["calves", 0.75]] as const) if (body[k]) body[k] = body[k]! * v;
  const put = shaper({ ...l.build, chest: ease(l.build.chest) * thick[0], arms: ease(l.build.arms) * thick[1], legs: (l.football ? 1 + (l.build.legs - 1) * 0.3 : ease(l.build.legs)) * thick[2] });
  const look = heroOf(l.ap, l.seed);
  const face = weightsOf(look.head, l.ap.hero || size < 0.5 ? look.face : { ...look.face, heft: (look.face["heft"] ?? 0) + Math.min(0.9, (size - 0.5) * 0.9), cheeks: (look.face["cheeks"] ?? 0) + Math.min(0.5, (size - 0.5) * 0.5) });
  const w: Partial<Record<string, number>> = { ...face, ...body };
  const own: { dispose(): void }[] = [];
  const meshes: THREE.SkinnedMesh[] = [];
  const hang = (g: THREE.BufferGeometry, m: THREE.Material, shadow: boolean) => {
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
  const done = () => ({
    meshes,
    dispose() {
      for (const m of meshes) {
        m.removeFromParent();
        // (Its joints live in a small picture on the graphics chip.)
        m.skeleton.dispose();
      }
      for (const o of own) o.dispose();
    },
  });
  const skin = withFace(d["skin"]!, w, true);
  const skull = new Skull(skin);
  const fit = (k: string) => withFace(d[k]!, body, true);
  const map = hairMap(look.hair.style, look.hair.line, look.hair.fade, look.beard.style);
  const g = new Sheet(put);
  const part = (p: Part, kind: number, uv: (s: number, t: number) => [number, number], o: { at?: (x: number, y: number, z: number, out: number[]) => void; keep?: (i: number) => boolean; rest?: boolean; top?: number } = {}) => {
    const base = g.size;
    const v = [0, 0, 0];
    for (let i = 0; i < p.v; i++) {
      v[0] = p.pos[i * 3]!;
      v[1] = p.pos[i * 3 + 1]!;
      v[2] = p.pos[i * 3 + 2]!;
      o.at?.(v[0], v[1], v[2], v);
      const [a, b] = uv(p.uv[i * 2]!, p.uv[i * 2 + 1]!);
      g.add(v[0]!, v[1]!, v[2]!, p.nor[i * 3]!, p.nor[i * 3 + 1]!, p.nor[i * 3 + 2]!, a, b, p.bi, p.bw, i * 4, p.ao[i]!, p.a[i]!, p.b[i]!, o.top && p.rest[i * 3 + 1]! > o.top ? KIND.kitTop : kind, ...(o.rest ? ([p.rest[i * 3]!, p.rest[i * 3 + 1]!, p.rest[i * 3 + 2]!, PLACE_OF[hostOf(p.bi[i * 4]!)]!] as const) : []));
    }
    for (let t = 0; t < p.ix.length; t += 3) {
      const [a, b, c] = [p.ix[t]!, p.ix[t + 1]!, p.ix[t + 2]!];
      if (!o.keep || o.keep(a) || o.keep(b) || o.keep(c)) g.ix.push(a + base, b + base, c + base);
    }
  };
  const same = (s: number, t: number): [number, number] => [s, t];
  // One place in a triangle picks its paint, so places never blend into each other.
  // (The shin inside a sock is never seen.)
  const inSock = Math.min(0.118, sockTop(l.gear["sock"]) - 0.01);
  if (l.football) padSkin(g, skin, l.football);
  else part(ath.hasFingers ? { ...skin, ...d["skin"]!.hands } : skin, KIND.skin, same, {
    rest: true,
    keep: (i) => (l.bust ? skin.rest[i * 3 + 1]! > 0.8 && (skin.rest[i * 3 + 1]! > 0.872 || Math.abs(skin.rest[i * 3]!) < 0.05) : skin.rest[i * 3 + 1]! > inSock),
    at: (x, y, z, out) => {
      // A sock is loose round a leg a little slimmer than his.
      const k = 0.78 + 0.22 * clamp((y - inSock - 0.004) / 0.016);
      if (k >= 1 || y > 0.25) return;
      const t = (y - 0.042) / 0.247;
      const [cx, cz] = [Math.sign(x) * (0.111 - 0.032 * t), 0.005 + 0.012 * t - 0.012];
      out[0] = cx + (x - cx) * k;
      out[2] = cz + (z - cz) * k;
    },
  });
  part(withFace(d["eyes"]!, w, false), KIND.eye, same);
  const fb = l.football;
  if (fb) {
    // Pads: the jersey and pants, his own arms, gloves and socks, and the helmet.
    part(fit("fjersey"), KIND.kitTop, into(JERSEY));
    part(fit("fpants"), KIND.pants, same);
    const shoes = d["shoes"]!;
    part(shoes, KIND.shoe, into(SHOE), { keep: (i) => shoes.rest[i * 3 + 1]! < 0.1 });
    if (fb.helmet) helmet(g, into(SHORTS), fb, level);
  } else if (!l.bust) {
  const cut = tailor(l.gear);
  const shorts = fit("shorts");
  // (No side stripe over the shoulders.)
  part(fit("jersey"), KIND.kit, into(JERSEY), { top: 0.738 });
  part(shorts, KIND.kit, into(SHORTS), { at: cut });
  if ((l.gear["jersey"] ?? "tuck") === "tuck" || l.gear["jersey"] === "half") part(fit("band"), KIND.band, into(BAND));
  const top = sockTop(l.gear["sock"]);
  const shoes = d["shoes"]!;
  part(shoes, KIND.shoe, into(SHOE), { keep: (i) => !(shoes.uv[i * 2]! > 0.74 && shoes.uv[i * 2 + 1]! < 0.18) || shoes.rest[i * 3 + 1]! < top });
  wearGear(g, skin, shorts, skull, l.gear, { righty: l.ap.hand !== "left", level, hair: map.h.len, jersey: into(JERSEY) });
  }
  const kitPic = paintKit(l.kit, l.bust ? 64 : [2048, 1024, 512][level]!, fb);
  own.push(kitPic);
  hang(g.build(), bodyMat(level, { skin: l.ap.skin, map, hair: look.hair.color, beard: look.beard.color, brow: look.brow, eye: look.eye, marks: look.marks, ink: look.ink, kit: l.kit, football: fb }, kitPic), true);
  // Under a helmet only long locks show.
  if (fb?.helmet && !(level < 2 && /hang|ribbon|tails/.test(map.h.locks?.go ?? ""))) return done();
  const hair = growHair(skin, skull, put, { map, level, seed: l.seed, band: bandOf(l.gear), piece: map.h.card ? d[`h_${map.h.card}`] : undefined, plain: map.h.card ? new Skull(d["skin"]!) : undefined });
  if (hair) hang(hair, hairMaterial(map, look.hair.color, look.hair.tips, look.beard.color, pics[level ? 1 : 0]!.locks), (map.h.len > 0.02 || !!map.h.locks) && level < 2);
  if (level === 0 && d["cards"] && lashPic) {
    const c = new Sheet(put);
    const p = withFace(d["cards"], w, false);
    for (let i = 0; i < p.v; i++) c.add(p.pos[i * 3]!, p.pos[i * 3 + 1]!, p.pos[i * 3 + 2]!, p.nor[i * 3]!, p.nor[i * 3 + 1]!, p.nor[i * 3 + 2]!, p.uv[i * 2]!, p.uv[i * 2 + 1]!, p.bi, p.bw, i * 4, 0, 0, 0, 0);
    c.ix.push(...p.ix);
    hang(c.build(), lashMat(), false).renderOrder = 2;
  }
  return done();
}
