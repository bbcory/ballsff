import { describe, expect, it } from "vitest";

import { statSheet, talkingPoints } from "@/components/creator/stat-sheet";
import { topicFrom } from "@/components/creator/post-request";
import type { LabPlayer } from "@/lib/lab";
import type { LabIntel, UsageWeek } from "@/lib/lab-boards";

const P = (id: string, pos: string, week: number): LabPlayer => ({
  id, name: id, pos, team: "LAR", headshot: null, injury: "", sleeperId: null, espnId: null, week, next: week, trend: 0, ppg: week, games: 8, floor: week * 0.6, ceiling: week * 1.5,
  boom: 0.2, perWeek: week, ros: week * 8, vor: 0, value: 60, opp: "SF", kickoff: null, matchup: null, playoff: [], playoffTotal: 0, schedule: 50,
} as LabPlayer);

const U = (w: number, tgtShare: number, tgt: number, ppr: number): UsageWeek => ({ w, tgt, tgtShare, air: 0.3, car: 0, carShare: null, ppr, recYd: tgt * 9 } as UsageWeek);

// Twelve receivers so rank lines have a fair sample; "puka" leads everything.
const wrs = Array.from({ length: 12 }, (_, i) => P(i === 0 ? "puka" : `wr${i}`, "WR", 20 - i));
const intel = {
  usage: Object.fromEntries(wrs.map((p, i) => [p.id, [1, 2, 3, 4, 5].map((w) => U(w, i === 0 ? (w >= 3 ? 0.34 : 0.24) : 0.2 - i * 0.01, i === 0 ? 10 : 7 - i * 0.3, i === 0 ? 20 : 12 - i * 0.5))])),
  extra: Object.fromEntries(wrs.map((p, i) => [p.id, {
    snap: { 1: 0.9, 2: 0.9, 3: 0.92, 4: 0.95, 5: 0.95 }, rz: { 1: 1, 2: 0, 3: 2, 4: 1, 5: 0 }, gl: {},
    adv: { pff_routes: { 1: 40, 2: 40, 3: 40, 4: 40, 5: 40 }, pff_yprr: { 1: i === 0 ? 3.1 : 1.5, 2: i === 0 ? 3.1 : 1.5, 3: i === 0 ? 3.1 : 1.5 } },
  }])),
} as unknown as LabIntel;

describe("stat sheet graphic", () => {
  const sheet = statSheet(wrs[0], intel);
  const facts = sheet.sections[0].kind === "facts" ? sheet.sections[0].facts : [];
  it("leads with recent target share and shows season → last 3", () => {
    expect(sheet.headline).toMatchObject({ value: "34%", unit: "Target share" });
    expect(facts.find((f) => f.label === "Target share")?.value).toBe("30% → 34% last 3");
    expect(facts.find((f) => f.label === "Snap share")).toBeTruthy();
    expect(facts.find((f) => f.label === "This week")?.value).toBe("20.0 projected vs SF");
  });
  it("never puts PFF numbers on the graphic", () => {
    const text = JSON.stringify(sheet).toLowerCase();
    expect(text).not.toContain("route");
    expect(text).not.toContain("pff");
  });
});

describe("talking points", () => {
  const tp = talkingPoints(wrs[0], intel, wrs);
  it("ranks free stats against his position", () => {
    expect(tp.free.join(" ")).toMatch(/1st among receivers/);
  });
  it("adds PFF lines, including PPR points per route run, kept separate", () => {
    expect(tp.hasPff).toBe(true);
    expect(tp.pff.some((t) => t.startsWith("3.10 yards per route run — 1st among receivers"))).toBe(true);
    // 5 weeks × 20 PPR over 5 weeks × 40 routes = 0.50
    expect(tp.pff.some((t) => t.startsWith("0.50 PPR points per route run — 1st among receivers"))).toBe(true);
    expect(tp.free.join(" ")).not.toMatch(/route/);
  });
  it("has no PFF section when there's no charting", () => {
    const bare = { ...intel, extra: {} } as unknown as LabIntel;
    expect(talkingPoints(wrs[0], bare, wrs)).toMatchObject({ pff: [], hasPff: false });
  });
});

describe("asking for it", () => {
  it("maps stat sheet requests to the stat sheet post", () => {
    expect(topicFrom("stat sheet Puka Nacua")).toBe("stat_sheet");
    expect(topicFrom("give me target share and routes for Puka")).toBe("stat_sheet");
  });
});
