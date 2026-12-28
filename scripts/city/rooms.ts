/**
 * City · rooms behind the glass. A window is painted on the sheet; the painter says where its glass is (`pane`), and the wall's own shader
 * draws a room behind that glass: a back wall, side walls, floor and ceiling, a shelf, a lamp, now and then somebody. It is worked out from
 * where the eye is, so it moves as he walks past. No shape and no draw is added, and the sums are done on glass only. `?rooms=0` leaves the
 * paint as it was.
 */
import * as THREE from "three";

/** At most this many windows on one sheet (each is used on as many walls as like). */
const MOST = 40;

export interface Glass {
  mask: THREE.DataTexture;
  rects: THREE.Vector4[];
}
type Rect = readonly [x: number, y: number, w: number, h: number, kind: number];
let painting: { panes: Rect[]; x: number; y: number } | null = null;
/** Set by the sheet while one of its pictures is being painted. */
export const paintingAt = (on: { panes: Rect[]; x: number; y: number } | null): void => void (painting = on);
/** What is behind: a flat, or one of the three shops (whose painted picture is then the back of the room). */
export const SHOP = { flat: 0, drip: 1, cuts: 2, pack: 3 } as const;
/** The glass of one window, in the picture's own dots. */
export function pane(x: number, y: number, w: number, h: number, kind: number = SHOP.flat): void {
  if (painting) painting.panes.push([painting.x + x, painting.y + y, w, h, kind]);
}

export const roomsOff = typeof location !== "undefined" && /[?&]rooms=0/.test(location.search);

/** Which window each spot of the sheet belongs to (a quarter as fine as the sheet; the shader finds the exact edge). */
export function glassOf(panes: readonly Rect[], w: number, h: number): Glass | null {
  if (roomsOff || !panes.length) return null;
  const [mw, mh] = [Math.ceil(w / 4), Math.ceil(h / 4)];
  const data = new Uint8Array(mw * mh);
  const rects = panes.slice(0, MOST).map(([x, y, pw, ph, kind], i) => {
    for (let j = Math.floor(y / 4); j <= Math.min(mh - 1, Math.floor((y + ph) / 4)); j++) data.fill(i + 1, j * mw + Math.floor(x / 4), j * mw + Math.min(mw - 1, Math.floor((x + pw) / 4)) + 1);
    // (The kind rides on the width, two to a kind: a width is never more than the sheet.)
    return new THREE.Vector4(x / w, y / h, pw / w + 2 * kind, ph / h);
  });
  while (rects.length < MOST) rects.push(new THREE.Vector4());
  const mask = new THREE.DataTexture(data, mw, mh, THREE.RedFormat, THREE.UnsignedByteType);
  mask.needsUpdate = true;
  return { mask, rects };
}

export const ROOM_HEAD = /* glsl */ `
uniform sampler2D rMask;
uniform vec4 rRect[${MOST}];
uniform float n; // 0 by day, 1 at night
float roomDice(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
`;

/**
 * In the fragment shader, after `c` (the sheet's colour) is read: inside glass it becomes the room as seen from here; `c.a` stays the
 * paint's, so the windows that were lit at night are the ones that are lit. `rSky` is laid over by day.
 */
export const ROOM_BODY = /* glsl */ `
float rSky = 0.0;
{
  // (Asked for on every dot of a wall: a picture's slopes may not be asked for inside an "if".)
  vec3 dp1 = dFdx(vSw), dp2 = dFdy(vSw);
  vec2 du1 = dFdx(vUv), du2 = dFdy(vUv);
  int k = int(texture2D(rMask, vUv).r * 255.0 + 0.5);
  if (k > 0) {
    vec4 r = rRect[k - 1];
    float kind = floor(r.z * 0.5);
    r.z -= 2.0 * kind;
    vec2 l = (vUv - r.xy) / r.zw;
    float det = du1.x * du2.y - du2.x * du1.y;
    if (l.x > 0.0 && l.x < 1.0 && l.y > 0.0 && l.y < 1.0 && abs(det) > 1e-14) {
      vec3 T = (dp1 * du2.y - dp2 * du1.y) / det, B = (dp2 * du1.x - dp1 * du2.x) / det;
      vec2 size = vec2(length(T) * r.z, length(B) * r.w);
      vec3 tn = normalize(T), bn = normalize(B), V = vSw - cameraPosition, out0 = normalize(cross(tn, bn));
      if (dot(out0, V) > 0.0) out0 = -out0;
      // The ray from the eye on into the room: across, down, and in.
      vec3 d = vec3(dot(V, tn), dot(V, bn), max(-dot(V, out0), 0.05 * length(V)));
      d.x = abs(d.x) < 1e-4 ? 1e-4 : d.x;
      d.y = abs(d.y) < 1e-4 ? 1e-4 : d.y;
      bool shop = kind > 0.5;
      // (A shop is deep and as wide as its glass, so its sides come into view as one walks by; a flat is shallow, or from the street one saw little but its ceiling.)
      float deep = shop ? 6.0 : clamp(size.x * 0.55, 1.8, 3.6);
      vec3 p0 = vec3(l * size, 0.0);
      vec3 lo = shop ? vec3(0.0) : vec3(-0.3 * size.x, -0.12 * size.y, 0.0);
      vec3 hi = shop ? vec3(size, deep) : vec3(1.3 * size.x, 1.06 * size.y, deep);
      vec3 far = (mix(lo, hi, step(0.0, d)) - p0) / d;
      float t = min(far.x, min(far.y, far.z));
      vec3 q = p0 + d * t;
      // (Which window of the street this is: its own corner does not move.)
      float dice = roomDice(floor((vSw - tn * (l.x * size.x) - bn * (l.y * size.y)) * 0.5 + 0.5) + float(k));
      float other = fract(dice * 7.31), mood = fract(dice * 13.7), third = fract(dice * 3.7);
      vec3 col;
      float front = 0.0;
      if (shop) {
        vec3 wall = kind < 1.5 ? vec3(0.62, 0.78, 0.84) : kind < 2.5 ? vec3(0.72, 0.45, 0.3) : vec3(0.2, 0.22, 0.4);
        if (t == far.z) col = textureGrad(map, r.xy + clamp(q.xy / size, 0.0, 1.0) * r.zw, du1, du2).rgb;
        else if (t == far.x) col = wall * (0.55 + 0.12 * step(0.5, fract(q.z * 0.55)));
        else if (d.y > 0.0) col = mix(vec3(0.5, 0.34, 0.2), vec3(0.24, 0.16, 0.1), step(0.5, fract(q.x * 0.6) + fract(q.z * 0.6) - 0.5));
        else col = wall * 0.32 + vec3(0.7) * step(abs(fract(q.z * 0.45) - 0.5), 0.07);
        // One row of things halfway back: dummies, chairs, stands of cards.
        float mid = (deep * 0.45) / d.z;
        if (mid < t) {
          vec3 s = p0 + d * mid;
          float step0 = kind < 1.5 ? 2.6 : kind < 2.5 ? 2.8 : 2.2;
          vec2 at = vec2(mod(s.x, step0) - step0 * 0.5, size.y - s.y);
          float thing = 1.0, top = 0.0;
          vec3 ink = vec3(0.08, 0.1, 0.16);
          if (kind < 1.5) {
            thing = min(length(at - vec2(0.0, 4.2)) - 0.36, max(abs(at.x) - 0.55 + 0.1 * (3.7 - at.y), abs(at.y - 2.9) - 0.85));
            thing = min(thing, max(abs(at.x) - 0.1, at.y - 2.2));
          } else if (kind < 2.5) {
            thing = min(max(abs(at.x) - 0.75, abs(at.y - 2.8) - 0.9), max(abs(at.x) - 0.18, at.y - 2.0));
            thing = min(thing, max(abs(at.x) - 0.95, abs(at.y - 2.0) - 0.22));
            ink = vec3(0.5, 0.09, 0.12);
          } else {
            thing = max(abs(at.x) - 0.1, at.y - 2.0);
            top = max(abs(at.x) - 0.6, abs(at.y - 2.9) - 0.9);
          }
          col = mix(col, ink, 1.0 - smoothstep(0.0, 0.07, thing));
          if (kind > 2.5) col = mix(col, fract(floor(s.x / step0) * 0.41 + dice) < 0.5 ? vec3(0.95, 0.9, 0.8) : vec3(0.9, 0.55, 0.14), 1.0 - smoothstep(0.0, 0.07, top));
        }
        col *= 1.0 - 0.22 * q.z / deep;
        // PACK DAY's face is its wall of colored packs: the painted shelves stand just behind the glass, in their own colors,
        // and the room goes on behind them and shows between them. (Dots of the painted pane: corner-shops.ts, packFront.)
        if (kind > 2.5) {
          col *= 0.6;
          vec3 s = p0 + d * (0.5 / d.z);
          vec2 at = s.xy / size * vec2(94.0, 100.0);
          float row = mod(at.y - 8.0, 32.0);
          if (at.x > 4.0 && at.x < 94.0 && at.y > 8.0 && at.y < 97.0 && (row >= 22.0 && row < 25.0 || row < 22.0 && mod(at.x - 4.0, 13.0) < 10.0)) {
            col = textureGrad(map, r.xy + s.xy / size * r.zw, du1, du2).rgb;
            front = 1.0;
          }
        }
      } else {
        vec3 wall = dice < 0.34 ? vec3(0.8, 0.56, 0.34) : dice < 0.67 ? vec3(0.36, 0.56, 0.55) : vec3(0.72, 0.38, 0.3);
        vec2 b = q.xy / size;
        if (t == far.z) {
          col = wall;
          // A shelf with things on it, to one side.
          float side = other < 0.5 ? 0.06 : 0.52;
          float on = step(side, b.x) * step(b.x, side + 0.42);
          col = mix(col, vec3(0.22, 0.13, 0.09), on * step(abs(b.y - 0.62), 0.03));
          float one = floor((b.x - side) * 14.0);
          col = mix(col, fract(one * 0.37 + dice) < 0.5 ? vec3(0.86, 0.80, 0.66) : vec3(0.20, 0.34, 0.52), on * step(0.59 - 0.12 * fract(one * 0.61 + other), b.y) * step(b.y, 0.59) * step(0.2, fract((b.x - side) * 14.0)));
          // A lamp.
          vec2 lamp = (b - vec2(other < 0.5 ? 0.74 : 0.26, 0.24)) * size;
          col += vec3(0.55, 0.42, 0.2) * (1.0 - smoothstep(0.25, 1.8, length(lamp)));
          col = mix(col, vec3(1.0, 0.92, 0.66), 1.0 - smoothstep(0.26, 0.34, length(lamp)));
        } else if (t == far.x) col = wall * 0.6;
        else col = d.y > 0.0 ? mix(vec3(0.34, 0.22, 0.14), vec3(0.26, 0.17, 0.12), step(0.5, fract(q.x * 0.9))) : wall * 0.46;
        col *= 1.0 - 0.4 * q.z / deep;
        // Somebody, in one window of six: head and shoulders, half way back.
        float mid = (deep * 0.45) / d.z;
        if (other > 0.83 && mid < t) {
          vec3 s = p0 + d * mid;
          vec2 at = s.xy - vec2(size.x * (0.3 + 0.4 * dice), size.y * 0.5);
          float head = length(at) - 0.48;
          float body = max(length(vec2(at.x, max(0.0, 1.35 - at.y))) - 0.95, 0.35 - at.y);
          col = mix(col, vec3(0.08, 0.06, 0.07), 1.0 - smoothstep(0.0, 0.08, min(head, body)));
        }
        // Curtains just inside the glass: drawn back in most, half shut in some.
        float cw = third < 0.3 ? 0.36 : 0.11 + 0.1 * fract(dice * 5.1);
        float curtain = max(1.0 - step(cw * (1.0 - 0.45 * smoothstep(0.2, 0.7, l.y) + 0.3 * smoothstep(0.7, 1.0, l.y)), l.x), step(1.0 - cw * 0.8, l.x));
        vec3 cloth = fract(dice * 9.7) < 0.5 ? vec3(0.93, 0.87, 0.74) : vec3(0.55, 0.14, 0.12);
        col = mix(col, cloth * (0.8 + 0.2 * sin(l.x * size.x * 9.0)), curtain);
      }
      // By day glass is dark beside the sunny street; after dark the flats differ: a third dark, a third warm and full, the rest dimmer,
      // and a few in colour (a set left on, a pink lamp).
      vec3 night = vec3(1.0);
      float shine = 0.6;
      if (!shop) {
        if (mood < 0.33) (night = vec3(0.1, 0.13, 0.22), shine = 0.0);
        else if (mood < 0.64) shine = 0.85;
        else if (mood < 0.74) (night = vec3(0.3, 0.55, 1.35), shine = 0.75);
        else if (mood < 0.82) (night = vec3(1.25, 0.42, 0.72), shine = 0.7);
        else (night = vec3(0.7, 0.62, 0.55), shine = 0.3);
      }
      col *= mix(shop ? mix(vec3(0.62, 0.68, 0.85), vec3(1.0), front) : vec3(0.3, 0.38, 0.62), night, n);
      c.a = mix(c.a, shine, n);
      // The window's own bars stay in front.
      vec2 bar = abs(l - vec2(0.5, 0.42)) * size;
      float frame = shop ? 0.0 : max(1.0 - step(0.09, bar.x), 1.0 - step(0.08, bar.y));
      vec3 wood = textureGrad(map, vec2(r.x - 2.0 / 2048.0, vUv.y), du1, du2).rgb;
      c.rgb = mix(col, wood, frame);
      c.a *= 1.0 - frame;
      // By day the sky lies across it in one hard slanting streak.
      float along = l.x * 0.75 + l.y * 0.45 - 0.25 - 0.4 * dice;
      rSky = (1.0 - frame) * (1.0 - n) * (0.34 * step(0.0, along) * step(along, 0.13) + 0.18 * step(0.17, along) * step(along, 0.2));
    }
  }
}
`;
