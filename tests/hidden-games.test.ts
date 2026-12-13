import { describe, expect, it } from "vitest";
import { HIDE_FOR_MS, liveEntries, maskGame, maskHidden, toggleEntry } from "@/lib/spoiler-shield";

const game = {
  sport: "nfl", externalId: "kc-cin", startTime: "2026-12-13T18:00:00Z", status: "in", statusDetail: "2nd 4:12", period: 2, periodLabel: "Q2", clock: "4:12",
  possession: "CIN", isRedZone: true, situation: "1st & Goal at KC 4", spread: "", overUnder: "",
  leaders: [{ team: "CIN", label: "Rec", player: "Ja'Marr Chase", stat: "5 rec, 112 yds, 2 TD", headshot: "" }],
  home: { code: "KC", name: "Chiefs", logo: "kc.png", color: "e31837", record: "9-4", rank: null, score: 17 },
  away: { code: "CIN", name: "Bengals", logo: "cin.png", color: "fb4f14", record: "8-5", rank: null, score: 21 },
};

describe("spoiler shield", () => {
  it("takes out everything that gives the game away and keeps who is playing", () => {
    const m = maskGame(game);
    expect(m.hidden).toBe(true);
    expect(m.status).toBe("pre");
    expect([m.home.score, m.away.score]).toEqual([0, 0]);
    expect([m.clock, m.possession, m.situation, m.period, m.isRedZone]).toEqual(["", "", "", 0, false]);
    expect(m.leaders).toEqual([]);
    expect(m.statusDetail).toBe("Scores hidden");
    expect([m.home.code, m.away.code, m.home.record, m.startTime]).toEqual(["KC", "CIN", "9-4", game.startTime]);
    // Nothing from the live game survives anywhere in the masked copy.
    const text = JSON.stringify(m);
    for (const spoiler of ["17", "21", "4:12", "Goal", "112", "Chase"]) expect(text).not.toContain(spoiler);
  });
  it("does not change the original game", () => {
    maskGame(game);
    expect(game.home.score).toBe(17);
    expect(game.status).toBe("in");
  });
  it("masks only the games you hid", () => {
    const other = { ...game, externalId: "det-ten" };
    const out = maskHidden([game, other], ["kc-cin"]);
    expect(out[0]!.status).toBe("pre");
    expect(out[1]).toBe(other);
    expect(maskHidden([game], [])[0]).toBe(game);
  });
  it("works on the small game chips too (no leaders or situation on those)", () => {
    const chip = { externalId: "kc-cin", status: "in", startTime: null, statusDetail: "Q2", period: 2, periodLabel: "Q2", clock: "4:12", home: { code: "KC", score: 17 }, away: { code: "CIN", score: 21 } };
    const m = maskGame(chip);
    expect([m.status, m.home.score, m.away.score, m.clock]).toEqual(["pre", 0, 0, ""]);
    expect("leaders" in m).toBe(false);
  });
  it("toggles a game on and off and forgets it after the time limit", () => {
    const t = 1_800_000_000_000;
    const on = toggleEntry([], "kc-cin", t);
    expect(on).toEqual([{ id: "kc-cin", at: t }]);
    expect(toggleEntry(on, "kc-cin", t + 5)).toEqual([]);
    expect(liveEntries(on, t + HIDE_FOR_MS - 1)).toHaveLength(1);
    expect(liveEntries(on, t + HIDE_FOR_MS + 1)).toEqual([]);
    expect(liveEntries("junk", t)).toEqual([]);
    expect(liveEntries([{ id: 5 }, null, { id: "a", at: t }], t)).toEqual([{ id: "a", at: t }]);
  });
});
