import { describe, expect, it, vi } from "vitest";
import { newStory } from "./engine";

const look = vi.hoisted(() => ({ arcade: true }));
vi.mock("@/lib/rebuild/arcade", async (real) => ({ ...(await real<object>()), arcadeOn: () => look.arcade }));

const TAKEN = /\b(Boone|Hollis|Mercer|Pruitt|Reyes|Sutter|Vance)$|^(Dana|Eli) /;
const shared = (seeds: number) => Array.from({ length: seeds }, (_, i) => Object.values(newStory(i * 7919, "Player").cast)).filter((c) => c.some((n) => TAKEN.test(n as string))).length;

describe("the story's own people and the made-to-order ones", () => {
  it("never share a name in the new look", () => {
    look.arcade = true;
    expect(shared(500)).toBe(0);
  });
  it("are as they were with it off", () => {
    look.arcade = false;
    // (Nearly every career had one of those names a second time.)
    expect(shared(500)).toBeGreaterThan(450);
  });
});
