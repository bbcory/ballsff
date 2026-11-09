import { describe, expect, it } from "vitest";
import { canOpenShare, isLiveStatus, safeImage, safePath, sanitizeShare, sharePreview, shareOutsideText } from "../src/lib/chat-share";

const base = { kind: "play", path: "/live/401?sport=nba", title: "Curry 36-ft three" };

describe("sanitizeShare", () => {
  it("keeps a clean share and fills type, version and time", () => {
    const s = sanitizeShare({ ...base, subtitle: "GSW 98 – LAL 95 · Q4 2:11", accent: "1D428A" }, new Date("2026-11-09T12:00:00Z"));
    expect(s?.type).toBe("share");
    expect(s?.v).toBe(1);
    expect(s?.at).toBe("2026-11-09T12:00:00.000Z");
    expect(s?.accent).toBe("#1d428a");
  });

  it("rejects unknown kinds, outside links and missing titles", () => {
    expect(sanitizeShare({ ...base, kind: "virus" })).toBeNull();
    expect(sanitizeShare({ ...base, path: "https://evil.example" })).toBeNull();
    expect(sanitizeShare({ ...base, path: "//evil.example" })).toBeNull();
    expect(sanitizeShare({ ...base, title: "   " })).toBeNull();
    expect(sanitizeShare(null)).toBeNull();
  });

  it("clamps long text and caps lists", () => {
    const s = sanitizeShare({ ...base, title: "x".repeat(500), rows: Array.from({ length: 30 }, (_, i) => ({ label: `P${i}`, value: "10" })) });
    expect(s!.title.length).toBe(120);
    expect(s!.rows!.length).toBe(10);
  });

  it("only keeps exactly two sides and at least two trade columns", () => {
    expect(sanitizeShare({ ...base, sides: [{ name: "A" }] })!.sides).toBeUndefined();
    expect(sanitizeShare({ ...base, sides: [{ name: "A", score: 3 }, { name: "B" }] })!.sides![0]!.score).toBe("3");
    expect(sanitizeShare({ ...base, columns: [{ title: "A gets", rows: [] }] })!.columns).toBeUndefined();
    expect(sanitizeShare({ ...base, columns: [{ title: "A gets", rows: [] }, { title: "B gets", rows: [] }] })!.columns!.length).toBe(2);
  });

  it("drops bad images, colors, league ids and live ids", () => {
    const s = sanitizeShare({ ...base, image: "javascript:alert(1)", accent: "red", leagueId: "nope", live: { sport: "nba", gameId: "4 01; drop" } })!;
    expect(s.image).toBeUndefined();
    expect(s.accent).toBeUndefined();
    expect(s.leagueId).toBeUndefined();
    expect(s.live).toBeUndefined();
  });

  it("keeps valid card art and drops art missing what it draws", () => {
    const good = { kind: "player", spec: { name: "Curry", sport: "nba", tier: "gold", mint: 4 } };
    expect(sanitizeShare({ ...base, kind: "card", art: good })!.art?.kind).toBe("player");
    expect(sanitizeShare({ ...base, kind: "card", art: { kind: "player", spec: { name: "Curry" } } })!.art).toBeUndefined();
    expect(sanitizeShare({ ...base, kind: "card", art: { kind: "set", spec: { name: "x".repeat(7000), sport: "nba" } } })!.art).toBeUndefined();
  });
});

describe("helpers", () => {
  it("paths and images", () => {
    expect(safePath("/cards?view=binder")).toBe("/cards?view=binder");
    expect(safePath("/a b")).toBeNull();
    expect(safeImage("https://a.espncdn.com/x.png")).toBe("https://a.espncdn.com/x.png");
    expect(safeImage("http://a.com/x.png")).toBeNull();
  });
  it("preview and outside text", () => {
    expect(sharePreview({ kind: "boxscore", title: "Celtics 112, Knicks 104" })).toBe("Shared a box score: Celtics 112, Knicks 104");
    expect(shareOutsideText({ title: "T", subtitle: null, path: "/live/1" }, "https://bbsports.app/")).toBe("T\nhttps://bbsports.app/live/1");
  });
  it("league-private items need membership", () => {
    const id = "11111111-2222-3333-4444-555555555555";
    expect(canOpenShare({ leagueId: id }, [id.toUpperCase()])).toBe(true);
    expect(canOpenShare({ leagueId: id }, [])).toBe(false);
    expect(canOpenShare({}, [])).toBe(true);
  });
  it("live status", () => {
    expect(isLiveStatus("in")).toBe(true);
    expect(isLiveStatus("post")).toBe(false);
  });
});
