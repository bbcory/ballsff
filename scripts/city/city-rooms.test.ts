import { expect, it } from "vitest";
import { dice } from "@/components/rebuild/gameday/audio/bodies";
import { RoomPlan, seaFrom, till, type RoomName } from "./city-rooms";

const minute = (room: RoomName | null) => {
  const p = new RoomPlan(dice(5));
  p.enter(room, 10);
  return p.next(70);
};

it("each room has its own, and the street has none of it", () => {
  const kinds = (room: RoomName) => new Set(minute(room).map((c) => c.what));
  expect(kinds("FRESH CUTS").has("clippers")).toBe(true);
  expect(kinds("PACK DAY").has("tear")).toBe(true);
  expect(kinds("DRIP SHOP").has("till")).toBe(true);
  expect(kinds("DRIP SHOP").has("clippers")).toBe(false);
  expect(minute(null)).toEqual([]);
  for (const c of minute("FRESH CUTS")) expect(c.at).toBeGreaterThan(10);
});
it("the till is short and never over full", () => {
  const o = till(dice(1));
  expect(o.every((x) => Math.abs(x) <= 1)).toBe(true);
  expect(o.length).toBeLessThan(44100);
});
it("the bay grows toward the end of the street", () => {
  expect(seaFrom(-70)).toBeGreaterThan(seaFrom(-20));
  expect(seaFrom(-20)).toBeGreaterThan(seaFrom(30));
});
