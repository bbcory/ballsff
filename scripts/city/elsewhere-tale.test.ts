import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import hoops from "./hoops.ts?raw";

const made: { gone: ReturnType<typeof vi.fn>; into: THREE.Object3D }[] = [];
vi.mock("./tale-town", () => ({
  NOBODY: { scenes: [], name: "", num: "" },
  TaleMark: class { into() {} step() {} show() {} gone() {} },
  answered: () => undefined,
  taleTown: async () => (await slow, { scenes: [{ room: "THE LOT", line: "x", show: { id: "nfl.lot.play" } }], guest: () => ({}), name: "Cole", num: "7" }),
}));
vi.mock("./street-tales", () => ({
  PLACES: { "THE LOT": { mark: [0, 0, 0], him: { x: 50, z: 50, turn: 0 }, near: 5, sign: "THE LOT" } },
  doing: () => ({}),
  cast: async (_s: unknown, _n: boolean, into: THREE.Object3D) => {
    const root = new THREE.Group(), one = { gone: vi.fn(() => root.removeFromParent()), into };
    into.add(root);
    made.push(one);
    return { scene: "nfl.lot.play", ath: { root }, at: { x: 0, y: 0, z: 0, turn: 0 }, side: 0, step: () => undefined, gone: one.gone };
  },
}));
const tales: { on: boolean; done: (p: string) => void }[] = [];
let slow: Promise<unknown> | null = null;
vi.mock("./street-tale", () => ({
  StreetTale: class {
    on = true;
    speed = 0;
    constructor(_p: unknown, _s: unknown, _e: unknown, readonly done: (p: string) => void) {
      tales.push(this);
    }
    step() {}
  },
}));
const { ElsewhereTale } = await import("./elsewhere-tale");

vi.stubGlobal("document", { body: {} });
describe("a scene in another part of town", () => {
  it("Hoops Street can be loaded: what the walking sets is declared before the walking is made", () => {
    // (Declared after it, the whole street stopped at its first line, and with it the football side: nobody could leave Coral Street.)
    expect(hoops.indexOf("let letCage =")).toBeGreaterThan(0);
    expect(hoops.indexOf("let letCage =")).toBeLessThan(hoops.indexOf("strolls(you)"));
  });
  let scene = new THREE.Scene();
  const me = { x: 0, z: 0, heading: 0 };
  const t = new ElsewhereTale("THE LOT", { scene: () => scene, night: () => false, me, wide: () => true, view() {}, behind: () => ({ from: [0, 0, 0], to: [0, 0, 1], deg: 40 }), turn() {}, body() {}, told() {} });
  it("lets go of whoever stood there when the street is thrown away, and brings them to the new one", async () => {
    await t.look();
    expect(made).toHaveLength(1);
    expect(scene.children).toHaveLength(1);
    const old = scene;
    t.gone();
    expect(made[0]!.gone).toHaveBeenCalled();
    expect(old.children).toHaveLength(0);
    scene = new THREE.Scene();
    await t.look();
    expect(scene.children).toHaveLength(1);
  });
  it("notices by itself that another street stands there", async () => {
    scene = new THREE.Scene();
    t.step(1 / 60, false);
    await new Promise((ok) => setTimeout(ok, 0));
    expect(made).toHaveLength(3);
    expect(made[1]!.gone).toHaveBeenCalled();
    expect(scene.children).toHaveLength(1);
  });
  it("is told once: not again while the career is still being read", async () => {
    Object.assign(me, { x: 50, z: 50 });
    await t.look();
    for (let i = 0; i < 60; i++) t.step(1 / 60, true);
    expect(tales).toHaveLength(1);
    tales[0]!.done("yes");
    tales[0]!.on = false;
    // (The save takes its time: it still says that the scene waits.)
    slow = new Promise(() => undefined);
    for (let i = 0; i < 120; i++) t.step(1 / 60, true);
    expect(tales).toHaveLength(1);
    slow = null;
    Object.assign(me, { x: 0, z: 0 });
  });
});
