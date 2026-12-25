import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BONES, CLIPS } from "./athlete-data";
import { ARCADE, ARCADE_FILE } from "./arcade-moves-data";
import { type Add, ArcadeWalk, GAITS } from "./arcade-walk";
import { arcadeMoves, infoOf } from "./athlete";
import { likeOf, openMove, readPack } from "./packs";
import { PACKS } from "./packs/index";
import { contestOf, emoteOf, EMOTES, feel, passOf, stanceOf } from "@/components/rebuild/nba/gameday/acts";
import { pickFinish } from "@/components/rebuild/nba/gameday/finishes";
import { dribbleOf, handleOf } from "@/components/rebuild/nba/gameday/handle";
import { gaitOf } from "@/components/rebuild/nba/gameday/runs";
import type { Ent, Ev } from "@/lib/rebuild/nba/play/sim";

const DIR = "public/rebuild-data/athlete";
const NB = BONES.length;
const SIZE = NB * 4 + 4;
const b = readFileSync(`${DIR}/arcade-moves-${ARCADE_FILE}.bin`);
const raw = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
/** A move from the core or from its pack, as the game opens it. */
const packs = Object.entries(PACKS).filter(([p, x]) => p.startsWith("nba-") && x.file).map(([p, x]) => {
  const f = readFileSync(`${DIR}/pack-${p}-${x.file}.bin`);
  return readPack(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength) as ArrayBuffer);
});
const move = (id: string): { n: number; b?: number; A: Int16Array } => {
  const p = packs.find((x) => x.moves[id]);
  if (p) return openMove(p, p.moves[id]!);
  expect(ARCADE[id], id).toBeTruthy();
  return { ...ARCADE[id]!, A: raw };
};
/** What only football or the recordings use. */
const NOT_OURS = new Set(["stand", "walk", "jog", "run", "sprint", "back", "dset", "slide", "hwalk", "throw", "fallB", "dive"]);

describe("the arcade moves", () => {
  it("are off, and today's moves answer, until somebody turns them on", () => {
    expect(arcadeMoves()).toBe(false);
    expect(infoOf("j_pure")).toBe(CLIPS.j_pure);
  });
  it("have every move the game asks for, steered by the same marks", () => {
    for (const [id, c] of Object.entries(CLIPS) as [string, { n: number; marks?: readonly number[] }][]) {
      if (NOT_OURS.has(id)) continue;
      expect(ARCADE[id], id).toBeTruthy();
      expect(ARCADE[id]!.marks, id).toEqual(c.marks);
      if (c.marks) expect(ARCADE[id]!.n, id).toBe(c.n);
    }
  });
  it("are one file, whole, and a smaller download than the moves and recordings they stand in for", () => {
    expect(readdirSync(DIR).filter((f) => f.startsWith("arcade-moves-"))).toEqual([`arcade-moves-${ARCADE_FILE}.bin`]);
    const end = Math.max(...Object.values(ARCADE).map((c) => (c.b === undefined ? c.o + c.n * SIZE : c.b + c.n * 5)));
    expect(raw.length).toBe(end);
    expect(b.byteLength).toBeLessThan(1_400_000);
  });
});

describe("getting about the arcade way", () => {
  // (athlete.ts has the real one, which also goes between frames.)
  const add: Add = (out, id, u, w, flip) => {
    const c = ARCADE[id] ?? ARCADE[likeOf(id, "nba")]!;
    const i = Math.floor((((u + (flip ? 0.5 : 0)) % 1) + 1) % 1 * c.n) % c.n;
    for (let k = 0; k < NB * 4; k++) out[k] = out[k]! + (raw[c.o + i * SIZE + k]! / 32767) * w;
    for (let k = 0; k < 3; k++) out[NB * 4 + k] = out[NB * 4 + k]! + (raw[c.o + i * SIZE + NB * 4 + k]! / 1e4) * w;
  };
  const still = { dt: 1 / 60, vl: 0, vf: 0, al: 0, af: 0, low: false, ball: false, snap: false, hand: 1, safe: 1, stand: "idle", handle: "hset", clock: 0, seed: 0.3 };
  it("never loses his shape, whichever way and however hard he goes", () => {
    const w = new ArcadeWalk(0.3, add);
    for (let i = 0; i < 1500; i++) {
      const a = i * 0.013;
      const v = 1.7 + 1.7 * Math.sin(i * 0.05);
      const P = w.step({ ...still, clock: i / 60, vl: v * Math.sin(a), vf: v * Math.cos(a), al: 15 * Math.sin(i * 0.2), af: 15 * Math.cos(i * 0.17), low: i % 400 > 200, ball: i % 600 > 300, safe: i % 150 > 75 ? 1 : -1, snap: i % 333 === 0 });
      for (const x of P) expect(Number.isFinite(x)).toBe(true);
      for (let o = 0; o < NB * 4; o += 4) expect(Math.hypot(P[o]!, P[o + 1]!, P[o + 2]!, P[o + 3]!)).toBeCloseTo(1, 3);
      expect(P[NB * 4 + 1]!).toBeGreaterThan(0.33);
      expect(P[NB * 4 + 1]!).toBeLessThan(0.6);
    }
  });
  it("stands any way a pack has, before that pack has come", () => {
    for (const [p, { like }] of Object.entries(PACKS))
      if (p.startsWith("nba"))
        for (const id of Object.keys(like)) for (const ball of [false, true]) {
          const w = new ArcadeWalk(0.3, add);
          for (let i = 0; i < 40; i++) for (const x of w.step({ ...still, clock: i / 60, stand: id, ball, snap: i === 0 })) expect(Number.isFinite(x), id).toBe(true);
        }
  });
  it("bounces the ball about once a stride, and takes it over to the safe hand by himself", () => {
    const w = new ArcadeWalk(0, add);
    let bounces = 0;
    let was = 0;
    for (let i = 0; i < 180; i++) {
      w.step({ ...still, ball: true, vf: 2.3 });
      const c = w.ballCode;
      if (was > 0 && was < 460 && c >= 460 && c < 1000) bounces++;
      was = c;
      expect(c).toBeGreaterThan(0);
    }
    expect(bounces).toBeGreaterThanOrEqual(4);
    expect(bounces).toBeLessThanOrEqual(6);
    for (let i = 0; i < 90; i++) w.step({ ...still, ball: true, vf: 2.3, safe: -1, hand: w.ballCode < 0 ? -1 : 1 });
    expect(w.ballCode).toBeLessThan(0);
  });
});

describe("what an arcade man feels like doing", () => {
  const ents = Array.from({ length: 10 }, (_, i) => ({ i, team: i < 5 ? 0 : 1, pl: { id: `p${i}` } })) as unknown as Ent[];
  const evs = Array.from({ length: 300 }, (_, n) => [
    { k: "make", n, e: n % 5, pts: n % 2 ? 3 : 2, kind: n % 3 ? "jumper" : "dunk" },
    { k: "miss", n, e: n % 5, kind: "jumper" },
    { k: "block", n, e: n % 5, by: 5 + (n % 5) },
    { k: "steal", n, e: n % 5, by: 5 + (n % 5) },
  ]).flat() as unknown as Ev[];
  it("is always a move the set has", () => {
    const asked = new Set<string>();
    for (const ev of evs) for (const f of feel(ev, ents)) asked.add(f.id);
    for (let n = 0; n < 4000; n += 37)
      for (const e of ents) {
        for (const dead of [true, false]) for (const guard of [true, false]) asked.add(stanceOf(e.pl.id, dead, 5, { n, guard }));
        for (const k of Object.keys(EMOTES) as (keyof typeof EMOTES)[]) asked.add(emoteOf(k, false, n, e.pl.id, true));
        for (const a of [0, 1, -2]) asked.add(passOf(e.pl.id, n, a, 20, 80, undefined, true)?.id ?? "pass");
        asked.add(contestOf(e.pl.id, n, true, true));
      }
    for (const id of [...asked, "h_rim", "h_rim1", "m_between"]) expect(ARCADE[id], id).toBeTruthy();
    expect(asked.size).toBeGreaterThan(25);
  });
  it("is the same on both phones, and not the same for everybody", () => {
    for (const ev of evs.slice(0, 40)) expect(feel(ev, ents)).toEqual(feel(ev, ents));
    let mixed = 0;
    for (let n = 0; n < 3000; n += 100) if (new Set(ents.slice(0, 5).map((e) => stanceOf(e.pl.id, false, 0, { n, guard: false }))).size > 1) mixed++;
    expect(mixed).toBeGreaterThan(27);
  });
  it("leaves today's picks alone with the switch off", () => {
    for (let n = 0; n < 200; n++)
      for (const e of ents) {
        expect(["i_ready", "idle"]).toContain(stanceOf(e.pl.id, false, n));
        expect(passOf(e.pl.id, n, 1, 20, 80)?.id).not.toBe("p_nolook");
        for (const k of Object.keys(EMOTES) as (keyof typeof EMOTES)[]) expect(EMOTES[k]).toContain(emoteOf(k, false, n, e.pl.id));
      }
  });
  it("has a standing dribble for every few seconds, never the same twice running", () => {
    const seen = new Set<string>();
    for (const e of ents) {
      let was = "";
      for (let n = 0; n < 6000; n += 20) {
        const h = handleOf(e.pl.id, n);
        expect(move(h).b, h).toBeDefined();
        // (Every one of them bounces in time with the others: 18 frames.)
        expect(move(h).n % 18, h).toBe(0);
        if (h !== was) seen.add(`${was}>${h}`);
        was = h;
      }
    }
    expect(new Set([...seen].map((x) => x.split(">")[1])).size).toBe(8);
  });
  it("has several of every dribble move, whose ball is always in a hand or on its way to one", () => {
    const seen = new Set<string>();
    for (const k of ["cross", "between", "behind", "inout", "hesi", "back", "burst"] as const)
      for (const across of [true, false]) {
        let was = "";
        for (let n = 0; n < 200; n++) {
          const m = dribbleOf(k, across, "p1", n * 7, was)!;
          expect(m).not.toBe(was);
          seen.add((was = m));
        }
      }
    expect(seen.size).toBeGreaterThanOrEqual(22);
    for (const id of seen) {
      const c = move(id);
      const at = (f: number, k: number) => c.A[c.b! + f * 5 + k]!;
      expect(at(0, 4), id).toBe(1000);
      expect(Math.max(at(c.n - 1, 3), at(c.n - 1, 4)), id).toBe(1000);
      // Never out of both for long, and it always comes off the floor.
      let out = 0;
      for (let f = 0; f < c.n; f++) {
        out = Math.max(at(f, 3), at(f, 4)) > 500 ? 0 : out + 1;
        expect(out, id).toBeLessThan(11);
      }
    }
  });
  it.each(["euro", "hop", "spin"])("steps into a layup its own way: %s", (foot) => {
    const m = { id: "s", ht: 76, a: { ath: 75, hnd: 75 } } as unknown as Parameters<typeof pickFinish>[0];
    const s = { kind: "layup", n: 9, wide: 20, right: true, oop: false, put: false, quick: false, fast: false, move: null, foot } as unknown as Parameters<typeof pickFinish>[1];
    expect(pickFinish(m, s, true, "", [], true).id).toBe(`l_${foot}2`);
    expect(move(`l_${foot}2`).n).toBeGreaterThan(40);
    expect(pickFinish(m, s, true).id).toBe(`l_${foot}`);
  });
  it.each([["dunk", 28, ""], ["dunk", 7, "oop"], ["dunk", 5, "put"], ["layup", 19, ""]])("has a good many of every %s, all of them here (%i%s)", (kind, least, how) => {
    const seen = new Set<string>();
    const p = (ath: number, ht: number) => ({ id: `d${ath}${ht}`, ht, a: { ath, hnd: 75 } }) as unknown as Parameters<typeof pickFinish>[0];
    for (const m of [p(92, 78), p(80, 83), p(74, 76)])
      for (let n = 0; n < 900; n += 3) {
        const s = { kind, n, wide: n % 60, right: true, oop: how === "oop", put: how === "put", quick: n % 5 === 0, fast: n % 2 === 0, move: null } as unknown as Parameters<typeof pickFinish>[1];
        const id = pickFinish(m, s, true, "", [], true).id;
        seen.add(id);
        expect(move(id).n, id).toBeGreaterThan(20);
        // With the switch off, only today's.
        expect(CLIPS[pickFinish(m, s, true).id]).toBeTruthy();
      }
    expect(seen.size).toBeGreaterThanOrEqual(least);
  });
  it("runs its own way, but as long and as quick as anybody, so the strides mix and the feet hold", () => {
    for (const [man, ways] of Object.entries(GAITS))
      for (const way of ways) {
        const p = packs.find((x) => x.moves[`r_${man}_${way}`])!;
        expect(p.moves[`r_${man}_${way}`], `${man} ${way}`).toMatchObject({ n: ARCADE[`a_${way}`]!.n, v: ARCADE[`a_${way}`]!.v });
      }
    const men = Array.from({ length: 80 }, (_, i) => ({ id: `r${i}`, ht: 72 + (i % 13) }));
    const seen = new Set(men.map((m) => gaitOf(m, false, 0)));
    expect(seen.size).toBe(6);
    // His own for good, whatever the play.
    for (const m of men) for (const stop of [1, 2, 3]) expect(gaitOf(m, false, stop)).toBe(gaitOf(m, false, 0));
    for (const g of [...seen, "tired"]) expect(g === "" || g in GAITS).toBe(true);
  });
  it("steps round when he turns on the spot, and stands still when he doesn't", () => {
    const lifted = (turn: number) => {
      const w = new ArcadeWalk(0.3, (out) => void (out[NB * 4 + 3] = out[NB * 4 + 4] = 1));
      let n = 0;
      for (let f = 0; f < 60; f++) {
        const P = w.step({ dt: 1 / 60, vl: 0.3, vf: 0, al: 0, af: 0, low: false, ball: false, snap: f === 0, hand: 1, safe: 1, handle: "hset", stand: "idle", clock: f / 60, seed: 0.3, turn });
        if (P[NB * 4 + 3]! < 0.5 || P[NB * 4 + 4]! < 0.5) n++;
      }
      return n;
    };
    expect(lifted(0)).toBe(0);
    expect(lifted(1)).toBeGreaterThan(20);
  });
  it("has a jump shot for every man, and others for when he is on the move", () => {
    const seen = new Set<string>();
    const man = (i: number) => ({ id: `s${i}`, ht: 73 + (i % 12), a: { ath: 80, hnd: 75 } }) as unknown as Parameters<typeof pickFinish>[0];
    const scene = (n: number, move: string | null) => ({ kind: "jumper", n, wide: 0, right: true, oop: false, put: false, quick: false, fast: false, move, far: n % 9 === 0 }) as unknown as Parameters<typeof pickFinish>[1];
    for (let i = 0; i < 60; i++)
      for (const m of [null, "back", "spin", "cross"]) {
        let last = "";
        for (let n = 1; n < 40; n++) {
          const id = pickFinish(man(i), scene(n, m), true, "", [last], true).id;
          if (m === "back" || m === "spin") expect(id).not.toBe(last);
          expect(move(id).n, id).toBeGreaterThan(20);
          seen.add((last = id));
          expect(CLIPS[pickFinish(man(i), scene(n, m), true).id]).toBeTruthy();
        }
      }
    expect(seen.size).toBeGreaterThanOrEqual(24);
  });
});
