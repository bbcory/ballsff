import { describe, expect, it } from "vitest";
import { buildFacts, chartingTraits, checkReport, cleanResearch, factNumbers, factsHash, percentile, quickRead, type ProfileInput } from "../src/lib/prospect-profile";

const line = (yds: string, rec = "60", td = "8") => ({ title: "Receiving", seasonLabel: "2026", labels: ["REC", "YDS", "AVG", "TD", "LNG"], values: [rec, yds, "15.0", td, "70"] });
const peers = Array.from({ length: 20 }, (_, i) => line(String(300 + i * 40)));
const chart = (yprr: number, yac = 5, adot = 10) => ({ rec_yprr: yprr, rec_yards_after_catch_per_reception: yac, rec_avg_depth_of_target: adot, rec_drop_rate: 5 });
const peerCharting = Array.from({ length: 20 }, (_, i) => chart(1 + i * 0.1, 3 + i * 0.2, 6 + i * 0.5));
const base: ProfileInput = {
  name: "Jay Fast", pos: "WR", school: "Ohio State", size: "6' 4\" · 222 lbs", age: "20", classYear: "Junior",
  rank: 1, posRank: 1, mockPick: 2, mockTeam: "Browns", trend: null,
  season: line("1,204", "80", "12"),
  career: { labels: ["REC", "YDS", "AVG", "TD", "LNG"], rows: [{ season: "2024", team: "OSU", values: ["40", "640", "16", "5", "55"] }, { season: "2025", team: "OSU", values: ["60", "980", "16", "9", "60"] }, { season: "2026", team: "OSU", values: ["80", "1,204", "15", "12", "70"] }] },
  gameLog: { labels: ["REC", "YDS", "AVG", "TD", "LNG"], rows: [["Michigan", "164"], ["Purdue", "20"], ["Iowa", "112"], ["Penn State", "101"], ["Texas", "88"]].map(([opponent, y]) => ({ date: "2026-11-01", opponent: opponent!, values: ["5", y!, "10", "1", "30"] })) },
  peers, charting: chart(3.2, 8, 16), peerCharting,
};

describe("prospect profile", () => {
  it("turns stored data into statements that say something", () => {
    const f = buildFacts(base);
    expect(f.who).toBe("Jay Fast is a junior receiver at Ohio State, listed at 6' 4\", 222 lbs, age 20.");
    expect(f.standing[0]).toBe("No. 1 on the outside board, No. 1 at his position.");
    expect(f.standing[1]).toBe("Our weekly mock has him going 2nd overall to Browns.");
    expect(f.production[0]).toEqual({ label: "YDS", name: "receiving yards", value: "1,204", rank: 1, of: 20 });
    expect(f.trend[0]).toBe("Receiving yards by season: 640 in 2024, 980 in 2025, 1,204 in 2026.");
    expect(f.trend[1]).toBe("He has produced more every season.");
    expect(f.games[0]).toBe("Best game: 164 receiving yards against Michigan.");
    expect(f.games[1]).toBe("3 of his 5 games reached 100 receiving yards.");
    expect(f.traits).toContain("He is one of the most productive receivers in the class for every route he runs.");
    expect(f.traits.join(" ")).toContain("downfield more than most");
    // Charting comes out as words only: none of its numbers are in the facts.
    const nums = factNumbers(f);
    expect(nums.has("3.2")).toBe(false);
    expect(nums.has("16")).toBe(false);
    expect(nums.has("1204")).toBe(true);
  });
  it("names weak spots, flags a step back, and needs enough peers to rank", () => {
    const f = buildFacts({ ...base, season: line("310", "20", "1"), charting: chart(1.0, 3, 6), career: { labels: ["REC", "YDS"], rows: [{ season: "2025", team: "OSU", values: ["60", "900"] }, { season: "2026", team: "OSU", values: ["20", "310"] }] } });
    expect(f.trend[1]).toBe("This season is a step back: 310 against 900 the year before.");
    expect(f.concerns.join(" ")).toContain("produces less per route than most");
    expect(f.concerns.join(" ")).toContain("rank 20th of 20 receivers");
    const few = buildFacts({ ...base, peers: peers.slice(0, 4), peerCharting: peerCharting.slice(0, 4) });
    expect(few.production[0]!.rank).toBeNull();
    expect(few.traits).toEqual([]);
    expect(percentile(5, [1, 2, 3])).toBeNull();
    expect(chartingTraits("WR", null, peerCharting)).toEqual({ good: [], bad: [], style: [] });
  });
  it("writes a short read without AI", () => {
    const f = buildFacts(base);
    const r = quickRead(f, "WR");
    expect(r.summary).toContain("1,204 receiving yards, 1st of 20 receivers we track in this class.");
    expect(r.wins.length).toBeGreaterThan(1);
    expect(r.headline.length).toBeLessThanOrEqual(64);
    expect(checkReport({ ...r, projection: "x", watch: "y" }, f).filter((p) => /number/.test(p))).toEqual([]);
  });
  it("rejects invented numbers, filler words and any mention of charting", () => {
    const f = buildFacts(base);
    const good = { headline: "The class's best receiver, and it isn't close", summary: "Jay Fast leads every receiver we track with 1,204 yards and has grown each year at Ohio State. He is built like an outside target at 222 pounds and is thrown to downfield more than most.", wins: ["Three of his 5 games cleared 100 yards, capped by 164 against Michigan."], concerns: [], projection: "A first-round outside receiver.", watch: "Whether the deep role travels." };
    expect(checkReport(good, f)).toEqual([]);
    const bad = checkReport({ ...good, summary: `${good.summary} He boasts a 91.5 PFF mark.` }, f);
    expect(bad.some((p) => p.includes("91.5"))).toBe(true);
    expect(bad.some((p) => /boasts/.test(p))).toBe(true);
    expect(checkReport({ ...good, summary: "Good player." }, f).some((p) => p.includes("too thin"))).toBe(true);
    expect(factsHash(f)).toBe(factsHash(buildFacts(base)));
    expect(factsHash(f)).not.toBe(factsHash(buildFacts({ ...base, season: line("1,300") })));
  });
});

describe("prospect research", () => {
  const raw = { tier: "generational", standing: "Widely called the best receiver prospect in years after 15 touchdowns as a freshman.", strengths: ["Size and speed outside"], concerns: [], context: ["Won a national title as a freshman"], sources: [{ title: "Draft preview", url: "https://example.com/a" }, { title: "bad", url: "http://example.com" }] };
  it("keeps what it can point to and guards the rarest label", () => {
    expect(cleanResearch(raw, 1)!.tier).toBe("generational");
    expect(cleanResearch(raw, 1)!.sources).toHaveLength(1);
    expect(cleanResearch(raw, 12)!.tier).toBe("blue_chip");
    expect(cleanResearch(raw, null)!.tier).toBe("blue_chip");
    expect(cleanResearch({ ...raw, tier: "the best ever" }, 1)!.tier).toBe("unknown");
    expect(cleanResearch({ ...raw, sources: [] }, 1)).toBeNull();
    expect(cleanResearch({ tier: "day_two", standing: "", strengths: ["x"], sources: raw.sources }, 40)).toBeNull();
  });
  it("lets a read use numbers the research holds, and nothing else", () => {
    const f = buildFacts(base);
    const read = { headline: "The best receiver prospect in years", summary: "He is the rare receiver nobody argues about: 15 touchdowns as a freshman, a title, and he has only grown since, leading every receiver we track with 1,204 yards.", wins: ["Built like an outside target at 222 pounds."], concerns: [], projection: "A No. 1 receiver from his first season.", watch: "Nothing on the field; only health." };
    expect(checkReport(read, f, cleanResearch(raw, 1))).toEqual([]);
    expect(checkReport(read, f).some((p) => p.includes("15"))).toBe(true);
    expect(checkReport({ ...read, summary: `${read.summary} According to scouts, he is special.` }, f, cleanResearch(raw, 1)).some((p) => /according to/i.test(p))).toBe(true);
  });
});
