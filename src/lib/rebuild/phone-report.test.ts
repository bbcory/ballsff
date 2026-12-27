import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dropReport, keptReport, noteError, phoneWords, Pictures, plain, REPORT, reportText, watchScreen } from "./phone-report";

const mem = () => {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
describe("the phone report", () => {
  let on = "1";
  beforeEach(() => {
    on = "1";
    vi.stubGlobal("window", { location: { hostname: "localhost", search: "" }, localStorage: { getItem: (k: string) => (k === "bb-arcade" ? on : null), setItem() {}, removeItem() {} }, addEventListener() {}, removeEventListener() {} });
    vi.stubGlobal("document", { visibilityState: "visible", addEventListener() {}, removeEventListener() {} });
    vi.stubGlobal("HTMLCanvasElement", class { getContext() { return null; } });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("counts pictures: the middle, the longest, the slow ones, and an even 33", () => {
    const p = new Pictures();
    for (let i = 0; i < 100; i++) p.add(16.7);
    p.add(120), p.add(60_000), p.add(0);
    expect([Math.round(p.mid), p.worst, p.slow, p.n, p.even33]).toEqual([17, 120, 1, 101, false]);
    const low = new Pictures();
    for (let i = 0; i < 100; i++) low.add(i % 20 ? 33.3 : 50);
    expect(low.even33).toBe(true);
  });
  it("nobody without the arcade look leaves anything behind", () => {
    on = "0";
    const s = mem(), w = watchScreen("Two on two", undefined, s);
    w.up(), w.frame(10), w.frame(26), w.close();
    expect(s.m.size).toBe(0);
  });
  it("one line a screen: open until it is closed, the facts asked as it is written, only the last twenty", () => {
    const s = mem();
    let level = 0;
    const w = watchScreen(() => "Two on two", () => ({ level, sharp: 2, paint: 1.25 }), s);
    expect(keptReport(s).screens[0]).toMatchObject({ name: "Two on two", up: null, open: true });
    w.up(), w.up();
    for (let i = 0; i <= 60; i++) w.frame(1000 + i * 17);
    level = 2;
    w.close(), w.close();
    const [x] = keptReport(s).screens;
    expect(keptReport(s).screens.length).toBe(1);
    expect(x).toMatchObject({ n: 60, facts: { level: 2, sharp: 2, paint: 1.25 } });
    expect(x!.open).toBeUndefined();
    for (let i = 0; i < 25; i++) watchScreen("Court", undefined, s).close();
    expect(keptReport(s).screens.length).toBe(REPORT.screens);
  });
  it("a screen that was asked for before its code was there counts from then", () => {
    const s = mem();
    watchScreen("The City", undefined, s, performance.now() - 4000).up();
    expect(keptReport(s).screens[0]!.up).toBeGreaterThanOrEqual(4);
    expect(keptReport(s).screens[0]!.up).toBeLessThan(5);
  });
  it("an app that is put away is not one that fell over", () => {
    const s = mem();
    let seen: () => void = () => undefined;
    vi.stubGlobal("document", { visibilityState: "hidden", addEventListener: (_: string, f: () => void) => void (seen = f), removeEventListener() {} });
    watchScreen("Court", undefined, s);
    seen();
    expect(reportText(keptReport(s), "phone")).toContain("app put away");
    (document as unknown as { visibilityState: string }).visibilityState = "visible";
    seen();
    expect(reportText(keptReport(s), "phone")).toContain("CUT OFF WHILE OPEN");
  });
  it("a screen whose stage has gone still closes, and says what it knew", () => {
    const s = mem();
    let gone = false;
    const w = watchScreen("Court", () => { if (gone) throw new Error("gone"); return { level: 1 }; }, s);
    gone = true;
    w.close();
    expect(keptReport(s).screens[0]!.facts.level).toBe(1);
  });
  it("nothing personal in what went wrong", () => {
    expect(plain("Load failed https://bbsports.app/rebuild-data/pack-nfl.bin?token=abc for pat@example.com user 123e4567-e89b-12d3-a456-426614174000")).toBe("Load failed pack-nfl.bin for (mail) user #");
    const s = mem();
    noteError("one", s), noteError("one", s), noteError("two", s);
    expect(keptReport(s).errors.map((x) => x.slice(6))).toEqual(["one", "two"]);
    for (let i = 0; i < 40; i++) noteError(`e${i}`, s);
    expect(keptReport(s).errors.length).toBe(REPORT.errors);
  });
  it("reads as plain text, the newest first, and says which one was cut off", () => {
    const base = { up: 2.1, facts: { level: 0, sharp: 2, paint: 1.2 }, n: 600, mid: 17, worst: 90, slow: 3, even33: false, alive: 2, lost: 0 };
    const t = reportText({ screens: [{ ...base, at: 1, name: "Court" }, { ...base, at: 2, name: "Two on two", up: null, open: true }], errors: ["10:01 graphics context lost"] }, phoneWords("Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) Version/26.2 Mobile Safari", 402, 874, 3)).split("\n");
    expect(t[0]).toBe("PHONE REPORT, iOS 26.2, Safari 26.2, 402x874, 3x");
    expect(t[1]).toContain("Two on two: cover never went");
    expect(t[1]).toContain("CUT OFF WHILE OPEN");
    expect(t[2]).toContain("Court: cover 2.1 s, paint 1.2 s, level 0, sharp 2, middle 17 ms, worst 90 ms, over 50 ms 3 of 600, even 33 no, contexts 2 alive 0 lost");
    expect(t.at(-1)).toBe("10:01 graphics context lost");
  });
  it("rubbish on the phone is no report, and it can be thrown away", () => {
    const s = mem();
    s.setItem("bb-phone-report", "{no");
    expect(keptReport(s)).toEqual({ screens: [], errors: [] });
    noteError("x", s), dropReport(s);
    expect(s.m.size).toBe(0);
  });
});
