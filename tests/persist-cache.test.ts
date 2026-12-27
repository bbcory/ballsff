import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copyFits, isPersistable, recoverFromSavedCopy, restore, shapeVersion, startPersisting, FLUSH_GAP_MS, unconfirmedCount, usableEntries, PERSIST_KEY, PERSIST_VERSION, SHAPE_VERSIONS, type Blob } from "../src/lib/persist-cache";
import { QueryClient } from "@tanstack/react-query";

describe("screen cache", () => {
  it("saves standings but never draft, chat, waivers, trades, predict or live", () => {
    expect(isPersistable(["engine", "standings", "L1"])).toBe(true);
    expect(isPersistable(["engine", "draft", "L1"])).toBe(false);
    expect(isPersistable(["engine", "draft-queue", "L1"])).toBe(false);
    expect(isPersistable(["engine", "waivers", "L1"])).toBe(false);
    expect(isPersistable(["engine", "trades", "L1"])).toBe(false);
    expect(isPersistable(["engine", "trade-hub", "L1"])).toBe(true); // rosters, values and the block; no offers
    expect(isPersistable(["chat", "threads"])).toBe(false);
    expect(isPersistable(["predict", "wallet"])).toBe(false);
    expect(isPersistable(["score-game", "nfl", "1"])).toBe(false);
  });

  const blob: Blob = {
    v: PERSIST_VERSION,
    owner: "u1",
    entries: {
      a: { key: ["engine", "standings", "L1"], at: 1_000, data: 1, s: 1, b: "" },
      b: { key: ["engine", "standings", "L2"], at: 1_000 - 4 * 86_400_000, data: 2, s: 1, b: "" },
    },
  };

  it("does not restore another account's copies", () => {
    expect(usableEntries(blob, "u2", 2_000)).toHaveLength(0);
  });
  it("drops copies older than 3 days and old versions", () => {
    expect(usableEntries(blob, "u1", 2_000)).toHaveLength(1);
    expect(usableEntries({ ...blob, v: PERSIST_VERSION - 1 }, "u1", 2_000)).toHaveLength(0);
  });
});

describe("saved screens and Publishes", () => {
  const entry = (b: string, s = 1) => ({ key: ["engine", "standings", "L1"], at: 1_000, data: { rows: [] }, s, b });
  const blobOf = (e: ReturnType<typeof entry>): Blob => ({ v: PERSIST_VERSION, owner: "u1", entries: { a: e } });
  it("switch off: a copy from another build is dropped, exactly as before", () => {
    expect(usableEntries(blobOf(entry("/assets/old.js")), "u1", 2_000, { keep: false, build: "/assets/new.js" })).toHaveLength(0);
    expect(usableEntries(blobOf(entry("/assets/new.js")), "u1", 2_000, { keep: false, build: "/assets/new.js" })).toHaveLength(1);
  });
  it("switch on: a copy survives a Publish while its data shape is the same", () => {
    expect(usableEntries(blobOf(entry("/assets/old.js")), "u1", 2_000, { keep: true, build: "/assets/new.js" })).toHaveLength(1);
  });
  it("switch on: a copy saved under an older shape version is dropped", () => {
    expect(usableEntries(blobOf(entry("/assets/old.js", shapeVersion(["engine", "standings"]) - 1)), "u1", 2_000, { keep: true, build: "/assets/new.js" })).toHaveLength(0);
    expect(copyFits({ key: ["engine", "x"] }, { keep: true, build: "b" })).toBe(false); // saved before versions existed
  });
  it("the longest matching family decides the version, and unknown families are 1", () => {
    expect(shapeVersion(["standings"])).toBe(1);
    const engine = SHAPE_VERSIONS.find(([p]) => p.join() === "engine")![1];
    expect(shapeVersion(["engine", "standings", "L1"])).toBe(engine);
  });
  it("broken or empty copies are never restored", () => {
    const bad = { v: PERSIST_VERSION, owner: "u1", entries: { a: { key: ["engine", "standings"], at: 1_000, data: null, s: 1, b: "" }, b: null, c: { key: "x", at: 1, data: 1 } } } as unknown as Blob;
    expect(usableEntries(bad, "u1", 2_000, { keep: true, build: "" })).toHaveLength(0);
  });
});

describe("a screen that crashes on a saved copy", () => {
  it("drops the unconfirmed copies once, and leaves real errors alone after that", () => {
    const store = new Map<string, string>();
    (globalThis as Record<string, unknown>)["window"] = { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } };
    try {
      const fits = copyFits({ key: ["engine", "standings", "L1"], s: 1, b: "" });
      store.set(PERSIST_KEY, JSON.stringify({ v: PERSIST_VERSION, owner: "u1", entries: { a: { key: ["engine", "standings", "L1"], at: Date.now(), data: { rows: [1] }, s: 1, b: "" } } }));
      const qc = new QueryClient();
      restore(qc, "u1");
      if (fits) {
        expect(qc.getQueryData(["engine", "standings", "L1"])).toEqual({ rows: [1] });
        expect(unconfirmedCount()).toBe(1);
        expect(recoverFromSavedCopy(qc)).toBe(true);
        expect(qc.getQueryData(["engine", "standings", "L1"])).toBeUndefined();
        expect(store.has(PERSIST_KEY)).toBe(false);
      }
      expect(recoverFromSavedCopy(qc)).toBe(false);
    } finally {
      delete (globalThis as Record<string, unknown>)["window"];
    }
  });
  it("a copy the server has confirmed is not a suspect", () => {
    const qc = new QueryClient();
    qc.setQueryData(["engine", "standings", "L9"], { rows: [] });
    expect(recoverFromSavedCopy(qc)).toBe(false);
  });
});

describe("saving screens doesn't get in the way of taps", () => {
  const store = new Map<string, string>();
  let writes = 0;
  beforeEach(() => {
    store.clear(); writes = 0;
    vi.useFakeTimers();
    vi.stubGlobal("window", { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { writes++; store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } } });
    vi.stubGlobal("document", { visibilityState: "visible", addEventListener: () => {}, removeEventListener: () => {}, querySelectorAll: () => [] });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const saved = () => JSON.parse(store.get(PERSIST_KEY) ?? "null") as Blob;

  it("a screen refreshing every 6 seconds is written at most every 15, newest data last, other screens kept", () => {
    const qc = new QueryClient();
    const stop = startPersisting(qc, "u1");
    qc.setQueryData(["engine", "standings", "L1"], { a: 'quote " and \\ slash' });
    for (let i = 0; i < 10; i++) { qc.setQueryData(["engine", "teamweek", "L1", "t", 16], { i }); vi.advanceTimersByTime(6_000); }
    expect(writes).toBeLessThanOrEqual(1 + Math.ceil(60_000 / FLUSH_GAP_MS));
    stop();
    const rows = Object.values(saved().entries).map((e) => e.data);
    expect(rows).toContainEqual({ i: 9 });
    expect(rows).toContainEqual({ a: 'quote " and \\ slash' });
    expect(saved()).toMatchObject({ v: PERSIST_VERSION, owner: "u1" });
    expect(usableEntries(saved(), "u1", Date.now())).toHaveLength(2);
  });

  it("copies cleared in between stay cleared, and an oversized screen is not saved", () => {
    const qc = new QueryClient();
    const stop = startPersisting(qc, "u1");
    qc.setQueryData(["engine", "standings", "L1"], { a: 1 });
    vi.advanceTimersByTime(2_000);
    store.delete(PERSIST_KEY);
    qc.setQueryData(["engine", "standings", "L2"], { b: 2 });
    qc.setQueryData(["engine", "schedule", "L2"], { big: "x".repeat(400_000) });
    vi.advanceTimersByTime(20_000);
    expect(Object.values(saved().entries).map((e) => e.data)).toEqual([{ b: 2 }]);
    stop();
  });
});
