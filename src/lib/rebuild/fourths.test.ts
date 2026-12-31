import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeRng } from "../games/rng";
import { lineupFrom } from "./depth";
import { fourthCall, type Fourth, goes } from "./fourths";
import { startCall } from "./live";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { depthOf, newSave, rosterOf } from "./season";
import { Game } from "./sim";

const at = (o: Partial<Fourth>): Fourth => { const yl = o.yl ?? 50; return { togo: 2, yl, q: 2, left: 700, behind: 0, timeouts: 3, kick: 117 - yl, range: 54, nerve: 0, ...o }; };
const share = (f: Fourth, c: string) => { let n = 0; for (let i = 0; i < 1000; i++) if (fourthCall(f, (i + 0.5) / 1000) === c) n++; return n / 1000; };

describe("fourth down as a coach weighs it", () => {
  it("shorter, closer and bolder: more often, and hardly ever a sure thing either way", () => {
    for (const yl of [35, 45, 55, 63, 70, 85]) for (const [a, b] of [[1, 2], [2, 3], [3, 5], [5, 8]] as const) expect(goes({ togo: a, yl, nerve: 0 })).toBeGreaterThanOrEqual(goes({ togo: b, yl, nerve: 0 }));
    expect(goes({ togo: 2, yl: 55, nerve: 0.8 })).toBeGreaterThan(goes({ togo: 2, yl: 55, nerve: -0.8 }) + 0.2);
    expect([share(at({ togo: 1, yl: 55 }), "go"), share(at({ togo: 1, yl: 25 }), "go")].map((x) => Math.round(x * 100))).toEqual([92, 20]);
    expect(share(at({ togo: 12, yl: 50 }), "punt")).toBe(1);
  });
  it("nobody punts from close, and long kicks are taken where they reach", () => {
    for (const yl of [61, 63, 66, 75]) for (const togo of [1, 3, 5]) expect(share(at({ yl, togo }), "punt")).toBe(0);
    expect(share(at({ yl: 61, togo: 9 }), "fg")).toBeGreaterThan(0.6);
  });
  it("behind late he knows how much time there is", () => {
    const far = { q: 4, behind: 4, yl: 21, togo: 17 };
    expect(fourthCall(at({ ...far, left: 205 }), 0.5)).toBe("punt");
    expect(fourthCall(at({ ...far, left: 205, timeouts: 0 }), 0.5)).toBe("go");
    expect(fourthCall(at({ ...far, left: 100 }), 0.5)).toBe("go");
    expect(fourthCall(at({ q: 4, behind: 3, yl: 80, togo: 6, left: 60 }), 0.01)).toBe("fg");
    expect(fourthCall(at({ q: 4, behind: 10, yl: 80, togo: 6, left: 200 }), 0.01)).toBe("fg");
    expect(fourthCall(at({ q: 4, behind: 7, yl: 80, togo: 6, left: 100 }), 0.99)).toBe("go");
    expect(fourthCall(at({ q: 5, behind: 7, yl: 20, togo: 15, left: 500 }), 0.99)).toBe("go");
  });
  it("left out, every game is as before; Franchise has it only in games begun now", () => {
    const save = newSave(pack, 6, 0, 3), L = (t: number) => lineupFrom(depthOf(save, t), rosterOf(save, t)), play = (i: number, o: object) => { const g = new Game(L(i % 32), L((i * 7 + 9) % 32), makeRng(i), { keepPlays: true, ...o }); g.run(); return g.plays; };
    for (let i = 0; i < 12; i++) expect(play(i, { fourths: false })).toEqual(play(i, {}));
    const a = newSave(pack, 6, 0, 3), b = newSave(pack, 6, 0, 3);
    startCall(a, "jump");
    startCall(a, "jump", false, true);
    startCall(b, "jump", false, true);
    expect([a.call?.fd, b.call?.fd]).toEqual([undefined, 1]);
  });
});
const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
