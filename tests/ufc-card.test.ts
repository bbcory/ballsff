import { describe, expect, it } from "vitest";
import { assignSegments, nextSegment, parseFightcenterSegments, segmentLabel } from "@/lib/ufc-card";

describe("ufc card segments", () => {
  it("labels segment names and keys", () => {
    expect(segmentLabel("MAIN CARD")).toBe("Main card");
    expect(segmentLabel("Prelims")).toBe("Prelims");
    expect(segmentLabel("Early Prelims")).toBe("Early prelims");
    expect(segmentLabel("", "prelims2")).toBe("Early prelims");
    expect(segmentLabel("", "prelims1")).toBe("Prelims");
    expect(segmentLabel("Odds")).toBeNull();
  });
  it("parses keyed and array cards, Main card first", () => {
    const keyed = parseFightcenterSegments({
      cards: {
        prelims2: { headline: "Early Prelims", competitions: [{ id: "9", date: "2026-11-15T23:00Z" }, { id: "8", date: "2026-11-15T23:15Z" }] },
        main: { headline: "Main Card", broadcast: "Paramount+", competitions: [{ id: "1", date: "2026-11-16T03:00Z" }, { id: "2" }] },
        prelims1: { headline: "Prelims", competitions: [{ id: "5", date: "2026-11-16T01:00Z" }] },
      },
    });
    expect(keyed.map((s) => s.label)).toEqual(["Main card", "Prelims", "Early prelims"]);
    expect(keyed[0]!.broadcast).toBe("Paramount+");
    expect(keyed[0]!.start).toBe("2026-11-16T03:00Z");
    expect(keyed[2]!.fightIds).toEqual(["9", "8"]);
    expect(parseFightcenterSegments({ cards: [{ name: "Main Card", startDate: "x", competitions: [{ id: "1" }] }] })[0]!.start).toBe("x");
    expect(parseFightcenterSegments(null)).toEqual([]);
  });
  it("assigns segments, guesses what fightcenter misses", () => {
    const segs = parseFightcenterSegments({ cards: { main: { headline: "Main Card", competitions: [{ id: "a" }, { id: "b" }, { id: "c" }] }, prelims1: { headline: "Prelims", competitions: [{ id: "d" }, { id: "e" }] } } });
    const m = assignSegments(["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"], segs);
    expect(m.get("a")).toBe("Main event");
    expect(m.get("c")).toBe("Main card");
    expect(m.get("d")).toBe("Prelims");
    expect(m.get("j")).toBe("Early prelims");
  });
  it("finds the next segment to start", () => {
    const segs = [
      { label: "Main card" as const, start: "2026-11-16T03:00:00Z", broadcast: "", fightIds: [] },
      { label: "Prelims" as const, start: "2026-11-16T01:00:00Z", broadcast: "", fightIds: [] },
    ];
    expect(nextSegment(segs, Date.parse("2026-11-16T00:00:00Z"))!.label).toBe("Prelims");
    expect(nextSegment(segs, Date.parse("2026-11-16T02:00:00Z"))!.label).toBe("Main card");
    expect(nextSegment(segs, Date.parse("2026-11-16T05:00:00Z"))).toBeNull();
  });
});
