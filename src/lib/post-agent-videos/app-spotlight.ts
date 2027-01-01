/**
 * App Spotlight (social/templates/app-spotlight): once a day, one part of the app being used for real.
 *
 * The words are picked here; the screens are recorded by the render job from the live, signed-out app minutes
 * before the video is made (scripts/post-render/capture.mjs), so every round shown is a new, real one. It plays like a
 * game, not an ad: each question stops long enough to answer before the tap.
 *
 * Dec 26, 2026: walked a day at a time through SPOT_ORDER (12 features) instead of 4 on a weekly loop. A feature that
 * comes back does it in its next sport. Look (background, colors, ending) changes
 * on its own cycles, so a feature that returns doesn't look the same either.
 *
 * Only what anyone can open without signing in. Never anything behind a switch (Rebuild and Gameday aren't
 * public). A new feature needs a recording in capture.mjs, an entry here and a place in SPOT_ORDER.
 */
import type { BuildInput, BuildResult } from "./shared";
import { pick, seeded } from "./shared";

export const id = "app-spotlight";
export const offseason = true;

export type SpotFeature =
  | "higher" | "rank" | "spin" | "prospects" | "builder" | "perfect" | "path" | "mystery" | "match"
  | "trade" | "body" | "injuries" | "bbscore" | "compare" | "mock" | "leaders" | "game";
export type SpotSport = "nfl" | "nba" | "mlb" | "nhl";
interface Spot {
  name: string; what: string;
  /** Printed over the first screen: two lines of about 20 letters. */
  hooks: readonly string[];
  /** On the last card and in the caption. */
  ask: readonly string[];
  /** The caption's first line when AI isn't writing it. */
  lines: readonly string[];
  /** The sports it takes turns in. */
  sports: readonly SpotSport[];
  colors: ReadonlyArray<readonly [string, string]>;
  /** A tool, not a game ("play it" would be wrong). */
  tool?: true;
}

export const SPOTS: Record<SpotFeature, Spot> = {
  higher: {
    name: "HIGHER OR LOWER", what: "Higher or Lower, a game in the app: two players, one number hidden, one miss ends the run",
    hooks: ["One miss ends it. How far do you get?", "Everybody misses one of these", "You think you know ball?"],
    ask: ["How long is your streak?", "How many did you get right?"],
    lines: ["Two players, one number hidden. One miss ends the run.", "Higher or lower. Sounds easy until the third one."],
    sports: ["nfl", "nba"], colors: [["#6d28d9", "#0f1f5c"], ["#a21caf", "#1e1b4b"]],
  },
  rank: {
    name: "BLIND LADDER", what: "a blind ranking game in the app: five players come one at a time and each is locked into a spot before the next shows",
    hooks: ["Rank them without seeing who's next", "5 players. No take-backs.", "Save the top spot or use it now?"],
    ask: ["Would you beat that order?", "Who did you have first?"],
    lines: ["5 players, one at a time, and you can't move anyone once he's placed.", "Rank them blind, then see how wrong you were."],
    sports: ["nfl", "nba"], colors: [["#0f766e", "#0b1b4d"], ["#0369a1", "#3b0764"]],
  },
  spin: {
    name: "SPIN DRAFT", what: "a draft game in the app: every round is a random team from a random year and you take one player from it",
    hooks: ["Random team. Random year. Draft one.", "Build a team from random years", "Who are you taking from this team?"],
    ask: ["What would your team score?", "Beat that team?"],
    lines: ["Every round is a random team from a random year. Take one player and live with it.", "Random team, random year, one pick a round."],
    sports: ["nfl"], colors: [["#b45309", "#3b0a45"], ["#c2410c", "#172554"]],
  },
  prospects: {
    name: "PROSPECT BOARD", what: "the app's rookie prospect board: every draft prospect graded, with a full page on each one",
    hooks: ["Next year's rookies, already graded", "Your league mates aren't ready for this", "Know the rookies before your league does"],
    ask: ["Who's your top rookie?", "Which rookie do you want?"],
    lines: ["Every draft prospect graded, with the full read on each one.", "The rookies your league will be fighting over, already ranked."],
    sports: ["nfl"], colors: [["#be123c", "#1e1b4b"], ["#9d174d", "#0c4a6e"]], tool: true,
  },
  builder: {
    name: "BUILD A BALLER", what: "Build a Baller, a game in the app: spin real players and take one skill from each to build your own",
    hooks: ["Take one skill from every player", "Whose best skill are you taking?", "Build the perfect player"],
    ask: ["What overall would you get?", "Could you build a 99?"],
    lines: ["Spin real players and take one skill from each. That's your guy.", "One skill per player. Pick wrong early and you're stuck with it."],
    sports: ["nba", "nfl"], colors: [["#1d4ed8", "#0f172a"], ["#0e7490", "#312e81"]],
  },
  perfect: {
    name: "PERFECT SEASON", what: "Perfect Season, a game in the app: spin real teams from real years, draft one player from each, then play the whole season",
    hooks: ["Can you go undefeated?", "Draft a team. Don't lose a game.", "One player per team. Go unbeaten."],
    ask: ["What record would you get?", "Could you go undefeated?"],
    lines: ["Spin a real team, take one player, fill the board. Then see if you can go undefeated.", "Real teams, real years, one player from each. Then you play the season."],
    sports: ["nba", "nfl"], colors: [["#15803d", "#052e16"], ["#b45309", "#14532d"]],
  },
  path: {
    name: "CAREER PATH", what: "Career Path, a game in the app: you see every team a player was on, in order, and have to name him",
    hooks: ["Name him from his teams", "Only his teams. Who is he?", "You know this career"],
    ask: ["Did you get him?", "How fast did you get him?"],
    lines: ["Every team he played for, in order. No name, no stats.", "You've watched this guy for years. Can you name him from his teams?"],
    // (Not football: its careers are often a cornerback or a third-string back nobody could name.)
    sports: ["nba", "mlb"], colors: [["#0369a1", "#0f172a"], ["#7c2d12", "#1e1b4b"]],
  },
  mystery: {
    name: "MYSTERY PLAYER", what: "Mystery Player, a game in the app: guess names, see which facts match, and find him in 8 guesses",
    hooks: ["8 guesses. Who is it?", "Find him before you run out", "Every wrong guess is a clue"],
    ask: ["How many guesses would you need?", "Did you get him?"],
    lines: ["8 guesses. Every wrong name tells you a little more.", "Guess a player, see what matches, narrow it down."],
    sports: ["nfl", "nba", "nhl"], colors: [["#92400e", "#1c1917"], ["#4c1d95", "#111827"]],
  },
  match: {
    name: "STAT MATCH", what: "Stat Match, a game in the app: six players, six real numbers, put each one where he goes",
    hooks: ["6 players. 6 numbers. Match them.", "Whose number is that?", "Can you get all 6?"],
    ask: ["How many of the 6 did you have?", "Which one fooled you?"],
    lines: ["Six players, six real numbers. Put them together.", "Six players, six numbers, two checks."],
    sports: ["nfl", "nba"], colors: [["#5b21b6", "#0b1b4d"], ["#be185d", "#1e1b4b"]],
  },
  trade: {
    name: "TRADE CALCULATOR", what: "the app's free trade calculator: put in a trade and see what share of the value you'd be getting",
    hooks: ["Are you getting robbed in this trade?", "Check it before you accept it", "Who wins this trade?"],
    ask: ["Would you take it?", "What trade are you checking first?"],
    lines: ["Put in both sides and see who's getting the better end.", "Before you hit accept, find out what you're really getting."],
    sports: ["nfl"], colors: [["#047857", "#0f172a"], ["#b91c1c", "#1e1b4b"]], tool: true,
  },
  body: {
    name: "BODY MAP", what: "the app's 3D injury map: a body you can turn, red where players are hurt, tap a spot to see everyone hurt there",
    hooks: ["Every injury in the league, on one body", "See where everybody is hurt", "The whole injury report in 3D"],
    ask: ["Anybody on your team in there?", "Who are you waiting on?"],
    lines: ["The whole league's injury report on a 3D body. Tap a spot to see who's out.", "Turn it, tap it, see everyone who's hurt there."],
    sports: ["nfl", "nba"], colors: [["#991b1b", "#0b1324"], ["#1e3a8a", "#450a0a"]], tool: true,
  },
  injuries: {
    name: "INJURY REPORT", what: "the app's injury report: every player's status, what the injury is and when he's expected back",
    hooks: ["When is he coming back?", "Check this before you set your lineup", "Every injury. Every return date."],
    ask: ["Who are you waiting on?", "Who do you need back?"],
    lines: ["What the injury is and when he's expected back, for everybody.", "Stop searching for injury news one player at a time."],
    sports: ["nfl", "nba"], colors: [["#b91c1c", "#111827"], ["#c2410c", "#0f172a"]], tool: true,
  },
  bbscore: {
    name: "BB SCORE", what: "BB Score, the app's grade out of 100 for every player's game, with the best games of all time ranked",
    hooks: ["The best game ever played was...", "Every game graded out of 100", "Who had the best game ever?"],
    ask: ["Who did you have at number 1?", "Whose game is missing?"],
    lines: ["Every player, every game, one score out of 100.", "The best single games ever, ranked. Go argue about it."],
    sports: ["nfl", "nba"], colors: [["#a16207", "#1c1917"], ["#0f766e", "#1e1b4b"]], tool: true,
  },
  compare: {
    name: "COMPARE", what: "the app's player compare: any two players in any season, every stat side by side",
    hooks: ["Settle it. Any player, any year.", "Prime against prime. Who wins?", "End the argument"],
    ask: ["Who are you putting in?", "Did the right one win?"],
    lines: ["Any two players, any two seasons, every stat side by side.", "Put his best year up against anybody's."],
    sports: ["nba", "nfl"], colors: [["#7c3aed", "#082f49"], ["#0891b2", "#4c0519"]], tool: true,
  },
  mock: {
    name: "MOCK DRAFT", what: "the app's mock draft: every pick with the reason for it, and a grade for every team",
    hooks: ["Who does your team take?", "Your team's next first-rounder", "Every team's draft, already graded"],
    ask: ["Do you like your team's pick?", "Who should they take instead?"],
    lines: ["Every pick, the reason for it, and a grade for your team's whole class.", "See who your team takes, and why."],
    sports: ["nfl"], colors: [["#1e40af", "#064e3b"], ["#9f1239", "#0f172a"]], tool: true,
  },
  leaders: {
    name: "STAT LEADERS", what: "the app's stat leaders: every category, charted, and you can search any name",
    hooks: ["Who's leading the league right now?", "Name the league leader. Go.", "You sure you know who's first?"],
    ask: ["Which one surprised you?", "Did you have him first?"],
    lines: ["Every stat, every leader, all in one spot.", "Passing, rushing, receiving. Who's on top right now?"],
    sports: ["nfl"], colors: [["#166534", "#1e1b4b"], ["#075985", "#3f0d12"]], tool: true,
  },
  game: {
    name: "GAME PAGE", what: "the app's game pages: the score by quarter, the leaders, and every play you missed",
    hooks: ["Missed the game? Do this.", "The whole game in 30 seconds", "Every play you slept through"],
    ask: ["Which game did you miss?", "Who do you follow every night?"],
    lines: ["The score, the leaders and every play, in one page.", "Fell asleep before it ended? The whole game's right here."],
    sports: ["nba", "nfl"], colors: [["#b45309", "#0c0a09"], ["#4338ca", "#022c22"]], tool: true,
  },
};

/**
 * One a day, back to the top after the last. Picked Dec 26, 2026 from what the account's own TikToks did in their
 * first ten days: ones with a random draw and a result at the end (Perfect Season, Blind Rank, the bracket, birthday
 * picks) averaged 500 views and 10 seconds watched; the ones that read out information (start/sit, intel, waivers,
 * game breakdowns) averaged 175 and 4. So: things you can play along with or argue about. The two strongest go twice
 * a round, in a different sport each time.
 */
export const SPOT_ORDER: readonly SpotFeature[] = [
  "perfect", "compare", "builder", "path", "trade", "rank", "bbscore", "perfect", "mystery", "body", "higher", "spin", "rank", "match",
];
/** Can be recorded, but a list on a screen: left out of the rotation. Add one to SPOT_ORDER to bring it back. */
export const SPOT_BENCH: readonly SpotFeature[] = ["prospects", "injuries", "mock", "leaders", "game"];
/** A fantasy football tool makes no sense once the season is over: the game that goes out instead. */
const OFF_SEASON: Partial<Record<SpotFeature, SpotFeature>> = { trade: "higher" };
const START = Date.UTC(2026, 11, 27);
/** How many looks build.py has. */
export const BACKDROPS = 5, ENDINGS = 3;

/** The feature and sport for a day. `ahead` looks that many places further down the list (the spare). */
export function spotFor(day: string, ahead = 0): { feature: SpotFeature; sport: SpotSport } {
  const n = Math.max(0, Math.round((Date.parse(`${day}T00:00:00Z`) - START) / 86_400_000)) + ahead;
  const month = Number(day.slice(5, 7));
  const at = n % SPOT_ORDER.length, feature0 = SPOT_ORDER[at]!;
  // How many times it has been up before, so each time is the next sport.
  const each = SPOT_ORDER.filter((f) => f === feature0).length;
  let feature = feature0, turn = Math.floor(n / SPOT_ORDER.length) * each + SPOT_ORDER.slice(0, at).filter((f) => f === feature0).length;
  // The NFL's own numbers stand still from mid-January to September.
  if (month >= 2 && month <= 8 && OFF_SEASON[feature]) { feature = OFF_SEASON[feature]!; turn++; }
  const sports = SPOTS[feature].sports.filter((s) => !(feature === "body" || feature === "injuries" || feature === "game") || s !== "nfl" || month >= 9 || month === 1);
  return { feature, sport: sports[turn % sports.length] ?? "nba" };
}

export function spotOf(feature: string, sport: string, seed: number, episode: number, choose?: (options: readonly string[]) => string | undefined) {
  const s = SPOTS[feature as SpotFeature];
  if (!s) return null;
  const rand = seeded(seed);
  const drawn = pick([...s.hooks], rand)!, ask = pick([...s.ask], rand)!;
  // Openings that were watched more come up more often (post-agent-learn.ts).
  const hook = choose?.(s.hooks) ?? drawn;
  return {
    data: {
      episode, feature, sport, name: s.name, hook, ask, colors: [...s.colors[episode % s.colors.length]!], backdrop: episode % BACKDROPS, ending: episode % ENDINGS,
      cta: "Free on the App Store", cta_sub: "Search BB Sports and Fantasy",
    },
    facts: { ids: [], feature, sport, what: s.what, hook, ask },
    tool: Boolean(s.tool), what: s.what, hook,
  };
}

export function build(input: BuildInput): BuildResult {
  const { feature, sport } = spotFor(input.day);
  const s = spotOf(feature, sport, input.seed, input.episode, input.choose)!;
  // If the app's screen has changed and can't be recorded, the feature half the list away goes out instead.
  let ahead = Math.floor(SPOT_ORDER.length / 2);
  while (spotFor(input.day, ahead).feature === feature) ahead++;
  const spare = spotFor(input.day, ahead);
  return {
    data: { ...s.data, spare: { ...spare, seed: input.seed + 1 } },
    facts: s.facts,
    ask: `This is "App Spotlight", a TikTok that shows the BB Sports app being used: ${s.what}. The video opens on "${s.hook}".
caption: the TikTok caption, max 300 characters. ${s.tool ? "Say what it does for them in plain words and ask something they'd answer in the comments" : "Challenge people to play along and answer in the comments"}, then say in a few words that it's free in the BB Sports app. Don't say how the video turned out. Up to three hashtags at the end.`,
  };
}

export function onScreen(data: Record<string, unknown>): string[] {
  const d = data as { name: string; hook: string; ask: string; cta: string; cta_sub: string };
  return [d.name, d.hook, d.ask, d.cta, d.cta_sub];
}
