import { describe, expect, it } from "vitest";

import { appBoard, cardFacts, cardTrend, talkPages, tradeBoard, type TalkRow } from "@/components/creator/talk-board-model";

describe("cardFacts", () => {
  it("flattens a card's sections into facts, stated facts first, no repeats or blanks", () => {
    const facts = cardFacts([
      { kind: "bullets", title: "Why", items: ["Lead back is out"] },
      { kind: "usage", title: "Usage", points: [{ w: 7, touches: 6, snap: 22 }, { w: 8, touches: 9.5, snap: null }, { w: 9, touches: 17, snap: 61 }] },
      { kind: "compare", title: "x", rows: [{ label: "Season avg", value: 6.2 }, { label: "Last 3", value: 12 }] },
      { kind: "facts", title: "Role", facts: [{ label: "Rostered", value: "14%" }, { label: "rostered", value: "dup" }, { label: "Snaps", value: "—" }] },
      { kind: "games", title: "g", games: [{ w: 9, line: "17 car, 84 yds, 1 TD", ppr: 16.4 }] },
      { kind: "schedule", title: "s", games: [{ w: 11, opp: "LV", grade: "Easy" }] },
    ]);
    expect(facts).toEqual([
      { label: "Rostered", value: "14%" },
      { label: "Season avg", value: "6.2" },
      { label: "Last 3", value: "12" },
      { label: "Week 9", value: "17 car, 84 yds, 1 TD · 16.4 pts" },
      { label: "Touches, weeks 7–9", value: "6 · 9.5 · 17" },
      { label: "Snap share", value: "22% · 61%" },
      { label: "Week 11 · LV", value: "Easy" },
      { label: "", value: "Lead back is out" },
    ]);
    expect(cardFacts([{ kind: "facts", title: "", facts: Array.from({ length: 12 }, (_, i) => ({ label: `L${i}`, value: "v" })) }])).toHaveLength(8);
  });
});

describe("cardTrend", () => {
  const usage = { kind: "usage" as const, title: "u", points: [{ w: 7, touches: 6, snap: 22 }, { w: 8, touches: 9, snap: 31 }, { w: 9, touches: 17, snap: 61 }] };
  it("draws workload when the card tracks it, else points, and needs three weeks", () => {
    expect(cardTrend([usage])).toEqual({ label: "Touches by week", points: [{ x: "W7", v: 6 }, { x: "W8", v: 9 }, { x: "W9", v: 17 }] });
    expect(cardTrend([{ kind: "chart", title: "c", points: [{ w: 1, actual: 10, proj: 9 }, { w: 2, actual: 12, proj: null }, { w: 3, actual: 8, proj: 9 }] }])?.label).toBe("Points by week");
    expect(cardTrend([{ kind: "usage", title: "u", points: usage.points.slice(0, 2) }])).toBeNull();
  });
  it("leaves the series out of the facts when the chart shows them", () => {
    expect(cardFacts([usage, { kind: "facts", title: "f", facts: [{ label: "Rostered", value: "14%" }] }], 8, { series: false })).toEqual([{ label: "Rostered", value: "14%" }]);
  });
});

describe("talkPages", () => {
  const row = (name: string, facts = 3): TalkRow => ({ name, meta: "RB · DEN", facts: Array.from({ length: facts }, (_, i) => ({ label: `L${i}`, value: "v" })) });
  it("makes an overview plus a page per player with enough to talk about", () => {
    const pages = talkPages({ kicker: "Roster moves · Week 11", title: "Waiver wire priorities", rows: [row("Audric Estime"), row("Kaleb Johnson"), row("Thin Guy", 0)] });
    expect(pages.map((p) => p.label)).toEqual(["Everyone", "Estime", "Johnson"]);
    expect(pages[0]).toMatchObject({ solo: false, title: "Waiver wire priorities" });
    expect(pages[1]).toMatchObject({ solo: true, title: "Audric Estime", kicker: "Waiver wire priorities" });
  });
  it("uses just the fact sheet for a one-player post, and nothing for an empty one", () => {
    expect(talkPages({ kicker: "k", title: "Deep dive", rows: [row("Solo Player")] }).map((p) => p.solo)).toEqual([true]);
    expect(talkPages({ kicker: "k", title: "t", rows: [] })).toEqual([]);
  });
});

describe("boards for trades and app posts", () => {
  it("puts the calculator's verdict and each side on a trade board", () => {
    const b = tradeBoard({ headline: "Fair or fleece?", kicker: "Trade grade", verdict: "Fair", shareA: 52, a: [{ name: "A One", pos: "WR", team: "CIN", week: 19.2, perWeek: 18.4, ppg: 17.9 }], b: [{ name: "B One", pos: "RB", team: "MIA", week: 16, perWeek: 15.2, ppg: 16.6 }] });
    expect(b.verdict).toBe("Fair · Team A gets 52% of the value, Team B 48%");
    expect(b.rows.map((r) => r.call)).toEqual(["TEAM A SENDS", "TEAM B SENDS"]);
    expect(b.rows[0]).toMatchObject({ value: "18.4", unit: "PTS / WEEK" });
  });
  it("covers lists, scoreboards, moments and feature posts", () => {
    const base = { headline: "H", kicker: "K", caption: "", rows: [], games: [], bullets: [], hero: null };
    expect(appBoard({ ...base, type: "list", rows: [{ title: "P", sub: "DAL · PG", value: "31.4", unit: "LAST 5", tag: "ADD" }] }).rows[0]).toMatchObject({ name: "P", call: "ADD", value: "31.4" });
    expect(appBoard({ ...base, type: "scores", games: [{ sport: "nba", away: "BOS", home: "LAL", as: 101, hs: 99, status: "Final", note: "Tatum 40 pts" }] }).rows[0]).toMatchObject({ name: "BOS 101 · LAL 99", call: "Final", meta: "NBA · Tatum 40 pts" });
    expect(appBoard({ ...base, type: "moment", hero: { name: "N", team: "BOS", heat: "Historic", stat: "50", unit: "POINTS", chips: ["9 reb"], score: 95, result: "W 120-110" } }).rows[0]!.facts).toEqual([{ label: "", value: "9 reb" }, { label: "BB Score", value: "95" }]);
    expect(appBoard({ ...base, type: "feature", bullets: ["One", "", "Two"] }).rows.map((r) => r.call)).toEqual(["01", "02"]);
  });
});
