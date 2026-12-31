import { describe, expect, it } from "vitest";
import { didToday, purse } from "./coins";
import { todayIn } from "./today";

const phone = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const day = new Date(2026, 11, 31, 12), next = new Date(2027, 0, 1, 12);
const [look, play, stop] = todayIn(day).things.map((x) => x.id) as [string, string, string];

describe("BB Coins on the phone", () => {
  it("pays each of the day's three once, and fifteen for all", () => {
    const p = phone();
    expect(didToday(look, false, day, p)).toBe(10);
    expect(didToday(look, false, day, p)).toBe(0);
    expect(didToday("played:nowhere", true, day, p)).toBe(0);
    expect(didToday(play, true, day, p)).toBe(35);
    expect(didToday(stop, false, day, p)).toBe(25);
    expect(purse(day, p).coins).toBe(70);
  });
  it("a win after the day's first game pays nothing more", () => {
    const p = phone();
    expect(didToday(play, false, day, p)).toBe(25);
    expect(didToday(play, true, day, p)).toBe(0);
  });
  it("keeps the coins over night and starts the three anew", () => {
    const p = phone();
    didToday(look, false, day, p);
    expect(purse(next, p)).toMatchObject({ coins: 10, did: [] });
  });
  it("is empty and quiet on a phone that keeps nothing", () => {
    expect(didToday(look, false, day, null as never)).toBe(0);
    const p = phone();
    p.setItem("bb.city.coins", "{oh");
    expect(purse(day, p).coins).toBe(0);
  });
});
