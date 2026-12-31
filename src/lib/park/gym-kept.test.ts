import { describe, expect, it } from "vitest";
import { cutGym, GYM_GAME, GYM_GAME_MS, keepGym, type GymCut } from "./gym-kept";

const phone = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const g: GymCut = { court: "gym", seed: 7, save: { v: 1, n: 900, score: [8, 11], off: 1, on: [true] }, you: null, gym: { wins: 2, side: 5, game: 9 } };

describe("the Old Gym's kept game", () => {
  it("comes back as it was: score, ball, run of wins", () => {
    const s = phone();
    keepGym(s, g, 1000);
    expect(cutGym(s, 2000)).toEqual(g);
  });
  it("keeps the newer passing for a game begun with it, and gives none to one kept without", () => {
    const s = phone();
    keepGym(s, { ...g, save: { ...g.save, aim: 1 } }, 1000);
    expect(cutGym(s, 2000)!.save.aim).toBe(1);
    keepGym(s, g, 1000);
    expect(cutGym(s, 2000)!.save.aim).toBeUndefined();
  });
  it("drops an old, finished or broken one quietly", () => {
    const s = phone();
    keepGym(s, g, 1000);
    expect(cutGym(s, 1000 + GYM_GAME_MS)).toBeNull();
    expect(s.getItem(GYM_GAME)).toBeNull();
    keepGym(s, { ...g, save: { ...g.save, score: [21, 3] } });
    expect(cutGym(s)).toBeNull();
    s.setItem(GYM_GAME, "{nonsense");
    expect(cutGym(s)).toBeNull();
  });
});
