import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { answerCall, startCall, untouchedCall } from "./live";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { newSave } from "./season";
import { nbaClear, nbaWaiting, nflClear, nflWaiting, nhlClear, nhlWaiting } from "./waiting";

const read = (p: string) => readFileSync(p, "utf8");

describe("a game left in the middle waits for him", () => {
  it("football: says which screen it goes on in, and nothing once the game is played", () => {
    const save = (mode: string | undefined, done = false) => ({ call: { g: "g1", answers: ["x"], mode }, schedule: [{ id: "g1", ...(done ? { hs: 7, as: 3 } : {}) }] }) as never;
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
    expect(read("src/components/rebuild/nfl-franchise.tsx")).toMatch(/!nflWaiting\(save\)\) update\(\(s\) => void nflClear/);
    expect(read("src/components/rebuild/nba/nba-franchise.tsx")).toMatch(/!nbaWaiting\(save\)\) update\(\(s\) => void nbaClear/);
    expect(read("src/components/rebuild/nhl/nhl-franchise.tsx")).toMatch(/!nhlWaiting\(save\)\) update\(\(s\) => void nhlClear/);
    expect(read("src/components/rebuild/mlb/mlb-franchise.tsx")).toMatch(/!mlbWaiting\(save\)\) update\(\(s\) => void mlbClear/);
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

describe("a game opened and nothing more is not waiting", () => {
  it("basketball: before the tip it is put back as not started", () => {
    const save = { live: { gid: 1, mode: "coach", acts: [] } } as never as { live?: unknown };
    nbaClear(save as never);
    expect(save.live).toBeUndefined();
    expect(nbaWaiting(save as never)).toBeNull();
  });
  it("hockey: before the puck drops", () => {
    const save = () => ({ live: "g1", day: 1, schedule: [{ id: "g1", d: 1 }], call: { g1: [] as unknown[] } }) as never as { live?: string; call: Record<string, unknown[]> };
    const opened = save();
    expect(nhlWaiting(opened as never)).toBe(false);
    nhlClear(opened as never);
    expect(opened.live).toBeUndefined();
    const played = save();
    played.call["g1"]!.push({});
    expect(nhlWaiting(played as never)).toBe(true);
  });
});

describe("football: opened and nothing more, on a real franchise", () => {
  const pack = JSON.parse(readFileSync(`public${rebuildPackUrl()}`, "utf8")) as RebuildPack;
  const fresh = (seed: number) => newSave(pack, 6, 0, seed);
  it("is not waiting before the first call, and waits from the first call on", () => {
    let untouched = 0;
    for (const seed of [5, 6, 7, 8]) {
      const save = fresh(seed);
      const s = startCall(save, "full")!;
      const nothing = s.game.plays.every((p) => p.k === "ko") && !s.game.score[0] && !s.game.score[1];
      expect(untouchedCall(save)).toBe(nothing);
      expect(nflWaiting(save)).toBe(nothing ? null : "full");
      if (nothing) untouched++;
      answerCall(save, s, null);
      if (save.call) expect(nflWaiting(save)).toBe("full");
      // Put back as not started, it is the same game when opened again.
      const again = fresh(seed);
      startCall(again, "full");
      nflClear(again);
      expect(!!again.call).toBe(!nothing);
    }
    expect(untouched).toBeGreaterThan(0);
  });
});
