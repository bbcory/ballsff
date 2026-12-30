/**
 * City · the sky over the town's streets. Color that changes on the way up, warm at the horizon to deep at the top; big towering clouds in each street's own shapes
 * (sky-clouds.ts) with a farther row under them, both drifting; thin streaks and ripples above; hills across the bay; after dark stars and a moon behind a thin
 * cloud; now and then something crosses. All of it in this one ball's one draw, after everything solid (it only fills what is left).
 */
import { LESS } from "./less";
import * as THREE from "three";
import type { Keep } from "@/components/park/courts/kit";
import { CLOUD_H, CLOUD_W, paintClouds, softOnce } from "./sky-clouds";

/** Where the moon is seen: a little left of the light it sheds, so it shows on an upright phone. Its streak on the water lies under it. */
export const MOON_SEEN = [0.15, 0.37, -0.92] as const;
export interface SkyLook {
  low: THREE.Color;
  mid: THREE.Color;
  high: THREE.Color;
  orb: [number, number, number];
  orbC: THREE.Color;
  /** The clouds' lit side and their belly; how much of the sky they take (0 to 1). */
  lit: THREE.Color;
  belly: THREE.Color;
  much: number;
}

/** A street's cloud picture is two thirds of a megabyte, twice (in the page and for drawing), so only the streets last seen keep theirs. */
const KEPT = 2;
type Sheet = { seen: number; drop: () => void };
const painted: Sheet[] = [];
/** Lets go of the longest unseen beyond `KEPT`, never of one looked at just now. */
function makeRoom(newest: Sheet) {
  if (!painted.includes(newest)) painted.push(newest);
  painted.sort((a, b) => b.seen - a.seen);
  while (painted.length > KEPT && performance.now() - painted[painted.length - 1]!.seen > 3000) painted.pop()!.drop();
}

/**
 * A street's clouds come after the street stands: painted a few heads at a time between pictures, then faded in (the sky under them is whole from the first
 * picture). Let go when two other streets have been seen since, and painted the same way on coming back.
 */
function cloudsLater(sort: number, keep: Keep) {
  const none = () => ({ data: new Uint8Array(2), width: 1, height: 1 });
  const tex = keep(new THREE.DataTexture(new Uint8Array(2), 1, 1, THREE.RGFormat));
  tex.wrapS = THREE.RepeatWrapping;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const shown = { value: 0 };
  /** (Which painting is wanted: one that was let go of stops.) */
  let wanted = 0, held = false, done = 0;
  const put = (image: ReturnType<typeof none>) => {
    // (A picture of another size needs its place on the graphics chip given up first.)
    tex.dispose();
    tex.image = image;
    tex.needsUpdate = true;
  };
  const sheet: Sheet = {
    seen: 0,
    drop: () => {
      wanted++;
      held = false;
      done = shown.value = 0;
      put(none());
    },
  };
  const begin = () => {
    held = true;
    const mine = ++wanted, data = new Uint8Array(CLOUD_W * CLOUD_H * 2);
    const work = paintClouds(sort, data);
    put({ data, width: CLOUD_W, height: CLOUD_H });
    const step = () => {
      if (mine !== wanted) return;
      const from = performance.now();
      while (performance.now() - from < 6) if (work.next().done) return void ((tex.needsUpdate = true), (done = performance.now()));
      setTimeout(step, 30);
    };
    setTimeout(step, 400);
  };
  return {
    tex,
    shown,
    /** Told at every picture that has the sky in it. */
    look: () => {
      sheet.seen = performance.now();
      if (!held) begin();
      makeRoom(sheet);
      shown.value = done ? Math.min(1, (performance.now() - done) / 2500) : 0;
    },
  };
}

/** `o` is kept: whoever goes through the day moves its colors and `orb` (town-day.ts) and the sky follows. `disc`: the sun itself (0 = none), and how big (its cosine).
 * `sort`: whose clouds (sky-clouds.ts): 0 Coral Street, 1 Hoops, 2 Gym, 3 the Field. */
export function coralSky(o: SkyLook, t: { value: number }, keep: Keep, disc: { value: number } = { value: 0 }, big: { value: number } = { value: 0.99985 }, sort = 0): THREE.Mesh {
  const orb = new THREE.Vector3(...o.orb).normalize();
  const air = keep(new THREE.DataTexture(softOnce(), 256, 256, THREE.RedFormat));
  air.wrapS = air.wrapT = THREE.RepeatWrapping;
  air.minFilter = air.magFilter = THREE.LinearFilter;
  air.needsUpdate = true;
  const sheet = cloudsLater(sort, keep);
  const m = keep(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { t, air: { value: air }, clouds: { value: sheet.tex }, shown: sheet.shown, low: { value: o.low }, mid: { value: o.mid }, high: { value: o.high }, orb: { value: orb }, disc, big, orbC: { value: o.orbC }, lit: { value: o.lit }, belly: { value: o.belly }, much: { get value() { return o.much; } } },
      vertexShader: `varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: `uniform float t; uniform sampler2D air; uniform sampler2D clouds; uniform float shown; uniform vec3 low; uniform vec3 mid; uniform vec3 high; uniform vec3 orb; uniform float disc; uniform float big; uniform vec3 orbC; uniform vec3 lit; uniform vec3 belly; uniform float much; varying vec3 vD;
      float n2(vec2 q) { return textureLod(air, q, 0.0).r; }
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      // (A ridge all round: its height at this bearing.)
      float ridge(float az, float base, float tall, float seed) { float u = az / 6.2831853; return base + tall * (n2(vec2(u * 3.0 + seed, seed * 0.37)) - 0.35); }
      void main() {
        vec3 d = normalize(vD);
        float y = max(d.y, 0.0);
        float az = atan(d.x, -d.z + 1e-5);
        float u = az / 6.2831853;
        // What hour and weather it is, told by the colors the town hands in: night, the gold hour, rain's gray cover.
        float night = 1.0 - smoothstep(0.04, 0.3, dot(low, vec3(0.3, 0.6, 0.1)));
        float eve = smoothstep(0.15, 0.65, low.r - low.b) * (1.0 - night);
        float gray = smoothstep(0.44, 0.6, much);
        float clear = 1.0 - gray;
        // Warm at the horizon, then light, then deep.
        vec3 c = mix(mix(low, mid, smoothstep(0.0, 0.22, y)), high, smoothstep(0.17, 0.55, y));
        float a = max(dot(d, orb), 0.0);
        float side = max(dot(normalize(d.xz + vec2(1e-5, 0.0)), normalize(orb.xz + vec2(1e-4, 0.0))), 0.0);
        float warmSide = side * side * side;
        c = mix(c, mix(vec3(1.2, 0.9, 0.6), vec3(1.35, 0.6, 0.2), eve), (1.0 - night) * clear * warmSide * (1.0 - smoothstep(0.02, 0.4, y)) * 0.55);
        c += orbC * (pow(a, 120.0) * 0.4 + pow(a, 14.0) * 0.12) * (1.0 - night * 0.7);

        // ── night: stars in three sizes and a moon with a soft glow (no winking) ──
        vec3 moonAt = normalize(vec3(${MOON_SEEN.join(", ")}));
        float md = length(d - moonAt);
        // (A star is measured in the screen's own dots, so it is round wherever it stands, and fades with no edge.)
        vec3 across_ = dFdx(d), down_ = dFdy(d);
        float xx = max(dot(across_, across_), 1e-12), yy = max(dot(down_, down_), 1e-12), dotSize = sqrt((xx + yy) * 0.5);
        if (night * clear > 0.01) {
          for (int i = 0; i < 3; i++) {
            float f = float(i), many = i == 0 ? 42.0 : i == 1 ? 90.0 : 200.0;
            vec2 g = vec2(az * many, y * many), id = floor(g), at = fract(g) - 0.5;
            float r = hash(id + f * 7.0), r2 = fract(r * 57.31), r3 = fract(r * 113.7);
            float size = i == 0 ? 0.06 + 0.06 * r2 : i == 1 ? 0.07 + 0.06 * r2 : 0.09 + 0.07 * r2;
            vec2 off = vec2(r2 - 0.5, r3 - 0.5) * 0.5;
            vec2 spot = (id + 0.5 + off) / many;
            float level_ = sqrt(max(1.0 - spot.y * spot.y, 0.0));
            vec3 from_ = d - vec3(sin(spot.x) * level_, spot.y, -cos(spot.x) * level_);
            float away = length(vec2(dot(from_, across_) / xx, dot(from_, down_) / yy));
            float wide = max(size * 0.75 / (many * dotSize), 0.9);
            float shine = exp(-away * away / (wide * wide)) + (i == 0 ? 0.22 * exp(-away / (wide * 1.8)) : 0.0);
            // (Gone before the edge of its own square, so none is ever cut off.)
            float star = step(i == 0 ? 0.9 : 0.86, r) * shine * (1.0 - smoothstep(0.17, 0.25, length(at - off)));
            c += mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.88, 0.7), r3) * star * night * clear * (i == 0 ? 0.8 : i == 1 ? 0.42 : 0.2) * smoothstep(0.08, 0.3, y) * smoothstep(0.03, 0.12, md);
          }
          float moon = 1.0 - smoothstep(0.0158, 0.0172, md);
          float seas = smoothstep(0.3, 0.7, n2(d.xy * 4.3 + 0.2)) * 0.75 + n2(d.xy * 11.0) * 0.25;
          c += vec3(0.3, 0.38, 0.55) * night * clear * (exp(-md * 26.0) * 0.45 + exp(-md * 7.0) * 0.1);
          c = mix(c, vec3(0.9, 0.92, 0.95) * (0.62 + 0.42 * seas), moon * night * clear);
          // (A thin cloud across it: the moon is behind.)
          float across = (y - moonAt.y + 0.004 - (az - 0.161) * 0.1) / 0.0095;
          float thin = exp(-across * across) * smoothstep(0.3, 0.72, n2(vec2(u * 9.0 + t * 0.0004, y * 9.0))) * (1.0 - smoothstep(0.03, 0.14, abs(az - 0.161)));
          c = mix(c, vec3(0.06, 0.085, 0.15) + vec3(0.22, 0.27, 0.38) * exp(-md * 40.0), thin * night * clear * 0.94);
        }

        // ── highest: thin streaks and small ripples that catch the light, slower than the heaps ──
        vec3 catchC = mix(mix(vec3(1.05, 1.03, 1.0), vec3(1.25, 0.62, 0.45), eve), vec3(0.04, 0.062, 0.12), night);
        ${LESS.has("sky") ? "if (false) {" : "{"} // (less=sky: no streaks, ripples or far row of small clouds)
        float wisp = n2(vec2(u * 4.0 + y * 0.9 + t * 0.00022, y * 7.0 - u * 2.0)) * 0.65 + n2(vec2(u * 9.0 + t * 0.0004, y * 17.0)) * 0.35;
        c = mix(c, catchC, smoothstep(0.62, 0.96, wisp) * smoothstep(0.2, 0.4, y) * smoothstep(0.4, 0.65, n2(vec2(u * 3.0 + 0.6, y * 2.3 + t * 0.00004))) * 0.5 * clear * (1.0 - night * 0.5));
        vec2 p = d.xz / (y + 0.22);
        float patch_ = smoothstep(0.5, 0.72, n2(p * 0.23 + vec2(t * 0.00008, 0.31)));
        float warp = n2(p * 0.6);
        float rip = (sin(p.y * 105.0 + warp * 30.0) * 0.5 + 0.5) * (sin(p.x * 78.0 + p.y * 24.0 - warp * 34.0) * 0.5 + 0.5);
        rip *= smoothstep(0.34, 0.66, n2(p * vec2(2.1, 1.3)));
        c = mix(c, catchC, patch_ * smoothstep(0.12, 0.62, rip) * smoothstep(0.2, 0.36, y) * 0.7 * clear * (1.0 - night * 0.75));
        // (At night a soft thin sheet, high up, hardly there.)
        c = mix(c, vec3(0.02, 0.032, 0.066), smoothstep(0.35, 0.95, n2(vec2(u * 3.0 + t * 0.0003, y * 5.0 + u * 2.0))) * night * clear * smoothstep(0.12, 0.3, y) * 0.28);

        }
        // (Rain: one cover over all of it, lighter low down.)
        c = mix(c, mix(belly, lit, n2(vec2(u * 5.0 + t * 0.0006, y * 6.0))), gray * 0.8 * smoothstep(0.02, 0.2, y));

        // ── the big clouds, and a farther row of small ones under them; two speeds, and each goes all the way round ──
        vec3 lit_ = mix(mix(lit, vec3(0.075, 0.095, 0.17), night), lit, gray);
        vec3 shade_ = mix(mix(mix(mix(belly, mid, 0.25), mix(belly, vec3(1.1, 0.46, 0.2), warmSide * 0.8), eve), vec3(0.016, 0.024, 0.055), night), belly, gray);
        vec3 airC = mix(low, mid, 0.4);
        for (int i = ${LESS.has("sky") ? 0 : 1}; i >= 0; i--) {
          vec2 q = i == 0 ? vec2(u + t * 0.00025, y / 0.698) : vec2(u * 2.0 + t * 0.00025 + 0.21, y / 0.3 - 0.02);
          if (q.y > 0.995) continue;
          vec2 s = textureLod(clouds, q, 0.0).rg;
          float body = smoothstep(0.02, 0.92, s.r) * smoothstep(0.015, 0.07, y) * shown;
          // (A rim of light where the cloud thins on the sun's side.)
          float rim = smoothstep(0.4, 0.95, s.g) * (1.0 - smoothstep(0.35, 0.95, s.r));
          vec3 cc = mix(shade_, lit_, smoothstep(0.22, 0.86, s.g)) + lit_ * rim * 0.12;
          // (Underneath, at the gold hour: gold, and pink above it.)
          cc = mix(cc, vec3(1.25, 0.66, 0.24), eve * clear * (1.0 - smoothstep(0.1, 0.45, s.g)) * 0.45);
          cc = mix(cc, airC, (1.0 - smoothstep(0.05, 0.3, y)) * 0.45 + float(i) * 0.3);
          cc += vec3(0.16, 0.2, 0.3) * night * clear * exp(-md * 9.0);
          // (After dark they are thin, and thinnest where the moon is.)
          c = mix(c, cc, body * (i == 0 ? 0.97 - night * 0.45 : 0.75 - night * 0.3) * (1.0 - night * 0.7 * (1.0 - smoothstep(0.02, 0.09, md))));
        }
        // The sun itself (the moon is drawn above).
        c += vec3(1.0, 0.98, 0.94) * disc * (1.0 - night) * smoothstep(big, 1.0 - (1.0 - big) * 0.9, dot(d, orb));

        // ── the land across the bay, two ranges; slopes that face the sun are warmer ──
        float sunSide = sign(orb.x + 1e-4);
        float h1 = ridge(az, 0.078, 0.12, 0.13), h1b = ridge(az + 0.02 * sunSide, 0.078, 0.12, 0.13);
        vec3 m1 = mix(airC, mix(high, vec3(0.45, 0.2, 0.4), (1.0 - night) * 0.5), 0.3) + vec3(0.16, 0.07, 0.01) * (1.0 - night) * clear * smoothstep(-0.002, 0.012, h1 - h1b);
        c = mix(c, mix(m1, low, (1.0 - smoothstep(0.0, 0.08, y)) * 0.6), 1.0 - smoothstep(h1 - 0.0025, h1 + 0.0025, y));
        float h2 = ridge(az, 0.047, 0.075, 0.61), h2b = ridge(az + 0.014 * sunSide, 0.047, 0.075, 0.61);
        vec3 m2 = mix(airC, mix(high * 0.6, vec3(0.05, 0.22, 0.2), (1.0 - night) * (1.0 - eve) * 0.8), 0.5) + vec3(0.2, 0.11, 0.02) * (1.0 - night) * clear * smoothstep(-0.001, 0.008, h2 - h2b);
        float on2 = 1.0 - smoothstep(h2 - 0.002, h2 + 0.002, y);
        c = mix(c, m2, on2);
        vec2 cell = vec2(az * 230.0, y * 230.0), sq = fract(cell);
        float roll = hash(floor(cell));
        float house = on2 * step(0.74, roll) * step(y, h2 - 0.007) * step(0.015, y) * step(0.18, sq.x) * step(sq.x, 0.82) * step(0.25, sq.y) * step(sq.y, 0.8);
        vec3 houseC = mix(mix(roll > 0.87 ? vec3(1.05, 0.55, 0.38) : vec3(1.02, 0.86, 0.66), airC, 0.3 + gray * 0.4), vec3(0.75, 0.48, 0.18), night);
        c = mix(c, houseC, house * (0.9 - night * 0.2));

        // ── now and then something crosses: a balloon-ship, a plane with its trail, a flock. One at a time, a third of the time. ──
        float turn = (t + 190.0) / 210.0, way = fract(turn) * 3.0, which = mod(floor(turn), 3.0);
        if (way < 1.0 && clear > 0.5 && abs(az) < 0.9) {
          if (which < 0.5) {
            vec2 q = vec2(az - (-0.45 + 0.9 * way), y - 0.415) * 2.3;
            vec2 e = q / vec2(0.062, 0.023);
            float hull = 1.0 - smoothstep(0.9, 1.08, length(e));
            float fin = step(-0.072, q.x) * step(q.x, -0.044) * step(abs(q.y), max(0.0, (-0.04 - q.x) * 0.75));
            float car = step(abs(q.x - 0.004), 0.014) * step(abs(q.y + 0.027), 0.004);
            float round_ = smoothstep(-0.25, 1.1, e.y + e.x * 0.3 * sunSide);
            vec3 skin = mix(shade_, lit_, round_);
            skin = mix(skin, skin * vec3(0.85, 0.3, 0.2), step(abs(e.y + 0.05), 0.2) * (1.0 - night));
            // (Far off: the air is in front of it.)
            c = mix(c, mix(shade_ * 0.7, c, 0.4), max(fin, car) * (1.0 - hull));
            c = mix(c, mix(skin, airC, 0.2), hull);
          } else if (which < 1.5) {
            vec2 q = vec2(az - (-0.45 + 0.9 * way), y - 0.41 - az * 0.12);
            float trail = step(q.x, 0.0) * smoothstep(-0.34, -0.02, q.x) * (1.0 - smoothstep(0.0008, 0.0035 - q.x * 0.012, abs(q.y)));
            c = mix(c, catchC, trail * (0.7 - night * 0.55));
            float body = 1.0 - smoothstep(0.8, 1.2, length(q / vec2(0.011, 0.0025)));
            float wing = 1.0 - smoothstep(0.8, 1.2, length((q - vec2(-0.0015, 0.0)) / vec2(0.003, 0.0075)));
            c = mix(c, mix(lit_ * 0.9, vec3(0.08, 0.1, 0.16), night), max(body, wing));
            c += vec3(0.7, 0.16, 0.1) * night * (1.0 - smoothstep(0.0015, 0.004, length(q - vec2(-0.01, 0.0))));
          } else {
            float bird = 0.0;
            for (int i = 0; i < 7; i++) {
              float f = float(i), back = floor((f + 1.0) * 0.5), wingSide = mod(f, 2.0) * 2.0 - 1.0;
              vec2 at = vec2(-0.45 + 0.9 * way - back * 0.022, 0.39 + wingSide * back * 0.009);
              vec2 e = (vec2(az, y) - at) / (0.0085 + 0.0009 * mod(f, 3.0));
              float wing = e.y - abs(e.x) * 0.5 * sin(t * 4.6 + f * 2.4) - 0.22 * (1.0 - abs(e.x));
              bird = max(bird, step(abs(e.x), 1.0) * (1.0 - smoothstep(0.1, 0.4, abs(wing))));
            }
            c = mix(c, c * 0.3, bird * (1.0 - night));
          }
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
    }),
  );
  const mesh = new THREE.Mesh(keep(new THREE.SphereGeometry(900, 24, 12)), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.onBeforeRender = () => {
    orb.set(...o.orb).normalize();
    sheet.look();
  };
  return mesh;
}
