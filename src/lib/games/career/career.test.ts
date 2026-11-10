import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";

if (typeof (vi as { setConfig?: unknown }).setConfig === "function") vi.setConfig({ testTimeout: 180_000 });

import { indexPack, type GamesPack, type PackIndex } from "../pack";
import { builderVersion, type BuilderAction, type BuilderConfig } from "../builder";
import { ratingCache } from "../ratings";
import type { GameSport } from "../sports";
import { applyCareer, draftClasses, draftPosition, replayCareer, startCareer, summarize, type CareerAction, type CareerConfig, type CareerState } from "./career";

const packs = new Map<string, PackIndex>();
function load(sport: GameSport): PackIndex {
  const hit = packs.get(sport);
  if (hit) return hit;
  const idx = indexPack(JSON.parse(readFileSync(join(process.cwd(), "public", "games-data", `${sport}.v1.json`), "utf8")) as GamesPack);
  packs.set(sport, idx);
  return idx;
}

function build(sport: GameSport, version: string, seed: number): { config: BuilderConfig; actions: BuilderAction[] } {
  const v = builderVersion(sport, version)!;
  return { config: { sport, version, seed, career: false }, actions: v.skills.map((s) => ({ t: "take", skill: s.key })) };
}

function cfg(sport: GameSport, version: string, seed: number, rookieSeason: number): CareerConfig {
  return { sport, version, build: build(sport, version, seed), rookieSeason, name: "Test", number: "7", seed };
}

/** Plays a whole career: always trains the first skill, always takes the first offer for 3 years. */
function playOut(index: PackIndex, c: CareerConfig, move = false): { state: CareerState; actions: CareerAction[] } {
  const values = ratingCache(index).value;
  let s = startCareer(index, c, values);
  const actions: CareerAction[] = [];
  const step = (a: CareerAction) => {
    actions.push(a);
    s = applyCareer(index, s, a, values);
  };
  for (let guard = 0; guard < 200 && s.phase !== "retired"; guard++) {
    if (s.phase === "season") step({ t: "sim" });
    else if (s.phase === "offseason") step({ t: "train", skill: s.version.skills[0]!.key });
    else if (s.phase === "freeAgency") step({ t: "sign", team: (move ? (s.offers.find((o) => !o.current) ?? s.offers[0]) : s.offers[0])!.team, years: 3 });
  }
  return { state: s, actions };
}

describe("career", () => {
  it("draft slot follows overall", () => {
    expect(draftPosition(99)).toBeLessThan(draftPosition(90));
    expect(draftPosition(90)).toBeLessThan(draftPosition(80));
    expect(draftPosition(80)).toBeLessThan(draftPosition(70));
    expect(draftPosition(66)).toBeGreaterThan(2);
  });

  it("drafts to a real team from that season's draft order", () => {
    const index = load("nba");
    const s = startCareer(index, cfg("nba", "baller", 3, 2004), ratingCache(index).value);
    expect(s.draft.year).toBe(2003);
    const teams = new Set((index.tsBySeason.get(2003) ?? []).map((ts) => index.pack.ts[ts]!.t));
    expect(teams.has(s.team)).toBe(true);
    if (!s.draft.undrafted) expect(s.draft.board.some((p) => p.you)).toBe(true);
  });

  it("a better build goes earlier in the draft", () => {
    const index = load("nba");
    const values = ratingCache(index).value;
    const picks: Array<{ ovr: number; overall: number }> = [];
    for (let seed = 1; seed <= 40; seed++) {
      const s = startCareer(index, cfg("nba", "baller", seed, 2010), values);
      picks.push({ ovr: s.buildOverall, overall: s.draft.overall });
    }
    picks.sort((a, b) => b.ovr - a.ovr);
    const top = picks.slice(0, 10).reduce((n, p) => n + p.overall, 0) / 10;
    const bottom = picks.slice(-10).reduce((n, p) => n + p.overall, 0) / 10;
    expect(top).toBeLessThan(bottom);
  });

  it("plays a full career to retirement and replays the same", () => {
    const index = load("nba");
    const values = ratingCache(index).value;
    const c = cfg("nba", "baller", 11, 2005);
    const { state, actions } = playOut(index, c);
    expect(state.phase).toBe("retired");
    expect(state.seasons.length).toBeGreaterThan(0);
    for (const rec of state.seasons) {
      expect(rec.wins + rec.losses).toBe(82);
      expect(rec.rating).toBeGreaterThanOrEqual(40);
      expect(rec.rating).toBeLessThanOrEqual(99);
    }
    const again = replayCareer(index, c, actions, values);
    expect(again.seasons.map((x) => [x.team, x.wins, x.rating, x.result])).toEqual(state.seasons.map((x) => [x.team, x.wins, x.rating, x.result]));
    const sum = summarize(index, state);
    expect(sum.seasons).toBe(state.seasons.length);
    expect(sum.verdict.length).toBeGreaterThan(3);
  });

  it("changes teams through free agency when a contract ends", () => {
    const index = load("nba");
    let moved = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const { state } = playOut(index, cfg("nba", "baller", seed, 2004), true);
      if (state.teamsPlayedFor.length > 1) moved++;
    }
    expect(moved).toBeGreaterThan(0);
  });

  it("works for every career sport", () => {
    const cases: Array<[GameSport, string]> = [["nfl", "qb"], ["nfl", "rb"], ["mlb", "slugger"], ["mlb", "ace"], ["nhl", "skater"], ["wnba", "baller"]];
    for (const [sport, version] of cases) {
      const index = load(sport);
      const classes = draftClasses(index, sport);
      const season = classes.find((c) => !c.projected && c.season <= index.lastFull - 6)?.season ?? classes[classes.length - 1]!.season;
      const { state } = playOut(index, cfg(sport, version, 5, season));
      expect(state.phase).toBe("retired");
      expect(state.seasons.length).toBeGreaterThan(0);
    }
  });

  it("runs past the last real season on projected teams", () => {
    const index = load("nba");
    const { state } = playOut(index, cfg("nba", "baller", 7, index.lastFull + 1));
    expect(state.seasons[0]!.projected).toBe(true);
  });
});
