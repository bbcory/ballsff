/**
 * Recordings into one small file a sport, with what this PC has (convert.ps1). The recordings themselves stay outside the repository.
 *   bun scripts/sound/pack.ts find <file>                         where the single sounds in a long recording begin and end
 *   bun scripts/sound/pack.ts pack <plan.json> <recordings> [out] the tape, and what is on it into audio/tapes.ts
 * plan.json: { "sport": "hoops", "takes": [{ "id": "rim", "file": "244348.wav", "from": 1.2, "long": 0.5 }, …] }
 * or, ready made in scripts/sound/plan/: { "sport", "sounds": [{ "id", "takes": 7, "long": 0.22, "loud": 1, "source": "262508" or ["708564", "381410"], "hz"?, "after"?, "before"? }] }: the clearest
 * single sounds of the sources are picked (the source: the file's number or name as it came down; `hz`: only those whose weight lies there). A sound with no source is left out, and is silence in the game once the tape is there.
 * `out` left out = public/sounds, and audio/tapes.ts is written. Given = a trial: nothing in the app is touched.
 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { TAKES, type SoundId } from "../../src/components/rebuild/gameday/audio/bodies";
import { TAPES, type Cut, type Sport } from "../../src/components/rebuild/gameday/audio/tapes";
import { BED_EDGE, BED_LONG, bedOf } from "./bed";
import { judge } from "./quality";
import { fft, wav } from "./tape";

const R = 44100;
const MOST = 1.5 * 1024 * 1024;
const GAP = 0.12;
const tmp = mkdtempSync(join(tmpdir(), "bb-pack-"));
process.on("exit", () => rmSync(tmp, { recursive: true, force: true }));
const convert = (a: string, b: string, rate = 96000) => {
  const r = Bun.spawnSync([
    "powershell.exe",
    "-NoProfile",
    "-ExecutionPolicy",
    "Bypass",
    "-File",
    join(import.meta.dir, "convert.ps1"),
    a,
    b,
    String(rate),
  ]);
  if (r.exitCode) throw new Error(`${a}: ${r.stderr.toString().slice(0, 300)}`);
};
/** Any recording as numbers: one ear, 44100 a second. */
export function read(file: string): Float32Array {
  const w = join(tmp, `${createHash("sha1").update(file).digest("hex").slice(0, 10)}.wav`);
  convert(file, w);
  const b = readFileSync(w);
  for (
    let at = 12;
    at + 8 <= b.length;
    at += 8 + b.readUInt32LE(at + 4) + (b.readUInt32LE(at + 4) & 1)
  )
    if (b.toString("latin1", at, at + 4) === "data")
      return Float32Array.from(
        { length: Math.min(b.length - at - 8, b.readUInt32LE(at + 4)) >> 1 },
        (_, i) => b.readInt16LE(at + 8 + i * 2) / 32768,
      );
  throw new Error(`${file}: no sound in it`);
}
/** Single sounds: up over the quiet by 14 dB, over when back within 6 dB of it for a tenth of a second. */
export function find(o: Float32Array): [from: number, long: number, top: number][] {
  const n = Math.round(R * 0.005);
  const e = Array.from(
    { length: Math.floor(o.length / n) },
    (_, i) =>
      10 * Math.log10(o.subarray(i * n, i * n + n).reduce((a, v) => a + v * v, 0) / n + 1e-10),
  );
  const quiet = [...e].sort((a, b) => a - b)[Math.floor(e.length * 0.2)]!;
  const out: [number, number, number][] = [];
  for (let i = 0; i < e.length; i++) {
    if (e[i]! < quiet + 14) continue;
    let [j, still, top] = [i, 0, -99];
    for (; j < e.length && still < 20; j++) {
      top = Math.max(top, e[j]!);
      still = e[j]! < quiet + 6 ? still + 1 : 0;
    }
    out.push([(i * n) / R, ((j - still - i) * n) / R, Math.round(top)]);
    i = j;
  }
  return out;
}

/** Each hit on its own where they come too close together, or ring too long, to be parted by quiet: a sharp rise, at least 0.15 s after the last. */
export function hits(o: Float32Array): [from: number, long: number, top: number][] {
  const n = 220;
  const e = Array.from(
    { length: Math.floor(o.length / n) },
    (_, i) =>
      10 * Math.log10(o.subarray(i * n, i * n + n).reduce((a, v) => a + v * v, 0) / n + 1e-10),
  );
  const quiet = [...e].sort((a, b) => a - b)[Math.floor(e.length * 0.2)]!;
  const at: number[] = [];
  for (let i = 1; i < e.length; i++)
    if (
      e[i]! > quiet + 18 &&
      e[i]! - Math.min(...e.slice(Math.max(0, i - 6), i)) > 12 &&
      (!at.length || i - at.at(-1)! > 30)
    )
      at.push(i);
  return at.map((i, k) => {
    const from = Math.max(0, (i * n) / R - 0.005);
    return [
      from,
      (k + 1 < at.length ? (at[k + 1]! * n) / R : o.length / R) - from,
      Math.round(Math.max(...e.slice(i, i + 10))),
    ];
  });
}

export function encode(o: Float32Array, bits = 96000, most = 0.6): Buffer {
  const [w, m] = [join(tmp, "bed.wav"), join(tmp, "bed.m4a")];
  writeFileSync(w, wav(o, R));
  convert(w, m, bits);
  const bytes = readFileSync(m);
  if (bytes.length > most * 1024 * 1024)
    throw new Error(`${(bytes.length / 1048576).toFixed(2)} MB: over the 0.6 a place may have`);
  return bytes;
}

type Take = {
  id: SoundId;
  file: string;
  from: number;
  long: number;
  over?: { file: string; from: number; long: number; level: number };
};
export interface Wanted {
  id: SoundId;
  takes: number;
  long: number;
  loud?: number;
  source?: string | string[];
  /** "hits": cut at each sharp rise, not at the quiet between. */ cut?: "hits";
  /** Times (s) in the source that are not this sound. */ not?: number[];
  after?: number;
  before?: number;
  /** Only single sounds whose weight lies here (Hz). */ hz?: [number, number];
  /** ...and that last at least so long (s). */ least?: number;
  /** A thing that goes on (a whistle, a buzzer). */ goes?: boolean;
  /** At least this share of it under 600 Hz. */ body?: number;
  /** Each take is one of these laid over one of those: a hit that no one recording has. */ mix?: [
    Omit<Wanted, "id" | "takes">,
    Omit<Wanted, "id" | "takes">,
  ];
}
/** Where a single sound's weight lies (Hz): a dribble low, a net high, a ring between. */
export function weight(o: Float32Array, from: number, long: number): number {
  const N = 4096,
    re = new Float64Array(N),
    im = new Float64Array(N),
    a = Math.round(from * R);
  for (let i = 0; i < N && i < long * R; i++) re[i] = o[a + i] ?? 0;
  fft(re, im);
  let [sum, all] = [0, 0];
  for (let k = 1; k < N / 2; k++) {
    const m = Math.hypot(re[k]!, im[k]!);
    sum += (m * k * R) / N;
    all += m;
  }
  return all ? sum / all : 0;
}
/** A source named by its number or the start of its name, as the file came down. */
export const named = (files: readonly string[], source: string) =>
  files.find((f) => f === source) ?? files.filter((f) => f.startsWith(source)).sort()[0];
/** The ready plan's takes: of the single sounds of the right kind in each source, those that pass the judge (quality.ts), the cleanest first. */
export function picked(
  sounds: readonly Wanted[],
  files: readonly string[],
  heard: (file: string) => Float32Array,
): Take[] {
  const from = (w: Omit<Wanted, "takes">, takes: number) => {
    const all = [w.source ?? []]
      .flat()
      .filter(Boolean)
      .flatMap((source) => {
        const file = named(files, source);
        if (!file) return void console.log(`${w.id}: ${source} is not there`) ?? [];
        const o = heard(file),
          found = w.cut === "hits" ? hits(o) : find(o);
        // (A short file with one sound in it has no quiet to measure it against: taken whole.)
        if (!found.length && o.length < R * 3) {
          const top = o.reduce((a, v) => Math.max(a, Math.abs(v)), 0),
            start = Math.max(
              0,
              o.findIndex((v) => Math.abs(v) > top * 0.04),
            );
          return [{ file, from: start / R, long: o.length / R - start / R }];
        }
        return found
          .filter(([f]) => !w.not?.some((t) => Math.abs(t - f) < 0.05))
          .filter(
            ([f, l]) => f >= (w.after ?? 0) && f <= (w.before ?? Infinity) && l >= (w.least ?? 0),
          )
          .filter(([f, l]) => !w.hz || (weight(o, f, l) >= w.hz[0] && weight(o, f, l) <= w.hz[1]))
          .map(([f, l]) => ({ file, from: f, long: l }));
      });
    const judged = all.map((t) => ({
      t,
      v: judge(heard(t.file), t.from, w.long, { goes: w.goes, body: w.body }),
    }));
    // (A file under a second is one sound as its author cut it: no quiet round it to judge its start or its hum by.)
    for (const { t, v } of judged)
      if (heard(t.file).length < R) v.bad = v.bad.filter((b) => b === "clipped" || b === "thin");
    for (const { t, v } of judged)
      if (v.bad.length)
        console.log(`${w.id}: left out ${t.file} at ${t.from.toFixed(2)} s: ${v.bad.join(", ")}`);
    return judged
      .filter((x) => !x.v.bad.length)
      .sort((a, b) => b.v.clean - a.v.clean)
      .slice(0, takes)
      .map((x) => x.t)
      .sort((a, b) => a.file.localeCompare(b.file) || a.from - b.from);
  };
  return sounds.flatMap((w) => {
    let best: Take[];
    if (w.mix) {
      const [one, two] = w.mix.map((part) => from({ ...part, id: w.id }, w.takes));
      best =
        one!.length && two!.length
          ? Array.from(
              { length: Math.min(w.takes, Math.max(one!.length, two!.length)) },
              (_, k) => ({
                id: w.id,
                ...one![k % one!.length]!,
                long: w.long,
                over: { ...two![k % two!.length]!, long: w.long, level: 0.7 },
              }),
            )
          : [];
    } else best = from(w, w.takes).map((t) => ({ id: w.id, ...t, long: w.long }));
    if ((w.mix || w.source) && best.length < w.takes)
      console.log(`${w.id}: only ${best.length} of ${w.takes}`);
    for (const t of best)
      console.log(
        `${w.id}: ${t.file} at ${t.from.toFixed(2)} s${t.over ? ` with ${t.over.file} at ${t.over.from.toFixed(2)} s` : ""}`,
      );
    return best;
  });
}

if (import.meta.main) {
  const [how, a = "", from = "", out] = process.argv.slice(2);
  if (how === "find") {
    const o = read(a);
    for (const [f, l, t] of find(o))
      console.log(
        `from ${f.toFixed(3)}  long ${l.toFixed(3)}  top ${t} dB  weight ${Math.round(weight(o, f, l))} Hz`,
      );
  } else if (how === "bed") {
    // bun scripts/sound/pack.ts bed <recording> <name> <places, with commas> [from second] [seconds that go round] [bits a second]
    const [, , name = "", places = "", start = "0", long = String(BED_LONG), bits = "96000"] =
      process.argv.slice(2);
    const bytes = encode(bedOf(read(a), Number(start), Number(long)), Number(bits));
    const file = `bed-${name}-${createHash("sha1").update(bytes).digest("hex").slice(0, 8)}.m4a`;
    mkdirSync("public/sounds", { recursive: true });
    writeFileSync(join("public/sounds", file), bytes);
    const f = "src/components/rebuild/gameday/audio/beds.ts";
    const s = readFileSync(f, "utf8");
    const at = s.indexOf("export const BEDS");
    // (Read as code, not as text: prettier lays the list out in its own way.)
    const list: Record<string, unknown> = { ...(await import(resolve(f))).BEDS };
    for (const p of places.split(","))
      list[p] = { file: `/sounds/${file}`, from: BED_EDGE, long: Number(long) };
    writeFileSync(
      f,
      s.slice(0, at) +
        `export const BEDS: Partial<Record<Venue, Bed>> = ${JSON.stringify(list)};\n`,
    );
    console.log(`${file}: ${(bytes.length / 1024).toFixed(0)} KB for ${places}`);
  } else if (how === "pack") {
    const plan = JSON.parse(readFileSync(a, "utf8")) as {
      sport: Sport;
      takes?: Take[];
      sounds?: Wanted[];
    };
    const kept = new Map<string, Float32Array>();
    const heard = (file: string) =>
      kept.get(file) ?? (kept.set(file, read(join(from, file))), kept.get(file)!);
    plan.takes ??= picked(plan.sounds ?? [], readdirSync(from), heard);
    if (!plan.takes.length) throw new Error("no takes: put file names in the plan's 'source'");
    const loud = Object.fromEntries(
      (plan.sounds ?? [])
        .filter((w) => (w.loud ?? 1) !== 1 && plan.takes!.some((t) => t.id === w.id))
        .map((w) => [w.id, w.loud!]),
    );
    const parts: Float32Array[] = [];
    const cuts: Partial<Record<SoundId, Cut[]>> = {};
    let at = GAP;
    for (const t of plan.takes) {
      if (!(t.id in TAKES)) throw new Error(`no such sound: ${t.id}`);
      const all = heard(t.file);
      const o = Float32Array.from(
        all.subarray(Math.round(t.from * R), Math.round((t.from + t.long) * R)),
      );
      if (t.over) {
        const under = heard(t.over.file).subarray(
          Math.round(t.over.from * R),
          Math.round((t.over.from + t.over.long) * R),
        );
        const top = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-9);
        const k = (t.over.level * top(o)) / top(under);
        for (let i = 0; i < o.length && i < under.length; i++) o[i]! += under[i]! * k;
      }
      let top = 0;
      for (const v of o) top = Math.max(top, Math.abs(v));
      if (!top) throw new Error(`${t.file} at ${t.from}: nothing there`);
      const ease = Math.min(o.length >> 1, Math.round(R * 0.015));
      for (let i = 0; i < o.length; i++)
        o[i] = ((o[i]! * 0.8) / top) * Math.min(1, (o.length - i) / ease);
      (cuts[t.id] ??= []).push([+at.toFixed(3), +(o.length / R).toFixed(3)]);
      console.log(`  on the tape at ${at.toFixed(1)} s: ${t.id}`);
      parts.push(o);
      at += o.length / R + GAP;
    }
    const tape = new Float32Array(Math.ceil((at + GAP) * R));
    const flat = Object.fromEntries(Object.keys(cuts).map((k) => [k, 0])) as Record<string, number>;
    plan.takes.forEach((t, i) =>
      tape.set(parts[i]!, Math.round(cuts[t.id]![flat[t.id]!++]![0] * R)),
    );
    const w = join(tmp, "tape.wav");
    writeFileSync(w, wav(tape, R));
    // (LISTEN=<file.wav>: every take in order, to be heard by somebody who can.)
    if (process.env["LISTEN"]) writeFileSync(process.env["LISTEN"], wav(tape, R));
    const m = join(tmp, "tape.m4a");
    convert(w, m);
    const bytes = readFileSync(m);
    if (bytes.length > MOST)
      throw new Error(`${(bytes.length / 1048576).toFixed(2)} MB: over the 1.5 a sport may have`);
    const name = `${plan.sport}-${createHash("sha1").update(bytes).digest("hex").slice(0, 8)}.m4a`;
    const dir = out ?? "public/sounds";
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, name), bytes);
    const tapes = {
      ...TAPES,
      [plan.sport]: {
        file: `/sounds/${name}`,
        cuts,
        ...(Object.keys(loud).length ? { loud } : {}),
      },
    };
    if (out) writeFileSync(join(out, "tapes.json"), JSON.stringify(tapes, null, 1));
    else {
      const f = "src/components/rebuild/gameday/audio/tapes.ts";
      const s = readFileSync(f, "utf8");
      writeFileSync(
        f,
        s.slice(0, s.indexOf("export const TAPES")) +
          `export const TAPES: Partial<Record<Sport, Tape>> = ${JSON.stringify(tapes)};\n`,
      );
    }
    console.log(
      `${name}: ${plan.takes.length} takes, ${at.toFixed(1)} s, ${(bytes.length / 1024).toFixed(0)} KB`,
    );
  }
}
