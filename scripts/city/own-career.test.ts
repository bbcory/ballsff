/** Two careers on one phone, one per sport: the City opened from one of them shows that one's name, number and news, never the other's. */
import { readFileSync } from "node:fs";
import { brotliDecompressSync, constants } from "node:zlib";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { CareerSave, CareerSport } from "@/lib/career/contract";

const old = JSON.parse(brotliDecompressSync(readFileSync("src/lib/career/old/careers.br"), { params: { [constants.BROTLI_DECODER_PARAM_LARGE_WINDOW]: 1 } }).toString()) as Record<string, CareerSave>;
const one = (sport: CareerSport, last: string, num: string): CareerSave => {
  const s = structuredClone(Object.values(old).find((x) => x.sport === sport)!);
  s.slot = 0;
  s.player.last = last;
  s.player.num = num;
  s.story.last = { won: false, at: "g1", score: [10, 20], stats: {}, stage: "hs" } as unknown as NonNullable<CareerSave["story"]["last"]>;
  return s;
};
const saves = { nfl: one("nfl", "Pruett", "2"), nba: one("nba", "Whitaker", "27") };
/** Basketball was saved last: from the football career the City used to show his name all the same. */
const updated = { nfl: 1, nba: 2 };
vi.mock("@/lib/career/store", () => ({
  listCareers: async (sport: CareerSport) => [{ sport, slot: 0, updated: updated[sport], ab: "", team: "", c: "#000000", c2: "#ffffff" }, null, null],
  loadCareer: async (sport: CareerSport, slot: number) => (slot === 0 ? saves[sport] : null),
}));

const from = (sport?: CareerSport) => {
  const parent = { BB_TOWN: sport ? { ask: { sport, slot: 0, next: null } } : {} };
  vi.stubGlobal("window", { name: "bb-town", parent, location: { search: "" } });
};
beforeEach(() => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => vi.unstubAllGlobals());

const street = async () => {
  const { readCareer, aboutHisGame } = await import("./city-career");
  await readCareer();
  return aboutHisGame("city-junie", "pass");
};

it.each([
  ["nfl", "Pruett", "Whitaker", "2"],
  ["nba", "Whitaker", "Pruett", "27"],
] as const)("opened from the %s career, the City is that one's", async (sport, last, other, num) => {
  from(sport);
  const said = await street();
  expect(said).toContain(last);
  expect(said).not.toContain(other);
  const town = await (await import("./tale-town")).taleTown();
  expect([town.name, town.num]).toEqual([last, num]);
  expect((await (await import("./city-you")).cityYou()).num).toBe(num);
  expect((await (await import("./his-room")).allPlaces())[0]!.card.sport).toBe(sport);
}, 60_000);

it("from Park's door there is no career to hand over: the one saved last", async () => {
  from();
  expect(await street()).toContain("Whitaker");
}, 60_000);
