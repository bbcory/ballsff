import type { SportKey } from "./sports-config";

export type MomentImportance = 1 | 2 | 3;
export type MomentTrigger = "play" | "game" | "streak";

export type MomentDefinition = {
  id: string;
  sports: SportKey[];
  name: string;
  category: string;
  trigger: MomentTrigger;
  importance: MomentImportance;
};

export type PlayerStatSnapshot = {
  sport: SportKey;
  gameId: string;
  gameDate: string;
  season: number;
  athleteId: string;
  athleteName: string;
  teamCode: string;
  opponentCode: string;
  position: string;
  stats: Record<string, number>;
  headline: string;
  isFinal: boolean;
};

export type PlaySnapshot = {
  sport: SportKey;
  gameId: string;
  gameDate: string;
  season: number;
  sequence: number;
  period: number;
  periodLabel: string;
  clock: string;
  teamCode: string;
  athleteId: string;
  athleteName: string;
  playType: string;
  text: string;
  isScoring: boolean;
  isTurnover: boolean;
  homeScore: number;
  awayScore: number;
};

export type MomentCandidate = {
  ruleId: string;
  sport: SportKey;
  gameId: string;
  gameDate: string;
  season: number;
  athleteId: string;
  athleteName: string;
  teamCode: string;
  opponentCode: string;
  title: string;
  summary: string;
  detail: string;
  statLabel: string;
  statValue: number | null;
  importance: MomentImportance;
  triggerSequence: number | null;
  period: number | null;
  periodLabel: string;
  clock: string;
  homeScore: number | null;
  awayScore: number | null;
  evidence: Record<string, unknown>;
  contributingGames: Array<{ gameId: string; date: string; value: number }>;
};

const teamSports: SportKey[] = ["nfl", "ncaaf", "nba", "ncaam", "ncaaw", "mlb", "nhl", "soccer"];

export const MOMENT_DEFINITIONS: MomentDefinition[] = [
  { id: "football-multi-td", sports: ["nfl", "ncaaf"], name: "Touchdown day", category: "scoring", trigger: "game", importance: 1 },
  { id: "football-pass-yards", sports: ["nfl", "ncaaf"], name: "Passing milestone", category: "production", trigger: "game", importance: 2 },
  { id: "football-scrimmage-yards", sports: ["nfl", "ncaaf"], name: "Yardage milestone", category: "production", trigger: "game", importance: 2 },
  { id: "football-defense", sports: ["nfl", "ncaaf"], name: "Defensive takeover", category: "defense", trigger: "game", importance: 2 },
  { id: "football-return-td", sports: ["nfl", "ncaaf"], name: "House call", category: "special teams", trigger: "game", importance: 2 },
  { id: "basketball-scoring", sports: ["nba", "ncaam", "ncaaw"], name: "Scoring milestone", category: "scoring", trigger: "game", importance: 2 },
  { id: "basketball-double-double", sports: ["nba", "ncaam", "ncaaw"], name: "Double-double", category: "complete game", trigger: "game", importance: 1 },
  { id: "basketball-triple-double", sports: ["nba", "ncaam", "ncaaw"], name: "Triple-double", category: "complete game", trigger: "game", importance: 3 },
  { id: "basketball-run", sports: ["nba", "ncaam", "ncaaw"], name: "Scoring run", category: "team run", trigger: "play", importance: 2 },
  { id: "basketball-clutch", sports: ["nba", "ncaam", "ncaaw"], name: "Clutch shot", category: "clutch", trigger: "play", importance: 2 },
  { id: "baseball-home-runs", sports: ["mlb"], name: "Home-run game", category: "power", trigger: "game", importance: 2 },
  { id: "baseball-hits", sports: ["mlb"], name: "Big day at the plate", category: "hitting", trigger: "game", importance: 1 },
  { id: "baseball-strikeouts", sports: ["mlb"], name: "Strikeout milestone", category: "pitching", trigger: "game", importance: 2 },
  { id: "baseball-scoreless", sports: ["mlb"], name: "Scoreless outing", category: "pitching", trigger: "game", importance: 2 },
  { id: "baseball-grand-slam", sports: ["mlb"], name: "Grand slam", category: "power", trigger: "play", importance: 3 },
  { id: "baseball-walkoff", sports: ["mlb"], name: "Walk-off", category: "clutch", trigger: "play", importance: 3 },
  { id: "hockey-hat-trick", sports: ["nhl"], name: "Hat trick", category: "scoring", trigger: "game", importance: 3 },
  { id: "hockey-multi-point", sports: ["nhl"], name: "Multi-point game", category: "production", trigger: "game", importance: 1 },
  { id: "hockey-goalie", sports: ["nhl"], name: "Goalie milestone", category: "goaltending", trigger: "game", importance: 2 },
  { id: "hockey-overtime", sports: ["nhl"], name: "Overtime winner", category: "clutch", trigger: "play", importance: 3 },
  { id: "soccer-goal", sports: ["soccer"], name: "Goal", category: "scoring", trigger: "play", importance: 2 },
  { id: "soccer-late-goal", sports: ["soccer"], name: "Late goal", category: "clutch", trigger: "play", importance: 3 },
  { id: "soccer-red-card", sports: ["soccer"], name: "Red card", category: "discipline", trigger: "play", importance: 2 },
  { id: "ufc-finish", sports: ["ufc"], name: "Fight finish", category: "finish", trigger: "play", importance: 3 },
  { id: "ufc-dominance", sports: ["ufc"], name: "Fight milestone", category: "performance", trigger: "play", importance: 2 },
  { id: "player-hot-streak", sports: teamSports, name: "Hot streak", category: "streak", trigger: "streak", importance: 2 },
];

const n = (stats: Record<string, number>, key: string) => Number(stats[key] ?? 0);
const candidate = (snapshot: PlayerStatSnapshot, values: Partial<MomentCandidate>): MomentCandidate => ({
  ruleId: "",
  sport: snapshot.sport,
  gameId: snapshot.gameId,
  gameDate: snapshot.gameDate,
  season: snapshot.season,
  athleteId: snapshot.athleteId,
  athleteName: snapshot.athleteName,
  teamCode: snapshot.teamCode,
  opponentCode: snapshot.opponentCode,
  title: "",
  summary: snapshot.headline,
  detail: "",
  statLabel: "",
  statValue: null,
  importance: 1,
  triggerSequence: null,
  period: null,
  periodLabel: "",
  clock: "",
  homeScore: null,
  awayScore: null,
  evidence: { stats: snapshot.stats, final: snapshot.isFinal },
  contributingGames: [],
  ...values,
});

/** Pure sport-aware box-score rules. A rule fires only at its highest crossed tier. */
export function evaluateStatMoments(s: PlayerStatSnapshot): MomentCandidate[] {
  const out: MomentCandidate[] = [];
  const add = (values: Partial<MomentCandidate>) => out.push(candidate(s, values));
  if (s.sport === "nfl" || s.sport === "ncaaf") {
    const touchdowns = n(s.stats, "pass_td") + n(s.stats, "rush_td") + n(s.stats, "rec_td") + n(s.stats, "def_td") + n(s.stats, "kick_ret_td");
    if (touchdowns >= 2) add({ ruleId: "football-multi-td", title: touchdowns >= 4 ? "Four-score takeover" : touchdowns >= 3 ? "Hat trick of touchdowns" : "Two-touchdown day", summary: `${s.athleteName} has accounted for ${touchdowns} touchdowns.`, statLabel: "Touchdowns", statValue: touchdowns, importance: touchdowns >= 4 ? 3 : touchdowns >= 3 ? 2 : 1 });
    const passYards = n(s.stats, "pass_yd");
    if (passYards >= 300) add({ ruleId: "football-pass-yards", title: `${passYards >= 400 ? "400" : "300"}-yard passer`, summary: `${s.athleteName} has thrown for ${Math.floor(passYards)} yards.`, statLabel: "Pass yards", statValue: passYards, importance: passYards >= 400 ? 3 : 2 });
    const scrimmage = n(s.stats, "rush_yd") + n(s.stats, "rec_yd");
    if (scrimmage >= 100) add({ ruleId: "football-scrimmage-yards", title: `${scrimmage >= 200 ? "200" : scrimmage >= 150 ? "150" : "100"}-yard day`, summary: `${s.athleteName} has ${Math.floor(scrimmage)} yards from scrimmage.`, statLabel: "Scrimmage yards", statValue: scrimmage, importance: scrimmage >= 200 ? 3 : scrimmage >= 150 ? 2 : 1 });
    const splash = n(s.stats, "sacks") + n(s.stats, "def_int");
    if (splash >= 2) add({ ruleId: "football-defense", title: "Defensive takeover", summary: `${s.athleteName} has ${n(s.stats, "sacks")} sacks and ${n(s.stats, "def_int")} interceptions.`, statLabel: "Impact plays", statValue: splash, importance: splash >= 3 ? 3 : 2 });
    if (n(s.stats, "kick_ret_td") >= 1) add({ ruleId: "football-return-td", title: "House call", summary: `${s.athleteName} took a return all the way back.`, statLabel: "Return TD", statValue: n(s.stats, "kick_ret_td"), importance: 2 });
  }
  if (s.sport === "nba" || s.sport === "ncaam" || s.sport === "ncaaw") {
    const points = n(s.stats, "pts");
    const scoringBar = s.sport === "nba" ? 30 : 25;
    if (points >= scoringBar) add({ ruleId: "basketball-scoring", title: `${points >= 50 ? "50" : points >= 40 ? "40" : scoringBar}-point game`, summary: `${s.athleteName} has poured in ${points} points.`, statLabel: "Points", statValue: points, importance: points >= 50 ? 3 : points >= 40 ? 2 : 1 });
    const doubles = [points, n(s.stats, "reb"), n(s.stats, "ast"), n(s.stats, "stl"), n(s.stats, "blk")].filter((value) => value >= 10).length;
    if (doubles >= 3) add({ ruleId: "basketball-triple-double", title: "Triple-double", summary: `${s.athleteName} reached double figures in three categories.`, statLabel: "Double-digit stats", statValue: doubles, importance: 3 });
    else if (doubles >= 2) add({ ruleId: "basketball-double-double", title: "Double-double", summary: `${s.athleteName} reached double figures in two categories.`, statLabel: "Double-digit stats", statValue: doubles, importance: 1 });
  }
  if (s.sport === "mlb") {
    const homers = n(s.stats, "hr");
    if (homers >= 2) add({ ruleId: "baseball-home-runs", title: `${homers}-homer game`, summary: `${s.athleteName} has gone deep ${homers} times.`, statLabel: "Home runs", statValue: homers, importance: homers >= 3 ? 3 : 2 });
    const hits = n(s.stats, "h");
    if (hits >= 4) add({ ruleId: "baseball-hits", title: `${hits}-hit game`, summary: `${s.athleteName} has collected ${hits} hits.`, statLabel: "Hits", statValue: hits, importance: hits >= 5 ? 2 : 1 });
    const strikeouts = n(s.stats, "k");
    if (strikeouts >= 10) add({ ruleId: "baseball-strikeouts", title: `${strikeouts}-strikeout game`, summary: `${s.athleteName} reached double-digit strikeouts.`, statLabel: "Strikeouts", statValue: strikeouts, importance: strikeouts >= 15 ? 3 : 2 });
    const innings = n(s.stats, "ip");
    if (innings >= 6 && n(s.stats, "er") === 0) add({ ruleId: "baseball-scoreless", title: "Scoreless gem", summary: `${s.athleteName} has worked ${Math.round(innings * 10) / 10} scoreless innings.`, statLabel: "Scoreless innings", statValue: innings, importance: innings >= 9 ? 3 : 2 });
  }
  if (s.sport === "nhl") {
    const goals = n(s.stats, "g");
    const points = goals + n(s.stats, "a");
    if (goals >= 3) add({ ruleId: "hockey-hat-trick", title: "Hat trick", summary: `${s.athleteName} has scored three goals.`, statLabel: "Goals", statValue: goals, importance: 3 });
    else if (points >= 3) add({ ruleId: "hockey-multi-point", title: `${points}-point night`, summary: `${s.athleteName} has ${points} points.`, statLabel: "Points", statValue: points, importance: points >= 4 ? 2 : 1 });
    const saves = n(s.stats, "saves");
    if (saves >= 30 || n(s.stats, "shutout") > 0) add({ ruleId: "hockey-goalie", title: n(s.stats, "shutout") > 0 ? "Shutout watch" : `${saves}-save night`, summary: `${s.athleteName} has stopped ${saves} shots${n(s.stats, "goals_against") === 0 ? " without allowing a goal" : ""}.`, statLabel: "Saves", statValue: saves, importance: n(s.stats, "shutout") > 0 || saves >= 40 ? 3 : 2 });
  }
  return out;
}

export function evaluatePlayMoments(play: PlaySnapshot): MomentCandidate[] {
  const words = `${play.playType} ${play.text}`.toLowerCase();
  const base: Omit<MomentCandidate, "ruleId" | "title" | "summary" | "importance"> = {
    sport: play.sport, gameId: play.gameId, gameDate: play.gameDate, season: play.season,
    athleteId: play.athleteId, athleteName: play.athleteName, teamCode: play.teamCode, opponentCode: "",
    detail: play.text, statLabel: "", statValue: null, triggerSequence: play.sequence, period: play.period,
    periodLabel: play.periodLabel, clock: play.clock, homeScore: play.homeScore, awayScore: play.awayScore,
    evidence: { playType: play.playType, text: play.text }, contributingGames: [],
  };
  const make = (values: Pick<MomentCandidate, "ruleId" | "title" | "summary" | "importance">): MomentCandidate => ({ ...base, ...values });
  if (play.sport === "mlb" && /grand slam/.test(words)) return [make({ ruleId: "baseball-grand-slam", title: "Grand slam", summary: `${play.athleteName || play.teamCode} cleared the bases.`, importance: 3 })];
  if (play.sport === "mlb" && /walk[- ]off/.test(words)) return [make({ ruleId: "baseball-walkoff", title: "Walk-off", summary: `${play.athleteName || play.teamCode} ended it in dramatic fashion.`, importance: 3 })];
  if (play.sport === "nhl" && /overtime| ot /.test(` ${words} `) && /goal/.test(words)) return [make({ ruleId: "hockey-overtime", title: "Overtime winner", summary: `${play.athleteName || play.teamCode} delivered the winner.`, importance: 3 })];
  if (play.sport === "soccer" && /red card/.test(words)) return [make({ ruleId: "soccer-red-card", title: "Sent off", summary: play.text, importance: 2 })];
  if (play.sport === "soccer" && (play.isScoring || /goal/.test(words))) {
    const late = play.period > 2 || Number(play.clock.replace(/\D/g, "")) >= 85;
    return [make({ ruleId: late ? "soccer-late-goal" : "soccer-goal", title: late ? "Late drama" : "Goal", summary: play.text, importance: late ? 3 : 2 })];
  }
  if (play.sport === "ufc" && /wins|knockout|submission|\bko\b|\btko\b/.test(words)) return [make({ ruleId: "ufc-finish", title: "Fight finished", summary: play.text, importance: 3 })];
  if (play.sport === "ufc" && /knockdown|takedown|significant strike/.test(words)) return [make({ ruleId: "ufc-dominance", title: "Fight milestone", summary: play.text, importance: 2 })];
  if ((play.sport === "nba" || play.sport === "ncaam" || play.sport === "ncaaw") && play.isScoring && play.period >= 4 && /0:([0-5]\d)/.test(play.clock)) return [make({ ruleId: "basketball-clutch", title: "Clutch bucket", summary: play.text, importance: 2 })];
  return [];
}

/** Finds unanswered basketball runs from cumulative score changes. */
export function evaluatePlaySequenceMoments(plays: PlaySnapshot[]): MomentCandidate[] {
  if (!plays.some((play) => ["nba", "ncaam", "ncaaw"].includes(play.sport))) return [];
  const ordered = [...plays].sort((a, b) => a.sequence - b.sequence);
  const out: MomentCandidate[] = [];
  let previousHome: number | null = null;
  let previousAway = 0;
  let runSide: "home" | "away" | "" = "";
  let runTeam = "";
  let runPoints = 0;
  let celebrated = false;
  for (const play of ordered) {
    // The first play we see is a baseline: plays may be a partial window, not tip-off.
    if (previousHome == null) {
      previousHome = play.homeScore;
      previousAway = play.awayScore;
      continue;
    }
    const homeDelta = play.homeScore - previousHome;
    const awayDelta = play.awayScore - previousAway;
    previousHome = play.homeScore;
    previousAway = play.awayScore;
    if (homeDelta <= 0 && awayDelta <= 0) continue;
    // A jump bigger than one possession (or both sides moving) means missing plays — restart.
    if (homeDelta > 4 || awayDelta > 4 || (homeDelta > 0 && awayDelta > 0)) {
      runSide = ""; runTeam = ""; runPoints = 0; celebrated = false;
      continue;
    }
    const side = homeDelta > 0 ? "home" : "away";
    const points = side === "home" ? homeDelta : awayDelta;
    if (side !== runSide) {
      runSide = side;
      runTeam = play.teamCode || "";
      runPoints = points;
      celebrated = false;
    } else {
      runPoints += points;
      if (!runTeam && play.teamCode) runTeam = play.teamCode;
    }
    if (!runTeam || runPoints < 12 || celebrated) continue;
    celebrated = true;
    out.push({
      ruleId: "basketball-run", sport: play.sport, gameId: play.gameId, gameDate: play.gameDate,
      season: play.season, athleteId: "", athleteName: "", teamCode: runTeam, opponentCode: "",
      title: `${runPoints}-0 run`, summary: `${runTeam} has scored ${runPoints} unanswered points.`,
      detail: `The run reached ${runPoints} points on: ${play.text}`, statLabel: "Unanswered points", statValue: runPoints,
      importance: runPoints >= 15 ? 3 : 2, triggerSequence: play.sequence, period: play.period,
      periodLabel: play.periodLabel, clock: play.clock, homeScore: play.homeScore, awayScore: play.awayScore,
      evidence: { endingPlay: play.text, runPoints }, contributingGames: [],
    });
  }
  return out;
}

export function momentDedupeKey(moment: MomentCandidate) {
  const trigger = moment.triggerSequence ?? moment.statValue ?? "game";
  return [moment.sport, moment.gameId, moment.athleteId || moment.teamCode || "game", moment.ruleId, trigger].join(":");
}