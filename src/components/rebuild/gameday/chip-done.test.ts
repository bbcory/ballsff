import { expect, it } from "vitest";
import { chipDone } from "./chip-done";

const chip = (after: number, o: { lost?: boolean; old?: boolean } = {}) => {
  let asked = 0;
  return { flush() {}, isContextLost: () => !!o.lost, ...(o.old ? {} : { fenceSync: () => ({}) as WebGLSync, deleteSync() {}, getSyncParameter: () => (++asked > after ? 0x9119 : 0x9118) }), asked: () => asked };
};
it("waits until the fence is passed, not a moment less", async () => {
  const g = chip(5);
  expect(await chipDone(g, 1000, 1)).toBe(true);
  expect(g.asked()).toBe(6);
});
it("nobody waits for ever: a chip that says nothing, one that is lost, one without fences", async () => {
  expect(await chipDone(chip(1e9), 20, 1)).toBe(false);
  expect(await chipDone(chip(0, { lost: true }), 1000, 1)).toBe(false);
  expect(await chipDone(chip(0, { old: true }), 1000, 1)).toBe(false);
});
