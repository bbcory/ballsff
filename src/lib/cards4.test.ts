import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("who sees Cards 4", () => {
  const store = new Map<string, string>();
  beforeEach(() => { store.clear(); vi.resetModules(); vi.stubGlobal("window", Object.assign(new EventTarget(), { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } })); });
  afterEach(() => vi.unstubAllGlobals());
  it("members don't, whatever their device says", async () => { const m = await import("./cards4"); expect(m.cards4On()).toBe(false); m.setCards4Preview(true); expect(m.cards4On()).toBe(false); });
  it("the site admin does, and can look at the members' cards instead", async () => {
    const m = await import("./cards4"); m.setCards4Admin(true); expect(m.cards4On()).toBe(true);
    let told = 0; const stop = m.onCards4(() => { told += 1; }); m.setCards4Preview(false); expect(m.cards4On()).toBe(false); m.setCards4Preview(true); expect(m.cards4On()).toBe(true); stop(); expect(told).toBe(2);
  });
  it("signing out of the admin account turns it off", async () => { const m = await import("./cards4"); m.setCards4Admin(true); m.setCards4Admin(false); expect(m.cards4On()).toBe(false); });
  it("the server never does", async () => { vi.unstubAllGlobals(); const m = await import("./cards4"); m.setCards4Admin(true); expect(m.cards4On()).toBe(false); });
  it("while it's off no art is fetched and nothing new is drawn", async () => {
    const got = vi.fn(); vi.stubGlobal("fetch", got);
    const c = await import("./card4"), a = await import("../components/cards/stage/opening-art");
    const f = c.multiplierCardFace({ sport: "nba", stat: "blk", finish: "base", strength: 2, setColor: "#ff7a1a" });
    expect(await c.ready(f)).toBe(false); expect(await c.packReady()).toBe(false); expect(await c.warmCards()).toBe(false); expect(await a.loadOpeningArt()).toBeNull();
    expect(c.drawFace({} as HTMLCanvasElement, 10, 14, f, { tilt: [0, 0], time: 0 })).toBe(false); expect(got).not.toHaveBeenCalled();
  });
});
