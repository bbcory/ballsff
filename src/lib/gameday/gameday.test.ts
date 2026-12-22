import { describe, expect, it } from "vitest";
import { nbaPowers, nflPowers } from "../../../scripts/gameday/powers";
import { gamedayCore } from "./core.server";
import { RECENT_HIGHLIGHTS, visibleHighlights } from "@/lib/whats-new";
import { memoryStore, newMemory } from "./memory-store";
import { TEAM_POWER } from "./power";
import { canMeet, decide, isPreseason, monthBefore, rankOf, ratingMove, seasonPay, softReset, type Beat, type Report } from "./ranked";

const T0 = Date.parse("2027-02-10T18:00:00Z");
const beat = (s: number, a: number, b: number): Beat => ({ at: T0 + s * 1000, s: [a, b] });
const rep = (s: number, a: number, b: number, x: Partial<Report> = {}): Report => ({ at: T0 + s * 1000, s: [a, b], ...x });
const judge = (o: { beats?: [Beat | null, Beat | null]; reports?: [Report | null, Report | null] }, at: number) => decide({ started: T0, beats: o.beats ?? [null, null], reports: o.reports ?? [null, null] }, T0 + at * 1000);

describe("ranks", () => {
  it("climb through three divisions a tier, with 0-99 points in each", () => {
    expect(rankOf(1000)).toMatchObject({ name: "Silver II", points: 0 });
    expect(rankOf(949)).toMatchObject({ name: "Bronze I", points: 98 });
    expect(rankOf(600)).toMatchObject({ name: "Bronze III", points: 0 });
    expect(rankOf(1100).name).toBe("Gold III");
    expect(rankOf(1549).name).toBe("Diamond I");
    expect(rankOf(1600)).toMatchObject({ name: "Elite", points: 100, div: 0 });
    let last = -1;
    for (let r = 600; r < 1700; r++) {
      const k = rankOf(r);
      const n = ["bronze", "silver", "gold", "platinum", "diamond", "elite"].indexOf(k.tier) * 1000 + (3 - k.div) * 100 + k.points;
      if (k.div) expect(n).toBeGreaterThanOrEqual(last);
      last = n;
    }
  });
  it("pay more for a win with the weaker team, and cost more for a loss with the stronger", () => {
    const even = { rating: 1100, power: 80 };
    const up = (mine: number, theirs: number) => ratingMove({ rating: 1100, power: mine }, { rating: 1100, power: theirs }, 1, false);
    const down = (mine: number, theirs: number) => ratingMove({ rating: 1100, power: mine }, { rating: 1100, power: theirs }, 0, false);
    expect(up(80, 80)).toBe(16);
    expect(up(72, 86)).toBeGreaterThan(up(80, 80));
    expect(up(86, 72)).toBeLessThan(up(80, 80));
    expect(down(86, 72)).toBeLessThan(down(80, 80));
    expect(down(72, 86)).toBeGreaterThan(down(80, 80));
    expect(ratingMove(even, { rating: 400, power: 60 }, 1, false)).toBeGreaterThanOrEqual(4);
    expect(ratingMove({ rating: 602, power: 80 }, even, 0, false)).toBe(-2);
  });
  it("the server's team strengths match the league files the games use", () => {
    expect(TEAM_POWER.nfl).toEqual(nflPowers());
    expect(TEAM_POWER.nba).toEqual(nbaPowers());
  });
  it("search widens with the wait", () => {
    expect(canMeet({ rating: 1000, waited: 0 }, { rating: 1200, waited: 0 })).toBe(false);
    expect(canMeet({ rating: 1000, waited: 0 }, { rating: 1200, waited: 20 })).toBe(true);
    expect(canMeet({ rating: 700, waited: 46 }, { rating: 1700, waited: 0 })).toBe(true);
  });
  it("seasons", () => {
    expect(monthBefore("2027-01")).toBe("2026-12");
    expect(monthBefore("2027-02", 3)).toBe("2026-11");
    expect(isPreseason("2027-01", "2027-01")).toBe(true);
    expect(isPreseason("2027-02", "2027-01")).toBe(false);
    expect(isPreseason("2027-02", null)).toBe(true);
    expect(softReset(1400)).toBe(1200);
    expect(seasonPay(1000, false)).toBe(100);
    expect(seasonPay(1600, true)).toBe(2000);
  });
});

describe("who won", () => {
  it("both phones agree", () => expect(judge({ reports: [rep(600, 21, 14), rep(601, 21, 14)] }, 602)).toEqual({ done: true, winner: 0, score: [21, 14], why: "final" }));
  it("a tie is a tie", () => expect(judge({ reports: [rep(600, 7, 7), rep(601, 7, 7)] }, 602)).toMatchObject({ winner: null, why: "final" }));
  it("two phones that disagree move nobody", () => {
    expect(judge({ reports: [rep(600, 21, 14), rep(601, 14, 21)] }, 602)).toMatchObject({ why: "void" });
    expect(judge({ reports: [rep(600, 21, 14), rep(601, 21, 14, { dispute: true })] }, 602)).toMatchObject({ why: "void" });
  });
  it("quitting is a loss, even when ahead", () => expect(judge({ beats: [beat(100, 14, 0), beat(100, 14, 0)], reports: [rep(101, 14, 0, { quit: true }), null] }, 101)).toMatchObject({ winner: 1, why: "forfeit" }));
  it("quitting after the final whistle doesn't change the score", () => expect(judge({ reports: [rep(600, 21, 14), rep(601, 21, 14, { quit: true })] }, 602)).toMatchObject({ winner: 0, why: "final" }));
  it("you can't claim they left while the server still hears them", () => {
    const x = { beats: [beat(100, 0, 7), beat(98, 0, 7)] as [Beat, Beat], reports: [rep(101, 0, 7, { left: true }), null] as [Report, null] };
    expect(judge(x, 102)).toEqual({ done: false });
    expect(judge(x, 124)).toMatchObject({ winner: 0, why: "forfeit" });
  });
  it("a game the other never turned up for counts for nobody", () => expect(judge({ beats: [beat(40, 0, 0), null], reports: [rep(40, 0, 0, { left: true }), null] }, 41)).toMatchObject({ why: "void" }));
  it("both saying the other left counts for nobody", () => expect(judge({ beats: [beat(90, 0, 0), beat(90, 0, 0)], reports: [rep(100, 0, 0, { left: true }), rep(100, 0, 0, { left: true })] }, 101)).toMatchObject({ why: "void" }));
  it("one phone's word stands only if the other's last score backs it up", () => {
    const one = (score: [number, number], theirs: Beat | null) => judge({ beats: [beat(598, ...score), theirs], reports: [rep(600, ...score), null] }, 660);
    expect(judge({ beats: [beat(598, 21, 14), beat(598, 21, 14)], reports: [rep(600, 21, 14), null] }, 610)).toEqual({ done: false });
    expect(one([21, 14], beat(598, 21, 14))).toMatchObject({ winner: 0, why: "final" });
    expect(one([21, 14], beat(598, 7, 14))).toMatchObject({ why: "void" });
    expect(one([21, 14], beat(500, 7, 14))).toMatchObject({ winner: 0, why: "forfeit" });
    expect(one([14, 21], beat(598, 14, 21))).toMatchObject({ winner: 1, why: "final" });
    expect(one([21, 14], null)).toMatchObject({ why: "void" });
  });
  it("both phones gone: whoever left first loses, or nobody if they went together", () => {
    expect(judge({ beats: [beat(100, 0, 7), beat(200, 0, 7)] }, 300)).toEqual({ done: false });
    expect(judge({ beats: [beat(100, 7, 0), beat(200, 7, 0)] }, 600)).toMatchObject({ winner: 1, why: "forfeit" });
    expect(judge({ beats: [beat(195, 7, 0), beat(200, 7, 0)] }, 600)).toMatchObject({ why: "void" });
  });
});

function world() {
  const m = newMemory();
  let t = T0;
  const core = gamedayCore(memoryStore(m, () => t), () => t);
  const go = (s: number) => (t += s * 1000);
  const play = async (a: string, b: string, score: [number, number], ta = 0, tb = 0) => {
    let r = await core.find(a, "nfl", "ranked", ta);
    for (let i = 0; i < 20 && r.status !== "active"; i++) {
      go(3);
      r = await core.find(b, "nfl", "ranked", tb);
      if (r.status !== "active") await core.find(a, "nfl", "ranked", ta);
    }
    expect(r.status).toBe("active");
    await core.beat(a, r.id, [0, 0]);
    await core.beat(b, r.id, [0, 0]);
    go(300);
    await core.report(a, r.id, { s: score });
    const end = await core.report(b, r.id, { s: score });
    go(60);
    return end;
  };
  return { m, core, go, play, at: () => t, set: (iso: string) => (t = Date.parse(iso)) };
}

describe("the queue", () => {
  it("pairs two people, once, and neither can start a second game", async () => {
    const w = world();
    expect((await w.core.find("a", "nfl", "ranked", 1)).status).toBe("lobby");
    w.go(2);
    const b = await w.core.find("b", "nfl", "ranked", 2);
    expect(b).toMatchObject({ status: "active", seat: 1, teams: [1, 2], names: ["a", "b"] });
    const a = await w.core.find("a", "nfl", "ranked", 1);
    expect(a).toMatchObject({ id: b.id, status: "active", seat: 0 });
    expect((await w.core.find("b", "nba", "casual", 3)).id).toBe(b.id);
  });
  it("only pairs people in the same sport and queue, and skips a phone that stopped listening", async () => {
    const w = world();
    await w.core.find("a", "nfl", "ranked", 1);
    expect((await w.core.find("b", "nfl", "casual", 1)).status).toBe("lobby");
    expect((await w.core.find("c", "nba", "ranked", 1)).status).toBe("lobby");
    w.go(20);
    expect((await w.core.find("d", "nfl", "ranked", 1)).status).toBe("lobby");
  });
  it("two people already waiting far apart meet once the search has widened", async () => {
    const w = world();
    w.m.ranks.push({ user_id: "b", sport: "nfl", season: "2027-02", rating: 1500, peak: 1500, games: 20, need: 5, placed: true, wins: 15, losses: 5, draws: 0, streak: 2 });
    await w.core.find("a", "nfl", "ranked", 1);
    w.go(1);
    let on = false;
    let waited = 0;
    for (let s = 0; s < 60 && !on; s += 3, waited = s) {
      const [x, y] = [await w.core.find("a", "nfl", "ranked", 1), await w.core.find("b", "nfl", "ranked", 1)];
      on = x.status === "active" || y.status === "active";
      w.go(3);
    }
    expect(on).toBe(true);
    expect(waited).toBeGreaterThan(30);
    expect(w.m.matches.filter((r) => r.status === "active")).toHaveLength(1);
    expect(w.m.matches.filter((r) => r.status === "lobby")).toHaveLength(0);
  });
  it("stops pairing the same two people all day", async () => {
    const w = world();
    for (let i = 0; i < 5; i++) await w.play("a", "b", [7, 0]);
    await w.core.find("a", "nfl", "ranked", 1);
    expect((await w.core.find("b", "nfl", "ranked", 1)).status).toBe("lobby");
  });
  it("cancelling closes your room", async () => {
    const w = world();
    const r = await w.core.find("a", "nfl", "ranked", 1);
    await w.core.leave("a", r.id, [0, 0]);
    expect((await w.core.home("a", true)).room).toBeNull();
    expect((await w.core.find("b", "nfl", "ranked", 1)).status).toBe("lobby");
  });
});

describe("ranked games", () => {
  it("move both players once, place you after five, and pay the first three a day", async () => {
    const w = world();
    const first = await w.play("a", "b", [14, 7]);
    expect(first.result).toMatchObject({ winner: 0, why: "final", rated: true, paid: 10, me: { from: 1000, left: 4 } });
    for (let i = 0; i < 3; i++) await w.play("a", "b", [14, 7]);
    expect((await w.core.home("a", true)).ranks.nfl).toMatchObject({ rank: null, left: 1, wins: 4 });
    await w.play("a", "b", [14, 7]);
    const h = await w.core.home("a", true);
    expect(h.ranks.nfl.rank?.name).toMatch(/Gold|Platinum/);
    expect(h.ranks.nfl).toMatchObject({ wins: 5, losses: 0, streak: 5, left: 0 });
    expect(h.recent).toHaveLength(5);
    expect(h.recent[0]).toMatchObject({ foe: "b", won: true, score: [14, 7] });
    expect(w.m.paid.filter((p) => p.user === "a").map((p) => p.amount)).toEqual([20, 20, 20]);
    const board = await w.core.board("b", "nfl");
    expect(board.rows.map((r) => r.name)).toEqual(["a", "b"]);
    expect(board.you?.place).toBe(2);
  });
  it("quitting loses and pays nothing; the other side wins at once", async () => {
    const w = world();
    await w.core.find("a", "nfl", "ranked", 1);
    w.go(1);
    const r = await w.core.find("b", "nfl", "ranked", 1);
    const out = await w.core.leave("a", r.id, [21, 0]);
    expect(out?.result).toMatchObject({ winner: 1, why: "forfeit" });
    expect(await w.core.beat("b", r.id, [21, 0])).toEqual({ status: "done" });
    expect((await w.core.home("b", true)).ranks.nfl.wins).toBe(1);
    expect((await w.core.home("a", true)).ranks.nfl.losses).toBe(1);
    expect(w.m.paid.map((p) => p.user)).toEqual(["b"]);
  });
  it("casual and friend games never touch a rank", async () => {
    const w = world();
    await w.core.find("a", "nba", "casual", 1);
    w.go(1);
    const r = await w.core.find("b", "nba", "casual", 1);
    await w.core.report("a", r.id, { s: [50, 40] });
    expect((await w.core.report("b", r.id, { s: [50, 40] })).result).toMatchObject({ rated: false, me: null, winner: 0 });
    expect(w.m.ranks).toHaveLength(0);
  });
  it("strangers can't read, report or leave your game", async () => {
    const w = world();
    const r = await w.core.find("a", "nfl", "ranked", 1);
    await expect(w.core.get("x", r.id)).rejects.toThrow();
    await expect(w.core.report("x", r.id, { s: [1, 0] })).rejects.toThrow();
    expect(await w.core.leave("x", r.id, [0, 0])).toBeNull();
    expect((await w.core.get("a", r.id)).status).toBe("lobby");
  });
});

describe("friends", () => {
  it("make a room, change the rules, join with the code", async () => {
    const w = world();
    const r = await w.core.make("a", "nfl", 3);
    expect((await w.core.make("a", "nfl", 4)).code).toBe(r.code);
    expect((await w.core.settings("a", r.id, { rules: { drives: 5 } })).rules.drives).toBe(5);
    expect(await w.core.peek("b", r.code.toLowerCase())).toMatchObject({ sport: "nfl", host: "a", yours: false });
    const j = await w.core.join("b", r.code, 9);
    expect(j).toMatchObject({ status: "active", seat: 1, teams: [4, 9] });
    expect(j.rules.drives).toBe(5);
    await expect(w.core.join("c", r.code, 1)).rejects.toThrow(/already joined/);
    await expect(w.core.settings("a", r.id, { quarter: 5 })).rejects.toThrow();
  });
  it("a queue room can't be joined with its code", async () => {
    const w = world();
    const r = await w.core.find("a", "nfl", "ranked", 3);
    await expect(w.core.join("b", r.code, 1)).rejects.toThrow("No game with that code.");
  });
  it("an old invite still finds the newer room", async () => {
    const w = world();
    const old = await w.core.make("a", "nba", 3);
    w.go(26 * 60);
    const next = await w.core.make("a", "nba", 3);
    expect(next.id).not.toBe(old.id);
    expect((await w.core.join("b", old.code, 1)).id).toBe(next.id);
  });
});

describe("seasons", () => {
  const field = (w: ReturnType<typeof world>, season: string, n: number) => {
    for (let i = 0; i < n; i++) w.m.ranks.push({ user_id: `p${i}`, sport: "nfl", season, rating: 1600 - i * 100, peak: 1600, games: i === 1 ? 9 : 20, need: 5, placed: true, wins: 12, losses: 8, draws: 0, streak: 0 });
  };
  it("close once, crown a champion, and pay by rank", async () => {
    const w = world();
    w.m.launch = "2027-01";
    field(w, "2027-02", 5);
    w.set("2027-03-01T05:30:00Z");
    expect(await w.core.closeSeasons()).toBe(0);
    w.set("2027-03-01T12:00:00Z");
    expect(await w.core.closeSeasons(2)).toBe(2);
    expect(await w.core.closeSeasons(20)).toBe(2);
    expect(await w.core.closeSeasons(20)).toBe(0);
    // p1 played nine games: one short.
    expect(w.m.results.map((r) => [r.user_id, r.place, r.points, r.champion])).toEqual([["p0", 1, 2000, true], ["p2", 2, 700, false], ["p3", 3, 400, false], ["p4", 4, 200, false]]);
    expect(w.m.items).toEqual([["p0", "title_gd_champ_nfl"]]);
    expect(w.m.paid.reduce((s, p) => s + p.amount, 0)).toBe(3300);
    expect(w.m.seasons[0]).toMatchObject({ done: true, champion: "p0" });
    expect(await w.core.titles("p0")).toEqual([{ sport: "nfl", season: "February 2027" }]);
    // The new month starts them halfway back, with three placement games.
    expect((await w.core.home("p0", true)).ranks.nfl).toMatchObject({ rating: 1300, rank: null, left: 3 });
    // Until they place again, the badge is last season's.
    expect((await w.core.badges("p0"))[0]).toMatchObject({ season: "February 2027", rank: { name: "Elite" } });
  });
  it("the launch month is a preseason: placings, no champion, nothing paid", async () => {
    const w = world();
    w.m.launch = "2027-02";
    field(w, "2027-02", 3);
    w.set("2027-03-02T12:00:00Z");
    await w.core.closeSeasons();
    expect(w.m.results.every((r) => !r.champion && r.points === 0)).toBe(true);
    expect(w.m.paid).toHaveLength(0);
    expect(w.m.items).toHaveLength(0);
    expect((await w.core.home("p0", true)).season.preseason).toBe(false);
  });
});

describe("nothing about it leaks before launch", () => {
  it("What's New keeps the Rebuild, Gameday and moved-games lines back until the switch is on", () => {
    const hidden = RECENT_HIGHLIGHTS.filter((l) => !visibleHighlights(RECENT_HIGHLIGHTS, true, false).includes(l));
    expect(hidden).toHaveLength(3);
    expect(visibleHighlights(RECENT_HIGHLIGHTS, true, false).some((l) => /gameday|franchise in football|jump in/i.test(l))).toBe(false);
    expect(visibleHighlights(RECENT_HIGHLIGHTS, true, true)).toHaveLength(RECENT_HIGHLIGHTS.length);
  });
});
