import { describe, expect, it } from "vitest";
import { dynastyBlurbs, dynastyWindow, type BlurbTeam } from "@/lib/dynasty-blurbs";

const P = (name: string, position: string, age: number) => ({ name, position, age });
const NOW = [12, 5, 10, 2, 3, 7, 4, 6, 8, 11, 9, 1];
const FUT = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const NAMES = ["Fat Balls Big Balls", "Chasin Flowers", "Team Ben", "Team 6", "Team 12", "Team 7", "Team 9", "Team 5", "Team 3", "Team 4", "Kenneth Walker, Texas Ranger", "Team 8"];
const league = (): BlurbTeam[] =>
  NAMES.map((name, i) => ({
    id: `t${i}`,
    name,
    nowRank: NOW[i]!,
    futureRank: FUT[i]!,
    n: 12,
    avgStarterAge: 23.3 + ((i * 7) % 12) * 0.35,
    ageRank: ((i * 7) % 12) + 1,
    firsts: 3,
    firstsRank: null,
    top: i === 0 ? { ...P("Bijan Robinson", "RB", 23), share: 0.31 } : i === 11 ? { ...P("Josh Allen", "QB", 30), share: 0.2 } : { ...P(`Star ${i}`, ["WR", "RB", "QB", "TE"][i % 4]!, 24 + (i % 6)), share: 0.12 + (i % 5) * 0.03 },
    young: i % 3 === 0 ? [P("Malik Nabers", "WR", 22), P("Brock Bowers", "TE", 23)] : i % 3 === 1 ? [P("Jayden Daniels", "QB", 24)] : [],
    aging: i % 4 === 0 ? [P("Derrick Henry", "RB", 32), P("Davante Adams", "WR", 33)] : i % 4 === 2 ? [P("Travis Kelce", "TE", 37)] : [],
    trend: [0.22, 0.1, 0.18, -0.02, 0.0, 0.05, -0.15, -0.12, -0.08, -0.05, -0.1, -0.31][i]!,
    rooms: ["QB", "RB", "WR", "TE"].map((position, k) => ({ position, rank: ((i + k * 5) % 12) + 1 })),
    depthRank: ((i * 5) % 12) + 1,
  }));

describe("dynasty window", () => {
  it("follows the ranks", () => {
    expect(dynastyWindow(1, 12, 12)).toBe("contend");
    expect(dynastyWindow(12, 1, 12)).toBe("rebuild");
    expect(dynastyWindow(12, 12, 12)).toBe("rebuild");
    expect(dynastyWindow(6, 9, 12)).toBe("retool");
    expect(dynastyWindow(6, 5, 12)).toBe("compete");
    expect(dynastyWindow(11, 9, 12)).toBe("rebuild");
  });
});

describe("dynasty write-ups", () => {
  const out = dynastyBlurbs(league(), "seed-a");
  const texts = [...out.values()];
  if (process.env["SHOW_BLURBS"]) for (const t of league()) console.log(`${t.nowRank}/${t.futureRank} ${t.name}: ${out.get(t.id)}`);

  it("every team gets two specific sentences", () => {
    expect(texts.length).toBe(12);
    for (const s of texts) {
      expect(s.split(/(?<=[.!?])\s+/).length).toBeGreaterThanOrEqual(2);
      expect(s).not.toMatch(/undefined|NaN|null/);
    }
  });
  it("no two write-ups open the same way and no sentence repeats", () => {
    const opens = texts.map((s) => s.split(/\s+/).slice(0, 3).join(" "));
    expect(new Set(opens).size).toBe(opens.length);
    const sentences = texts.flatMap((s) => s.split(/(?<=[.!?])\s+/));
    expect(new Set(sentences).size).toBe(sentences.length);
  });
  it("calls out the real stories by name", () => {
    expect(out.get("t0")).toMatch(/rebuild|Bijan|Ignore the record|future|kids/i);
    expect(out.get("t11")).toMatch(/window|now|clock|borrowed|All-in/i);
    expect(texts.some((s) => /Henry|Adams|Kelce/.test(s))).toBe(true);
  });
  it("never mentions picks when every team has the same number", () => {
    expect(texts.some((s) => /first-round pick/.test(s))).toBe(false);
  });
  it("wording changes with the seed (week to week)", () => {
    const other = dynastyBlurbs(league(), "seed-b");
    const changed = league().filter((t) => other.get(t.id) !== out.get(t.id)).length;
    expect(changed).toBeGreaterThanOrEqual(4);
  });
});
