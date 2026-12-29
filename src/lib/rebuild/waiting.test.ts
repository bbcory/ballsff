import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { nbaWaiting, nflWaiting } from "./waiting";

const read = (p: string) => readFileSync(p, "utf8");

describe("a game left in the middle waits for him", () => {
  it("football: says which screen it goes on in, and nothing once the game is played", () => {
    const save = (mode: string | undefined, done = false) => ({ call: { g: "g1", answers: [], mode }, schedule: [{ id: "g1", ...(done ? { hs: 7, as: 3 } : {}) }] }) as never;
    expect(nflWaiting(save("moments"))).toBe("moments");
    expect(nflWaiting(save("full"))).toBe("full");
    expect(nflWaiting(save("jumpoff"))).toBe("jump");
    expect(nflWaiting(save("moments", true))).toBeNull();
    expect(nflWaiting({ schedule: [] } as never)).toBeNull();
  });
  it("basketball: nothing waits when no game is marked live", () => {
    expect(nbaWaiting({} as never)).toBeNull();
  });
  it("no franchise screen finishes a waiting game by itself", () => {
    expect(read("src/components/rebuild/nfl-franchise.tsx")).toMatch(/!nflWaiting\(save\)\) update\(\(s\) => void finishCall/);
    expect(read("src/components/rebuild/nba/nba-franchise.tsx")).toMatch(/!nbaWaiting\(save\)\) update\(\(s\) => void finishLive/);
    // (Closing the game screen is not an answer: only "Leave" is, or the waiting card.)
    for (const p of ["src/components/rebuild/gameday.tsx", "src/components/rebuild/gameday/game.tsx"]) expect(read(p)).not.toMatch(/return \(\) => \{[\s\S]{0,200}finishCall/);
  });
});
