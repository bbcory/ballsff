import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "../../games/rng";
import { autoDepth, lineupFrom } from "../depth";
import type { RebuildPack } from "../pack";
import { newSave, rosterOf } from "../season";
import { ALL_PLAYS, DEF_LOOKS } from "./design";
import { KO, KO_WORDS, koOf, koText, trucked, type KoHit, type KoMan, type KoName } from "./ko";
import { snapshotOf } from "./net";
import { PlaySim, type PlayOptions } from "./sim";
import { defenseThumb, offenseThumb, theirOffense } from "./thumbs";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack, 6, 0, 3);
const L = Array.from({ length: 32 }, (_, t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
const man = (id: string, x: number, y: number, vx: number, vy: number, wt = 220): KoMan => ({ id, x, y, vx, vy, wt });
const runner = (wt = 210, vy = 7) => man("r", 20, 10, 0, vy, wt);
const hit = (h: Partial<KoHit>): KoHit => ({ by: man("t", 20, 11, 0, -6, 235), on: runner(), low: false, big: false, sack: false, ...h });

describe("knockouts: which one a hit looks like", () => {
  it("an ordinary tackle is none, a timed HIT with some speed in it is one, a timed nudge isn't", () => {
    const by = (vy: number) => man("t", 20, 11, 0, vy, 220);
    expect(koOf(hit({ by: by(0) }))).toBeNull();
    expect(koOf(hit({ by: by(0), big: true }))).not.toBeNull();
    expect(koOf(hit({ by: by(6), big: true }))).toBeNull();
    expect(trucked(runner(240), by(-2))).toBe(true);
    expect(trucked(runner(200, 3), by(1))).toBe(false);
  });
  it("each kind has its own hit", () => {
    const cases: [KoName, Partial<KoHit>][] = [
      ["koBlast", { by: man("t", 20, 11, 0, -10, 235) }],
      ["koFlat", { by: man("t", 20, 11, 0, -1, 240), big: true }],
      ["koFold", { by: man("t", 20, 11, 0, -8, 300), on: runner(210, 3), big: true }],
      ["koWheel", { by: man("t", 21, 10, -12, 0), low: true, big: true }],
      ["koSpin", { by: man("t", 21, 10, -12, 0), on: runner(200), big: true }],
      ["koPinch", { big: true, second: man("s", 20, 9, 0, 7) }],
      ["koCatch", { big: true, caught: 0.2 }],
      ["koBlind", { by: man("t", 19, 9.8, 9, 0, 265), on: man("q", 20, 10, 0, 0), sack: true }],
    ];
    for (const [name, h] of cases) expect(koOf(hit(h)), name).toBe(name);
  });
  it("the word is the same on both phones, and never about being hurt", () => {
    for (const k of Object.keys(KO_WORDS) as KoName[]) {
      expect(koText(k, "12", "40")).toBe(koText(k, "12", "40"));
      for (const w of KO_WORDS[k]) expect(w).not.toMatch(/hurt|injur|dead|kill|concuss|broke|out cold/i);
    }
  });
});

describe("knockouts in a down", () => {
  const run = (k: number, arcade: boolean, force = 1) => {
    const r = makeRng(k * 31 + 7);
    const o: PlayOptions = { off: L[k % 32]!, def: L[(k * 7 + 5) % 32]!, play: ALL_PLAYS[r.int(ALL_PLAYS.length)]!, look: DEF_LOOKS[r.int(4)]!, los: 15 + r.int(60), rng: makeRng(k), ...(arcade ? { arcade: { o: 0, d: 0 } } : {}) };
    const was = { ...KO };
    for (const x of ["hard", "sack", "timed", "truck"] as const) KO[x] = force === 0 ? -99 : KO[x] * force;
    try {
      const s = new PlaySim(o);
      const thumb = makeRng(k + 9);
      const mine = k % 2 === 0;
      if (!mine) s.control(s.at("d", "LB1").id);
      s.snap();
      for (let i = 0; i < 1500 && !s.result; i++) (mine ? offenseThumb(s, 0.8, thumb) : (theirOffense(s), defenseThumb(s, 0.8, thumb)), s.step());
      return s;
    } finally {
      Object.assign(KO, was);
    }
  };
  it("changes nothing but the picture: the same down with every tackle or no tackle a knockout ends the same", () => {
    let [all, none] = [0, 0];
    for (let k = 0; k < 160; k++) {
      const [a, b] = [run(k, true, 0), run(k, true, 99)];
      expect(a.result).toEqual(b.result);
      expect(a.t).toBe(b.t);
      expect(a.o.rng.next()).toBe(b.o.rng.next());
      const other = (s: PlaySim) => s.events.filter((e) => !e.startsWith("ko:"));
      expect(other(a)).toEqual(other(b));
      all += +a.events.some((e) => e.startsWith("ko:"));
      none += +b.events.some((e) => e.startsWith("ko:"));
    }
    expect(all).toBeGreaterThan(none + 40);
  }, 60_000);
  it("one at most ends a down, most big hits have one, it comes before the ball is loose, and it goes to the other phone", () => {
    let [big, kos] = [0, 0];
    for (let k = 0; k < 240; k++) {
      const s = run(k, true);
      const ends = s.events.filter((e) => e.startsWith("ko:") && !e.startsWith("ko:koTruck"));
      expect(ends.length).toBeLessThanOrEqual(1);
      if (s.events.some((e) => e.startsWith("bighit:"))) (big++, (kos += ends.length));
      if (ends[0]) {
        const [, , by, on, second] = ends[0].split(":");
        expect(s.byId.get(by!)?.side).toBe("d");
        expect(s.byId.get(on!)?.side).toBe("o");
        if (second !== "-") expect(s.byId.has(second!)).toBe(true);
        if (s.events.includes("fumble")) expect(s.events.indexOf(ends[0])).toBeLessThan(s.events.indexOf("fumble"));
        expect(snapshotOf(s, "o", s.events).ev).toContain(ends[0]);
      }
    }
    expect(big).toBeGreaterThan(3);
    expect(kos).toBeGreaterThan(0);
  }, 60_000);
  it("there are none with the arcade option off", () => {
    for (let k = 0; k < 60; k++) expect(run(k, false, 0).events.some((e) => e.startsWith("ko:"))).toBe(false);
  });
});
