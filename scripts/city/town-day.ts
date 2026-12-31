/**
 * City · the town's own day. A whole one takes twenty minutes; evening and morning are passages, not cuts: nothing is built again and nothing is worked out anew on the
 * chip, a few numbers move and everything that is drawn has them. `lookAt` is pure (hour in, numbers out); `Daylight` hands the numbers to what is drawn.
 */
import * as THREE from "three";
import type { SkyLook } from "./coral-sky";
import { DAY, NIGHT, skyOf } from "./town-light";
import { DUSK } from "./dusk";
import { dayOf, eveningAt, eveningOf, EVENINGS, setWeather, SHOWERS, weather, weatherAt } from "./rain";

/** Seconds of play for one day of the town (and about a minute and a half more: `pace`). */
export const DAY_LONG = 20 * 60;
/** What hour it is in town (0 to 24), so many seconds after it was `from`. */
export const hourAt = (secs: number, from: number): number => (((from + (secs / DAY_LONG) * 24) % 24) + 24) % 24;

/** How fast the clock goes at this hour: the golden one takes its time (four minutes in place of two and a half), nothing else changes. */
export const pace = (hour: number): number => 1 - 0.42 * step(16.6, 17.2, hour) * (1 - step(19.4, 20, hour));

export interface DayLook {
  /** 0 day, 1 night: how far everything has gone from the one light to the other. */
  n: number;
  /** How many of the lamps, windows and signs are on: they come one after the other. */
  lamps: number;
  /** What the sun does to all it shines on: its color now, over what it is at noon. */
  tint: [number, number, number];
  /** How high the sun stands over the horizon for the eye, 1 = as at noon, 0 = down. */
  sun: number;
  /** The golden or rosy sky: 0 none of it, 1 all; and which: 0 evening, 1 morning. */
  glow: number;
  morning: number;
  /** The morning's own passage: 0 rose, 1 gold (nothing in the evening). */
  rise?: number;
  /** How gray it is before and in a shower (rain.ts): 0 not at all. */
  gray?: number;
}
/** The same hour under a gray sky: the sun gives less and has no color, and what is gold or rose goes too. */
export const under = (l: DayLook, gray: number): DayLook =>
  gray <= 0 ? l : { ...l, gray, glow: l.glow * (1 - 0.75 * gray), tint: l.tint.map((v, i) => v + ((l.tint[0] * 0.3 + l.tint[1] * 0.5 + l.tint[2] * 0.2) * [0.62, 0.7, 0.8][i]! * (0.62 + 0.38 * Math.max(l.sun, l.n)) - v) * gray * 0.85) as Three };
const step = (a: number, b: number, x: number) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
type Three = [number, number, number];
/** Hour, and what the sun's color is then. Evening: gold, copper, rose, then blue. Morning: blue, rose, then gold and low, then white. */
const TINTS: [number, Three][] = [
  [0, [0.5, 0.56, 0.8]],
  [5, [0.5, 0.56, 0.8]],
  [5.7, [0.84, 0.56, 0.72]],
  [6.4, [1.16, 0.74, 0.64]],
  [7.3, [1.15, 0.9, 0.62]],
  [8.4, [1.05, 0.98, 0.9]],
  [9.5, [1, 1, 1]],
  [16.5, [1, 1, 1]],
  [18.2, [1.12, 0.88, 0.6]],
  [19.1, [1.1, 0.68, 0.38]],
  [19.8, [0.82, 0.5, 0.46]],
  [20.4, [0.5, 0.46, 0.66]],
  [21, [0.5, 0.56, 0.8]],
  [24, [0.5, 0.56, 0.8]],
];
export function lookAt(hour: number): DayLook {
  const h = ((hour % 24) + 24) % 24, i = Math.max(1, TINTS.findIndex(([a]) => a >= h)), [[a, p], [b, q]] = [TINTS[i - 1]!, TINTS[i]!], k = step(a, b, h);
  const down = step(19.3, 21, h), up = step(5, 6.9, h), morning = h < 12 ? 1 : 0;
  return {
    n: morning ? 1 - up : down,
    // (On from half past seven, the last ones by half past eight. Off again as it gets light, sooner than they came.)
    lamps: morning ? 1 - step(5.3, 6.4, h) : step(19.1, 20.6, h),
    tint: [0, 1, 2].map((c) => p[c]! + (q[c]! - p[c]!) * k) as Three,
    sun: morning ? step(5.4, 9.3, h) : 1 - step(16.5, 20.1, h),
    glow: morning ? step(5, 5.7, h) * (1 - step(7.9, 9.1, h)) : step(17, 19, h) * (1 - step(19.9, 20.9, h)),
    morning,
    rise: morning ? step(5.7, 6.9, h) : 0,
  };
}

/** What the sky gives the shade while it is gold. */
const SHADE: Three = [0.7, 0.66, 0.94];
/**
 * The last look of Round 6 (`last=0`: without it): 1 while the sun is high, 0 from before it goes gold until it is well up again. Then the shade is bright
 * and has its own colors (red stays red, a sign over the street can be read), and the sun is whiter; so noon is another picture than the evening.
 */
const LAST = typeof location === "undefined" || new URLSearchParams(location.search).get("last") !== "0";
export const highSun = (l: DayLook): number => (LAST ? step(0.5, 1, l.sun) * (1 - Math.min(1, l.n * 2)) * (1 - Math.min(1, l.glow * 2)) * (1 - (l.gray ?? 0)) : 0);
/** (Dec 30: the shade had been lifted to 3.6 times and the sunny walls made blue, until one was as bright as the other. Now the sun is warm and the shade clearly under it, cool, but never black.) */
const HIGH = { shade: [2.5, 2.15, 1.65] as Three, walls: [1.12, 1.12, 1.22] as Three, people: 1.5 };
/** The color of what the sun doesn't reach: the hour's own, and in the evening (and a little in the morning) the sky's. Gone before the lamps' night takes over. */
export function shadeTint(l: DayLook): Three {
  const k = l.glow * (l.morning ? 0.85 : 1) * Math.max(0, 1 - 2 * l.n) * (1 - (l.gray ?? 0));
  return l.tint.map((v, i) => v + (SHADE[i]! - v) * k) as Three;
}
const c3 = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
/** The two skies between day and night. Low: at the horizon; the clouds take the light from below. */
export const EVENING: SkyLook = { low: c3(1.15, 0.56, 0.2), mid: c3(0.72, 0.34, 0.45), high: c3(0.05, 0.085, 0.34), orb: [0, 0, -1], orbC: c3(2.6, 1.1, 0.35), lit: c3(1.25, 0.74, 0.46), belly: c3(0.5, 0.2, 0.42), much: 0.42 };
// (The morning has two: rose first, then gold.)
export const MORNING: SkyLook = { low: c3(1.12, 0.56, 0.46), mid: c3(0.74, 0.43, 0.62), high: c3(0.06, 0.1, 0.37), orb: [0, 0, -1], orbC: c3(2.4, 1.05, 0.65), lit: c3(1.26, 0.72, 0.68), belly: c3(0.54, 0.27, 0.5), much: 0.42 };
export const GOLDEN: SkyLook = { low: c3(1.22, 0.82, 0.4), mid: c3(0.6, 0.6, 0.74), high: c3(0.04, 0.13, 0.42), orb: [0, 0, -1], orbC: c3(2.6, 1.7, 0.7), lit: c3(1.27, 0.99, 0.66), belly: c3(0.56, 0.42, 0.62), much: 0.42 };
const TURN = new THREE.Color();

/** What is drawn in the town's light: the numbers themselves (handed to the shaders as they are) and what has to be told each time. */
export interface Lit {
  n: { value: number };
  lamps: { value: number };
  tint: { value: THREE.Vector3 };
}
/** The last pass knows both grades and goes from one to the other (`n`), warmer while the sky is gold. */
export const daylight = {
  n: { value: 0 },
  lamps: { value: 0 },
  tint: { value: new THREE.Vector3(1, 1, 1) },
  gold: { value: 0 },
  /** How high the sun is, 0 to 1 (`highSun`): the road's light is whiter then and its shadows are lighter. */
  high: { value: 0 },
  look: lookAt(12),
  /** Told every time the numbers have moved. Whoever goes away takes himself off. */
  told: new Set<(l: DayLook) => void>(),
  /** Night has come, or gone: once each time, in the middle of the passage. */
  turned: undefined as ((night: boolean) => void) | undefined,
};
/** Straight to an hour, or (night / day) to the middle of one: as the pictures and the button have it. */
export function setDay(l: DayLook): void {
  daylight.look = l;
  daylight.n.value = l.n;
  daylight.lamps.value = l.lamps;
  DUSK.sun.value = l.sun;
  daylight.tint.value.set(...l.tint);
  daylight.gold.value = l.glow * (l.morning ? 0.85 : 1);
  const cool = shadeTint(l), calm = l.glow * (l.morning ? 0.85 : 1) * Math.max(0, 1 - 2 * l.n);
  DUSK.shade.value.set(cool[0] / l.tint[0], cool[1] / l.tint[1], cool[2] / l.tint[2]);
  DUSK.walls.value.set(1 - 0.24 * calm, 1 - 0.2 * calm, 1 - 0.1 * calm);
  const high = (daylight.high.value = highSun(l)), up = (v: number) => 1 + (v - 1) * high;
  DUSK.shade.value.set(DUSK.shade.value.x * up(HIGH.shade[0]), DUSK.shade.value.y * up(HIGH.shade[1]), DUSK.shade.value.z * up(HIGH.shade[2]));
  DUSK.walls.value.set(DUSK.walls.value.x * up(HIGH.walls[0]), DUSK.walls.value.y * up(HIGH.walls[1]), DUSK.walls.value.z * up(HIGH.walls[2]));
  for (const f of daylight.told) f(l);
}
/** The town's clock: what hour it is now, and whether it runs. `next`: an hour somebody has asked for (a morning after a game), which waits until nobody can see it change. */
export const clock = { hour: 12, runs: false, next: null as number | null, /** It rains and goes on raining (`rain=1`, for pictures and measurements). */ wet: false };
/** The town's clock runs from this hour on, whichever street he is in. It looks ten times a second; where nothing changes (most of day and night) nobody is told anything.
 *  A page put away stands still, and so does its day. `keeps`: told now and then, for the next visit. */
export function runDay(from: number, keeps?: (hour: number) => void): void {
  let [last, late, said, kept] = [performance.now(), daylight.n.value > 0.5, "", 0];
  clock.hour = hourAt(0, from);
  clock.runs = true;
  // (Another moment for the shower at every visit.)
  const seed = Math.floor(Date.now() / 60000) % 10000;
  let played = 0;
  const evening = eveningOf(dayOf(new Date()));
  const tick = (now: number) => {
    requestAnimationFrame(tick);
    if (now - last < 100) return;
    played += Math.min(0.5, (now - last) / 1000);
    if (SHOWERS && !clock.wet) setWeather(weatherAt(played, seed));
    else if (EVENINGS && !clock.wet) setWeather(eveningAt(clock.hour, evening));
    clock.hour = hourAt(Math.min(0.5, (now - last) / 1000) * pace(clock.hour), clock.hour);
    last = now;
    if (keeps && now - kept > 5000) (kept = now), keeps(clock.hour);
    const l = under(lookAt(clock.hour), weather.gray), as = [l.n, l.lamps, l.sun, l.glow, l.gray ?? 0, ...l.tint].map((v) => v.toFixed(4)).join();
    if (as === said) return;
    said = as;
    setDay(l);
    if (l.n > 0.5 !== late) (late = !late), daylight.turned?.(late);
  };
  requestAnimationFrame(tick);
}
/** While the screen is dark or covered: the hour that was asked for, if one was. True when it has changed. */
export function takeHour(): boolean {
  if (clock.next === null) return false;
  clock.hour = hourAt(0, clock.next);
  clock.next = null;
  setDay(under(lookAt(clock.hour), weather.gray));
  return true;
}
export const plain = (night: boolean): DayLook => lookAt(night ? 0 : 12);

/**
 * Where the sun stands at this hour, for whoever casts a shadow by it: toward the sun, one long; the same place the sky draws it at. `noon`: the street's own SUN. `much`: how strong
 * its shadow is, 1 by day, gone before the sun is (it touches the hills by then, and a shadow would reach across the town), 0 all night. Told anew as it moves: `daylight.told`.
 */
export function sunAt(l: DayLook, noon: Three): { to: Three; much: number } {
  const y = 0.012 + (noon[1] - 0.012) * l.sun, k = 1 / Math.hypot(noon[0], y, noon[2]);
  return { to: [noon[0] * k, y * k, noon[2] * k], much: (l.n < 0.5 ? 1 : 0) * step(0.06, 0.4, l.sun) * (1 - 0.85 * (l.gray ?? 0)) };
}
/** A street's sun as the dust wants it (air.ts), always at the town's hour. */
export const sunOf = (noon: Three) => ({ noon, now: () => ({ look: daylight.look }) });
const GRAY = new THREE.Color();
/** One sky that goes through all four. The sun sinks as one looks at it; the moon takes its place while neither gives any light. */
export function skyNow(l: DayLook, sun: Three, moon: Three, out: SkyLook): void {
  const [day, night, between] = [skyOf(false, sun, moon), skyOf(true, sun, moon), EVENING];
  for (const c of ["low", "mid", "high", "orbC", "lit", "belly"] as const) out[c].copy(day[c]).lerp(night[c], l.n).lerp(l.morning ? TURN.copy(MORNING[c]).lerp(GOLDEN[c], l.rise ?? 1) : between[c], l.glow * 0.92);
  out.much = day.much;
  // (Gray: one thick cover of cloud, lighter low down, and nothing of the sun.)
  const g = l.gray ?? 0;
  if (g > 0) {
    const k = (1 - 0.93 * l.n) * (0.55 + 0.45 * Math.max(l.sun, l.n));
    for (const [c, r, gr, b] of [["low", 0.62, 0.68, 0.74], ["mid", 0.46, 0.52, 0.6], ["high", 0.34, 0.4, 0.49], ["lit", 0.56, 0.62, 0.69], ["belly", 0.36, 0.42, 0.5]] as const) out[c].lerp(GRAY.setRGB(r * k, gr * k, b * k * (1 + 0.5 * l.n)), g * 0.92);
    out.much += (0.62 - out.much) * g;
  }
  const [o, sunUp] = [l.n < 0.5 ? sun : moon, l.n < 0.5];
  out.orb[0] = o[0];
  out.orb[1] = sunUp ? 0.012 + (o[1] - 0.012) * l.sun : o[1];
  out.orb[2] = o[2];
  out.orbC.multiplyScalar(sunUp ? 1 - step(0.3, 0.5, l.n) : step(0.5, 0.85, l.n)).multiplyScalar(1 - 0.92 * g);
}

/** The light on people: the sun as long as there is one, then the lamp they stand by; neither while the one goes and the other isn't on. */
export function peopleNow(l: DayLook, sun: Three, lamp: { at: Three; c: THREE.Color }, out: { key: THREE.Vector4; keyC: THREE.Color; shade: THREE.Color; rim: THREE.Color; haze: THREE.Color }): void {
  const byDay = l.n < 0.5, [r, g, b] = l.tint;
  if (byDay) out.key.set(sun[0], sun[1], sun[2], 0), out.keyC.setRGB(DAY.keyC.r * r, DAY.keyC.g * g, DAY.keyC.b * b).multiplyScalar(1 - step(0.15, 0.5, l.n));
  else out.key.set(lamp.at[0], lamp.at[1], lamp.at[2], 1), out.keyC.copy(lamp.c).multiplyScalar(NIGHT.lamp * step(0.5, 0.9, l.n));
  const mixed = (o: THREE.Color, d: THREE.Color, m: THREE.Color, [r1, g1, b1] = [r, g, b] as Three) => o.setRGB(d.r * r1, d.g * g1, d.b * b1).lerp(m, l.n);
  mixed(out.shade, DAY.people.shade, NIGHT.people.shade, shadeTint(l));
  out.shade.multiplyScalar(1 + (HIGH.people - 1) * highSun(l));
  mixed(out.rim, DAY.people.rim, NIGHT.people.rim);
  mixed(out.haze, DAY.haze, NIGHT.haze);
}

/** In a shader: how far on the lamp with this number is, when so many are. */
export const STAGGER = `float on1(float lamps, vec3 who) { float h = fract(sin(dot(who, vec3(12.9898, 78.233, 37.719))) * 43758.5453); return smoothstep(h * 0.78, h * 0.78 + 0.2, lamps); }`;
/** Points of light (dots of the courts' kit) that come on one after the other. Told `lamps`; not drawn while none is on. */
export function whenDark(o: THREE.Object3D, all: "lamps" | "n" = "lamps"): THREE.Object3D {
  const m = (o as THREE.Mesh).material as THREE.ShaderMaterial;
  if (m.vertexShader.includes("vC = aC;")) {
    m.uniforms["lamps"] = daylight[all];
    m.vertexShader = STAGGER + m.vertexShader.replace("void main() {", "uniform float lamps; void main() {").replace("vC = aC;", "vC = aC * on1(lamps, floor(position * 3.0));");
  }
  return o;
}

/** The last pass: the courts' own (kit.ts `finish`), with the City's two grades in it and the way from one to the other. */
export const FINISH = `varying vec2 vUv; uniform sampler2D t; uniform sampler2D a; uniform sampler2D b; uniform sampler2D c; uniform float k; uniform float e; uniform float n; uniform float dark; uniform float gold;
void main() {
  vec3 v = texture2D(t, vUv).rgb;
  v += (texture2D(a, vUv).rgb * 0.4 + texture2D(b, vUv).rgb * 0.42 + texture2D(c, vUv).rgb * 0.5) * k;
  v *= e;
  float p = max(v.r, max(v.g, v.b));
  float q = p < 0.7 ? p : 1.0 - 0.09 / (p - 0.7 + 0.3);
  v *= q / max(p, 1e-4);
  v = mix(v, vec3(q), 0.16 * smoothstep(1.2, 4.0, p));
  v = mix(v * 12.92, 1.055 * pow(max(v, 0.0), vec3(0.41667)) - 0.055, step(0.0031308, v));
  float l = dot(v, vec3(0.299, 0.587, 0.114));
  // (The full day's own finish: 0 while the sky is gold or rose, and after dark, so those hours are untouched.)
  float noon = (1.0 - smoothstep(0.0, 0.25, dark)) * (1.0 - smoothstep(0.0, 0.25, gold));
  v = mix(vec3(l), v, mix(mix(1.12, 1.14, dark), 1.1, noon));
  v = mix(v, v * v * (3.0 - 2.0 * v), mix(mix(0.16, 0.2, dark), 0.3, noon));
  v += mix(vec3(0.0, 0.008, 0.028), vec3(-0.012, 0.0, 0.03), dark) * (1.0 - smoothstep(0.0, 0.5, l)) + (mix(vec3(0.03, 0.014, -0.012), vec3(0.02, 0.008, -0.004), dark) + vec3(0.03, 0.008, -0.02) * gold) * smoothstep(0.5, 1.0, l);
  v += (vec3(-0.022, -0.004, 0.027) * (1.0 - smoothstep(0.0, 0.5, l)) + vec3(0.02, 0.004, -0.02) * smoothstep(0.5, 1.0, l)) * noon;
  float r = length((vUv - 0.5) * vec2(1.0, 0.92));
  v *= mix(vec3(1.0), mix(mix(vec3(0.62, 0.5, 0.5), vec3(0.3, 0.34, 0.55), dark), vec3(0.48, 0.46, 0.6), noon), smoothstep(0.34, 0.8, r) * mix(mix(0.32, 0.5, dark), 0.44, noon));
  v += (fract(sin(dot(gl_FragCoord.xy + n, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  gl_FragColor = vec4(clamp(v, 0.0, 1.0), 1.0);
}`;
/** The picture maker gets the two numbers its last pass asks for. */
/** By day nothing glows that only stands in the sun, cloth and shoes above all: what glows is far brighter than white. After dark the lamps glow as they did. */
export const glowsFrom = (n: number): number => 1 + 1.4 * (1 - Math.min(1, n * 1.6));
export const graded = <P extends object>(picture: P): P => (Object.defineProperty(picture, "cut", { get: () => glowsFrom(daylight.n.value) }), Object.assign((picture as unknown as { last: THREE.ShaderMaterial }).last.uniforms, { dark: daylight.n, gold: daylight.gold }), picture);
