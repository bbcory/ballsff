/**
 * Whether a take off a recording is any good, by numbers, before anybody hears it. A take with any of these is left out; silence in the game is better.
 *   clipped  the recording hit its ceiling: flat tops
 *   hum      mains hum (50 / 60 Hz and its doubles) is nearly as loud as the quiet allows nothing to be
 *   second   another hit after the first had died away: a second ball, a second bounce
 *   voice    something that holds a throat's pitch (90 to 350 a second) before it or long after it
 *   start    it doesn't begin from quiet, or it creeps in
 *   thin     hardly anything low in it, where the thing is a body or a ball (a thin clank)
 * Numbers can't say that a thing sounds like what it is called: somebody still has to listen.
 */
export const R = 44100;
const db = (v: number) => 20 * Math.log10(v + 1e-10);
const rms = (o: Float32Array, a: number, b: number) => {
  a = Math.max(0, Math.round(a));
  b = Math.min(o.length, Math.round(b));
  let s = 0;
  for (let i = a; i < b; i++) s += o[i]! * o[i]!;
  return b > a ? Math.sqrt(s / (b - a)) : 0;
};
const peak = (o: Float32Array, a: number, b: number) => {
  let top = 0;
  for (let i = Math.max(0, Math.round(a)); i < Math.min(o.length, Math.round(b)); i++)
    top = Math.max(top, Math.abs(o[i]!));
  return top;
};
/** How loud one tone is in a stretch (Goertzel). */
function tone(o: Float32Array, a: number, n: number, hz: number) {
  const k = 2 * Math.cos((2 * Math.PI * hz) / R);
  let [s1, s2] = [0, 0];
  for (let i = a; i < a + n; i++) [s1, s2] = [(o[i] ?? 0) + k * s1 - s2, s1];
  return (Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - k * s1 * s2)) * 2) / n;
}
/**
 * How much a stretch repeats itself the way a throat does: 0 unless what it repeats at is 90 to 350 a second (a ring high up also repeats at
 * every multiple of its own beat, so the shortest beat that holds as well as the best one is the one that counts).
 */
export function voiced(o: Float32Array, a: number, n: number): number {
  let own = 0;
  for (let i = a; i < a + n; i++) own += (o[i] ?? 0) ** 2;
  if (own / n < 1e-7) return 0;
  const at: [lag: number, how: number][] = [];
  for (let lag = Math.floor(R / 1200); lag <= R / 90; lag++) {
    let [s, e] = [0, 0];
    for (let i = a; i < a + n - lag; i += 2) ((s += o[i]! * o[i + lag]!), (e += o[i + lag]! ** 2));
    at.push([lag, s / (Math.sqrt((own / 2) * e) + 1e-12)]);
  }
  // (Past the first dip: right beside itself everything is alike.)
  const dip = at.findIndex(([, v]) => v < 0.3);
  if (dip < 0) return 0;
  const rest = at.slice(dip);
  const best = rest.reduce((m, [, v]) => Math.max(m, v), 0);
  const first = rest.find(([, v]) => v > best * 0.9)!;
  return first[0] >= R / 350 ? best : 0;
}
/** The share of a stretch's weight that lies under 600 Hz. */
export function body(o: Float32Array, a: number, b: number): number {
  const k = 1 - Math.exp((-2 * Math.PI * 600) / R);
  let [low, all, under] = [0, 0, 0];
  for (let i = a; i < Math.min(o.length, b); i++) {
    low += (o[i]! - low) * k;
    all += o[i]! * o[i]!;
    under += low * low;
  }
  return all ? under / all : 0;
}
export interface Judge {
  /** A thing that goes on (a whistle, the buzzer): a second swell and a slow start are its nature. */
  goes?: boolean;
  /** At least this share under 600 Hz. */
  body?: number;
}
export interface Verdict {
  bad: string[];
  /** How far it stands over the quiet of its file (dB): the higher, the cleaner. */
  clean: number;
}
/** The take `long` seconds from `from` in a whole recording. */
export function judge(o: Float32Array, from: number, long: number, how: Judge = {}): Verdict {
  const a = Math.round(from * R);
  const b = Math.min(o.length, a + Math.round(long * R));
  const bad: string[] = [];
  const top = peak(o, a, b);
  const n = Math.round(R * 0.01);
  const all = Array.from({ length: Math.floor(o.length / n) }, (_, i) =>
    rms(o, i * n, i * n + n),
  ).sort((x, y) => x - y);
  const quiet = all[Math.floor(all.length * 0.1)] ?? 0;
  // (A few samples flat at a slap's tip can't be heard; a top held flat for a quarter of a millisecond can.)
  let [flat, run] = [0, 0];
  for (let i = a; i < b; i++)
    ((run = Math.abs(o[i]!) > 0.985 ? run + 1 : 0), (flat = Math.max(flat, run)));
  if (flat > 12) bad.push("clipped");
  // Hum belongs to the whole recording: listened for in the quietest quarter second of it, where nothing else is.
  const span = Math.round(R * 0.25);
  if (o.length > span) {
    let [still, low] = [0, Infinity];
    for (let i = 0; i + span <= o.length; i += span >> 1) {
      const v = rms(o, i, i + span);
      if (v < low) [still, low] = [i, v];
    }
    const mains = Math.max(...[50, 60, 100, 120, 150, 180].map((hz) => tone(o, still, span, hz)));
    if (db(mains) > db(top) - 36) bad.push("hum");
  }
  const lead = rms(o, a - R * 0.05, a - R * 0.005);
  let rise = a;
  while (rise < b && Math.abs(o[rise]!) < top * 0.1) rise++;
  let at = rise;
  while (at < b && Math.abs(o[at]!) < top * 0.6) at++;
  // (A file that begins on the hit has nothing before it to judge.)
  if ((a > R * 0.04 && db(lead) > db(top) - 26) || (!how.goes && at - rise > R * 0.04))
    bad.push("start");
  if (!how.goes) {
    let fell = false;
    for (let i = at; i + n <= b; i += n) {
      const v = db(peak(o, i, i + n));
      if (v < db(top) - 16) fell = true;
      else if (fell && v > db(top) - 8) {
        bad.push("second");
        break;
      }
    }
  }
  const stretch = Math.round(R * 0.12);
  const talk = (s: number) =>
    s >= 0 &&
    s + stretch <= o.length &&
    db(rms(o, s, s + stretch)) > db(top) - 34 &&
    voiced(o, s, stretch) > 0.6;
  // (After it, only what doesn't die away: a hit's own ring does, a voice over it need not.)
  const holds =
    !how.goes &&
    b - a > R * 0.3 &&
    rms(o, b - stretch, b) > rms(o, b - 2 * stretch, b - stretch) * 0.8;
  if (talk(a - stretch - Math.round(R * 0.02)) || (holds && talk(b - stretch))) bad.push("voice");
  if (how.body !== undefined && body(o, a, b) < how.body) bad.push("thin");
  return { bad, clean: db(top) - db(quiet) };
}
