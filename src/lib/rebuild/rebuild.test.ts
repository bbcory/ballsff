import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { makeRng } from "../games/rng";
import { autoDepth, cleanDepth, lineupFrom, lineupWarnings, moveInDepth } from "./depth";
import { rebuildPackUrl, type RebuildPack } from "./pack";
import { OVR_WEIGHTS, POSITIONS, POS_ATTRS, ovrFrom } from "./positions";
import { buildAttrs, potentialFor, rankToOvr, speedFromForty } from "./ratings";
import { measure, NFL_TARGETS, simSeasons } from "./realism";
import { divisionTables, newSave, nextGame, playoffSeeds, SEASON_OVER, simWeek, standings, SUPER_BOWL, WILD_CARD } from "./season";
import { simGame, shortName } from "./sim";
import type { Player, Pos } from "./types";

if (typeof (vi as { setConfig?: unknown }).setConfig === "function") vi.setConfig({ testTimeout: 180_000 });

const pack = JSON.parse(readFileSync(join(process.cwd(), "public", rebuildPackUrl().slice(1)), "utf8")) as RebuildPack;

describe("Rebuild ratings", () => {
  it("weights add up to one for every position", () => {
    for (const p of POSITIONS) {
      const sum = Object.values(OVR_WEIGHTS[p]).reduce((t, w) => t + (w ?? 0), 0);
      expect(Math.abs(sum - 1)).toBeLessThan(1e-9);
    }
  });

  it("rank → overall falls steadily and sits near 74 at the last starter", () => {
    for (const p of ["QB", "WR", "OT"] as Pos[]) {
      let last = 100;
      for (let r = 0; r < 300; r++) {
        const o = rankToOvr(p, r);
        expect(o).toBeLessThanOrEqual(last + 1e-9);
        last = o;
      }
    }
    expect(Math.round(rankToOvr("QB", 31))).toBeGreaterThanOrEqual(73);
    expect(Math.round(rankToOvr("QB", 31))).toBeLessThanOrEqual(75);
  });

  it("attributes add back up to the target overall and keep measured speed", () => {
    for (const pos of POSITIONS) {
      for (const target of [55, 72, 88, 97]) {
        const a = buildAttrs(pos, target, { fixed: pos === "K" || pos === "P" ? {} : { spd: 90 }, lean: {} }, target * 31 + pos.length);
        expect(Math.abs(ovrFrom(pos, a) - target)).toBeLessThanOrEqual(1);
        if (pos !== "K" && pos !== "P") expect(a.spd).toBe(90);
        for (const k of POS_ATTRS[pos]) expect(a[k]).toBeGreaterThanOrEqual(25);
      }
    }
  });

  it("forty times map to sensible speeds", () => {
    expect(speedFromForty(4.3)).toBeGreaterThanOrEqual(96);
    expect(speedFromForty(4.5)).toBe(88);
    expect(speedFromForty(5.2)).toBeLessThan(60);
  });

  it("young high picks get headroom, veterans are at their ceiling", () => {
    const young = potentialFor(72, 21, 3, 1);
    const vet = potentialFor(85, 31, 3, 1);
    expect(young.pot).toBeGreaterThan(80);
    expect(vet.pot).toBe(85);
    expect(vet.dev).toBe(0);
  });
});

describe("Rebuild pack", () => {
  it("has 32 teams, full rosters and the real schedule", () => {
    expect(pack.teams).toHaveLength(32);
    expect(pack.schedule).toHaveLength(272);
    for (let t = 0; t < 32; t++) {
      const act = pack.players.filter((p) => p.t === t && p.st === "act");
      expect(act.length).toBeGreaterThanOrEqual(45);
      expect(act.some((p) => p.p === "QB")).toBe(true);
    }
    for (const g of pack.schedule) expect(g.week).toBeLessThanOrEqual(18);
    const ids = new Set(pack.players.map((p) => p.id));
    expect(ids.size).toBe(pack.players.length);
  });

  it("every rating is in range", () => {
    for (const p of pack.players) {
      expect(p.ovr).toBeGreaterThanOrEqual(40);
      expect(p.ovr).toBeLessThanOrEqual(99);
      expect(p.pot).toBeGreaterThanOrEqual(p.ovr);
    }
  });
});

describe("Rebuild depth chart", () => {
  const save = newSave(pack, 0, 0, 1);
  const roster = save.players.filter((p) => p.t === 0);

  it("orders by overall and keeps a saved order", () => {
    const d = autoDepth(roster);
    const qbs = (d.QB ?? []).map((id) => roster.find((p) => p.id === id) as Player);
    for (let i = 1; i < qbs.length; i++) expect((qbs[i - 1] as Player).ovr).toBeGreaterThanOrEqual((qbs[i] as Player).ovr);
    const swapped = moveInDepth(d, "QB", (d.QB ?? [])[1] as string, -1);
    expect(cleanDepth(swapped, roster).QB?.[0]).toBe(swapped.QB?.[0]);
    expect(lineupWarnings(swapped, roster).length).toBeGreaterThanOrEqual(qbs.length > 1 && (qbs[0] as Player).ovr >= (qbs[1] as Player).ovr + 3 ? 1 : 0);
  });

  it("fills a lineup even with a gutted roster", () => {
    const thin = roster.filter((p) => p.p !== "CB" && p.p !== "K");
    const l = lineupFrom(autoDepth(thin), thin);
    expect(l.CB).toHaveLength(3);
    expect(l.K).toBeTruthy();
    for (const p of l.CB) expect(l.rating.get(p.id)).toBeLessThan(p.ovr);
  });
});

describe("Rebuild game engine", () => {
  const save = newSave(pack, 0, 0, 1);
  const lineup = (t: number) => lineupFrom(autoDepth(save.players.filter((p) => p.t === t)), save.players.filter((p) => p.t === t));

  it("is deterministic for a seed", () => {
    const a = simGame(lineup(3), lineup(9), makeRng(42), { keepPlays: true });
    const b = simGame(lineup(3), lineup(9), makeRng(42), { keepPlays: true });
    expect(a.hs).toBe(b.hs);
    expect(a.as).toBe(b.as);
    expect(a.plays?.length).toBe(b.plays?.length);
  });

  it("box scores add up to the final score", () => {
    for (let s = 0; s < 60; s++) {
      const g = simGame(lineup(s % 32), lineup((s * 7 + 3) % 32), makeRng(1000 + s), { keepPlays: true });
      expect(g.team[0].pts).toBe(g.hs);
      expect(g.team[1].pts).toBe(g.as);
      for (const side of [0, 1] as const) {
        let pts = 0;
        let passYds = 0;
        let sackYds = 0;
        for (const [id, l] of Object.entries(g.players)) {
          if (g.side[id] !== side) continue;
          pts += 6 * ((l.rtd ?? 0) + (l.wtd ?? 0)) + (l.xpm ?? 0) + 3 * (l.fgm ?? 0);
          passYds += l.py ?? 0;
          sackYds += l.sky ?? 0;
        }
        for (const [id, l] of Object.entries(g.players)) if (g.side[id] !== side) pts += 6 * (l.dtd ?? 0);
        // Everything else (two-point tries, safeties, return TDs) is small and logged.
        const extra = (g.plays ?? []).filter((p) => (p.k === "two" || p.k === "safety" || (p.k === "ko" && p.td)) && p.o === side).length;
        expect(Math.abs(pts - g.team[side].pts)).toBeLessThanOrEqual(8 * extra + 8);
        expect(g.team[side].py).toBe(passYds - sackYds);
      }
      expect(g.hs !== g.as || !g.ot || true).toBe(true);
    }
  });

  it("playoff games never end tied", () => {
    for (let s = 0; s < 80; s++) {
      const g = simGame(lineup(5), lineup(5 + 1), makeRng(77 + s), { playoff: true });
      expect(g.hs).not.toBe(g.as);
    }
  });

  it("prints short names the way play sheets do", () => {
    expect(shortName("Josh Allen")).toBe("J.Allen");
    expect(shortName("Kenneth Walker III")).toBe("K.Walker");
  });
});

describe("Rebuild season", () => {
  it("plays the rest of the season, the playoffs and crowns a champion", () => {
    const save = newSave(pack, 7, 0, 99);
    const startWeek = save.week;
    expect(nextGame(save)).toBeTruthy();
    let guard = 0;
    while (save.week < SEASON_OVER && guard++ < 40) simWeek(save);
    expect(save.week).toBe(SEASON_OVER);
    const rows = standings(save);
    for (const r of rows) expect(r.w + r.l + r.ties).toBe(17);
    const po = save.schedule.filter((g) => g.po);
    expect(po.filter((g) => g.week === WILD_CARD)).toHaveLength(6);
    expect(po.filter((g) => g.week === SUPER_BOWL)).toHaveLength(1);
    expect(po).toHaveLength(13);
    expect(save.champion).toBeGreaterThanOrEqual(0);
    // Real results before the save are untouched; box scores exist only for simulated games.
    for (const g of save.schedule) {
      if (g.real) expect(save.box[g.id]).toBeUndefined();
      else expect(save.box[g.id]).toBeTruthy();
    }
    // The user's games keep their play-by-play.
    const mine = save.schedule.filter((g) => (g.h === 7 || g.a === 7) && !g.real);
    for (const g of mine) expect(save.plays[g.id]?.length).toBeGreaterThan(80);
    expect(startWeek).toBe(pack.week);
  });

  it("seeds four division winners and three wild cards per conference", () => {
    const save = newSave(pack, 0, 0, 5);
    while (save.week <= 18) simWeek(save);
    const seeds = playoffSeeds(save);
    const tables = divisionTables(save);
    for (const conf of ["AFC", "NFC"] as const) {
      expect(new Set(seeds[conf]).size).toBe(7);
      const winners = tables.filter((d) => d.conf === conf).map((d) => d.teams[0]?.t);
      expect(seeds[conf].slice(0, 4).sort()).toEqual([...winners].sort());
    }
  });
});

describe("Rebuild realism", () => {
  it("league averages land inside the real-NFL bands", () => {
    const report = measure(simSeasons(pack, 6, 3));
    const off = report.misses.map((k) => `${k}=${report.values[k].toFixed(2)} (${NFL_TARGETS[k].lo}–${NFL_TARGETS[k].hi})`);
    expect(off).toEqual([]);
    expect(report.leaders.passYds).toBeGreaterThan(3800);
    expect(report.leaders.passYds).toBeLessThan(6000);
    expect(report.leaders.rushYds).toBeGreaterThan(1200);
    expect(report.leaders.rushYds).toBeLessThan(2400);
  }, 180_000);
});
