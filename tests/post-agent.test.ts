import { describe, expect, it } from "vitest";

import {
  allowedNumbers, blindSlots, bracketWeeks, drawBracket, gameDayTime, INFO_TEMPLATES, checkPost, easternToUtc, initials, lateWindowFor, lateWindowMs, normalizeSettings, ordinal, planDay, playBracket, seeded, spoils, summaryLine, teamAccent, teamColor, tradeStamp, writeFrom,
} from "../src/lib/post-agent";

describe("planDay", () => {
  it("plans 4 X posts and 5 TikToks (1 informative, no app spotlight while it is off) with unique slots", () => {
    for (const day of ["2026-12-13", "2026-12-14", "2026-12-16", "2026-12-19"]) {
      const p = planDay(day);
      expect(p.filter((x) => x.platform === "x")).toHaveLength(4);
      expect(p.filter((x) => x.platform === "tiktok")).toHaveLength(5);
      expect(p.filter((x) => (INFO_TEMPLATES as readonly string[]).includes(x.template)).map((x) => x.slot)).toEqual([14]);
      expect(p.filter((x) => x.template === "app-spotlight")).toEqual([]);
      expect(p.filter((x) => x.slot === 15 && x.platform === "tiktok")).toHaveLength(1);
      expect(new Set(p.map((x) => x.slot)).size).toBe(9);
      for (const x of p) expect(x.format).toBe(x.platform === "x" ? "image" : "video");
      for (const x of p) expect(x.time.endsWith(":00")).toBe(false);
    }
  });
  it("keeps Sunday TikToks out of 1-7 PM (the Sunday night breakdown is timed off its own kickoff)", () => {
    for (const x of planDay("2026-12-13").filter((p) => p.platform === "tiktok" && p.template !== "game-day")) {
      const h = Number(x.time.slice(0, 2));
      expect(h < 13 || h >= 19).toBe(true);
    }
  });
  it("keeps the fifth video an hour or more away from every other TikTok", () => {
    const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    // Mon night, Tue, Thu night, Sat with a 4:30 and an 8:15 kickoff, Sat with a 1:00, Sunday night, Christmas Friday.
    const days: Array<[string, string[]]> = [["2026-12-21", ["2026-12-22T01:15:00Z"]], ["2026-12-22", []], ["2026-12-24", ["2026-12-25T01:15:00Z"]], ["2026-12-26", ["2026-12-26T21:30:00Z"]],
      ["2026-12-19", ["2026-12-19T22:00:00Z", "2026-12-20T01:20:00Z"]], ["2026-12-27", ["2026-12-28T01:20:00Z"]], ["2026-12-25", ["2026-12-26T01:15:00Z"]]];
    for (const [day, games] of days) {
      const t = planDay(day, games).filter((p) => p.platform === "tiktok");
      const spot = t.find((p) => p.slot === 15)!;
      for (const o of t) if (o !== spot) expect(Math.abs(min(o.time) - min(spot.time)), `${day}: ${o.template} ${o.time} vs ${spot.time}`).toBeGreaterThanOrEqual(60);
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
  it("writes posts early enough for GitHub's longest gap, but never before a night game is over", () => {
    const hoursAhead = (day: string, time: string) => { const at = easternToUtc(day, time); return (Date.parse(at) - writeFrom(at)) / 3_600_000; };
    expect(hoursAhead("2026-12-23", "09:12")).toBe(12); // Wednesday
    expect(hoursAhead("2026-12-21", "20:36")).toBe(12); // Monday evening
    // Monday 9:12 AM would be written at 9:12 PM Sunday, mid-game: it waits for 1:30 AM and still has 7.7 hours.
    expect(hoursAhead("2026-12-21", "09:12")).toBeCloseTo(7.7, 1);
    expect(hoursAhead("2026-12-25", "09:12")).toBeCloseTo(7.7, 1);
  });
  it("lets the app spotlight go out late, and never an informative post", () => {
    expect(lateWindowFor("tiktok", "game-day")).toBe(20 * 60_000);
    expect(lateWindowFor("tiktok", "app-spotlight")).toBeGreaterThan(lateWindowFor("tiktok", "blind-rank"));
    expect(lateWindowFor("x", "take")).toBe(lateWindowMs("x"));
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
  // Eight men over ten weeks; each has his own bye, one is hurt for three weeks.
  const ten = Array.from({ length: 10 }, (_, i) => i + 1);
  const league = Array.from({ length: 8 }, (_, i) => new Map(ten.filter((w) => w !== i + 1 && !(i === 2 && w > 7)).map((w) => [w, ((i * 7 + w * 11) % 29) + i / 10])));
  it("plays a full 8-player bracket deterministically", () => {
    const a = drawBracket(league, ten, seeded(5))!;
    const b = drawBracket(league, ten, seeded(5))!;
    expect(a).toEqual(b);
    expect(a.log).toHaveLength(7);
    const final = a.log[6]!;
    expect(a.champ).toBe(final[5]);
    for (const [x, y, , px, py, w] of a.log) expect(w).toBe(px > py ? x : py > px ? y : Math.min(x, y));
  });
  it("draws weeks both played, one exception in about a fifth of the brackets, only in the first round, no week twice", () => {
    let withOne = 0;
    for (let s = 1; s <= 1500; s++) {
      const r = drawBracket(league, ten, seeded(s * 13))!;
      expect(new Set(r.log.map((g) => g[2])).size).toBe(7);
      const gaps = r.log.map(([x, y, w]) => [x, y].filter((p) => !league[p]!.has(w)));
      expect(gaps.filter((g) => g.length).length).toBeLessThanOrEqual(1);
      expect(gaps[6]).toEqual([]);
      // What the data says about it is what happened, and whoever played goes through.
      r.off.forEach((who, k) => { expect(gaps[k]).toEqual(who === null ? [] : [who]); if (who !== null) { expect(k).toBeLessThan(4); expect(r.log[k]![5]).not.toBe(who); } });
      if (gaps.some((g) => g.length)) withOne++;
    }
    expect(withOne / 1500).toBeGreaterThan(0.16);
    expect(withOne / 1500).toBeLessThan(0.24);
  });
  it("draws without looking at who wins: turned upside down, the same weeks come up in round one", () => {
    const all = Array.from({ length: 16 }, (_, i) => i + 1), season = Array.from({ length: 8 }, (_, i) => new Map(all.filter((w) => w !== i + 5).map((w) => [w, ((i * 7 + w * 11) % 29) + i / 10])));
    const flipped = season.map((m) => new Map([...m].map(([w, p]) => [w, 100 - p])));
    for (let s = 1; s <= 60; s++) expect(playBracket(flipped, all, seeded(s))!.log.slice(0, 4).map((g) => g[2])).toEqual(playBracket(season, all, seeded(s))!.log.slice(0, 4).map((g) => g[2]));
  });
  it("says it can't when the weeks run out, instead of using one twice", () => {
    expect(drawBracket(league, [1, 2, 3, 4, 5, 6], seeded(3))).toBeNull();
  });
  it("tells a bye from a man who was out, and a real 0.0 from both", () => {
    const teams = Array.from({ length: 20 }, (_, i) => `T${i}`), games = [1, 2, 3, 4, 5].flatMap((week) => teams.filter((_, i) => i % 2 === 0).map((home) => ({ week, home, away: `T${Number(home.slice(1)) + 1}` })).filter((g) => !(week === 2 && g.home === "T0")));
    const row = (w: number, ppr: number, team = "T0") => ({ w, ppr, team }) as never;
    const intel = { games, usage: { a: [row(1, 12), row(5, 8)], b: [row(1, 9)], c: [row(1, 5, "T4"), row(4, 6)] }, extra: { a: { snap: { 1: 80, 4: 55, 5: 70 }, rz: {}, gl: {} }, c: { snap: { 1: 60, 4: 66 }, rz: {}, gl: {} } } };
    const a = bracketWeeks({ id: "a", team: "T0" }, intel, 5);
    expect([...a.points].sort((x, y) => x[0] - y[0])).toEqual([[1, 12], [4, 0], [5, 8]]);   // week 4: on the field, no ball
    expect(a.why(2)).toBe("bye");
    expect(a.why(3)).toBe("out");
    // No snaps on record: nobody says "hurt".
    expect(bracketWeeks({ id: "b", team: "T0" }, intel, 5).why(3)).toBe("none");
    // He was traded after week 1: his old team's games count until then.
    expect(bracketWeeks({ id: "c", team: "T0" }, intel, 5).why(2)).toBe("out");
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
  it("runs every TikTok template at least once a week, three a day, no repeats in a day", () => {
    const days = ["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19"];
    const all = new Set<string>();
    const uses: Array<{ day: string; slot: number; template: string }> = [];
    for (const d of days) {
      const t = planDay(d, [], uses).filter((p) => p.platform === "tiktok" && p.slot <= 13);
      expect(t).toHaveLength(3);
      expect(new Set(t.map((x) => x.template)).size).toBe(3);
      t.forEach((x) => { all.add(x.template); uses.push({ day: d, slot: x.slot, template: x.template }); });
    }
    expect(all.size).toBeGreaterThanOrEqual(14);   // fifteen are on; the year bracket may have to wait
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

describe("no-AI writer", () => {
  const pl = (name: string, extra: Record<string, unknown> = {}) => ({ name, team: "SEA", pos: "WR", posRank: 7, ppg: 18.4, games: 13, last3: 22.1, thisWeekProj: 17.6, opponent: "KC", valueGrade: 81, seasonPoints: 239.2, injury: "healthy", ...extra });
  const FACTS: Record<string, { facts: Record<string, unknown>; tags: number; forbid?: string }> = {
    take: { tags: 1, facts: { ids: ["1"], call: "sell_high", player: pl("Jaxon Smith-Njigba"), week: 15, signals: [] } },
    take2: { tags: 1, facts: { ids: ["1"], call: "breakout", player: pl("Tai Felton", { last3: 11.2, ppg: 13.9 }), week: 15, signals: [] } },
    take3: { tags: 1, facts: { ids: ["1"], call: "buy_low", player: pl("Garrett Wilson", { last3: 9.1 }), week: 15, signals: [] } },
    list: { tags: 1, facts: { ids: ["1", "2", "3"], topic: "Waiver priorities", week: 15, players: [pl("Tai Felton", { note: null }), pl("Dillon Bell", { note: "Route share up to 91% the last two weeks" }), pl("Dawson Knox", { note: null, thisWeekProj: 9.4 })] } },
    list2: { tags: 1, facts: { ids: ["1", "2", "3"], topic: "Weekend winners", week: 14, players: [pl("A Guy", { lastWeekPoints: 31.5 }), pl("B Guy", { lastWeekPoints: 28.2 }), pl("C Guy", { lastWeekPoints: 26 })] } },
    trade: { tags: 1, facts: { ids: ["1", "2"], youGive: [pl("Jahmyr Gibbs")], youGet: [pl("Garrett Wilson"), pl("James Cook")], giveValue: 71, getValue: 44, verdict: "FLEECE", week: 15 } },
    moment: { tags: 1, facts: { ids: ["1"], key: "k", sport: "NBA", player: "Cooper Flagg", team: "DAL", statLine: { pts: 43 }, headline: "43 pts · 10 reb · 6 ast", why: "43-point double-double", bbScore: 90, result: "Final: IND 122, DAL 125" } },
    "fleece-or-fair": { tags: 3, facts: { ids: ["1", "2"], trades: [{ youGet: pl("Garrett Wilson"), youGive: pl("Jahmyr Gibbs"), getValue: 44, giveValue: 71, verdict: "FLEECE" }] } },
    "blind-rank": { tags: 3, facts: { ids: ["1"], position: "WR", players: [], placed: [{ name: "A", slot: 1 }, { name: "B", slot: 4 }, { name: "C", slot: 2 }, { name: "D", slot: 5 }, { name: "E", slot: 3 }], trueOrderByPpg: [] } },
    "random-week-bracket": { tags: 3, facts: { ids: ["1"], position: "RB", seeds: [], games: [{ week: 4, a: "Jahmyr Gibbs", aPoints: 30.7, b: "Chuba Hubbard", bPoints: 25.9, winner: "Jahmyr Gibbs" }], champion: "Jahmyr Gibbs" } },
    "random-year-bracket": { tags: 3, facts: { ids: [], position: "WR", since: 1999, seeds: [], games: [{ a: "Randy Moss", aYear: 2007, aSeasonPoints: 385.3, b: "Marvin Harrison", bYear: 2002, bSeasonPoints: 384.2, winner: "Randy Moss" }], champion: "Randy Moss" } },
    "guess-the-player": { tags: 3, forbid: "Chuba Hubbard", facts: { ids: ["1"], name: "Chuba Hubbard", team: "CAR", pos: "RB", seasonPoints: 303.5, positionRank: 3, ppg: 23.3, games: 13, college: "Oklahoma State", draft: "4th round" } },
    "perfect-season": { tags: 3, facts: { ids: [], goal: "17-0", games: 17, record: "16-1", projected: "15-2", perfect: false, losses: 1, result: "", picks: [{ slot: "QB", player: "Russell Wilson", from: "2019 Seattle Seahawks", line: "x" }, { slot: "RB", player: "Rashad Jennings", from: "2013 Oakland Raiders", line: "y" }] } },
  };
  it("writes every template so it passes the fact check, in every wording", async () => {
    const { writeWithoutAi } = await import("../src/lib/post-agent-writer");
    for (const [key, c] of Object.entries(FACTS)) {
      const template = key.replace(/\d$/, "") as Parameters<typeof checkPost>[0];
      for (let seed = 1; seed <= 60; seed++) {
        const out = writeWithoutAi(template, c.facts, seed);
        expect(checkPost(template, out, c.facts, c.tags), `${key} seed ${seed}: ${JSON.stringify(out)}`).toEqual([]);
        if (c.forbid) expect(spoils(String(out["caption"]), c.forbid)).toBe(false);
        if (key === "perfect-season") expect(String(out["caption"]), "the record would spoil the ending").not.toMatch(/16-1|perfect season\./i);
      }
    }
  });
  it("is the same post for the same seed, and varies across seeds", async () => {
    const { writeWithoutAi } = await import("../src/lib/post-agent-writer");
    const f = FACTS["take"]!.facts;
    expect(writeWithoutAi("take", f, 7)).toEqual(writeWithoutAi("take", f, 7));
    expect(new Set(Array.from({ length: 20 }, (_, i) => String(writeWithoutAi("take", f, i + 1)["hook"]))).size).toBeGreaterThan(2);
  });
  it("ends the blind rank with the last open slot", async () => {
    const { writeWithoutAi } = await import("../src/lib/post-agent-writer");
    expect((writeWithoutAi("blind-rank", FACTS["blind-rank"]!.facts, 3)["reactions"] as string[]).at(-1)).toBe("ONLY #3 LEFT");
  });
});

describe("TikTok batch 2", () => {
  it("writes a caption for every new template that passes the fact check and never names a hidden player", async () => {
    const { VIDEO_BUILDERS } = await import("../src/lib/post-agent-videos");
    const { input } = await import("./post-agent-videos/fixture");
    const { writeWithoutAi } = await import("../src/lib/post-agent-writer");
    // The informative four need a richer week (roster %, shares, injuries): tests/post-agent-videos/info.test.ts.
    for (const mod of VIDEO_BUILDERS.filter((m) => !(INFO_TEMPLATES as readonly string[]).includes(m.id))) {
      let built = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const r = mod.build(input(seed));
        if ("fail" in r) continue;
        built++;
        for (let w = 1; w <= 8; w++) {
          const out = writeWithoutAi(mod.id as Parameters<typeof checkPost>[0], r.facts, seed * 31 + w);
          expect(checkPost(mod.id as Parameters<typeof checkPost>[0], out, r.facts, 3), `${mod.id} ${seed}/${w}: ${JSON.stringify(out)}`).toEqual([]);
          for (const name of r.forbid ?? []) expect(spoils(String(out["caption"]), name), `${mod.id} names ${name}`).toBe(false);
        }
      }
      expect(built, mod.id).toBeGreaterThan(0);
    }
  });
  it("rebuilds a real game's touches to the exact PPR total (Smith-Njigba, Week 14: 42.1)", async () => {
    const { replayFromRows, fromOwnGoal, yardsIn } = await import("../src/lib/post-agent-replay");
    const row = (seq: number, play_type: string, text: string, yard_line: string) => ({ sequence: seq, period: 3, clock: "1:00", team: "SEA", play_type, text, athlete_role: "receiving", yard_line });
    const plays = replayFromRows([
      row(1, "Pass Reception", "pass short left to J.Smith-Njigba to NYG 29 for 17 yards", "NYG 46"),
      row(2, "Pass Incompletion", "pass incomplete short right to J.Smith-Njigba", "NYG 12"),
      row(3, "Pass Reception", "pass short left to J.Smith-Njigba to SEA 46 for 12 yards", "SEA 34"),
      row(4, "Pass Reception", "pass to J.Smith-Njigba to NYG 18 for 9 yards", "NYG 27"),
      row(5, "Passing Touchdown", "pass short right to J.Smith-Njigba for 11 yards, TOUCHDOWN.", "NYG 11"),
      row(6, "Pass Reception", "pass short left to J.Smith-Njigba pushed ob at NYG 36 for 15 yards", "SEA 49"),
      row(7, "Passing Touchdown", "pass short left to J.Smith-Njigba for 18 yards, TOUCHDOWN.", "NYG 18"),
      row(8, "Passing Touchdown", "pass deep left to J.Smith-Njigba for 89 yards, TOUCHDOWN.", "SEA 11"),
    ], "SEA");
    expect(plays).toHaveLength(7);
    expect(Math.round(plays.reduce((a, p) => a + p.pts, 0) * 10) / 10).toBe(42.1);
    expect(plays.at(-1)).toMatchObject({ from: 11, yards: 89, td: true, kind: "rec" });
    expect(fromOwnGoal("NYG 46", "SEA")).toBe(54);
    expect(yardsIn("up the middle for no gain")).toBe(0);
    expect(yardsIn("right guard for -1 yards")).toBe(-1);
    expect(replayFromRows([{ ...row(1, "Rush", "run for 40 yards. PENALTY ... NULLIFIED", "SEA 20"), athlete_role: "rushing" }], "SEA")).toEqual([]);
  });
});

describe("settings and summary", () => {
  it("is off until turned on", () => {
    expect(normalizeSettings(null).enabled).toBe(false);
    expect(normalizeSettings({ enabled: true, platforms: ["x", "nope"] })).toEqual({ enabled: true, xChannel: "", tiktokChannel: "", platforms: ["x"], gameOpen: false, perDay: 5, trialFrom: "" });
  });
  it("writes the nightly line", () => {
    expect(summaryLine({ posted: 6, dropped: 1, failed: 0, queued: 0 }, 6)).toBe("6 posted, 1 dropped (didn't clear the bar). Tap to see them.");
  });
});

describe("postCast (admin list)", () => {
  it("finds the players and teams in a post's facts, once each, in order", async () => {
    const { postCast } = await import("../src/lib/post-agent");
    expect(postCast({ playerA: { name: "Drake London" }, playerB: { name: "Parker Washington" }, players: [{ name: "Drake London" }] })).toEqual(["Drake London", "Parker Washington"]);
    expect(postCast({ away: "Bears", home: "Bills", players: [{ name: "Josh Allen", team: "BUF" }] })).toEqual(["Bears", "Bills", "Josh Allen"]);
    expect(postCast(null)).toEqual([]);
    expect(postCast({ list: Array.from({ length: 20 }, (_, i) => ({ name: `P${i}` })) })).toHaveLength(8);
  });
});
