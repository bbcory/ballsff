import { describe, expect, it } from "vitest";
import { cityYou } from "./city-you";

const kept = (o: Record<string, string>) => ({ getItem: (k: string) => o[k] ?? null, setItem: () => undefined, removeItem: () => undefined }) as never;
const man = (num: string) => ({ player: { num, body: { ht: 70, wt: 165 }, look: { skin: "#8d5a3c", head: "g", face: {}, hair: { style: "curly", color: "#15110f" }, beard: { style: "none", color: "#15110f" }, shape: {}, tattoos: {} } } }) as never;

describe("who walks the city", () => {
  it("is the one Park plays with, with their own head and body", async () => {
    const you = await cityYou(async (sport, slot) => (sport === "nba" && slot === 1 ? man("23") : null), kept({ "bb-park-you": "1" }));
    expect([you.num, you.ht, you.wt, you.look?.skin]).toEqual(["23", 70, 165, "#8d5a3c"]);
    expect(you.look).toHaveProperty("hero");
  });
  it("is the first one made when Park was never told, football's when there is no basketball one", async () => {
    expect((await cityYou(async (s, slot) => (s === "nfl" && slot === 2 ? man("12") : null), kept({}))).num).toBe("12");
  });
  it("is the plain man when nobody is made, when the answer was the plain man, or when the saves can't be read", async () => {
    for (const you of [await cityYou(async () => null, kept({})), await cityYou(async () => man("9"), kept({ "bb-park-you": '"me"', "bb-park-you-football": '"me"' })), await cityYou(async () => Promise.reject(new Error("no")), kept({}))])
      expect([you.num, you.ht, you.look]).toEqual(["7", 78, undefined]);
  });
});
