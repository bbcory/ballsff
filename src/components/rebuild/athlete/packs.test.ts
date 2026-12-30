import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { ARCADE as FOOTBALL } from "./football-arcade-data";
import { ARCADE as HOOPS } from "./arcade-moves-data";
import { BONES } from "./athlete-data";
import { has, likeOf, ON_ASKING, openMove, packClip, type PackId, readPack, ready } from "./packs";
import { PACKS } from "./packs/index";

const DIR = "public/rebuild-data/athlete";
const SIZE = BONES.length * 4 + 4;
const names = Object.keys(PACKS) as PackId[];
const core = { nba: HOOPS, nfl: FOOTBALL } as Record<string, Readonly<Record<string, unknown>>>;

// (Every move file is opened and read here: a busy PC takes longer than the usual five seconds, and that is no fault.)
vi.setConfig({ testTimeout: 30_000 });

describe("the catalogue's packs", () => {
  it("are each one file, as big as its list says, and nothing is left lying about", () => {
    const want = names.filter((p) => PACKS[p].file).map((p) => `pack-${p}-${PACKS[p].file}.bin`);
    expect(readdirSync(DIR).filter((f) => f.startsWith("pack-")).sort()).toEqual(want.sort());
    for (const p of names) if (PACKS[p].file) expect(readFileSync(`${DIR}/pack-${p}-${PACKS[p].file}.bin`).byteLength, p).toBe(PACKS[p].bytes);
  });
  // (Football has 80 KB more: the tackles of ONE ON ONE, which no other game fetches.)
  // (And 70 KB for the kicks by hand: run-ups, snap, hold, punts, kickoffs, the man under it. No one waits for them: like all of these they are fetched one after another, five seconds after a game is running (packsSoon).)
  it("add no more than 1.5 MB to basketball, and 1.65 MB to football", () => {
    for (const [s, most] of [["nba", 1_500_000], ["nfl", 1_650_000]] as const) expect(names.filter((p) => p.startsWith(s)).reduce((n, p) => n + PACKS[p].bytes, 0), s).toBeLessThan(most);
  });
  it("keep the tackles of ONE ON ONE away from every other game", () => {
    expect(names.filter((p) => ON_ASKING.test(p))).toContain("nfl-lay");
    expect(names.filter((p) => p.startsWith("nfl") && !ON_ASKING.test(p)).reduce((n, p) => n + PACKS[p].bytes, 0)).toBeLessThan(1_500_000);
  });
  it("name every move once, and each has a core move to stand in for it", () => {
    for (const s of ["nba", "nfl"]) {
      const seen = new Set(Object.keys(core[s]!));
      for (const p of names) if (p.startsWith(s))
        for (const [id, like] of Object.entries(PACKS[p].like)) {
          expect(seen.has(id), `${p} ${id}`).toBe(false);
          seen.add(id);
          expect(like in core[s]!, `${id} is like ${like}`).toBe(true);
        }
    }
  });
  it("open whole", () => {
    for (const p of names) {
      if (!PACKS[p].file) continue;
      const b = readFileSync(`${DIR}/pack-${p}-${PACKS[p].file}.bin`);
      const f = readPack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer);
      expect(Object.keys(f.moves).sort()).toEqual(Object.keys(PACKS[p].like).sort());
      for (const [id, r] of Object.entries(f.moves)) {
        const m = openMove(f, r);
        for (let i = 0; i < m.n; i++) {
          for (let q = 0; q < BONES.length * 4; q += 4) expect(Math.abs(Math.hypot(...m.A.subarray(i * SIZE + q, i * SIZE + q + 4)) / 32767 - 1), `${id} ${i}`).toBeLessThan(0.01);
          expect(m.A[i * SIZE + SIZE - 3]! / 1e4, `${id} hips`).toBeGreaterThan(-0.1);
        }
        for (const k of m.marks ?? []) expect(k).toBeLessThan(m.n);
      }
    }
  });
  it("aren't there until they are fetched: the core move answers", () => {
    for (const p of names)
      for (const [id, like] of Object.entries(PACKS[p].like)) {
        const s = p.slice(0, 3) as "nba" | "nfl";
        expect(has(id, s)).toBe(false);
        expect(ready(id, s)).toBe(like);
        expect(packClip(id, s)).toBeUndefined();
      }
    expect(ready("m_cross", "nba")).toBe("m_cross");
    expect(likeOf("m_cross", "nba")).toBe("m_cross");
  });
  it("read back what was written, frames between and all", () => {
    // Two joints, three frames of which the middle one is left out, and a ball.
    const head = new TextEncoder().encode(JSON.stringify({ keep: [0, 5], moves: { t: { n: 3, at: 0, k: 2, name: "test", ball: 22 } } }));
    const body = [0, 3, 0, 0, 0, 0, 0, 0, 0, 100, 0, 2, 1, 0, 0, 0, 0, 0, 0, 0, 10, 0, ...[1, 2, 3, 100, 0], ...[0, 0, 0, 0, 0], ...[1, 0, 0, -100, 100]].map((x) => x & 255);
    const b = new Uint8Array(4 + head.length + body.length);
    new DataView(b.buffer).setUint32(0, head.length, true);
    b.set(head, 4);
    b.set(body, 4 + head.length);
    const f = readPack(b.buffer);
    const m = openMove(f, f.moves["t"]!);
    const hip = (i: number) => m.A[i * SIZE + BONES.length * 4 + 1];
    expect([hip(0), hip(1), hip(2)]).toEqual([500, 525, 550]);
    expect(m.A[SIZE - 1]).toBe(3);
    expect(m.A[2 * SIZE + SIZE - 1]).toBe(1);
    expect([...m.A.subarray(m.b!, m.b! + 5)]).toEqual([5, 10, 15, 1000, 0]);
    expect([...m.A.subarray(m.b! + 10, m.b! + 15)]).toEqual([10, 10, 15, 0, 1000]);
  });
});

describe("moves the bar turned down", () => {
  it("are all in the pack they are listed under", async () => {
    const { default: NOT_YET } = await import("./packs/not-yet");
    for (const [p, ids] of Object.entries(NOT_YET)) for (const id of ids) expect(id in PACKS[p as PackId].like, `${p} ${id}`).toBe(true);
  });
});
