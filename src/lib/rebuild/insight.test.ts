import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { agePhase, draftBrief, keepBrief, leagueRooms, replacementFor, ROOM_POS, schemeFit, slotOn, teamNeeds, teamStrengths, tradeImpact, trendOf } from "./insight";
import { capOutlook, capSheetNow } from "./office";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { STARTERS } from "./positions";
import { makePick, simToUser, userOnClock } from "./draft";
import { simOffseason } from "./offseason";
import { initFranchise, newSave, rosterOf, simWeek } from "./season";
import { executeTrade, hardBlock, needAt, type Offer } from "./trade";
import type { Player } from "./types";

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;
const fresh = () => {
  const s = newSave(pack, 6, 0, 31);
  if (!s.staff?.length) initFranchise(s, pack);
  return s;
};

describe("Rebuild insight: what a GM sees before a move", () => {
  it("ranks every position room 1–32 and agrees with the engine's own needs", () => {
    const save = fresh();
    const rooms = leagueRooms(save);
    expect(rooms).toHaveLength(32);
    for (const pos of ROOM_POS) {
      const ranks = rooms.map((r) => r[pos].rank);
      expect(Math.min(...ranks)).toBe(1);
      expect(Math.max(...ranks)).toBeLessThanOrEqual(32);
      const best = rooms.reduce((a, b) => (b[pos].avg > a[pos].avg ? b : a));
      expect(best[pos].rank).toBe(1);
      for (let t = 0; t < 32; t++) {
        const r = rooms[t]![pos];
        expect(r.weight).toBe(needAt(save, t, pos));
        expect(r.starters.length).toBeLessThanOrEqual(STARTERS[pos]);
        expect(r.starters.every((p) => p.t === t && p.p === pos && p.st !== "ps")).toBe(true);
        // Starters are the best in the room.
        for (const b of r.bench) expect(b.ovr).toBeLessThanOrEqual(Math.min(...r.starters.map((p) => p.ovr)));
      }
    }
    for (let t = 0; t < 32; t++) {
      const needs = teamNeeds(rooms[t]!, 3);
      for (let i = 1; i < needs.length; i++) expect(needs[i - 1]!.weight).toBeGreaterThanOrEqual(needs[i]!.weight);
      for (const s of teamStrengths(rooms[t]!)) expect(s.rank).toBeLessThanOrEqual(8);
      // Nothing is both a need and a strength.
      const strong = new Set(teamStrengths(rooms[t]!).map((r) => r.pos));
      for (const n of needs) expect(strong.has(n.pos)).toBe(false);
    }
  });

  it("places a player on a depth chart and names who's behind him", () => {
    const save = fresh();
    const me = save.team;
    const wrs = rosterOf(save, me).filter((p) => p.p === "WR" && p.st === "act").sort((a, b) => b.ovr - a.ovr);
    const top = wrs[0] as Player;
    const slot = slotOn(save, me, top);
    expect(slot.spot).toBe(1);
    expect(slot.starter).toBe(true);
    expect(slot.label).toBe("Starts at WR1");
    // If the WR1 leaves, the next man is the best of the rest.
    expect(replacementFor(save, top)?.id).toBe(wrs[1]?.id);
    // A depth player gets a depth label.
    const last = wrs[wrs.length - 1] as Player;
    if (wrs.length > 4) expect(slotOn(save, me, last).label).toMatch(/^Depth at WR \(\d+(st|nd|rd|th)\)$|^Top backup at WR$/);
    // A star from another team would start here and bump the current last starter.
    const star = save.players.filter((p) => p.p === "WR" && p.t !== me && p.t >= 0).sort((a, b) => b.ovr - a.ovr)[0] as Player;
    const s2 = slotOn(save, me, star);
    if (star.ovr > (wrs[2]?.ovr ?? 0)) {
      expect(s2.starter).toBe(true);
      expect(s2.bumps?.id).toBe(wrs[2]?.id);
    }
    const fit = schemeFit(save, me, top);
    expect(fit).not.toBeNull();
    expect(["Great fit", "Good fit", "Neutral", "Poor fit"]).toContain(fit?.label);
    expect(schemeFit(save, me, { ...top, p: "K" } as Player)).toBeNull();
  });

  it("reads a rating trend from the offseason history", () => {
    const p = { ovr: 88, rh: [[2025, 82], [2026, 85], [2027, 88]] } as unknown as Player;
    expect(trendOf(p)).toEqual({ points: [82, 85, 88], last: 3, text: "Up 3 last offseason" });
    expect(trendOf({ ovr: 80, rh: [[2026, 84], [2027, 80]] } as unknown as Player).text).toBe("Down 4 last offseason");
    expect(trendOf({ ovr: 80 } as Player)).toEqual({ points: [80], last: 0, text: "" });
    expect(agePhase({ p: "RB", age: 23 } as Player)).toBe("rising");
    expect(agePhase({ p: "RB", age: 25 } as Player)).toBe("prime");
    expect(agePhase({ p: "RB", age: 27 } as Player)).toBe("late");
    expect(agePhase({ p: "RB", age: 29 } as Player)).toBe("past");
    expect(agePhase({ p: "QB", age: 31 } as Player)).toBe("prime");
  });

  it("predicts a trade's cap and depth-chart effect, matching what the trade then does", () => {
    const save = fresh();
    const me = save.team;
    const other = (me + 3) % 32;
    const mine = rosterOf(save, me).filter((p) => p.st === "act");
    const theirs = rosterOf(save, other).filter((p) => p.st === "act");
    const give = mine.filter((p) => p.p === "WR").sort((a, b) => b.ovr - a.ovr)[0] as Player;
    const get = theirs.filter((p) => p.p === "CB").sort((a, b) => b.ovr - a.ovr)[0] as Player;
    const offer: Offer = { from: me, to: other, give: [{ kind: "player", id: give.id }], get: [{ kind: "player", id: get.id }] };
    const before = capSheetNow(save, me);
    const impact = tradeImpact(save, offer);

    expect(impact.cap[0]?.year).toBe(before.year);
    expect(impact.cap[0]?.before).toBe(before.space);
    expect(impact.cap[1]?.year).toBe(before.year + 1);
    expect(impact.rosterAfter).toBe(before.active);

    const wr = impact.rooms.find((r) => r.pos === "WR");
    const cb = impact.rooms.find((r) => r.pos === "CB");
    expect(wr && wr.after < wr.before).toBe(true);
    expect(wr?.text).toContain(give.n);
    expect(wr?.text).toMatch(/steps in|leaves the lineup/);
    expect(cb && cb.after >= cb.before).toBe(true);
    for (const r of impact.rooms) expect(r.text).not.toMatch(/undefined|NaN/);
    expect(impact.theirNeeds.length).toBeLessThanOrEqual(3);
    for (const n of impact.theirNeeds) if (n.filledBy) expect(n.filledBy.id).toBe(give.id);

    // Do the trade: the rooms now are what the impact said they would be.
    const outlookBefore = impact.cap[1];
    expect(hardBlock(save, offer)).toBeUndefined();
    if (executeTrade(save, offer)) {
      // The cap after the trade is the cap the preview promised, this year and next.
      expect(capSheetNow(save, me).space).toBe(impact.cap[0]?.after);
      expect(capOutlook(save, me)[1]?.space).toBe(outlookBefore?.after);
      const after = leagueRooms(save)[me]!;
      expect(after.WR.avg).toBe(wr?.after);
      expect(after.CB.avg).toBe(cb?.after);
    }
  });

  it("briefs a re-sign decision from real roster facts", () => {
    const save = fresh();
    for (let i = 0; i < 2; i++) simWeek(save);
    const me = save.team;
    const qb = rosterOf(save, me).filter((p) => p.p === "QB" && p.st === "act").sort((a, b) => b.ovr - a.ovr)[0] as Player;
    const b = keepBrief(save, qb, 40_000);
    expect(b.slot.starter).toBe(true);
    expect(b.dropOff).toBe(b.replacement ? Math.max(0, qb.ovr - b.replacement.ovr) : qb.ovr - 55);
    const sheet = capSheetNow(save, me);
    expect(b.capNow).toBe(sheet.space);
    expect(b.read).not.toMatch(/undefined|NaN/);
    expect(b.read.length).toBeGreaterThan(20);
    // A deep backup reads as depth.
    const deep = rosterOf(save, me).filter((p) => p.p === "WR" && p.st === "act").sort((a, b) => a.ovr - b.ovr)[0] as Player;
    const d = keepBrief(save, deep, 3_000);
    if (!d.slot.starter) expect(d.read).toContain("depth for you");
  });

  it("briefs the draft room: who's next, how long until you pick again, and who won't last", () => {
    const save = fresh();
    expect(draftBrief(save)).toBeNull();
    let guard = 0;
    while (save.week < 23 && guard++ < 40) simWeek(save);
    simOffseason(save, { auto: true, stopAt: "draft" });
    expect(save.off?.stage).toBe("draft");
    const d = save.draft!;
    let seen = 0;
    for (let i = 0; i < 4 && d.on < d.slots.length; i++) {
      simToUser(save);
      if (!userOnClock(save)) break;
      const b = draftBrief(save)!;
      const slot = d.slots[d.on]!;
      expect(b.mine).toBe(true);
      expect(b.n).toBe(slot.n);
      expect(b.pickValue).toBeGreaterThan(0);
      // The gap is exactly the other teams' picks before my next one.
      const later = d.slots.slice(d.on + 1);
      const nextIdx = later.findIndex((s) => s.own === save.team && !s.id);
      if (nextIdx >= 0) {
        expect(b.next?.n).toBe(later[nextIdx]!.n);
        expect(b.gap).toBe(later.slice(0, nextIdx).filter((s) => s.own !== save.team).length);
      } else expect(b.next).toBeNull();
      // "Won't last" are the best available by board rank, as many as the gap.
      expect(b.gone.size).toBe(Math.min(b.gap, save.prospects.length));
      const ranks = save.prospects.map((p) => p.pr?.rk ?? 999).sort((x, y) => x - y);
      const cut = ranks[b.gap - 1] ?? -1;
      for (const id of b.gone) expect(save.prospects.find((p) => p.id === id)!.pr!.rk).toBeLessThanOrEqual(cut);
      // Best at a need is still on the board and plays a position I need.
      for (const p of b.atNeed) {
        expect(save.prospects.some((x) => x.id === p.id)).toBe(true);
        expect(b.needs.map((r) => r.pos)).toContain(p.p);
      }
      const pick = b.atNeed[0] ?? save.prospects[0]!;
      expect(makePick(save, pick.id).ok).toBe(true);
      seen++;
    }
    expect(seen).toBeGreaterThan(0);
    // Off the clock: the brief names the team picking and its needs.
    if (d.on < d.slots.length && !userOnClock(save)) {
      const b = draftBrief(save)!;
      expect(b.mine).toBe(false);
      expect(b.theirNeeds.length).toBeLessThanOrEqual(3);
    }
  }, 120_000);
});
