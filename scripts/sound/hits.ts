/**
 * The football hits and the cheer (Dec 27), each take picked by hand from the recordings' own numbers, and put on the tapes:
 *   bun scripts/sound/hits.ts <the folder with the eight recordings, as WAV files named by their numbers>
 * Run once on the tapes as pack.ts left them: it writes both anew and their places into audio/tapes.ts.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync, mkdirSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { encode, read } from "./pack";
import { wav } from "./tape";

const R = 44100;
const GAP = 0.12;
const F = "src/components/rebuild/gameday/audio/tapes.ts";
type Cut = [number, number];

/** [recording, from (s), long (s), what is laid on top: recording, from, how high against it] */
type Pick = [string, number, number, [string, number, number]?];
const CATCH: Pick[] = [
  ["425254", 14.83, 0.12],
  ["425254", 13.75, 0.12],
  ["425254", 10.33, 0.12],
  ["425254", 6.68, 0.12],
];
const HIT: Pick[] = [
  ["637254", 9.13, 0.2],
  ["637254", 9.38, 0.2],
  ["637254", 9.67, 0.2],
  ["637254", 3.39, 0.18],
];
// (The pad crack is the practice's own, from stretches with no voice in them.)
const HARD: Pick[] = [
  ["637254", 9.13, 0.24, ["322927", 6.5, 0.9]],
  ["637254", 3.95, 0.24, ["322927", 5.04, 0.9]],
];
const DOWN: Pick[] = [
  ["2452", 0.27, 0.22],
  ["213912", 0.32, 0.22],
  ["213912", 7.87, 0.22],
  ["213912", 18.41, 0.22],
];

const dir = process.argv[2]!;
const held = new Map<string, Float32Array>();
const rec = (n: string) => {
  const got = held.get(n);
  if (got) return got;
  const f = readdirSync(dir).find((x) => x.startsWith(`dec-${n}`))!;
  const o = read(join(dir, f));
  held.set(n, o);
  return o;
};
const top = (o: Float32Array) => o.reduce((a, v) => Math.max(a, Math.abs(v)), 1e-9);
const loudest = (o: Float32Array) => {
  let at = 0;
  o.forEach((v, i) => void (Math.abs(v) > Math.abs(o[at]!) && (at = i)));
  return at;
};
/** From so that its loudest point is 12 ms in at the latest. */
const snug = (n: string, from: number, long: number) => {
  const a = Math.round(from * R);
  const o = rec(n).slice(a, a + Math.round(long * R));
  const cut = Math.max(0, loudest(o) - Math.round(0.012 * R));
  return rec(n).slice(a + cut, a + cut + Math.round(long * R));
};
/** No ring of a floor: what is over `hz` falls away. */
const dull = (o: Float32Array, hz: number) => {
  const k = 1 - Math.exp((-2 * Math.PI * hz) / R);
  let y = 0;
  return o.map((v) => (y += (v - y) * k));
};
function take([n, from, long, over]: Pick, soft: boolean): Float32Array {
  let o = snug(n, from, long);
  if (soft) o = dull(o, 1800);
  const k = 0.8 / top(o);
  o = o.map((v) => v * k);
  if (over) {
    const u = snug(over[0], over[1], long);
    const j = (0.8 * over[2]) / top(u);
    for (let i = 0; i < u.length && i < o.length; i++) o[i]! += u[i]! * j;
  }
  const t = 0.8 / top(o);
  const [rise, ease] = [Math.round(0.001 * R), Math.round((soft ? 0.08 : 0.03) * R)];
  return o.map((v, i) => v * t * Math.min(1, i / rise, (o.length - i) / ease));
}
/** The crowd at its height: in within a quarter second, gone by 2.6 s. */
function cheer(): Float32Array {
  const all = rec("365132");
  const long = Math.round(2.6 * R);
  let [best, at] = [0, 0];
  for (let a = 0; a + long <= all.length; a += R / 10) {
    let s = 0;
    for (let i = a; i < a + long; i += 8) s += all[i]! ** 2;
    if (s > best) [best, at] = [s, a];
  }
  const o = all.slice(at, at + long);
  const k = 0.8 / top(o);
  const [rise, fall] = [0.25 * R, 1.1 * R];
  return o.map((v, i) => v * k * Math.min(1, 0.05 + i / rise, (o.length - i) / fall));
}

/** A tape from sounds: each id's takes one after the other (an id may share another's). */
function tape(sport: string, parts: [string[], Float32Array][]) {
  const cuts: Record<string, Cut[]> = {};
  let at = GAP;
  const placed = parts.map(([ids, o]) => {
    const from = at;
    for (const id of ids) (cuts[id] ??= []).push([+from.toFixed(3), +(o.length / R).toFixed(3)]);
    at += o.length / R + GAP;
    return [from, o] as const;
  });
  const all = new Float32Array(Math.ceil((at + GAP) * R));
  for (const [from, o] of placed) all.set(o, Math.round(from * R));
  const bytes = encode(all, 96000, 1.5);
  const name = `${sport}-${createHash("sha1").update(bytes).digest("hex").slice(0, 8)}.m4a`;
  writeFileSync(join("public/sounds", name), bytes);
  console.log(
    `${name}: ${parts.length} takes, ${at.toFixed(1)} s, ${(bytes.length / 1024).toFixed(0)} KB`,
  );
  return { file: `/sounds/${name}`, cuts };
}

const { TAPES } = (await import(
  resolve(F)
)) as typeof import("../../src/components/rebuild/gameday/audio/tapes");
/** What is on a sport's tape now, to be laid down again. */
function kept(sport: "hoops" | "foot", ids: string[]): [string[], Float32Array][] {
  const t = TAPES[sport]!;
  const all = read(join("public", t.file));
  return ids.flatMap((id) =>
    t.cuts[id as keyof typeof t.cuts]!.map(([from, long]): [string[], Float32Array] => [
      [id],
      all.slice(Math.round(from * R), Math.round((from + long) * R)),
    ]),
  );
}
mkdirSync(join(tmpdir(), "bb-hits"), { recursive: true });
const roar = cheer();
const foot = tape("foot", [
  ...CATCH.map((p): [string[], Float32Array] => [["catchTwo"], take(p, false)]),
  ...HIT.map((p): [string[], Float32Array] => [["pads"], take(p, false)]),
  ...HARD.map((p): [string[], Float32Array] => [["padsHard"], take(p, false)]),
  ...DOWN.map((p): [string[], Float32Array] => [["downGrass", "downStone"], take(p, true)]),
  [["posterRoar"], roar],
  ...kept("foot", ["whistle"]),
]);
const hoops = tape("hoops", [
  ...kept(
    "hoops",
    Object.keys(TAPES.hoops!.cuts).filter((id) => id !== "posterRoar"),
  ),
  [["posterRoar"], roar],
]);
/** Against the others: how high each comes out (scripts/sound/hits.ts). */
// (The hits start where the stand-ins were and are turned down in level.ts; the landing softer than the contact; the whistle as it was.)
const LOUD = {
  downGrass: 0.7,
  downStone: 0.7,
  posterRoar: 0.35,
  whistle: 0.6,
};
const next = {
  hoops: { ...hoops, loud: { ...TAPES.hoops!.loud, posterRoar: 0.35 } },
  foot: { ...foot, loud: LOUD },
};
const s = readFileSync(F, "utf8");
writeFileSync(
  F,
  s.slice(0, s.indexOf("export const TAPES")) +
    `export const TAPES: Partial<Record<Sport, Tape>> = ${JSON.stringify(next)};\n`,
);
for (const t of [TAPES.hoops!, TAPES.foot!])
  if (t.file !== next.hoops.file && t.file !== next.foot.file) unlinkSync(join("public", t.file));
