import { describe, expect, it } from "vitest";
import { didToday, purse } from "./coins";
import { todayIn } from "./today";

const phone = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe("BB Coins and the phone's clock", () => {
  it("pays a day once, however often the clock goes back and forth", () => {
    const p = phone(), a = new Date(2026, 11, 20, 12), b = new Date(2026, 11, 21, 12);
    const first = (d: Date) => todayIn(d).things[0].id;
    expect(didToday(first(a), false, a, p)).toBe(10);
    expect(didToday(first(b), false, b, p)).toBe(10);
    for (const d of [a, b, a, b]) expect(didToday(first(d), false, d, p)).toBe(0);
    expect(purse(a, p).coins).toBe(20);
    expect(purse(a, p).did).toEqual([first(a)]);
  });
});
