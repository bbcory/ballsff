import { describe, expect, it } from "vitest";
import { keepCut, keptCut } from "./keep-cut";

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as never;
};
const save = { sport: "nba", slot: 0, seed: 1, updated: 5, player: { num: "7", look: { skin: "#000000", hair: { style: "short", color: "#aa0000" }, beard: { style: "none", color: "#aa0000" } } } };
const io = (s: unknown) => {
  const wrote: unknown[] = [];
  return {
    wrote,
    load: async (sport: string, slot: number) => (sport === "nba" && slot === 0 ? s : null),
    list: async () => [{ sport: "nba", slot: 0, updated: 5 }, null, null],
    write: async (_began: unknown, next: unknown) => (wrote.push(next), true),
  } as never as Parameters<typeof keepCut>[1] & { wrote: (typeof save)[] };
};

describe("Keep it, in the barber's chair", () => {
  it("writes the cut into the player's save and leaves his hair colour", async () => {
    const at = io(save);
    expect(await keepCut({ hair: "afro", beard: "full" }, at, mem(), 9)).toBe(true);
    expect(at.wrote[0]!.updated).toBe(9);
    expect(at.wrote[0]!.player.look.hair).toEqual({ style: "afro", color: "#aa0000" });
    expect(at.wrote[0]!.player.look.beard).toEqual({ style: "full", color: "#aa0000" });
  });
  it("keeps it on the phone for the plain man, and takes no cut it doesn't know", async () => {
    const store = mem();
    expect(await keepCut({ hair: "waves", beard: "none" }, io(null), store)).toBe(false);
    expect(keptCut(store)).toEqual({ hair: "waves", beard: "none" });
    expect(await keepCut({ hair: "mohawk", beard: "none" }, io(save), store)).toBe(false);
  });
});
