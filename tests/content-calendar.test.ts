import { describe, expect, it } from "vitest";

import { addDays, easternToUtc, hashtagsFor, IN_SEASON_WEEK, isTradeKind, lookFor, OFFSEASON_WEEK, planDay, seasonPhase, tiktokCaption, xPostText } from "@/lib/content-plan";
import { inSeason } from "@/lib/app-post-kinds";
import { oauthHeader, signatureBase } from "@/lib/x-post";

describe("the daily mix", () => {
  const days = (start: string) => Array.from({ length: 7 }, (_, i) => addDays(start, i));
  it("keeps NFL fantasy the majority in football season, with 3–5 posts per app", () => {
    for (const d of days("2026-11-08")) for (const app of ["x", "tiktok"]) {
      const items = planDay(d).filter((i) => i.platform === app);
      expect(items.length).toBeGreaterThanOrEqual(3);
      expect(items.length).toBeLessThanOrEqual(5);
      expect(items.filter((i) => i.sport === "nfl" && i.lane === "fantasy").length).toBeGreaterThanOrEqual(3);
      expect(items.some((i) => isTradeKind(i.kind))).toBe(true);
    }
  });
  it("adds an app post every day and other sports only in their seasons", () => {
    for (const d of days("2026-11-08")) {
      const p = planDay(d);
      expect(p.some((i) => i.platform === "x" && i.lane === "app")).toBe(true);
      expect(p.some((i) => i.platform === "tiktok" && i.lane === "app")).toBe(true);
      for (const i of p) if (i.sport !== "nfl" && i.sport !== "all") expect(inSeason(i.sport as "nba", d)).toBe(true);
    }
    expect(planDay("2026-11-11").some((i) => i.sport === "nhl")).toBe(true);
    expect(planDay("2026-11-14").some((i) => i.sport === "ncaaf")).toBe(true);
    expect(planDay("2027-07-01").some((i) => i.sport === "nba")).toBe(false);
    expect(planDay("2027-07-01").some((i) => i.sport === "mlb")).toBe(true);
  });
  it("tags other sports with their own hashtags", () => {
    expect(hashtagsFor("fan_hot", "x", "nba")).toEqual(["#fantasybasketball", "#nba"]);
    expect(hashtagsFor("app_moment", "x", "nhl")).toEqual(["#nhl", "#highlights"]);
  });
});

describe("posting plan", () => {
  it("gives every app 3–5 posts every day, in and out of season", () => {
    for (const week of [IN_SEASON_WEEK, OFFSEASON_WEEK]) for (const day of week) for (const app of ["x", "tiktok"]) {
      const n = day.filter((s) => s.platform === app).length;
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(5);
    }
  });

  it("runs a trade calculator post on both apps every day of the season", () => {
    for (const day of IN_SEASON_WEEK) for (const app of ["x", "tiktok"]) expect(day.some((s) => s.platform === app && isTradeKind(s.kind))).toBe(true);
  });

  it("keeps Sunday TikToks out of the live-game afternoon and posts off the hour", () => {
    expect(IN_SEASON_WEEK[0]!.filter((s) => s.platform === "tiktok").every((s) => s.time < "13:00" || s.time >= "19:00")).toBe(true);
    for (const day of IN_SEASON_WEEK) for (const s of day) expect(s.time.endsWith(":00")).toBe(false);
  });

  it("never repeats a design back to back on one app", () => {
    const items = planDay("2026-11-11");
    for (const app of ["x", "tiktok"]) {
      const looks = items.filter((i) => i.platform === app).map((i) => i.look);
      for (let i = 1; i < looks.length; i++) expect(looks[i]).not.toBe(looks[i - 1]);
    }
    expect(lookFor("2026-11-11", "x", 0)).not.toBe(lookFor("2026-11-12", "x", 0));
  });

  it("knows the season and Eastern time across daylight saving", () => {
    expect(seasonPhase("2026-11-08")).toBe("in_season");
    expect(seasonPhase("2027-01-05")).toBe("in_season");
    expect(seasonPhase("2027-03-01")).toBe("offseason");
    expect(easternToUtc("2026-11-10", "09:04")).toBe("2026-11-10T14:04:00.000Z");
    expect(easternToUtc("2026-10-20", "09:04")).toBe("2026-10-20T13:04:00.000Z");
  });

  it("writes X posts under 280 characters with no link, and TikTok captions with tags", () => {
    const x = xPostText("trade_fair", "Fair or fleece? You make the call", [], "A very long player name plus another very long player name for a much longer player");
    expect(x.length).toBeLessThanOrEqual(280);
    expect(x).not.toMatch(/https?:/);
    expect(x).toContain("#fantasyfootball");
    expect(hashtagsFor("waiver", "tiktok")).toHaveLength(5);
    expect(tiktokCaption("waiver", "Waiver wire priorities", ["1. A", "2. B"])).toContain("Who's your first claim?");
  });
});

describe("X signing", () => {
  it("matches X's published OAuth 1.0a example", async () => {
    const keys = { apiKey: "xvz1evFS4wEEPTGEFPHBog", apiSecret: "kAcSOqF21Fu85e7zjz7ZN2U4ZRhfV3WpwPAoE3Z7kBw", accessToken: "370773112-GmHxMAgYyLbNEtIKZeRNFsMKPR9EyMZeS9weJAEb", accessSecret: "LswwdoUaIvS8ltyTt5jkRh4J50vUPVVHtR2YPi5kE" };
    const header = await oauthHeader("POST", "https://api.twitter.com/1.1/statuses/update.json", keys, { status: "Hello Ladies + Gentlemen, a signed OAuth request!", include_entities: "true" }, "kYjzVBB8Y0ZFabxSWbWovY3uYSQ2pTgmZeNu2VS4cg", "1318622958");
    expect(header).toContain('oauth_signature="hCtSmYh%2BiHYCEqBWrE7C7hYmtUk%3D"');
    expect(signatureBase("GET", "https://a.b/c", { b: "2", a: "1 2" })).toBe("GET&https%3A%2F%2Fa.b%2Fc&a%3D1%25202%26b%3D2");
  });
});
