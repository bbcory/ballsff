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
    expect(read("src/components/rebuild/nhl/nhl-franchise.tsx")).toMatch(/!nhlWaiting\(save\)\) update\(\(s\) => void finishLive/);
    expect(read("src/components/rebuild/mlb/mlb-franchise.tsx")).toMatch(/!mlbWaiting\(save\)\) update\(\(s\) => void finishManaged/);
    // (Closing the game screen is not an answer: only "Leave" is, or the waiting card.)
    for (const p of ["src/components/rebuild/gameday.tsx", "src/components/rebuild/gameday/game.tsx"]) expect(read(p)).not.toMatch(/return \(\) => \{[\s\S]{0,200}finishCall/);
  });
});

describe("closing is not a way to play it again", () => {
  it("writes down a football snap, a basketball shot and the horn", () => {
    expect(read("src/lib/rebuild/live.ts")).toMatch(/save\.call\.snapped === answers\.length/);
    expect(read("src/components/rebuild/gameday/game.tsx")).toMatch(/s\.call\.snapped = snapNo/);
    expect(read("src/lib/rebuild/nba/play/franchise.ts")).toMatch(/scored \|\| up \? 1 - h\.offTeam/);
    const horn = read("src/components/rebuild/nba/gameday/franchise-game.tsx");
    expect(horn.indexOf("game.settle();")).toBeLessThan(horn.indexOf("after < 1.6"));
  });
});
