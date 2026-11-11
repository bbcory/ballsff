import { describe, expect, it } from "vitest";

import { climbOf, designFits, designPlayer, formChange, isDesign, numOf, posterNumber, splitName, tapeRows, tierRows, type DesignPlayer } from "@/components/creator/graphic-design-model";
import type { CardContext } from "@/components/creator/graphic-model";
import type { LabPlayer } from "@/lib/lab";

const P = (id: string, name: string, o: Partial<LabPlayer> = {}): LabPlayer => ({ id, name, pos: "RB", team: "DEN", opp: "KC", injury: "", week: 13.9, ppg: 7.4, floor: 7.6, ceiling: 23.6, ...o } as LabPlayer);
const ctx = (o: Partial<CardContext> = {}): CardContext => ({ headline: { value: "31%", unit: "Rostered", sub: "On other platforms" }, sections: [], facts: {} as CardContext["facts"], ...o });
const opts = { call: "ADD", why: "", rank: 1, rating: "Top priority" };

describe("reading card values", () => {
  it("splits names and numbers the way the designs need them", () => {
    expect(splitName("Marvin Harrison Jr.")).toEqual({ first: "Marvin", last: "Harrison" });
    expect(splitName("Ja'Marr Chase")).toEqual({ first: "Ja'Marr", last: "Chase" });
    expect([numOf("17.3"), numOf("28%"), numOf("3.8 → 19.0"), numOf("WR4"), numOf("—")]).toEqual([17.3, 28, 19, null, null]);
    expect(isDesign("receipt")).toBe(true);
    expect(isDesign("editorial")).toBe(false);
  });
});

describe("designPlayer", () => {
  it("keeps the card's own facts, turns jumps into from/to, and drops repeats", () => {
    const d = designPlayer(P("e", "Audric Estime"), ctx({ sections: [{ kind: "facts", title: "Role", facts: [{ label: "Touches/g · season", value: "7.5 → 22.0" }, { label: "Proj", value: "13.9" }, { label: "PPG", value: "7.4" }, { label: "Snaps", value: "—" }] }] }), opts);
    expect(d.stats.map((s) => [s.label, s.value, s.from ?? null])).toEqual([["Touches/g", "22.0", "7.5"], ["Proj", "13.9", null], ["PPG", "7.4", null]]);
    expect(d).toMatchObject({ first: "Audric", last: "Estime", mood: "good", latest: null, series: null });
  });
  it("uses the recorded game for recaps and leaves this week's projection out", () => {
    const d = designPlayer(P("p", "Puka Nacua", { pos: "WR" }), ctx({ headline: { value: "+15.6", unit: "vs projection", sub: "" } }), { ...opts, call: "BOOM", recap: true, lastGame: { w: 10, line: "10/14 rec · 172 yd · 2 TD", ppr: 33.4, proj: 17.8 } });
    expect(d.latest).toEqual({ w: 10, line: "10/14 rec · 172 yd · 2 TD", ppr: 33.4, proj: 17.8 });
    expect(d.stats.some((s) => s.label === "Projection")).toBe(false);
  });
  it("draws the weekly line from usage first, then recorded points", () => {
    const usage = designPlayer(P("k", "Corey Kiner"), ctx({ sections: [{ kind: "usage", title: "", points: [{ w: 8, touches: 2, snap: null }, { w: 9, touches: 13, snap: null }, { w: 10, touches: 19, snap: null }] }] }), opts);
    expect(usage.series?.label).toBe("Touches");
    const pts = designPlayer(P("k", "Corey Kiner"), ctx(), { ...opts, seasonPoints: [{ x: "W8", v: 1, proj: null }, { x: "W9", v: 13, proj: null }, { x: "W10", v: 22, proj: null }] });
    expect(pts.series?.label).toBe("Fantasy points");
    expect(designPlayer(P("k", "Corey Kiner"), ctx(), opts).series).toBeNull();
  });
});

const D = (o: Partial<DesignPlayer>): DesignPlayer => ({ id: "x", name: "A B", first: "A", last: "B", pos: "WR", team: "MIN", opp: "", injury: "", rank: 1, call: "START", mood: "good", hero: { value: "18.0", unit: "PPG", sub: "" }, stats: [], latest: null, series: null, schedule: [], why: "", rating: "", proj: 0, avg: 0, floor: 0, ceiling: 0, ...o });

describe("design helpers", () => {
  it("tale of the tape compares only numbers both players have", () => {
    const a = D({ proj: 19.2, avg: 18, ceiling: 32.6, floor: 10.6, stats: [{ label: "WR pts allowed", value: "24.0", num: 24 }, { label: "League rank", value: "9th", num: null }] });
    const b = D({ proj: 18.4, avg: 17.1, ceiling: 31.3, floor: 10.1, stats: [{ label: "WR pts allowed", value: "21.0", num: 21 }] });
    const rows = tapeRows(a, b);
    expect(rows.map((r) => r.label)).toEqual(["Projection", "WR pts allowed", "Season avg", "Ceiling", "Floor"]);
    expect(rows[0]).toMatchObject({ a: "19.2", b: "18.4", win: "a" });
  });
  it("tiers follow the creator's groups, then ratings", () => {
    const ps = [D({ id: "1", rating: "Top priority" }), D({ id: "2", rating: "Top priority" }), D({ id: "3", rating: "Stash" })];
    expect(tierRows(ps, []).map((t) => [t.label, t.players.length])).toEqual([["Top priority", 2], ["Stash", 1]]);
    expect(tierRows(ps, [{ label: "Must add", ids: ["3"] }]).map((t) => t.label)).toEqual(["Must add", "Also"]);
  });
  it("climb and form changes read the real line", () => {
    const pts = [2, 3, 2, 6, 13, 19].map((v, i) => ({ x: `W${5 + i}`, v, proj: null }));
    expect(climbOf(pts)).toMatchObject({ change: 17, peak: { x: "W10" } });
    expect(climbOf(pts)?.recent).toBeCloseTo(12.67, 1);
    expect(formChange(D({ stats: [{ label: "Last 3 PPG", value: "12.9", num: 12.9 }, { label: "Season PPG", value: "6.1", num: 6.1 }] }))).toBeCloseTo(111.5, 0);
    expect(formChange(D({}))).toBeNull();
  });
  it("the poster shows the jump when the headline is a rank", () => {
    expect(posterNumber(D({ hero: { value: "RB19", unit: "Rank this week", sub: "" }, stats: [{ label: "Touches/g", value: "22.0", from: "7.5", num: 22 }] }))).toEqual({ value: "22.0", unit: "Touches/g", sub: "Up from 7.5" });
    expect(posterNumber(D({}))).toMatchObject({ value: "18.0" });
  });
  it("only offers designs the post can fill", () => {
    const one = [D({})], two = [D({}), D({ id: "y" })];
    expect([designFits("tape", one), designFits("tape", two), designFits("final", two), designFits("tiers", two), designFits("receipt", two)]).toEqual([false, true, false, false, true]);
  });
});
