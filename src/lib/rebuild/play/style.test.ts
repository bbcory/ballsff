import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { makeRng } from "../../games/rng";
import { lineupFrom } from "../depth";
import { startCall } from "../live";
import { rebuildPackUrl, type RebuildPack } from "../pack";
import { depthOf, newSave, rosterOf } from "../season";
import { pickOffPlay } from "./ai";
import { defStyle, offStyle, RUN_BAND } from "./style";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack, save = newSave(pack, 6, 0, 3), L = (t: number) => lineupFrom(depthOf(save, t), rosterOf(save, t));
const share = (t: number, scheme: Parameters<typeof offStyle>[1], f: (p: ReturnType<typeof pickOffPlay>) => boolean) => { const st = offStyle(L(t), scheme); let n = 0; for (let i = 0; i < 1500; i++) n += f(pickOffPlay(1, 10, 40, makeRng(i), false, st)) ? 1 : 0; return n / 1500; };

describe("a team's own way", () => {
  it("one recognizes the scheme, and no team lives on the ground or in the air alone", () => {
    const run = (s: Parameters<typeof offStyle>[1]) => share(4, s, (p) => p.kind === "run"), deep = (s: Parameters<typeof offStyle>[1]) => share(4, s, (p) => p.cat === "deep"), quick = (s: Parameters<typeof offStyle>[1]) => share(4, s, (p) => p.cat === "short" || p.cat === "screen");
    expect(run("power")).toBeGreaterThan(run("air") + 0.08);
    expect(deep("vertical")).toBeGreaterThan(deep("west") * 1.8);
    expect(quick("west")).toBeGreaterThan(quick("vertical") + 0.1);
    expect(share(4, "option", (p) => p.run?.carrier === "QB")).toBeGreaterThan(share(4, "pro", (p) => p.run?.carrier === "QB") * 1.5);
    const usual = (() => { let n = 0; for (let i = 0; i < 1500; i++) n += pickOffPlay(1, 10, 40, makeRng(i)).kind === "run" ? 1 : 0; return n / 1500; })();
    for (let t = 0; t < 32; t++) expect(Math.abs(share(t, save.staff[t]!.off, (p) => p.kind === "run") - usual)).toBeLessThan(RUN_BAND + 0.05);
  });
  it("defenses differ too, and every number stays moderate", () => {
    const d = save.teams.map((_, t) => defStyle(L(t), save.staff[t]!.def, save.staff[t]!.book.def));
    expect(Math.max(...d.map((x) => x.blitz)) / Math.min(...d.map((x) => x.blitz))).toBeGreaterThan(1.4);
    for (const x of d) for (const v of Object.values(x)) (expect(v).toBeGreaterThan(0.4), expect(v).toBeLessThan(2.1));
    expect(defStyle(L(3), "manblitz").man).toBeGreaterThan(defStyle(L(3), "tampa").man * 2);
  });
  it("without a style the call is the one it was, and only new games have one", () => {
    for (let i = 0; i < 200; i++) expect(pickOffPlay(2, 6, 50, makeRng(i), true, undefined)).toBe(pickOffPlay(2, 6, 50, makeRng(i), true));
    const a = newSave(pack, 6, 0, 3), b = newSave(pack, 6, 0, 3);
    startCall(a, "jump");
    startCall(b, "jump", false, true);
    expect([a.call?.st, b.call?.st]).toEqual([undefined, 1]);
  });
});
