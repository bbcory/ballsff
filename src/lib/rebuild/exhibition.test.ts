import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { exhibitionSave, randomOpponent, scheduledOpponent } from "./exhibition";
import { completeCall, startCall, userGameNow } from "./live";
import type { RebuildPack } from "./pack";

const file = readdirSync("public/rebuild-data").filter((f) => /^nfl\.v\d+\.json$/.test(f)).sort().pop()!;
const pack = JSON.parse(readFileSync(`public/rebuild-data/${file}`, "utf8")) as RebuildPack;

describe("exhibition (one full game, no franchise)", () => {
  it("puts your team at home against the opponent you picked", () => {
    const s = exhibitionSave(pack, 6, 15, 42);
    const g = userGameNow(s);
    expect(g).toMatchObject({ h: 6, a: 15, week: s.week });
    // Neither team has a second game that week.
    expect(s.schedule.filter((x) => x.week === s.week && [x.h, x.a].some((t) => t === 6 || t === 15))).toHaveLength(1);
  });

  it("never picks you as your own opponent", () => {
    for (let seed = 1; seed < 200; seed++) for (const team of [0, 13, 31]) expect(randomOpponent(pack, team, seed)).not.toBe(team);
    expect(userGameNow(exhibitionSave(pack, 4, 4, 9))?.a).not.toBe(4);
  });

  it("the real opponent this week is a team or nothing", () => {
    for (let t = 0; t < pack.teams.length; t++) {
      const o = scheduledOpponent(pack, t);
      if (o != null) expect(o).not.toBe(t);
    }
    // Builds a full save per team (32): about 5 s on CI, past the default limit.
  }, 30_000);

  it("plays to a final score with the coordinators calling everything", () => {
    const s = exhibitionSave(pack, 6, 15, 7);
    const sess = startCall(s, "jump")!;
    let guard = 0;
    while (!sess.game.over && guard++ < 2000) {
      sess.game.answer(null);
      sess.game.advance();
    }
    expect(sess.game.over).toBe(true);
    const res = completeCall(s, sess);
    expect(res.hs + res.as).toBeGreaterThanOrEqual(0);
    expect(res.team[0].plays).toBeGreaterThan(20);
  });
});
