// His jersey carries the number of the career he walks the City as (city-you.ts), not of whichever was played last.
import { expect, it } from "vitest";
import { cityJersey } from "./city-home";

const card = (sport: "nba" | "nfl", slot: number, num: string, updated: number) => ({ sport, slot, num, updated, c: "#5b2a86", c2: "#f0b84a" });
const cards = { nba: [card("nba", 0, "23", 1)], nfl: [card("nfl", 0, "81", 9)] };
const drafted = { player: {}, facts: [{ k: "draft.pick", s: 1, at: 0 }] };
const list = (async (s: "nba" | "nfl") => cards[s]) as never, load = (async () => drafted) as never;

it("takes the first of his own spots, though another career is newer", async () => {
  expect((await cityJersey(list, load, [["nba", 0], ["nfl", 0]]))?.num).toBe("23");
  expect((await cityJersey(list, load, [["nfl", 0]]))?.num).toBe("81");
  expect(await cityJersey(list, load, [])).toBeNull();
});
