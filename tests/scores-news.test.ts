import { afterEach, describe, expect, it, vi } from "vitest";
import { latestSportNews } from "@/lib/news.server";
import { isEditorialSportsNews } from "@/lib/scores-news-filter";

vi.mock("@/lib/bluesky-news.server", () => ({
  blueskyNewsFor: vi.fn(async () => []),
  mergeFeeds: (a: unknown[], b: unknown[], limit: number) => [...a, ...b].slice(0, limit),
}));

afterEach(() => vi.unstubAllGlobals());

describe("Scores news sport isolation", () => {
  it("excludes gambling promotions but keeps regular fantasy and injury stories", () => {
    expect(isEditorialSportsNews({ headline: "Week 5 DraftKings tournament lineup", summary: "" })).toBe(false);
    expect(isEditorialSportsNews({ headline: "NBA betting picks", summary: "" })).toBe(false);
    expect(isEditorialSportsNews({ headline: "Fantasy football injury updates", summary: "Latest practice reports" })).toBe(true);
  });
  it.each([
    ["nfl", "football/nfl"],
    ["ncaaf", "football/college-football"],
    ["nba", "basketball/nba"],
    ["ncaam", "basketball/mens-college-basketball"],
    ["ncaaw", "basketball/womens-college-basketball"],
    ["mlb", "baseball/mlb"],
    ["nhl", "hockey/nhl"],
    ["ufc", "mma/ufc"],
  ] as const)("%s requests only its own headline feed", async (sport, path) => {
    const request = vi.fn(async () => Response.json({ articles: [{ id: sport, headline: `${sport} story`, published: "2026-10-09T15:00:00Z" }] }));
    vi.stubGlobal("fetch", request);
    const rows = await latestSportNews(sport);
    // Second argument carries the timeout signal; the URL is what proves sport isolation.
    expect(request).toHaveBeenCalledWith(`https://site.api.espn.com/apis/site/v2/sports/${path}/news?limit=50`, expect.anything());
    expect(request).toHaveBeenCalledTimes(1);
    expect(rows.map((r) => r.id)).toEqual([sport]);
  });

  it("keeps soccer competitions in separate news caches", async () => {
    const request = vi.fn(async (url: string) => Response.json({ articles: [{ id: url, headline: "Story" }] }));
    vi.stubGlobal("fetch", request);
    const english = await latestSportNews("soccer", 6, "eng.1");
    const spanish = await latestSportNews("soccer", 6, "esp.1");
    expect(english[0]?.id).toBe("https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/news?limit=50");
    expect(spanish[0]?.id).toBe("https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1/news?limit=50");
  });
});