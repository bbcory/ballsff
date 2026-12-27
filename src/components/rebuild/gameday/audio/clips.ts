/**
 * Real recordings in place of made sounds. Each sport has one small file with every take in it, one after another, and a list
 * (`TAPES`) of where each begins and how long it is. It is fetched a few seconds after the game is up, never before the first
 * picture, once for as long as the app is open. Until it is here, or if it never comes, the made sounds play (bodies.ts).
 * Once it is here, that sport makes no made sound any more: what is not on its tape is silent.
 */
import { TAKES, type SoundId } from "./bodies";
import { BEDS } from "./beds";
import type { Venue } from "./ear";
import { TAPES, type Cut, type Sport, type Tape } from "./tapes";

export { TAPES, type Cut, type Sport, type Tape };

/** Asked for at once (ms): the first whistle should already be the recording. */
const LATER = 0;
const PEAK = 0.9;
const real = new Map<SoundId, AudioBuffer[]>();
const asked = new Map<Sport, "waiting" | "here" | "failed">();
const louder = new Map<SoundId, number>();
/** The files themselves, fetched before there is a sound engine (in a menu). */
const bytes = new Map<Sport, Promise<ArrayBuffer>>();
export const loudOf = (id: SoundId) => louder.get(id) ?? 1;
const beds = new Map<string, AudioBuffer | null>();
/** A place's bed: null until it is here, asked for the first time it is wanted. Any trouble and the place is simply quiet. */
export function bedSound(venue: Venue, ctx: AudioContext, list = BEDS): AudioBuffer | null {
  const bed = list[venue];
  if (!bed) return null;
  if (!beds.has(bed.file)) {
    beds.set(bed.file, null);
    void fetch(bed.file)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then(
        (data) =>
          new Promise<AudioBuffer>((ok, no) => void ctx.decodeAudioData(data, ok, no)?.catch(no)),
      )
      .then((b) => beds.set(bed.file, b))
      .catch(() => undefined);
  }
  return beds.get(bed.file) ?? null;
}
/** The file, once. */
function file(sport: Sport, tape: Tape) {
  let b = bytes.get(sport);
  if (!b) {
    b = fetch(tape.file).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.arrayBuffer();
    });
    // (Failed in a menu: a game asks again.)
    b.catch(() => bytes.delete(sport));
    bytes.set(sport, b);
  }
  return b;
}
/** From Park's menu: both sports' files are on the phone before a game is opened. Nothing while there are no recordings. */
export function fetchBytes(tapes = TAPES) {
  for (const [sport, tape] of Object.entries(tapes) as [Sport, Tape][])
    void file(sport, tape).catch(() => undefined);
}

/** How many different takes there are of a sound right now: the recordings', once they are here. */
export const takesOf = (id: SoundId): number => real.get(id)?.length ?? TAKES[id];
export const clip = (id: SoundId, take: number): AudioBuffer | null => {
  const r = real.get(id);
  return r?.length ? r[take % r.length]! : null;
};

/** One take off the tape: from where its sound really starts (files are padded a little when they are packed), brought to one height, its end eased. */
export function cutOut(
  all: Float32Array,
  rate: number,
  [from, long]: Cut,
): Float32Array<ArrayBuffer> {
  const a = Math.max(0, Math.round((from - 0.02) * rate));
  const b = Math.min(all.length, Math.round((from + long + 0.06) * rate));
  let top = 0;
  for (let i = a; i < b; i++) top = Math.max(top, Math.abs(all[i]!));
  let start = a;
  while (start < b && Math.abs(all[start]!) < top * 0.04) start++;
  start = Math.max(a, start - Math.round(0.001 * rate));
  const o = new Float32Array(Math.max(1, Math.min(b - start, Math.round(long * rate))));
  const ease = Math.min(o.length, Math.round(0.02 * rate));
  for (let i = 0; i < o.length; i++)
    o[i] = top ? (all[start + i]! * PEAK * Math.min(1, (o.length - i) / ease)) / top : 0;
  return o;
}

/** Fetches a sport's tape, once. Any trouble at all and the made sounds simply stay. */
export function fetchTape(sport: Sport, ctx: AudioContext, wait = LATER, tapes = TAPES) {
  const tape = tapes[sport];
  if (!tape || asked.has(sport)) return;
  asked.set(sport, "waiting");
  setTimeout(() => void bring(sport, tape, ctx), wait);
}
async function bring(sport: Sport, tape: Tape, ctx: AudioContext) {
  try {
    // (A copy: decoding empties what it is given, and a new engine may ask again.)
    const data = (await file(sport, tape)).slice(0);
    // (The old way of asking works on every iPhone.)
    const all = await new Promise<AudioBuffer>(
      (ok, no) => void ctx.decodeAudioData(data, ok, no)?.catch(no),
    );
    const pcm = all.getChannelData(0);
    const cut = new Map<SoundId, AudioBuffer[]>();
    for (const [id, cuts] of Object.entries(tape.cuts) as [SoundId, readonly Cut[]][]) {
      const list: AudioBuffer[] = [];
      for (const c of cuts) {
        const o = cutOut(pcm, all.sampleRate, c);
        const b = ctx.createBuffer(1, o.length, all.sampleRate);
        b.copyToChannel(o, 0);
        list.push(b);
        // (A few at a time: a frame is due.)
        await new Promise((go) => setTimeout(go, 0));
      }
      if (list.length) cut.set(id, list);
    }
    for (const [id, l] of cut) real.set(id, l);
    for (const [id, k] of Object.entries(tape.loud ?? {}) as [SoundId, number][]) louder.set(id, k);
    asked.set(sport, "here");
  } catch {
    asked.set(sport, "failed");
  }
}
/** For the tests. */
export const tapeState = (s: Sport) => asked.get(s) ?? "never asked";
export const forgetTapes = () => (
  real.clear(),
  asked.clear(),
  louder.clear(),
  bytes.clear(),
  beds.clear()
);
