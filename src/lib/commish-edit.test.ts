import { describe, expect, it } from "vitest";
import { needsOverride, seatLineup } from "./commish-edit";

const started = (id: string) => id === "played";
const base = { started, lineupStatus: "open", pastWeek: false };

describe("needsOverride", () => {
  it("is not needed before kickoff", () => {
    expect(needsOverride({ ...base, before: { a: "x", b: "y" }, after: { a: "y", b: "x" } })).toBe(false);
  });
  it("is needed when a player who has started moves, in either direction", () => {
    expect(needsOverride({ ...base, before: { a: "played", b: "y" }, after: { a: "y", b: "played" } })).toBe(true);
    expect(needsOverride({ ...base, before: { a: null }, after: { a: "played" } })).toBe(true);
  });
  it("ignores started players who stay put", () => {
    expect(needsOverride({ ...base, before: { a: "played", b: "x" }, after: { a: "played", b: "y" } })).toBe(false);
  });
  it("is needed for a locked lineup or a past week, but only when something changed", () => {
    const move = { before: { a: "x" }, after: { a: "y" } };
    expect(needsOverride({ ...base, ...move, lineupStatus: "final" })).toBe(true);
    expect(needsOverride({ ...base, ...move, pastWeek: true })).toBe(true);
    expect(needsOverride({ ...base, before: { a: "x" }, after: { a: "x" }, pastWeek: true })).toBe(false);
  });
});

describe("seatLineup", () => {
  const team = { slots: [{ slotId: "a", player: { id: "x" } }, { slotId: "b", player: null }], unassigned: [{ id: "z" }], week: 16 };
  it("moves players between spots and keeps everyone", () => {
    const next = seatLineup(team, { a: "z", b: "x" });
    expect(next.slots.map((s) => s.player?.id)).toEqual(["z", "x"]);
    expect(next.unassigned).toEqual([]);
    expect(next.week).toBe(16);
  });
  it("puts a benched-out player back in the unassigned list", () => {
    const next = seatLineup(team, { a: null, b: null });
    expect(next.unassigned.map((p) => p.id).sort()).toEqual(["x", "z"]);
  });
});
