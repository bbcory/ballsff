import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("three", async (real) => ({
  ...(await real<typeof import("three")>()),
  PMREMGenerator: class {
    fromScene() {
      return { texture: { isTexture: true, dispose() {} }, dispose() {} };
    }
    dispose() {}
  },
}));
vi.mock("@/components/rebuild/gameday/spare-surface", () => ({
  lendSurface: () => ({ domElement: {}, shadowMap: {}, properties: { get: () => undefined }, setPixelRatio() {}, setSize() {}, render() {} }),
  takeBack() {},
}));

describe("a career player under another screen", () => {
  it("asks for no picture while halted and one again after", async () => {
    let asked = 0;
    const open = new Set<number>();
    vi.stubGlobal("window", { devicePixelRatio: 1, matchMedia: () => ({ matches: false }), addEventListener() {} });
    vi.stubGlobal("requestAnimationFrame", () => (open.add(++asked), asked));
    vi.stubGlobal("cancelAnimationFrame", (id: number) => void open.delete(id));
    const { PlayerView } = await import("./player3d-view");
    const view = new PlayerView(560);
    view.goOn();
    expect(open.size).toBe(1);
    view.halt();
    expect(open.size).toBe(0);
    view.goOn();
    view.goOn();
    expect(open.size).toBe(1);
    view.dispose();
    view.goOn();
    expect(open.size).toBe(0);
    vi.unstubAllGlobals();
  }, 30_000);

  it("is taken down under the City and stands still under the other full screens", () => {
    const app = readFileSync(new URL("./career-app.tsx", import.meta.url), "utf8");
    expect(app).toMatch(/<FiguresOff\.Provider value=\{[^}]*\|\| city \|\|/);
    for (const cover of ["todo", "after", "night", "recap", "bye", "ride", "reading", "arriving"]) expect(app).toMatch(new RegExp(`<FiguresStill\\.Provider value=\\{[^}]*\\b${cover}\\b`));
  });
});
