/**
 * App Spotlight (social/templates/app-spotlight): once a day, one feature of the app being used for real.
 *
 * Added Dec 23, 2026 (Cory: "once a day do some kind of promotional video for the app like highlight a feature").
 * The words are picked here; the screens are recorded by the render job from the live, signed-out app minutes
 * before the video is made (scripts/post-render/capture.mjs), so every round shown is a new, real one. It plays like a
 * game, not an ad: each question stops long enough to answer before the tap.
 *
 * Only features anyone can open without signing in. Never anything behind a switch (Rebuild and Gameday aren't
 * public). A new feature needs a recording in capture.mjs and an entry here.
 */
import type { BuildInput, BuildResult } from "./shared";
import { pick, seeded } from "./shared";

export const id = "app-spotlight";
export const offseason = true;

export type SpotFeature = "higher" | "rank" | "spin" | "prospects";
interface Spot { name: string; what: string; hooks: string[]; ask: string[]; colors: [string, string] }

export const SPOTS: Record<SpotFeature, Spot> = {
  higher: {
    name: "HIGHER OR LOWER", what: "Higher or Lower, a game in the app: two players, one number hidden, one miss ends the run",
    hooks: ["One miss ends it. How far do you get?", "Everybody misses one of these", "You think you know ball?"],
    ask: ["How long is your streak?", "How many did you get right?"], colors: ["#6d28d9", "#0f1f5c"],
  },
  rank: {
    name: "BLIND LADDER", what: "a blind ranking game in the app: five players come one at a time and each is locked into a spot before the next shows",
    hooks: ["Rank them without seeing who's next", "5 players. No take-backs.", "Save the top spot or use it now?"],
    ask: ["Would you beat that order?", "Who did you have first?"], colors: ["#0f766e", "#0b1b4d"],
  },
  spin: {
    name: "SPIN DRAFT", what: "a draft game in the app: every round is a random team from a random year and you take one player from it",
    hooks: ["Random team. Random year. Draft one.", "Build a team from random years", "Who are you taking from this team?"],
    ask: ["What would your team score?", "Beat that team?"], colors: ["#b45309", "#3b0a45"],
  },
  prospects: {
    name: "PROSPECT BOARD", what: "the app's rookie prospect board: every draft prospect graded, with a full page on each one",
    hooks: ["Next year's rookies, already graded", "Your league mates aren't ready for this", "Know the rookies before your league does"],
    ask: ["Who's your top rookie?", "Which rookie do you want?"], colors: ["#be123c", "#1e1b4b"],
  },
};

/** What each weekday shows (Sunday = 0). Football gets the days people are thinking about football. */
export const SPOT_WEEK: Array<[SpotFeature, "nfl" | "nba"]> = [
  ["spin", "nfl"], ["higher", "nfl"], ["rank", "nfl"], ["prospects", "nfl"], ["higher", "nba"], ["rank", "nba"], ["spin", "nfl"],
];

export function build(input: BuildInput): BuildResult {
  const rand = seeded(input.seed);
  const [feature, sport] = SPOT_WEEK[new Date(`${input.day}T12:00:00Z`).getUTCDay()]!;
  const s = SPOTS[feature];
  const hook = pick(s.hooks, rand)!, ask = pick(s.ask, rand)!;
  return {
    data: {
      episode: input.episode, feature, sport, name: s.name, hook, ask, colors: s.colors,
      cta: "Free on the App Store", cta_sub: "Search BB Sports and Fantasy",
    },
    facts: { ids: [], feature, sport, what: s.what, hook, ask },
    ask: `This is "App Spotlight", a TikTok that shows the BB Sports app being used: ${s.what}. The video opens on "${hook}".
caption: the TikTok caption, max 300 characters. Challenge people to play along and answer in the comments, then say in a few words that it's free in the BB Sports app. Don't say how the round in the video turned out. Up to three hashtags at the end.`,
  };
}

export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { name: string; hook: string; ask: string; cta: string; cta_sub: string };
  return [d.name, d.hook, d.ask, d.cta, d.cta_sub];
}
