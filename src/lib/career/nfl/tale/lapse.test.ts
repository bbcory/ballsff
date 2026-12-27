import { describe, expect, it } from "vitest";
import { fakeCareer, fakeWorld } from "../../tale/check";
import { startTale, taleStep, type TaleKit } from "../../tale/engine";
import type { Moment, TalePack } from "../../tale/types";
import { FIVE } from "./five";
import { FRIEND_LATER } from "./friend-later";

describe("two mends", () => {
  it("the table left unanswered answers itself as \"say nothing\" once high school is over, and not before", () => {
    expect(FIVE.find((m) => m.id === "nfl.friend.the-table")!.lapses).toEqual(["say.own", "say.no", "say.claps"]);
    const table: Moment = { id: "all.t.table", thread: "all.t", kind: "talk", stage: ["hs"], when: "after-game", if: () => true, lapses: ["say"], lines: [{ who: "narrator", t: "A pen." }], choices: [{ id: "come", t: "Come" }, { id: "say", t: "Say nothing", do: [{ mark: "quiet" }] }] };
    const pack: TalePack = { people: () => [], quiet: [], moments: [table] };
    const k: TaleKit = { world: fakeWorld, tale: [pack] };
    const asked = taleStep([pack], k, startTale([pack], { ...fakeCareer(3), storyMode: "full" }), { games: 1 }).save;
    expect(taleStep([pack], k, asked, { games: 1 }).save.tale!.marks["quiet"]).toBeUndefined();
    const after: TaleKit = { world: { ...fakeWorld, now: (w, p) => ({ ...fakeWorld.now(w, p), stage: "college" }) }, tale: [pack] };
    const done = taleStep([pack], after, asked, {}).save;
    expect(done.tale!.seen["all.t.table"]!.pick).toBe("say");
    expect([done.tale!.marks["quiet"] !== undefined, done.story.queue]).toEqual([true, []]);
  });
  it("\"Under it, a little later: Read.\" is said once in a career", () => {
    const lines = FRIEND_LATER.find((m) => m.id === "nfl.friend.end-read")!.lines.filter((l) => l.group === "under");
    const said = (seen: Record<string, { at: number }>) => lines.find((l) => !l.if || l.if({ step: 9, tale: { seen } } as never))!.t;
    expect(said({})).toBe("Under it, a little later: Read.");
    expect(said({ "nfl.friend.read": { at: 2 } })).toBe("It says he has seen it.");
  });
});
