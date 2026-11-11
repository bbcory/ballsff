import { describe, expect, it } from "vitest";

import { buildSlate, capSlate, isBorderline, isLock, lensFor, maxPlayersFor, slateProblems } from "@/components/creator/post-brief";
import type { LabPlayer } from "@/lib/lab";
import type { LabIntel } from "@/lib/lab-boards";

const P = (id: string, pos: string, week: number, over: Partial<LabPlayer> = {}): LabPlayer => ({
  id, name: id, pos, team: over.team ?? id.toUpperCase().slice(0, 3), headshot: null, injury: "", sleeperId: null, espnId: null, week, next: week, trend: 0, ppg: week,
  games: 8, floor: week * 0.6, ceiling: week * 1.5, boom: 0.2, perWeek: week, ros: week * 8, vor: Math.max(0, week - 8), value: 60, opp: over.opp ?? "OPP", kickoff: null, matchup: null, playoff: [], playoffTotal: 0, schedule: 50, ...over,
} as LabPlayer);

/** A pool: 20 RBs and 30 WRs with falling projections, so ranks are known. */
function pool() {
  const list: LabPlayer[] = [];
  for (let i = 1; i <= 20; i++) list.push(P(`rb${i}`, "RB", 22 - i * 0.7, { team: `R${i}` }));
  for (let i = 1; i <= 30; i++) list.push(P(`wr${i}`, "WR", 20 - i * 0.45, { team: `W${i}` }));
  for (let i = 1; i <= 12; i++) list.push(P(`qb${i}`, "QB", 24 - i, { team: `Q${i}` }));
  return list;
}

/** Defenses: SOFT gives up the most to RBs and WRs; HARD the least. */
function intel(usage: LabIntel["usage"] = {}, started: Record<string, number> = {}): LabIntel {
  const allowed: LabIntel["allowed"] = [];
  for (const pos of ["RB", "WR", "QB"]) { allowed.push({ team: "SOFT", pos, season: 30, last3: 30, games: 8 }); for (let i = 0; i < 14; i++) allowed.push({ team: `D${i}`, pos, season: 20 - i * 0.5, last3: 20, games: 8 }); allowed.push({ team: "HARD", pos, season: 8, last3: 8, games: 8 }); }
  return { season: 2026, week: 10, lastWeek: 9, usage, allowed, games: [], odds: [], weather: [], rostered: {}, started, rosPrev: {} } as unknown as LabIntel;
}
const ctx = { now: Date.parse("2026-11-12T18:00:00Z"), week: 9 };

describe("who counts as obvious", () => {
  it("treats a top-12 RB as a lock and a flex-range RB as borderline", () => {
    const players = pool(), L = lensFor(players, intel());
    expect(isLock(players.find((p) => p.id === "rb3")!, L)).toBe(true);
    expect(isBorderline(players.find((p) => p.id === "rb3")!, L)).toBe(false);
    expect(isBorderline(players.find((p) => p.id === "rb18")!, L)).toBe(true);
    // Start% beats rank when the feed has it.
    const L2 = lensFor(players, intel({}, { rb18: 90, rb3: 40 }));
    expect(isLock(players.find((p) => p.id === "rb18")!, L2)).toBe(true);
    expect(isBorderline(players.find((p) => p.id === "rb3")!, L2)).toBe(true);
  });
});

describe("start/sit tiers", () => {
  it("never puts obvious starters on the post, splits starts from sits, and explains each", () => {
    const players = pool();
    const soft = ["rb15", "wr26", "rb17"], hard = ["wr20", "rb14"];
    for (const p of players) { if (soft.includes(p.id)) p.opp = "SOFT"; if (hard.includes(p.id)) p.opp = "HARD"; }
    const s = buildSlate("matchup_tiers", players, intel({}, { wr20: 55, rb14: 60 }), ctx);
    expect(s.issues).toEqual([]);
    expect(s.ids.some((id) => ["rb1", "rb2", "rb3", "wr1", "wr2"].includes(id))).toBe(false);
    expect(s.groups.map((g) => g.label)).toEqual(["Start them", "Sit them"]);
    expect(s.groups[0]!.ids).toHaveLength(2);
    expect(s.groups[0]!.ids).toContain("rb15");
    expect(s.groups[1]!.ids).toEqual(expect.arrayContaining(["wr20", "rb14"]));
    expect(s.calls["rb15"]).toBe("START");
    expect(s.calls["wr20"]).toBe("SIT");
    expect(s.whys["rb15"]).toMatch(/SOFT gives up the 1st-most points to backs/);
    expect(s.whys["wr20"]).toMatch(/HARD allows the 1st-fewest points to receivers/);
  });

  it("flags a post that doesn't clear the bar instead of filling it with names", () => {
    const s = buildSlate("matchup_tiers", pool(), intel(), ctx);
    expect(s.ids.length).toBeLessThan(3);
    expect(s.issues[0]).toMatch(/clears? the bar/);
    expect(slateProblems(["rb1", "rb2", "wr1"], pool(), intel(), "matchup_tiers")[0]).toMatch(/obvious start/);
  });
});

describe("other topics", () => {
  it("waivers need availability and skip fill-ins; panic needs a usual starter who went cold", () => {
    const players = pool();
    // The waiver model needs a real job (waiver-picks.ts): backs with 10+ touches, receivers with 5.5+ targets.
    const job = (car: number, tgt: number) => [7, 8, 9].map((w) => ({ w, tgt, tgtShare: null, air: null, car, carShare: null, ppr: 10 }));
    const i = intel({ rb16: job(13, 2), rb17: job(12, 2), wr24: job(0, 7), wr25: job(0, 8) }, {});
    i.rostered = { rb16: 30, rb17: 40, wr24: 20, wr25: 80, rb18: 10 };
    const w = buildSlate("waiver", players, i, ctx);
    expect(w.ids).toEqual(expect.arrayContaining(["rb16", "rb17", "wr24"]));
    expect(w.ids).not.toContain("wr25");
    expect(w.calls["rb16"]).toBe("ADD");
    expect(w.whys["rb16"]).toMatch(/30% rostered/);

    const usage: LabIntel["usage"] = { rb5: [7, 8, 9].map((w) => ({ w, tgt: 1, tgtShare: null, air: null, car: 14, carShare: null, ppr: 7 })), rb6: [7, 8, 9].map((w) => ({ w, tgt: 0, tgtShare: null, air: null, car: 6, carShare: null, ppr: 6 })) };
    const pnc = buildSlate("panic", players, intel(usage, { rb5: 85, rb6: 70 }), ctx);
    expect(pnc.ids).toEqual(expect.arrayContaining(["rb5", "rb6"]));
    expect(pnc.calls["rb5"]).toBe("HOLD");
    expect(pnc.calls["rb6"]).toBe("MOVE ON");
  });

  it("recaps rank the surprise, not the name", () => {
    const players = pool();
    const usage: LabIntel["usage"] = { rb1: [{ w: 9, tgt: 2, tgtShare: null, air: null, car: 20, carShare: null, ppr: 24 }], wr28: [{ w: 9, tgt: 9, tgtShare: null, air: null, car: 0, carShare: null, ppr: 26 }], rb12: [{ w: 9, tgt: 1, tgtShare: null, air: null, car: 12, carShare: null, ppr: 22 }], wr15: [{ w: 9, tgt: 5, tgtShare: null, air: null, car: 0, carShape: null, ppr: 21 } as never] };
    const i = intel(usage);
    (i as unknown as { projByWeek: Record<string, Record<string, number>> }).projByWeek = { rb1: { "9": 21 }, wr28: { "9": 6 }, rb12: { "9": 11 }, wr15: { "9": 12 } };
    const b = buildSlate("booms", players, i, ctx);
    expect(b.ids[0]).toBe("wr28");
    expect(b.ids).not.toContain("rb1");
    expect(b.whys["wr28"]).toBe("26 points; projected 6.");
  });
});

describe("fitting a phone", () => {
  it("caps posts at 4 on a story and 3 on a feed post, keeping both bands", () => {
    const slate = { ids: ["a", "b", "c", "d", "e"], calls: { a: "START", b: "START", c: "START", d: "SIT", e: "SIT" } as never, whys: {}, groups: [{ label: "Start them", ids: ["a", "b", "c"] }, { label: "Sit them", ids: ["d", "e"] }], issues: [] };
    expect(capSlate(slate, maxPlayersFor("story")).ids).toEqual(["a", "b", "d", "e"]);
    const feed = capSlate(slate, maxPlayersFor("portrait"));
    expect(feed.ids).toEqual(["a", "b", "d"]);
    expect(feed.groups.map((g) => g.ids)).toEqual([["a", "b"], ["d"]]);
  });
});
