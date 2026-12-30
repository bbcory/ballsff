/**
 * City · the bay at the end of Coral Street. The street looks straight at the moon and the arena, so the open sea's light (corner-ground.ts `sea`) turned the
 * whole water white after dark. Here the water stays navy, and each light over it lies on it as one long broken streak toward whoever looks. By day waves
 * that show their own teal on one side and the sky on the other, glitter toward the sun, foam where it meets the land. One plane, one draw, as the sea it stands in for.
 */
import * as THREE from "three";
import type { Keep } from "@/components/park/courts/kit";
import { SEA_TILT } from "./corner-ground";
import { LIVING } from "./living";
import { daylight } from "./town-day";

export interface Streak {
  /** Where the light is (x, z), how wide its streak is (radians, as one sees it), its color. */
  at: [number, number];
  wide: number;
  c: THREE.Color;
}
export const STREAKS = 7;

export function bay(o: { n: { value: number }; t: { value: number }; sun: THREE.Vector3; sunC: THREE.Color; streaks: Streak[]; tint?: { value: THREE.Vector3 } }, keep: Keep): THREE.Mesh {
  const g = keep(new THREE.PlaneGeometry(9000, 5200, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, -2600));
  const s = Array.from({ length: STREAKS }, (_, i) => o.streaks[i] ?? { at: [0, -1e6] as [number, number], wide: 0.001, c: new THREE.Color(0, 0, 0) });
  const m = keep(
    new THREE.ShaderMaterial({
      uniforms: { n: o.n, t: o.t, living: { value: LIVING }, gold: daylight.gold, sun: { value: o.sun }, sunC: { value: o.sunC }, tint: o.tint ?? { value: new THREE.Vector3(1, 1, 1) }, sA: { value: s.map((x) => new THREE.Vector3(x.at[0], x.at[1], x.wide)) }, sC: { value: s.map((x) => x.c) } },
      vertexShader: `varying vec3 vW; varying float vE; void main() { vE = -position.z; vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: `uniform float n; uniform float t; uniform float living; uniform float gold; uniform vec3 sun; uniform vec3 sunC; uniform vec3 tint; uniform vec3 sA[${STREAKS}]; uniform vec3 sC[${STREAKS}];
      varying vec3 vW; varying float vE;
      float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
      // Glints: short flat dashes, each on and off by a clock of its own.
      float glint(vec2 p, float many) { vec2 c = floor(p), f = fract(p) - 0.5; float h = h2(c), b = fract(t * (0.35 + h * 0.5) + h * 17.0); return step(1.0 - many, h2(c + 7.3)) * smoothstep(0.5, 0.1, abs(f.x)) * smoothstep(0.42, 0.12, abs(f.y)) * smoothstep(0.0, 0.2, b) * smoothstep(0.75, 0.35, b); }
      void main() {
        vec2 to = vW.xz - cameraPosition.xz;
        float d = length(to), far = 1.0 - exp(-d * 0.0011), a = atan(to.x, -to.y);
        // (By the log of the distance: as many waves far out as near, so it reads as water from a street that sees only a strip of it.)
        float row = log(d) * 26.0, px = fwidth(row);
        // Waves, not bands: long swell, wind waves on it that run slantwise, a fine ripple where it is near enough to be seen.
        float w1 = vn(vec2(a * 9.0 + row * 0.12 + t * 0.05, row * 0.8 + t * 0.2));
        float mid2 = 1.0 - smoothstep(0.2, 0.7, px * 2.1), w2 = mix(0.5, vn(vec2(a * 34.0 - row * 0.3 - t * 0.16, row * 2.1 + t * 0.46)), mid2);
        float w3 = vn(vec2(a * 90.0 + row * 0.5 + t * 0.3, row * 5.2 + t * 0.9));
        float fine = 1.0 - smoothstep(0.1, 0.45, px * 2.6);
        float swell = w1 * 0.42 + w2 * 0.38 + mix(0.5, w3, fine) * 0.2;
        // The side of a wave that leans toward him shows the water's own colour, the back of it the sky.
        float lean = smoothstep(0.36, 0.66, swell), crest = smoothstep(0.62, 0.74, swell);
        vec3 deep = mix(vec3(0.012, 0.2, 0.27), vec3(0.05, 0.27, 0.43), far), sky = mix(vec3(0.12, 0.5, 0.55), vec3(0.36, 0.62, 0.8), far);
        vec3 day = mix(deep, sky, lean * 0.72 + 0.1 * w1) + sky * crest * 0.2;
        // Gusts: whole fields a little darker and rougher than the rest.
        day *= 0.88 + 0.24 * smoothstep(0.3, 0.7, vn(vec2(a * 5.0 - t * 0.02, row * 0.22 + 3.0)));
        // Toward the sun it glitters: thick right under it, a few all over; the lower it stands, the longer and redder the path.
        float side = a - atan(sun.x, -sun.z); side = abs(atan(sin(side), cos(side)));
        float path = exp(-side * side / mix(0.5, 0.035, gold)), glow = exp(-side * side / 0.02) * gold;
        vec2 g = vec2(a * 130.0 + row * 0.7, row * 3.1);
        // (Living: the glitter lies in one broad path under the sun, a little inward of it so the street sees it.)
        float off = a - atan(sun.x, -sun.z) * 0.6, lane = exp(-off * off / 0.03);
        float many = mix(0.02 + 0.3 * path, 0.004 + 0.3 * lane, living);
        // (Toward the horizon a cell gets smaller than a dot of the screen and would flicker: fewer and larger ones take over there.)
        float small = smoothstep(0.75, 0.3, px * 3.1);
        vec2 g2 = vec2(a * 46.0 + row * 0.3, row * 0.9);
        day += sunC * (glint(g, many) * small + glint(g2 + 71.0, many * 0.45) * (1.0 - small) * 0.7 + glint(g * 1.7 + 31.0, many * 0.8) * fine) * (0.18 + 0.5 * path) * (0.35 + 0.65 * lean);
        day += sunC * glow * (0.05 + 0.3 * crest + 0.1 * lean);
        // (Living: larger sparks that wink on the crests, thickest under the sun.)
        day += vec3(1.0, 0.93, 0.78) * living * glint(vec2(a * 50.0 + row * 0.3 + 13.0, row * 1.2), 0.55 * lane) * lane * 2.2 * (0.5 + 0.5 * lean) * small;
        // What stands on the far shore lies in it upside down, pulled long and torn by the waves: by day the pale arena and the towers' dark, at night their lights.
        float tear = (swell - 0.5) * 0.05 + (w2 - 0.5) * 0.02;
        vec3 night = mix(vec3(0.006, 0.014, 0.038), vec3(0.014, 0.028, 0.068), far) * (0.55 + 0.9 * lean);
        // (Living: the sparks each lamp breaks into, winking and sliding down its streak.)
        float spark = living * glint(vec2(a * 70.0 + row * 0.2, row * 1.3 - t * 0.7), 0.55) * small;
        for (int i = 0; i < ${STREAKS}; i++) {
          vec2 l = sA[i].xy - cameraPosition.xz;
          float wide = sA[i].z, b = a - atan(l.x, -l.y) + tear * min(1.0, 0.35 + wide * 18.0) + living * wide * 0.9 * sin(row * 1.7 + t * 1.2 + float(i) * 2.0);
          float under = step(d, length(l)), k = exp(-b * b / (wide * wide)) * under;
          // (Broken into pieces that wander, brighter and closer together toward the shore they come from.)
          float broken = smoothstep(0.34, 0.62, swell + 0.12 * far), soft = 0.22 * mix(0.3, 1.0, far);
          // (Living: brighter pieces travel down each streak toward him.)
          broken *= 1.0 + living * 0.9 * sin(row * 2.3 - t * 1.8 + float(i) * 1.7);
          night += sC[i] * k * (broken * mix(0.55, 1.15, far) + soft + spark * 5.0) * (1.0 + living * 0.7);
          if (i == 0) day = mix(day, vec3(0.62, 0.46, 0.47), exp(-b * b / (wide * wide * 3.0)) * under * broken * 0.34 * far);
          // Downtown: a column for every row of lit windows, each its own length and warmth.
          if (i == 4) {
            float reach = smoothstep(0.17, 0.1, abs(b)) * under, col = floor((a + tear * 0.5) * 210.0), h = h2(vec2(col, 5.0));
            night += mix(vec3(1.0, 0.68, 0.32), vec3(0.6, 0.74, 1.0), step(0.72, h2(vec2(col, 9.0)))) * reach * step(0.42, h) * broken * 0.26 * smoothstep(0.1 + h * 0.5, 1.0, far * 1.25);
            day *= 1.0 - reach * step(0.35, h) * lean * 0.22 * far;
          }
        }
        // A few cold glints at night too.
        night += vec3(0.3, 0.36, 0.5) * glint(g, 0.035) * 0.35 * small;
        // Where it meets the land: two lines of foam that come in and go out, and the wet light green of the shallows.
        float in1 = 5.0 + 3.5 * sin(t * 0.5) + (vn(vec2(vW.x + vW.z * 0.3, t * 1.5) * 0.12) - 0.5) * 9.0, in2 = 21.0 + 5.0 * sin(t * 0.37 + 2.0) + (vn(vec2(vW.x + vW.z * 0.3, t) * 0.07 + 40.0) - 0.5) * 16.0;
        float lace = 0.55 + 0.45 * step(0.42, vn(vW.xz * 0.9 + t * 0.2));
        float foam = (smoothstep(3.2, 0.4, abs(vE - in1)) + smoothstep(in1, in1 - 5.0, vE) * 0.35 + smoothstep(2.4, 0.2, abs(vE - in2)) * 0.6) * lace;
        day = mix(day, vec3(0.2, 0.6, 0.58), smoothstep(48.0, 0.0, vE) * 0.45);
        day = mix(day, vec3(0.93, 0.97, 0.96), clamp(foam, 0.0, 0.9));
        night = mix(night, vec3(0.16, 0.19, 0.27), clamp(foam, 0.0, 0.9) * 0.8);
        // Depth: dark and strong by the wall below him, pale and hazed where it meets the far shore.
        day = mix(day * 0.74, mix(day, vec3(0.55, 0.72, 0.84), 0.55), smoothstep(0.18, 0.82, far));
        // What stands over there lies in it by day too: the towers' dark and the arena's pale, pulled long and torn into pieces.
        float torn = smoothstep(0.42, 0.62, swell + 0.1 * far);
        for (int i = 0; i < 5; i += 4) {
          vec2 l = sA[i].xy - cameraPosition.xz;
          float b = a - atan(l.x, -l.y) + tear * 1.4, k = smoothstep(sA[i].z * 1.9 + 0.05, sA[i].z, abs(b)) * step(d, length(l));
          float column = step(0.4, h2(vec2(floor((a + tear) * 70.0), 3.0)));
          day = mix(day, i == 0 ? vec3(0.9, 0.76, 0.72) : vec3(0.03, 0.09, 0.26), k * torn * smoothstep(0.02, 0.45, far) * (i == 0 ? 0.85 : 0.5 + 0.45 * column));
        }
        // The hills over there stand in the last of the water, dark and ragged; short upright breaks cut the long stripes into water.
        float ragged = vn(vec2(a * 26.0, 4.0)) * 0.12;
        day = mix(day, vec3(0.16, 0.34, 0.4), smoothstep(0.66 - ragged, 0.82, far) * (0.35 + 0.45 * torn));
        float chop = vn(vec2(a * 150.0 + t * 0.2, row * 1.1 - t * 0.3));
        day *= 1.0 + (chop - 0.5) * 0.3 * small * (1.0 - smoothstep(0.6, 0.85, far));
        day *= tint;
        // (While the sky is red the backs of the waves are too.)
        day = mix(day, mix(vec3(0.1, 0.13, 0.27), vec3(0.86, 0.46, 0.45), clamp(lean * 0.62 * (0.5 + 0.5 * far) + crest * 0.3, 0.0, 1.0)) + sunC * glow * (0.07 + 0.34 * crest + 0.12 * lean) * vec3(1.0, 0.72, 0.42), gold * 0.86 * (1.0 - clamp(foam, 0.0, 1.0) * 0.8));
        gl_FragColor = vec4(mix(day, night, n), 1.0);
      }`,
    }),
  );
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(0, -3, -214);
  mesh.rotation.x = SEA_TILT;
  mesh.frustumCulled = false;
  mesh.renderOrder = -3;
  return mesh;
}
