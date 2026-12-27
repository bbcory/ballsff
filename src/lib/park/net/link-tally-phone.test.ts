import { afterEach, describe, expect, it, vi } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { keptReport, reportText, watchScreen } from "@/lib/rebuild/phone-report";
import { PretendLine } from "./line";
import { tallyNow } from "./link-tally";
import { ParkPhone } from "./phone";
import type { LinkKit } from "./types";

// A game that does nothing but be there.
const kit: LinkKit = {
  game: () => {
    const g = { n: 0, events: [], step: () => void g.n++, over: () => false, score: (): [number, number] => [0, 0], stick() {}, press() {}, seat() {}, picture: () => ({}), save: () => ({}) };
    return g;
  },
  copy: () => ({ apply() {}, ease() {}, happened() {} }),
};

afterEach(() => vi.unstubAllGlobals());

describe("the friend game's line in the Phone report", () => {
  it("times a guest's presses, sees the other phone go quiet, and writes no name or code", () => {
    vi.stubGlobal("window", { location: { hostname: "localhost", search: "" }, localStorage: { getItem: (k: string) => (k === "bb-arcade" ? "1" : null), setItem() {}, removeItem() {} }, addEventListener() {}, removeEventListener() {} });
    vi.stubGlobal("document", { visibilityState: "visible", addEventListener() {}, removeEventListener() {} });
    vi.stubGlobal("HTMLCanvasElement", class { getContext() { return null; } });
    const line = new PretendLine(makeRng(3), { ms: 120, lost: 0 });
    const open = (seat: number) => new ParkPhone({ room: "QRSTV-9", seat, line: [0, 3], kit, wire: line.wire(seat), begin: seat === 0 });
    const host = open(0), guest = open(3);
    let now = 0;
    const run = (seconds: number, both = true) => {
      for (let i = 0; i < seconds * 60; i++) {
        now += 1000 / 60;
        line.advance(now);
        if (both) host.tick(now);
        guest.tick(now);
      }
    };
    run(3);
    for (let i = 0; i < 4; i++) {
      guest.press([1, i, 0]);
      run(0.5);
    }
    // The maker's phone goes dark without a word.
    run(30, false);
    expect(tallyNow()).toBe(guest.tally);
    const words = guest.tally.words();
    expect(words).toMatch(/^friend game: press \d+ ms, worst \d+ \(4\), quiet 1 \(longest \d+\.\d s\), stood [1-9]\d*\.\d s, changed phones 1, put right 0$/);
    const m = new Map<string, string>();
    const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
    watchScreen("Basketball, one on one", undefined, s).close();
    watchScreen("Closet", undefined, s).close();
    const text = reportText(keptReport(s), "a phone");
    expect(text.match(/friend game/g)).toHaveLength(1);
    expect(text).not.toContain("QRSTV");
    host.close();
    guest.close();
    expect(tallyNow()).toBeNull();
  });
});
