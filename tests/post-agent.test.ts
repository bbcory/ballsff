import { describe, expect, it } from "vitest";

import {
  allowedNumbers, blindSlots, checkPost, easternToUtc, initials, lateWindowMs, normalizeSettings, ordinal, planDay, playBracket, seeded, spoils, summaryLine, teamAccent, teamColor, tradeStamp,
} from "../src/lib/post-agent";

describe("planDay", () => {
  it("plans 4 X posts and 3 TikToks with unique slots", () => {
    for (const day of ["2026-12-13", "2026-12-14", "2026-12-16", "2026-12-19"]) {
      const p = planDay(day);
      expect(p.filter((x) => x.platform === "x")).toHaveLength(4);
      expect(p.filter((x) => x.platform === "tiktok")).toHaveLength(3);
      expect(new Set(p.map((x) => x.slot)).size).toBe(7);
      for (const x of p) expect(x.format).toBe(x.platform === "x" ? "image" : "video");
      for (const x of p) expect(x.time.endsWith(":00")).toBe(false);
    }
  });
  it("keeps Sunday TikToks out of 1-7 PM", () => {
    for (const x of planDay("2026-12-13").filter((p) => p.platform === "tiktok")) {
      const h = Number(x.time.slice(0, 2));
      expect(h < 13 || h >= 19).toBe(true);
    }
  });
  it("follows the fantasy week for the morning list", () => {
    expect(planDay("2026-12-15")[0]!.kind).toBe("waiver"); // Tuesday
    expect(planDay("2026-12-14")[0]!.kind).toBe("booms"); // Monday
  });
});

describe("time", () => {
  it("turns Eastern wall clock into UTC across daylight saving", () => {
    expect(easternToUtc("2026-12-16", "09:12")).toBe("2026-12-16T14:12:00.000Z");
    expect(easternToUtc("2026-07-01", "09:12")).toBe("2026-07-01T13:12:00.000Z");
  });
  it("gives X a shorter late window than TikTok", () => {
    expect(lateWindowMs("x")).toBeLessThan(lateWindowMs("tiktok"));
  });
});

describe("checkPost", () => {
  const facts = { player: { name: "Jaxon Smith-Njigba", ppg: 25.94, last3: 18.4, posRank: 2 }, signals: [{ value: "31% → 26%" }] };
  const good = { hook: "The ceiling is already in the rearview", take: "25.9 a game, but the target share slid from 31% to 26%.", stamp: "SELL NOW", caption: "JSN at 25.9 a game is as high as it gets. Who's buying? #FantasyFootball" };
  it("passes a clean post", () => {
    expect(checkPost("take", good, facts)).toEqual([]);
  });
  it("catches invented numbers, with roundings allowed", () => {
    expect(checkPost("take", { ...good, take: "He scored 41 last week." }, facts).join(" ")).toMatch(/numbers not in the facts: 41/);
    expect(checkPost("take", { ...good, take: "26 a game is the top." }, facts)).toEqual([]);
  });
  it("catches betting words, links, em dashes, too many hashtags and missing fields", () => {
    expect(checkPost("take", { ...good, caption: "Lock it in, this is a parlay leg" }, facts).join(" ")).toMatch(/banned word "lock"/);
    expect(checkPost("take", { ...good, caption: "See bbsports.app/lab" }, facts).join(" ")).toMatch(/link/);
    expect(checkPost("take", { ...good, take: "Sell — now" }, facts).join(" ")).toMatch(/em dash/);
    expect(checkPost("take", { ...good, caption: "Sell #a #b" }, facts).join(" ")).toMatch(/hashtag/);
    expect(checkPost("take", { ...good, caption: "Sell #a #b" }, facts, 3)).toEqual([]);
    expect(checkPost("take", { hook: "x", take: "y", caption: "z" }, facts).join(" ")).toMatch(/stamp is missing/);
  });
  it("checks every line of a list", () => {
    const w = { hook: "Burn your claim", lines: ["Fine line", "Another 99 one"], caption: "Go" };
    expect(checkPost("list", w, {}).join(" ")).toMatch(/99/);
  });
  it("doesn't flag words that only contain a banned word", () => {
    expect(checkPost("take", { ...good, caption: "Blocked shots and better luck. Unlock him." }, facts)).toEqual([]);
  });
  it("lets counting numbers through", () => {
    expect(allowedNumbers({}).has("3")).toBe(true);
    expect(allowedNumbers({ a: 25.94 }).has("25.9")).toBe(true);
  });
});

describe("episodes", () => {
  it("plays a full 8-player bracket deterministically", () => {
    const weeks = Array.from({ length: 8 }, (_, i) => new Map([[1, 10 + i], [2, 30 - i], [3, 0]]));
    const a = playBracket(weeks, [1, 2, 3], seeded(5));
    const b = playBracket(weeks, [1, 2, 3], seeded(5));
    expect(a).toEqual(b);
    expect(a.log).toHaveLength(7);
    const final = a.log[6]!;
    expect(a.champ).toBe(final[5]);
    for (const [x, y, , px, py, w] of a.log) expect(w).toBe(px > py ? x : py > px ? y : Math.min(x, y));
  });
  it("places blind-rank players in five different slots, best grade highest", () => {
    const pool = Array.from({ length: 30 }, (_, i) => 99 - i * 2);
    const slots = blindSlots([60, 97, 80, 45, 90], pool);
    expect([...slots].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(slots[1]).toBeLessThan(slots[3]!);
  });
  it("stamps trades from the receiver's side", () => {
    expect(tradeStamp(44, 71)).toBe("FLEECE");
    expect(tradeStamp(71, 44)).toBe("STEAL");
    expect(tradeStamp(60, 62)).toBe("FAIR");
  });
  it("makes badge initials", () => {
    expect(initials("Ja'Marr Chase")).toBe("JC");
    expect(initials("Kenneth Walker III")).toBe("KW");
    expect(initials("Jaxon Smith-Njigba")).toBe("JS");
  });
  it("has colors for every team and readable accents", () => {
    expect(teamColor("SEA")).toBe("#002244");
    expect(teamAccent("SEA")).toBe("#69be28");
    expect(teamAccent("ZZZ")).toBe("#8a93a3");
  });
});

describe("guess the player", () => {
  it("alternates Blind Rank and Guess the Player day to day", () => {
    const a = planDay("2026-12-16").find((p) => p.slot === 11)!.template;
    const b = planDay("2026-12-17").find((p) => p.slot === 11)!.template;
    expect(new Set([a, b])).toEqual(new Set(["blind-rank", "guess-the-player"]));
  });
  it("spots a caption that gives the name away", () => {
    expect(spoils("Who is this RB from Oklahoma State?", "Chuba Hubbard")).toBe(false);
    expect(spoils("Hubbard is the answer", "Chuba Hubbard")).toBe(true);
    expect(spoils("njigba", "Jaxon Smith-Njigba")).toBe(true);
    expect(spoils("He went off", "Kenneth Walker III")).toBe(false);
  });
  it("writes ordinals", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 103].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "103rd"]);
  });
});

describe("perfect season", () => {
  it("alternates Random Week Bracket and Perfect Season, on the opposite days to Guess the Player's partner", () => {
    const day = (d: string) => planDay(d).filter((p) => p.platform === "tiktok").map((p) => p.template);
    expect(new Set([...day("2026-12-16"), ...day("2026-12-17")])).toEqual(new Set(["guess-the-player", "blind-rank", "fleece-or-fair", "random-week-bracket", "perfect-season"]));
  });
  it("builds a full episode from the real game engine, the same every time", async () => {
    const { readFileSync } = await import("node:fs");
    const { indexPack } = await import("../src/lib/games/pack");
    const { perfectEpisode } = await import("../src/lib/post-agent-perfect");
    const index = indexPack(JSON.parse(readFileSync("public/games-data/nfl.v1.json", "utf8")));
    const a = perfectEpisode(index, 9011, 3)!;
    expect(a).toEqual(perfectEpisode(index, 9011, 3));
    expect(a.picks).toHaveLength(8);
    expect(a.games).toHaveLength(17);
    expect(a.record).toBe(`${a.games.filter((g) => g.win).length}-${a.games.filter((g) => !g.win).length}`);
    for (const g of a.games) expect(g.win).toBe(g.us > g.them);
  });
});

describe("settings and summary", () => {
  it("is off until turned on", () => {
    expect(normalizeSettings(null).enabled).toBe(false);
    expect(normalizeSettings({ enabled: true, platforms: ["x", "nope"] })).toEqual({ enabled: true, xChannel: "", tiktokChannel: "", platforms: ["x"] });
  });
  it("writes the nightly line", () => {
    expect(summaryLine({ posted: 6, dropped: 1, failed: 0, queued: 0 }, 6)).toBe("6 posted, 1 dropped (didn't clear the bar). Tap to see them.");
  });
});
