import { describe, expect, it } from "vitest";
import { eventAlertChanges, eventAlertState, isRaceSession } from "@/lib/event-alerts";
import type { EventDetail, FieldRow } from "@/lib/event-sports-types";

const row = (id: string, pos: string, name = id): FieldRow => ({ id, athleteId: id, pos, name, main: "", cells: [] });
const base = (o: Partial<EventDetail>): EventDetail => ({
  sport: "nascar", id: "5500", name: "Phoenix", venue: "", state: "in", detail: "", session: "race",
  sessions: [{ id: "race", label: "Race", state: "in", start: "" }, { id: "q", label: "Qualifying", state: "post", start: "" }],
  columns: [], mainLabel: "", rows: [row("a", "1", "Larson"), row("b", "2", "Byron")], feed: [], info: [], updatedAt: "", statusLine: "Lap 45 of 312", ...o,
});

describe("event alerts", () => {
  it("first pass records state only", () => {
    const d = base({});
    expect(eventAlertChanges(null, eventAlertState(d), d)).toEqual([]);
  });
  it("green flag, lead change, caution, stage and checkered", () => {
    const pre = base({ state: "pre", rows: [] });
    const s0 = eventAlertState(pre);
    const live = base({});
    const s1 = eventAlertState(live, s0);
    expect(eventAlertChanges(s0, s1, live).map((c) => c.title)).toEqual(["Green flag"]);

    const swapped = base({ rows: [row("b", "1", "Byron"), row("a", "2", "Larson")], flagNow: "yellow", flags: [{ lap: 50, kind: "yellow", label: "Caution" }] });
    const s2 = eventAlertState(swapped, s1);
    const c2 = eventAlertChanges(s1, s2, swapped);
    expect(c2.map((c) => c.event)).toEqual(["score", "card"]);
    expect(c2[0]!.body).toBe("Byron takes the lead · Lap 45 of 312");
    expect(c2[0]!.ref).toBe("race:lead:1");
    expect(s2.leadChanges).toBe(1);

    const stage = base({ rows: [row("b", "1", "Byron")], flags: [{ lap: 50, kind: "yellow", label: "" }, { lap: 60, kind: "stage", label: "Stage 1" }] });
    const s3 = eventAlertState(stage, s2);
    expect(eventAlertChanges(s2, s3, stage).map((c) => c.title)).toEqual(["Stage 1 final"]);

    const done = base({ state: "post", rows: [row("b", "1", "Byron")], flags: stage.flags! });
    const s4 = eventAlertState(done, s3);
    expect(eventAlertChanges(s3, s4, done).map((c) => c.body)).toEqual(["Byron wins Phoenix"]);
  });
  it("practice and qualifying stay quiet", () => {
    const q = base({ session: "q" });
    expect(isRaceSession(q)).toBe(false);
    const a = eventAlertState(base({ session: "q", state: "pre" }));
    const b = eventAlertState(base({ session: "q", rows: [row("b", "1")] }), a);
    expect(eventAlertChanges(a, b, q)).toEqual([]);
  });
  it("golf: ties don't fire, round end does", () => {
    const g = (round: number, rows: FieldRow[]) => base({ sport: "golf", session: "", sessions: [], statusLine: `Round ${round}`, rows });
    const a = eventAlertState(g(1, [row("x", "1", "Scheffler"), row("y", "2")]));
    const tie = g(1, [row("x", "T1"), row("y", "T1")]);
    const b = eventAlertState(tie, a);
    expect(eventAlertChanges(a, b, tie)).toEqual([]);
    const r2 = g(2, [row("y", "1", "McIlroy")]);
    const c = eventAlertState(r2, b);
    // Scheffler led alone before the tie, so McIlroy alone is a new leader; the round also ended.
    expect(eventAlertChanges(b, c, r2).map((x) => x.title)).toEqual(["Round 1 complete", "New leader"]);
  });
});
