import { describe, expect, it } from "vitest";
import { buy, didToday, heardToday, purse } from "./coins";
import { todayIn } from "./today";

const phone = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
// (A day whose game is at a court: the one a win pays more for.)
const day = [0, 1, 2, 3, 4, 5, 6].map((n) => new Date(2026, 11, 20 + n, 12)).find((d) => todayIn(d).things[1].id.startsWith("played:"))!;
const next = new Date(day.getTime() + 86400000);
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

describe("buying with coins", () => {
  const hat = { id: "drip1-cap", name: "Drop cap", set: { hat: "cap" } };
  it("takes the price once, keeps the thing over night, and never goes below nothing", () => {
    const p = phone();
    expect(buy(hat, 90, day, p)).toBe("short");
    didToday(look, false, day, p);
    didToday(play, true, day, p);
    didToday(stop, false, day, p);
    expect(buy(hat, 90, day, p)).toBe("short");
    p.setItem("bb.city.coins", JSON.stringify({ ...purse(day, p), coins: 100 }));
    expect(buy(hat, 90, day, p)).toBe("bought");
    expect(buy(hat, 90, day, p)).toBe("owned");
    expect(purse(next, p)).toMatchObject({ coins: 10, owned: [hat] });
  });
  it("counts three different people, once each", () => {
    const p = phone();
    for (const id of ["city-lou", "city-lou", "city-junie"]) heardToday(id, day, p);
    expect(purse(day, p).met).toEqual(["city-lou", "city-junie"]);
    heardToday("city-dee", day, p);
    expect(purse(day, p).met).toHaveLength(3);
  });
});
