import { expect, it } from "vitest";
import { stretchEnd } from "./stretch-sound";

const sim = (phase: string, events: { k: string; n: number }[] = []) =>
  ({ phase, n: 1000, events }) as unknown as Parameters<typeof stretchEnd>[0];

it("a whistle hands the floor back, once", () => {
  expect(stretchEnd(sim("live"), true, false)).toBe(true);
  expect(stretchEnd(sim("live", [{ k: "foul", n: 100 }]), true, false)).toBe(true);
  expect(stretchEnd(sim("live", [{ k: "foul", n: 950 }]), true, false)).toBe(false);
  expect(stretchEnd(sim("live"), true, true)).toBe(false);
  expect(stretchEnd(sim("live"), false, false)).toBe(false);
  expect(stretchEnd(sim("final"), true, false)).toBe(false);
});
