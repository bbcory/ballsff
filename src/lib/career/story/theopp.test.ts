import { expect, test, vi } from "vitest";
import { fill } from "./engine";
import type { StoryNow, StorySave } from "./types";

const look = vi.hoisted(() => ({ on: true }));
vi.mock("@/lib/rebuild/arcade", async (real) => ({ ...(await real<object>()), arcadeOn: () => look.on }));
const s = { player: { first: "A", last: "B" }, facts: [], story: { seed: 1, cast: {} } } as unknown as StorySave;
const at = (stage: string, opp: string) => ({ stage, last: { opp, score: [1, 0], stats: {} }, people: [] }) as unknown as StoryNow;

test("a pro side is 'the Cowboys'; a school is its name", () => {
  expect(fill("check on {theopp}", s, at("pro", "Dallas Cowboys"))).toBe("check on the Cowboys");
  expect(fill("hey {oppnick} fans", s, at("pro", "Portland Trail Blazers"))).toBe("hey Trail Blazers fans");
  expect(fill("check on {theopp}", s, at("college", "Howard"))).toBe("check on Howard");
  look.on = false;
  expect(fill("check on {theopp}", s, at("pro", "Dallas Cowboys"))).toBe("check on Dallas Cowboys");
});
