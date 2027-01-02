import { describe, expect, it } from "vitest";

import { addDays, checkPost, easternToUtc, lateWindowFor, normalizeSettings, planDay, QUEUE_AHEAD_MS, BUFFER_QUEUE_CAP } from "../src/lib/post-agent";
import { FILMS, fillCaption, freshFilms, type Film } from "../src/lib/post-agent-films";
import { scorePosts, type Measured } from "../src/lib/post-agent-learn";
import { dayTimes, HOURS, hourValues, trialVerdict, videosOn, type TrialPost } from "../src/lib/post-agent-schedule";

const MON = "2027-01-04";
const week = Array.from({ length: 42 }, (_, i) => addDays(MON, i));
const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const sunday = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay() === 0;
const tiktoks = (day: string, videos: 5 | 7, film = false) => planDay(day, [], [], undefined, { videos, film }).filter((p) => p.platform === "tiktok");

describe("a day's plan", () => {
  it("has five or seven videos, at different slots and times at least an hour apart on weekdays", () => {
    for (const day of week) for (const videos of [5, 7] as const) {
      const t = tiktoks(day, videos);
      expect(t).toHaveLength(videos);
      expect(new Set(t.map((p) => p.slot)).size).toBe(videos);
      expect(new Set(t.map((p) => p.template)).size).toBe(videos);
      const at = t.map((p) => min(p.time)).sort((a, b) => a - b);
      if (!sunday(day)) for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!, `${day} ${videos}`).toBeGreaterThanOrEqual(60);
    }
  });
  it("gives a fresh film one promo slot, and a normal video without one; the spotlight is off", () => {
    for (const day of week) {
      expect(tiktoks(day, 5, true).filter((p) => p.template === "promo-film")).toHaveLength(1);
      expect(tiktoks(day, 5).filter((p) => p.template === "promo-film")).toHaveLength(0);
      expect(tiktoks(day, 5, true).filter((p) => p.template === "app-spotlight")).toHaveLength(0);
    }
  });
  it("puts the two promo videos at the two best hours, except on the days every hour takes a turn", () => {
    const values = { "22:24": 0.5, "10:44": 0.4 };
    // Two days in three they are first; the third day rotates.
    for (const day of week) {
      if (Math.round(Date.parse(`${day}T12:00:00Z`) / 86_400_000) % 3 === 0) continue;
      expect(dayTimes(day, "13:24", 4, values).slice(0, 2), day).toEqual(["22:24", "10:44"]);
    }
  });
  it("tries the other hours evenly", () => {
    const seen = new Map<string, number>();
    for (let i = 0; i < 420; i++) for (const t of dayTimes(addDays(MON, i), "13:24", 4)) seen.set(t, (seen.get(t) ?? 0) + 1);
    const others = ["10:44", "16:12", "18:48", "22:24"].map((h) => seen.get(h)!);
    expect(Math.max(...others) - Math.min(...others)).toBeLessThanOrEqual(5);
    expect(Math.min(...others)).toBeGreaterThan(420 / 3);
  });
  it("never asks Buffer to hold more than its free plan allows, even at seven a day with the X posts", () => {
    for (const day of week) {
      const at = planDay(day, [], [], undefined, { videos: 7, film: true }).map((p) => Date.parse(easternToUtc(day, p.time)));
      for (const t of at) expect(at.filter((o) => o >= t && o <= t + QUEUE_AHEAD_MS).length).toBeLessThanOrEqual(BUFFER_QUEUE_CAP);
    }
  });
});

describe("what an hour reaches", () => {
  const post = (time: string, views: number): Measured => ({ template: "blind-rank", text: "", time, readings: { 3: [views, 6] } });
  it("moves only on consistent numbers", () => {
    const usual = Array.from({ length: 10 }, () => post("16:12", 100));
    const one = hourValues(scorePosts([...usual, post("22:24", 400)]));
    const many = hourValues(scorePosts([...usual, ...Array.from({ length: 10 }, () => post("22:24", 200))]));
    expect(one["22:24"]!).toBeLessThan(0.2);
    expect(many["22:24"]!).toBeGreaterThan(many["16:12"]!);
  });
});

describe("five or seven", () => {
  const from = "2027-01-04";
  const s = { perDay: 5 as const, trialFrom: from };
  it("takes turns by week and goes back afterwards", () => {
    expect([0, 7, 14, 21, 28].map((d) => videosOn(addDays(from, d), s))).toEqual([5, 7, 5, 7, 5]);
    expect(videosOn(addDays(from, 7), s, "stop")).toBe(5);
    expect(videosOn(addDays(from, 40), { perDay: 7, trialFrom: "" })).toBe(7);
  });
  const posts = (views7: number): TrialPost[] => Array.from({ length: 28 }, (_, d) => d).flatMap((d) => {
    const seven = Math.floor(d / 7) % 2 === 1;
    return Array.from({ length: seven ? 7 : 5 }, () => ({ day: addDays(from, d), readings: { 3: [seven ? views7 : 200, 6] as [number, number] } }));
  });
  it("stops early when a video clearly gets less", () => {
    expect(trialVerdict(posts(100), from, addDays(from, 18)).state).toBe("stop");
    expect(trialVerdict(posts(190), from, addDays(from, 18)).state).toBe("running");
  });
  it("keeps seven only when nothing is lost and the day gains", () => {
    expect(trialVerdict(posts(190), from, addDays(from, 32)).state).toBe("keep7");
    expect(trialVerdict(posts(150), from, addDays(from, 32)).state).toBe("keep5");
    expect(trialVerdict([], "", from).state).toBe("off");
  });
});

describe("promo films", () => {
  const films: Film[] = [{ id: "a", file: "a.mp4", captions: ["x"] }, { id: "b", file: "b.mp4", captions: ["y"] }];
  it("go out once each, then again only after weeks", () => {
    expect(freshFilms(films, [], MON).map((f) => f.id)).toEqual(["a", "b"]);
    expect(freshFilms(films, [{ film: "a", day: MON }], addDays(MON, 1)).map((f) => f.id)).toEqual(["b"]);
    const both = [{ film: "a", day: addDays(MON, 3) }, { film: "b", day: MON }];
    expect(freshFilms(films, both, addDays(MON, 20))).toEqual([]);
    expect(freshFilms(films, both, addDays(MON, 60)).map((f) => f.id)).toEqual(["b", "a"]);
  });
  it("say whether the game is open", () => {
    expect(fillCaption("{When}. It's {when}.", false)).toBe("Coming soon. It's coming soon.");
    expect(fillCaption("{When} to play.", true)).toBe("Available now to play.");
    expect(normalizeSettings({}).gameOpen).toBe(false);
    expect(lateWindowFor("tiktok", "promo-film")).toBe(4 * 3_600_000);
  });
  it("have captions that pass the wording rules, and ids used once", () => {
    expect(new Set(FILMS.map((f) => f.id)).size).toBe(FILMS.length);
    for (const f of FILMS) for (const c of f.captions) for (const open of [false, true]) {
      // (The job's facts for a film hold its own caption, so the numbers said in it are allowed.)
      expect(checkPost("promo-film", { caption: fillCaption(c, open) }, { n: [17, 99], say: c }, 3), f.id).toEqual([]);
    }
  });
});
