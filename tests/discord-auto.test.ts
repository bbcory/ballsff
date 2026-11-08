import { describe, expect, it } from "vitest";
import { announcementPost, highlightKey, pickStartSit, pullPost, rankingsPost, sundayRecap, sweatAlerts, waiversPost, weeklyDue, type BoardPlayer, type SweatGame } from "../src/lib/discord-auto";

const p = (id: string, pos: string, week: number, ppg = week, extra: Partial<BoardPlayer> = {}): BoardPlayer =>
  ({ id, name: `P${id}`, pos, team: "KC", injury: "", week, ppg, ros: week * 8, opp: "BUF", ...extra });

describe("weeklyDue", () => {
  it("opens each post in its window", () => {
    expect(weeklyDue({ weekday: 2, hour: 8 }).waivers).toBe(false);
    expect(weeklyDue({ weekday: 2, hour: 9 }).waivers).toBe(true);
    expect(weeklyDue({ weekday: 3, hour: 12 }).rankings).toBe(true);
    expect(weeklyDue({ weekday: 4, hour: 12 }).startSit).toBe(true);
    expect(weeklyDue({ weekday: 0, hour: 13 }).startSit).toBe(false);
  });
});

describe("Lab posts", () => {
  it("ranks the top 12 per position", () => {
    const players = Array.from({ length: 20 }, (_, i) => p(String(i), "RB", 20 - i));
    const post = rankingsPost(players, 9, 2026)!;
    expect(post.key).toBe("rankings:2026:9");
    const rb = post.payload.embeds![0]!.fields!.find((f) => f.name === "RB")!;
    expect(rb.value.split("\n")).toHaveLength(12);
    expect(rb.value.startsWith("1. P0 (KC) 20.0")).toBe(true);
  });
  it("skips empty waivers", () => {
    expect(waiversPost([], 9, 2026)).toBeNull();
    expect(waiversPost([{ player: p("1", "WR", 12), rostered: 22, note: "targets up" }], 9, 2026)?.payload.embeds![0]!.fields![0]!.value).toContain("22% rostered");
  });
  it("starts fringe players with soft matchups and sits stars facing tough ones", () => {
    const wrs = Array.from({ length: 34 }, (_, i) => p(`w${i}`, "WR", 30 - i * 0.5, 30 - i * 0.5));
    const rostered: Record<string, number> = { w0: 99 };
    const rank = (x: BoardPlayer) => (x.id === "w16" ? 3 : x.id === "w0" ? 30 : 15);
    wrs[0] = { ...wrs[0]!, week: 20, ppg: 30 };
    const { starts, sits } = pickStartSit(wrs, rostered, rank, () => "why");
    expect(starts.map((s) => s.player.id)).toEqual(["w16"]);
    expect(sits.map((s) => s.player.id)).toEqual(["w0"]);
  });
});

describe("Sunday Sweat", () => {
  const g = (over: Partial<SweatGame>): SweatGame => ({
    externalId: "1", gameDate: "2026-11-08", status: "in", period: 4, clock: "1:45", statusDetail: "",
    home: { code: "KC", name: "Chiefs", score: 20 }, away: { code: "BUF", name: "Bills", score: 17 }, ...over,
  });
  it("alerts late one-score games, overtime and finals once each", () => {
    expect(sweatAlerts([g({})]).map((x) => x.key)).toEqual(["sweat:late:1"]);
    expect(sweatAlerts([g({ clock: "5:00" })])).toHaveLength(0);
    expect(sweatAlerts([g({ period: 5, clock: "8:00" })]).map((x) => x.key)).toEqual(["sweat:ot:1"]);
    const fin = sweatAlerts([g({ status: "post" })])[0]!;
    expect(fin.payload.embeds![0]!.title).toBe("Final: Chiefs 20, Bills 17");
    expect(fin.payload.embeds![0]!.description).toBe("Decided by 3.");
  });
  it("recaps Sunday only when every game is final", () => {
    const a = g({ status: "post" });
    const b = g({ externalId: "2", status: "in", home: { code: "NE", name: "Patriots", score: 3 }, away: { code: "NYJ", name: "Jets", score: 31 } });
    expect(sundayRecap("2026-11-08", [a, b])).toBeNull();
    const post = sundayRecap("2026-11-08", [a, { ...b, status: "post" }])!;
    expect(post.payload.embeds![0]!.description).toContain("**NYJ 31**, NE 3");
    expect(post.payload.embeds![0]!.fields![1]!.value).toContain("by 28");
  });
});

describe("pulls and announcements", () => {
  it("names the collector and the serial", () => {
    const post = pullPost({ id: "x", username: "cory", finishLabel: "Molten", name: "Patrick Mahomes", team: "KC", finalScore: "KC 27, BUF 24", serial: 3, printRun: 25, setName: "Series 1" });
    expect(post.payload.embeds![0]!.title).toBe("Molten pull: Patrick Mahomes · 3/25");
    expect(post.payload.embeds![0]!.description).toContain("**cory**");
  });
  it("keys a highlight by its text and titles it from the first clause", () => {
    const line = "Binder rankings: every binder now has a Binder Value. | /cards";
    expect(highlightKey(line)).toBe(highlightKey("Binder rankings: every binder now has a Binder Value. | /other"));
    const post = announcementPost(line);
    expect(post.payload.embeds![0]!.title).toBe("New: Binder rankings");
    expect(post.payload.embeds![0]!.url).toBe("https://bbsports.app/cards");
  });
});
