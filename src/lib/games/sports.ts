/**
 * Which sports Games covers, what each game is called in each sport, and the
 * roster each Perfect Season draft fills. A sport is listed only when its full
 * player history is loaded (see scripts/games-data); the rest stay out rather
 * than run on partial data.
 */

export type GameSport = "nba" | "nfl" | "mlb" | "nhl" | "wnba" | "ncaaf" | "ncaam" | "ncaaw";
/** Sports with a shipped pack (public/games-data), in the order the app shows them. */
export const GAME_SPORTS: readonly GameSport[] = ["nba", "nfl", "mlb", "nhl", "wnba", "ncaaf", "ncaam", "ncaaw"];

export type GameKey =
  | "perfect"
  | "builder"
  | "duel"
  | "mystery"
  | "grid"
  | "path"
  | "chain"
  | "higher"
  | "match"
  | "rank";

export const GAME_KEYS: readonly GameKey[] = ["perfect", "builder", "duel", "mystery", "grid", "path", "chain", "higher", "match", "rank"];

/** Games that have a Daily (same puzzle for everyone, counts for streaks). */
export const DAILY_GAMES: readonly GameKey[] = ["perfect", "mystery", "grid", "path", "chain", "higher", "match", "rank"];

export interface SlotDef {
  key: string;
  label: string;
  /** Positions that can fill it (pack position codes). Empty = anyone. */
  fits: readonly string[];
}

/** Sports that share a strength model and stat layout. */
export type SportFamily = "hoops" | "football" | "hockey" | "baseball";

export interface SportGames {
  sport: GameSport;
  family: SportFamily;
  label: string;
  /** Regular-season length the Perfect Season chases. */
  seasonGames: number;
  /** "82-0", "17-0"… */
  perfectName: string;
  /** Playoff series lengths (best-of), first round to final. The playoff name counts the wins they need. */
  playoffSeries: readonly number[];
  /** Regular-season win share that gets a team into the playoffs (the season is followed by the playoffs only above it). */
  playoffLine: number;
  /** Name of each playoff round, first to last. */
  playoffRounds: readonly string[];
  /** Perfect Season roster slots in draft order of display. */
  slots: readonly SlotDef[];
  /** A coach is the last spin (only where coaching data exists). */
  coach: boolean;
  /** Word for a season in this sport ("2016-17" style for winter sports). */
  splitYear: boolean;
  /** Builder versions in this sport. */
  builders: readonly { key: string; label: string; blurb: string }[];
  /** Typical points per team per game, for score lines in the ticker. */
  teamPoints: number;
  /** One game's margin spread (points) and home edge, for the sim. */
  sigma: number;
  home: number;
}

const NBA_SLOTS: SlotDef[] = [
  { key: "PG", label: "PG", fits: ["PG"] },
  { key: "SG", label: "SG", fits: ["SG"] },
  { key: "SF", label: "SF", fits: ["SF"] },
  { key: "PF", label: "PF", fits: ["PF"] },
  { key: "C", label: "C", fits: ["C"] },
  { key: "6", label: "6th", fits: [] },
];

const NFL_SLOTS: SlotDef[] = [
  { key: "QB", label: "QB", fits: ["QB"] },
  { key: "RB", label: "RB", fits: ["RB"] },
  { key: "WR1", label: "WR", fits: ["WR"] },
  { key: "WR2", label: "WR", fits: ["WR"] },
  { key: "TE", label: "TE", fits: ["TE"] },
  { key: "FLEX", label: "Flex", fits: ["RB", "WR", "TE"] },
  { key: "EDGE", label: "Rusher", fits: ["EDGE"] },
  { key: "DB", label: "DB", fits: ["DB"] },
];

const COLLEGE_HOOPS_SLOTS: SlotDef[] = [
  { key: "G1", label: "G", fits: ["PG", "SG"] },
  { key: "G2", label: "G", fits: ["PG", "SG"] },
  { key: "F1", label: "F", fits: ["SF", "PF"] },
  { key: "F2", label: "F", fits: ["SF", "PF"] },
  { key: "C", label: "C", fits: ["C"] },
  { key: "6", label: "6th", fits: [] },
];

const MARCH: readonly string[] = ["Round of 64", "Round of 32", "Sweet 16", "Elite Eight", "Final Four", "National championship"];

export const SPORT_GAMES: Record<GameSport, SportGames> = {
  nba: {
    sport: "nba",
    family: "hoops",
    label: "NBA",
    seasonGames: 82,
    perfectName: "82-0",
    playoffSeries: [7, 7, 7, 7],
    playoffLine: 0.52,
    playoffRounds: ["First round", "Conference semis", "Conference finals", "NBA Finals"],
    slots: NBA_SLOTS,
    coach: false,
    splitYear: true,
    builders: [{ key: "baller", label: "Build a Baller", blurb: "Ten skills from ten spins" }],
    teamPoints: 110,
    sigma: 12,
    home: 2.5,
  },
  wnba: {
    sport: "wnba",
    family: "hoops",
    label: "WNBA",
    seasonGames: 44,
    perfectName: "44-0",
    playoffSeries: [3, 5, 7],
    playoffLine: 0.5,
    playoffRounds: ["First round", "Semifinals", "WNBA Finals"],
    slots: [
      { key: "G1", label: "G", fits: ["PG", "SG"] },
      { key: "G2", label: "G", fits: ["PG", "SG"] },
      { key: "F1", label: "F", fits: ["SF", "PF"] },
      { key: "F2", label: "F", fits: ["SF", "PF"] },
      { key: "C", label: "C", fits: ["C"] },
      { key: "6", label: "6th", fits: [] },
    ],
    coach: false,
    splitYear: false,
    builders: [{ key: "baller", label: "Build a Baller", blurb: "Ten skills from ten spins" }],
    teamPoints: 80,
    sigma: 11,
    home: 2.5,
  },
  nfl: {
    sport: "nfl",
    family: "football",
    label: "NFL",
    seasonGames: 17,
    perfectName: "17-0",
    playoffSeries: [1, 1, 1],
    playoffLine: 0.59,
    playoffRounds: ["Divisional round", "Conference title game", "Super Bowl"],
    slots: NFL_SLOTS,
    coach: true,
    splitYear: false,
    builders: [
      { key: "qb", label: "Build a QB", blurb: "Arm, touch, legs, nerve" },
      { key: "rb", label: "Build a Back", blurb: "Vision, power, burst, hands" },
      { key: "wr", label: "Build a Wideout", blurb: "Hands, speed, routes, YAC" },
    ],
    teamPoints: 22,
    sigma: 13.5,
    home: 1.8,
  },
  mlb: {
    sport: "mlb",
    family: "baseball",
    label: "MLB",
    seasonGames: 162,
    perfectName: "162-0",
    playoffSeries: [5, 7, 7],
    playoffLine: 0.54,
    playoffRounds: ["Division Series", "League Championship Series", "World Series"],
    slots: [
      { key: "C", label: "C", fits: ["C"] },
      { key: "1B", label: "1B", fits: ["1B"] },
      { key: "2B", label: "2B", fits: ["2B"] },
      { key: "3B", label: "3B", fits: ["3B"] },
      { key: "SS", label: "SS", fits: ["SS"] },
      { key: "OF1", label: "OF", fits: ["OF"] },
      { key: "OF2", label: "OF", fits: ["OF"] },
      { key: "OF3", label: "OF", fits: ["OF"] },
      { key: "SP1", label: "SP", fits: ["SP"] },
      { key: "SP2", label: "SP", fits: ["SP"] },
      { key: "RP", label: "RP", fits: ["RP"] },
    ],
    coach: false,
    splitYear: false,
    builders: [
      { key: "slugger", label: "Build a Slugger", blurb: "Contact, eye, pop, wheels" },
      { key: "ace", label: "Build an Ace", blurb: "Stuff, control, durability" },
    ],
    teamPoints: 4.5,
    sigma: 4.3,
    home: 0.2,
  },
  nhl: {
    sport: "nhl",
    family: "hockey",
    label: "NHL",
    seasonGames: 82,
    perfectName: "82-0-0",
    playoffSeries: [7, 7, 7, 7],
    playoffLine: 0.55,
    playoffRounds: ["First round", "Second round", "Conference final", "Stanley Cup Final"],
    slots: [
      { key: "C", label: "C", fits: ["C"] },
      { key: "LW", label: "LW", fits: ["L", "R"] },
      { key: "RW", label: "RW", fits: ["L", "R"] },
      { key: "D1", label: "D", fits: ["D"] },
      { key: "D2", label: "D", fits: ["D"] },
      { key: "G", label: "G", fits: ["G"] },
    ],
    coach: false,
    splitYear: true,
    builders: [{ key: "skater", label: "Build a Skater", blurb: "Hands, shot, motor, grit" }],
    teamPoints: 3,
    sigma: 2.3,
    home: 0.2,
  },
  ncaaf: {
    sport: "ncaaf",
    family: "football",
    label: "CFB",
    seasonGames: 12,
    perfectName: "12-0",
    playoffSeries: [1, 1, 1],
    playoffLine: 0.8,
    playoffRounds: ["Playoff quarterfinal", "Playoff semifinal", "National championship"],
    slots: [
      { key: "QB", label: "QB", fits: ["QB"] },
      { key: "RB", label: "RB", fits: ["RB"] },
      { key: "WR1", label: "WR", fits: ["WR"] },
      { key: "WR2", label: "WR", fits: ["WR"] },
      { key: "TE", label: "TE", fits: ["TE"] },
      { key: "FLEX", label: "Flex", fits: ["RB", "WR", "TE"] },
      { key: "DEF", label: "Defense", fits: ["DEF"] },
    ],
    coach: false,
    splitYear: false,
    builders: [
      { key: "qb", label: "Build a QB", blurb: "Arm, touch, legs, nerve" },
      { key: "rb", label: "Build a Back", blurb: "Vision, power, burst, hands" },
      { key: "wr", label: "Build a Wideout", blurb: "Hands, speed, scoring" },
    ],
    teamPoints: 28,
    sigma: 16,
    home: 2.5,
  },
  ncaam: {
    sport: "ncaam",
    family: "hoops",
    label: "CBB",
    seasonGames: 32,
    perfectName: "32-0",
    playoffSeries: [1, 1, 1, 1, 1, 1],
    playoffLine: 0.66,
    playoffRounds: MARCH,
    slots: COLLEGE_HOOPS_SLOTS,
    coach: false,
    splitYear: true,
    builders: [{ key: "baller", label: "Build a Baller", blurb: "Ten skills from ten spins" }],
    teamPoints: 72,
    sigma: 11,
    home: 3.2,
  },
  ncaaw: {
    sport: "ncaaw",
    family: "hoops",
    label: "WCBB",
    seasonGames: 32,
    perfectName: "32-0",
    playoffSeries: [1, 1, 1, 1, 1, 1],
    playoffLine: 0.66,
    playoffRounds: MARCH,
    slots: COLLEGE_HOOPS_SLOTS,
    coach: false,
    splitYear: true,
    builders: [{ key: "baller", label: "Build a Baller", blurb: "Ten skills from ten spins" }],
    teamPoints: 68,
    sigma: 12,
    home: 3.2,
  },
};

export const GAME_INFO: Record<GameKey, { name: string; short: string; blurb: string; steps: [string, string, string] }> = {
  perfect: {
    name: "Perfect Season",
    short: "Perfect",
    blurb: "Spin a team and a season, draft one player per spot, play the year.",
    steps: ["The board reveals a random team and season.", "Draft one player from that roster into an open spot.", "Fill every spot, then play the season. Can you go unbeaten?"],
  },
  builder: {
    name: "Build-a-Player",
    short: "Builder",
    blurb: "Spin a player, steal one of his skills, repeat, then sim the season.",
    steps: ["A random player-season lands with his skill ratings.", "Take one skill into an open slot. You have 3 passes.", "Your finished player plays a season (or a whole career)."],
  },
  duel: {
    name: "Build-a-Player 1v1",
    short: "1v1",
    blurb: "One wheel, two builders. A skill you take is gone for your rival.",
    steps: ["Ten spins, the same player for both of you.", "Take turns claiming skills. Taken skills are locked.", "Both builds play a seven-game series."],
  },
  mystery: {
    name: "Mystery Player",
    short: "Mystery",
    blurb: "Eight guesses to name the hidden player from the clue tiles.",
    steps: ["Guess any player.", "Green tiles match, yellow are close, arrows say higher or lower.", "Name him in eight guesses."],
  },
  grid: {
    name: "Grid",
    short: "Grid",
    blurb: "Nine squares, nine players who fit both clues. Rarer is better.",
    steps: ["Each square sits under a column clue and beside a row clue.", "Name a player who fits both. Each player once.", "Nine guesses. Rare answers score better."],
  },
  path: {
    name: "Career Path",
    short: "Path",
    blurb: "Name the player from his teams, in order.",
    steps: ["You see a career's teams, in order, with years.", "Guess the player. Misses reveal more clues.", "Fewer clues, more points."],
  },
  chain: {
    name: "Teammate Chain",
    short: "Chain",
    blurb: "Link two players through teammates in as few links as you can.",
    steps: ["Two players who never played together.", "Add teammates to build a chain from one to the other.", "Fewest links wins."],
  },
  higher: {
    name: "Higher or Lower",
    short: "Hi/Lo",
    blurb: "Who had more? One miss ends the run.",
    steps: ["Two player-seasons, one stat.", "Is the hidden number higher or lower?", "Keep the streak going."],
  },
  match: {
    name: "Stat Match",
    short: "Match",
    blurb: "Match six players to six stat lines.",
    steps: ["Six players, six numbers from one stat.", "Drag each player to his number.", "Two checks to get them all."],
  },
  rank: {
    name: "Blind Rank",
    short: "Rank",
    blurb: "Lock five players into 1 to 5 before you see who's next.",
    steps: ["A category, then five players one at a time.", "Lock each into a slot before the next appears.", "The true order is revealed. Exact slots score."],
  },
};

/** Regular-season wins a team needs to reach the playoffs. */
export function playoffCut(sport: GameSport): number {
  const cfg = SPORT_GAMES[sport];
  return Math.ceil(cfg.playoffLine * cfg.seasonGames);
}

/** Wins a perfect playoff run needs (a top seed's bye in the NFL, so three games; the First Four and wild-card rounds are skipped). */
export function playoffWins(sport: GameSport): number {
  return SPORT_GAMES[sport].playoffSeries.reduce((n, best) => n + Math.ceil(best / 2), 0);
}

/** "98-0", "20-0"… the name of an unbeaten regular season plus playoffs. */
export function playoffName(sport: GameSport): string {
  return `${SPORT_GAMES[sport].seasonGames + playoffWins(sport)}-0`;
}

/** "2016-17" for split-year sports, "2016" otherwise. The stored season is the year it ended (NBA) or started (NFL/WNBA). */
export function seasonLabel(sport: GameSport, season: number): string {
  if (!SPORT_GAMES[sport].splitYear) return String(season);
  return `${season - 1}-${String(season).slice(-2)}`;
}

export function familyOf(sport: GameSport): SportFamily {
  return SPORT_GAMES[sport].family;
}

export function isGameSport(value: unknown): value is GameSport {
  return typeof value === "string" && (GAME_SPORTS as readonly string[]).includes(value);
}

export function isGameKey(value: unknown): value is GameKey {
  return typeof value === "string" && (GAME_KEYS as readonly string[]).includes(value);
}
