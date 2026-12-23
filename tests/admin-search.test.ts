import { describe, expect, it } from "vitest";
import { editDistance, prepare, searchAdmin, stem, words } from "../src/lib/admin-search";
import { ADMIN_SEARCH_INDEX } from "../src/lib/admin-search-index";

const P = prepare(ADMIN_SEARCH_INDEX);
const top = (q: string, n = 1) => searchAdmin(P, q, n).map((h) => h.entry.id);

describe("admin search text prep", () => {
  it("stems plurals and -ing forms", () => {
    expect(stem("packs")).toBe("pack");
    expect(stem("syncing")).toBe("sync");
    expect(stem("boss")).toBe("boss");
  });
  it("drops filler words but keeps a query that is only filler", () => {
    expect(words("where do I find the pack prices")).toEqual(["pack", "price"]);
    expect(words("settings")).toEqual(["setting"]);
  });
  it("reads 1/1 as one word", () => {
    expect(words("1/1 pack")).toContain("oneofone");
  });
  it("measures typos with swaps", () => {
    expect(editDistance("pasword", "password")).toBe(1);
    expect(editDistance("odsd", "odds")).toBe(1);
    expect(editDistance("abc", "xyz", 1)).toBe(2);
  });
});

describe("admin search finds settings by loose wording", () => {
  it("espn league connect → an ESPN sync tool", () => {
    const ids = top("espn league connect", 2);
    expect(ids.some((id) => id === "espn-league-sync" || id === "espn-roster-sync")).toBe(true);
    expect(["espn-league-sync", "espn-roster-sync", "espn-auto-sync"]).toContain(ids[0]);
  });
  it("handles misspellings", () => {
    expect(top("pasword")).toEqual(["password-help"]);
    expect(top("molten pak")).toEqual(["gift-packs"]);
    expect(top("conect espn", 3).some((id) => id.startsWith("espn-"))).toBe(true);
  });
  it("handles other phrasings", () => {
    expect(top("give someone a pack")).toEqual(["gift-packs"]);
    expect(top("how much do packs cost")).toEqual(["pack-prices"]);
    expect(top("hide baller")).toEqual(["big-baller"]);
    expect(top("twitter schedule")).toEqual(["post-agent"]);
    expect(top("reverse a card trade")).toEqual(["trade-controls"]);
    expect(top("boost odds")).toEqual(["pack-boosts"]);
    expect(top("cron jobs")).toEqual(["background-jobs"]);
    expect(top("front office")).toEqual(["agent-hq"]);
    expect(top("agents")).toEqual(["agent-hq"]);
    expect(top("hq")).toEqual(["agent-hq"]);
    expect(top("goat formula")).toEqual(["goat-formula"]);
  });
  it("returns nothing for unrelated text", () => {
    expect(searchAdmin(P, "zebra pancake", 5)).toEqual([]);
  });
  it("needs at least two letters of something real", () => {
    expect(searchAdmin(P, "", 5)).toEqual([]);
  });
});

describe("admin search index", () => {
  const ROUTES = new Set(["/admin", "/admin/hq", "/admin/health", "/admin/engagement", "/admin/baller", "/admin/people", "/admin/feedback", "/admin/honors", "/admin/notifications",
    "/admin/leagues", "/admin/league-history", "/admin/cards", "/admin/creator", "/admin/trade-lab", "/admin/rank-gaps", "/admin/whats-new", "/admin/brackets", "/admin/store", "/admin/prospects", "/admin/posts",
    "/history", "/cards", "/rank-board", "/nba-rank-board", "/dynasty-rankings", "/archive", "/formulas", "/bb-score", "/projection-accuracy"]);
  const OPENS = /^(admin-section:(leagues|sync|projections|rankings|app)|pack-settings|pack-boosts|pack-gifts|launch-popup|card-pay|trade-controls|creator-tab:(calendar|home|rankings|review|queue|content|intel|history|library))$/;
  it("has unique ids", () => {
    expect(new Set(ADMIN_SEARCH_INDEX.map((e) => e.id)).size).toBe(ADMIN_SEARCH_INDEX.length);
  });
  it("only points at known pages and handled sections/sheets/tabs", () => {
    for (const e of ADMIN_SEARCH_INDEX) {
      expect(ROUTES.has(e.to), e.id).toBe(true);
      if (e.open) expect(OPENS.test(e.open), e.id).toBe(true);
    }
  });
});
