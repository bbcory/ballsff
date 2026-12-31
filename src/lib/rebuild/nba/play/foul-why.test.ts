import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "./bot";
import "../wire";
import type { NbaPack } from "../pack";
import { HoopSim, toPlayer } from "./sim";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;
const roster = (t: number) => pack.players.filter((p) => p.t === t && p.r !== "tw" && !p.out).sort((a, b) => b.mpg - a.mpg).slice(0, 10).map(toPlayer);

describe("the whistle knows why", { timeout: 120_000 }, () => {
  it("every foul has its reason, and reaches and shot fouls are told apart", () => {
    const seen: Record<string, number> = {};
    for (let g = 0; g < 8; g++) {
      const h = new HoopSim({ seed: 1000 + g, off: [], teams: [roster(g), roster(g + 7)], mode: "game", quarter: 4, human: [true, false], arcade: { aim: true, flow: true, guard: true } });
      const thumb = new WholeThumb(h, 0, makeRng(g), "ordinary", g % 2 ? "mashSteal" : "mashContest");
      for (let k = 0; k < 60 * 60 * 60 && h.phase !== "final"; k++) (thumb.press(), h.step());
      for (const e of h.events) if (e.k === "foul") seen[e.why!] = (seen[e.why!] ?? 0) + 1;
    }
    expect(seen["reach"]).toBeGreaterThan(0);
    expect(seen["hit"]).toBeGreaterThan(0);
    expect(Object.keys(seen).every((k) => ["reach", "hit", "early", "late"].includes(k))).toBe(true);
    expect(seen["undefined"]).toBeUndefined();
  });
});
