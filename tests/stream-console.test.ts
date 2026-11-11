import { describe, expect, it } from "vitest";

import { blankModel, elapsed, groupQueue, hotkeyFor, isPairingKey, nextUp, pairingKey, questionKey, readModel, sessionStats, verdictText, waitLabel } from "@/lib/stream-console";
import type { StreamSubmission } from "@/lib/creator";
import { compareScene, lite, scoresScene } from "@/components/stream/scene-builders";
import type { LabPlayer } from "@/lib/lab";

const S = (o: Partial<StreamSubmission>): StreamSubmission => ({ id: `id${o.ticket ?? 1}`, ticket: 1, created_at: "2026-11-11T01:00:00Z", viewer_handle: "@a", mode: "start_sit", preset: "ppr", side_a: ["chase"], side_b: ["puka"], slots: [], note: "", is_app_user: false, status: "pending", verdict: null, creator_note: "", answered_at: null, ...o });

describe("the queue", () => {
  it("folds repeats: same players either way round, app users first", () => {
    const rows = [S({ ticket: 1 }), S({ ticket: 2, side_a: ["puka"], side_b: ["chase"], viewer_handle: "@b" }), S({ ticket: 3, side_a: ["jj"], side_b: ["addison"], is_app_user: true, viewer_handle: "@vip" }), S({ ticket: 4, mode: "trade", side_a: ["chase"], side_b: ["puka"] })];
    expect(questionKey(rows[0]!)).toBe(questionKey(rows[1]!));
    expect(questionKey(rows[0]!)).not.toBe(questionKey(rows[3]!));
    const g = groupQueue(rows);
    expect(g.map((x) => [x.lead.ticket, x.all.length])).toEqual([[3, 1], [1, 2], [4, 1]]);
    expect(nextUp(g, "id3")).toEqual(["@a +1", "@a"]);
  });
  it("labels waits, stream time and the session", () => {
    const now = Date.parse("2026-11-11T02:10:30Z");
    expect([waitLabel("2026-11-11T02:10:10Z", now), waitLabel("2026-11-11T02:05:00Z", now), waitLabel("2026-11-11T00:58:00Z", now)]).toEqual(["just now", "5m", "1h 12m"]);
    expect(elapsed("2026-11-11T01:06:21Z", now)).toBe("1:04:09");
    expect(elapsed("2026-11-11T02:08:00Z", now)).toBe("2:30");
    const hist = [S({ ticket: 5, status: "answered", answered_at: "2026-11-11T02:00:00Z", created_at: "2026-11-11T01:50:00Z" }), S({ ticket: 6, status: "skipped", answered_at: "2026-11-11T02:01:00Z" }), S({ ticket: 7, status: "answered", answered_at: "2026-11-10T20:00:00Z" })];
    expect(sessionStats(hist, [S({})], "2026-11-11T01:10:30Z", now)).toEqual({ answered: 1, skipped: 1, waiting: 1, avgWaitMin: 10, perHour: 1 });
  });
  it("writes the call the review saves", () => {
    const p = (last: string) => ({ last } as never);
    expect(verdictText("start_sit", [p("Chase")])).toBe("START Chase");
    expect(verdictText("trade", [p("Chase"), p("Nacua")])).toBe("Chase + Nacua WINS");
    expect(verdictText("lineup", null, "A+")).toBe("LINEUP A+");
    expect(verdictText("start_sit", [])).toBeNull();
  });
});

describe("output safety", () => {
  it("only draws frames with the right shape, and pairs with strong keys", () => {
    expect(readModel(blankModel(3))?.seq).toBe(3);
    expect(readModel({ seq: 1, format: "portrait", scene: { kind: "hack" }, overlay: {} })).toBeNull();
    expect(readModel("x")).toBeNull();
    const k = pairingKey(() => 0.5);
    expect(isPairingKey(k)).toBe(true);
    expect(isPairingKey("short")).toBe(false);
    expect([hotkeyFor("0"), hotkeyFor("Q"), hotkeyFor(" "), hotkeyFor("Enter"), hotkeyFor("z")]).toEqual(["blank", "question", "reveal", "next", null]);
  });
});

const P = (id: string, name: string, week: number, ppg: number): LabPlayer => ({ id, name, pos: "WR", team: "CIN", opp: "PIT", injury: "", espnId: null, headshot: null, week, ppg, floor: week * 0.6, ceiling: week * 1.7 } as unknown as LabPlayer);

describe("scenes", () => {
  it("compare marks the best number per row", () => {
    const s = compareScene([P("a", "Ja'Marr Chase", 19.2, 18), P("b", "Puka Nacua", 18.4, 17.1)], null);
    expect(s.rows[0]).toEqual({ label: "Projection", values: ["19.2", "18.4"], best: 0 });
    expect(lite(P("a", "Marvin Harrison Jr.", 10, 9))).toMatchObject({ first: "Marvin", last: "Harrison" });
  });
  it("scores put live games first and hide scores before kickoff", () => {
    const g = (id: string, status: "pre" | "in" | "post") => ({ externalId: id, status, statusDetail: status, isRedZone: true, possession: "KC", home: { code: "KC", logo: "", score: 7, record: "" }, away: { code: "BUF", logo: "", score: 3, record: "" } });
    const s = scoresScene("NFL scores", [g("1", "post"), g("2", "pre"), g("3", "in")]);
    expect(s.games.map((x) => x.id)).toEqual(["3", "2", "1"]);
    expect(s.games[1]!.home.score).toBeNull();
    expect(s.games[0]!.home.possession && s.games[0]!.red).toBe(true);
  });
});
