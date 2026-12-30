import { beforeEach, describe, expect, it } from "vitest";
import { he } from "./notice";
import { Aside } from "./strollers";

/** Somebody at 0, 0 who looks to +x, and him coming down the street (-z) along `x` at `v` feet a second. */
function by(x: number, v: number, o: { board?: boolean; may?: (x: number, z: number) => boolean; busy?: () => boolean } = {}) {
  const at: [number, number] = [0, 0], seen: number[] = [], steps: number[] = [], a = new Aside(o.may);
  a.add({ figs: { walker: (_i, _x, _z, _h, _p, how) => void steps.push(how ?? 0) }, i: 0, turn: Math.PI / 2, stride: 4, at, ...(o.busy ? { busy: o.busy } : {}) });
  Object.assign(he, { on: true, board: !!o.board, x, z: 60, vx: 0, vz: -v });
  let [t, close] = [0, 99];
  for (; he.z > -40; t += 1 / 60) (he.z -= v / 60), a.step(t), seen.push(at[0]), (close = Math.min(close, Math.hypot(at[0] - he.x, at[1] - he.z)));
  Object.assign(he, { vz: 0, z: -60 });
  for (let i = 0; i < 300; i++) a.step((t += 1 / 60));
  return { most: Math.max(...seen.map(Math.abs)), close, home: Math.hypot(at[0], at[1]), walked: Math.max(...steps) };
}
describe("who stands about makes room", () => {
  beforeEach(() => void Object.assign(he, { on: false, board: false }));
  it.each([[0, 7], [1, 7], [-1.5, 14], [0.4, 14]])("he comes at them along %f at %f: they step aside, on their legs, and go back", (x, v) => {
    const r = by(x, v);
    expect(r.close).toBeGreaterThan(2);
    expect(r.most).toBeLessThan(3.6);
    expect(r.walked).toBeGreaterThan(0.3);
    expect(r.home).toBeLessThan(0.05);
  });
  it.each([20, 26, 32])("on his board at %f feet a second they are out of the way in time", (v) => expect(by(0.3, v, { board: true }).close).toBeGreaterThan(2));
  it("he goes by at a distance: nobody moves", () => expect(by(4, 14).most).toBe(0));
  it("a wall on the near side: the other way", () => {
    const r = by(-0.6, 9, { may: (x) => x < 1 });
    expect(r.close).toBeGreaterThan(1.7);
    expect(r.most).toBeGreaterThan(1.5);
  });
  it("they talk with him, or have a scene: they stay where they are", () => expect(by(0, 8, { busy: () => true }).most).toBe(0));
  it("in the middle of a step he asks them something: they stand still there, and go back later", () => {
    let talks = false;
    const at: [number, number] = [0, 0], a = new Aside();
    a.add({ figs: { walker: () => undefined }, i: 0, turn: 0, stride: 4, at, busy: () => talks });
    Object.assign(he, { on: true, x: 0, z: 8, vx: 0, vz: -8 });
    let t = 0;
    for (let i = 0; i < 20; i++) a.step((t += 1 / 60));
    const there = at[0];
    expect(Math.abs(there)).toBeGreaterThan(0.3);
    talks = true;
    for (let i = 0; i < 60; i++) a.step((t += 1 / 60));
    expect(at[0]).toBe(there);
    talks = false;
    Object.assign(he, { z: -30, vz: 0 });
    for (let i = 0; i < 200; i++) a.step((t += 1 / 60));
    expect(Math.abs(at[0])).toBeLessThan(0.05);
  });
  it("with the hour they have another place, and are there at once", () => {
    const at: [number, number] = [0, 0], a = new Aside(), to = a.add({ figs: { walker: () => undefined }, i: 0, turn: 0, stride: 4, at });
    to(12, -7, 1);
    a.step(0), a.step(0.1), a.step(0.2);
    expect(at).toEqual([12, -7]);
  });
});
