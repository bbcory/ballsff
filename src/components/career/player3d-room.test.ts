import { describe, expect, it, vi } from "vitest";

const made = vi.hoisted(() => ({ rooms: 0, given: 0 }));

vi.mock("three", async (real) => ({
  ...(await real<typeof import("three")>()),
  PMREMGenerator: class {
    fromScene() {
      made.rooms++;
      return { texture: { isTexture: true, dispose() {} }, dispose: () => void made.given++ };
    }
    dispose() {}
  },
}));
vi.mock("@/components/rebuild/gameday/spare-surface", () => ({
  lendSurface: () => ({ domElement: {}, shadowMap: {}, properties: { get: () => undefined }, setPixelRatio() {}, setSize() {} }),
  takeBack() {},
}));

describe("a player's picture maker on a kept surface", () => {
  it("gives the soft room back every time it is done", async () => {
    vi.stubGlobal("window", { devicePixelRatio: 1, matchMedia: () => ({ matches: false }), addEventListener() {} });
    vi.stubGlobal("cancelAnimationFrame", () => {});
    const { PlayerView } = await import("./player3d-view");
    for (let i = 0; i < 3; i++) {
      const view = new PlayerView(560);
      view.dispose();
      view.dispose();
    }
    expect(made).toEqual({ rooms: 3, given: 3 });
    vi.unstubAllGlobals();
    // (The picture maker brings the whole 3D library with it: loading it alone can pass the usual five seconds on a busy PC.)
  }, 30_000);
});
