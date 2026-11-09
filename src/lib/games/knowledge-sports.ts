/**
 * What the ball-knowledge games know about each sport: how long a real
 * career is, which season marks and awards make Grid clues, what a Mystery
 * Player tile shows, and which stats Higher or Lower, Stat Match and Blind
 * Rank use. knowledge.ts runs the games; this file only describes the sports.
 */
import { SPORT_GAMES, seasonLabel, type GameSport } from "./sports";
import { player, type PackIndex, type PackPlayer } from "./pack";
import { nflGroup } from "./strength";

export interface CareerFacts {
  p: number;
  name: string;
  pos: string;
  /** Franchises (team indexes) in order of first appearance. */
  teams: number[];
  /** Franchise with the most games. */
  main: number;
  first: number;
  last: number;
  seasons: number;
  games: number;
  /** Fame: how well-known the player is (drives difficulty tiers). */
  fame: number;
  /** Fame from the last three seasons only (who's known right now). */
  recent: number;
  titles: number;
  mvps: number;
  /** Career numbers for hints (averages or totals, by sport). */
  stat: Record<string, number>;
  /** Best single-season marks (Grid clues). */
  best: Record<string, number>;
}

export type TileState = "hit" | "close" | "miss";

export interface MysteryTile {
  key: string;
  label: string;
  value: string;
  state: TileState;
  /** Arrow for numeric tiles: the target is higher (up) or lower (down). */
  arrow: "up" | "down" | null;
}

export interface GridClue {
  key: string;
  label: string;
  /** "team" clues show the team's colors. */
  kind: "team" | "mark" | "award" | "career";
  team?: number;
}

export interface ClueDef extends GridClue {
  fits: (f: CareerFacts) => boolean;
}

export interface StatPack {
  key: string;
  label: string;
  /** Short unit after numbers. */
  unit: string;
  dp: number;
  /** Season value for a player-season (sum over teams), or null when he doesn't qualify. */
  value: (tot: (c: string) => number) => number | null;
  /** "Fantasy" pack is the app's signature one. */
  fantasy?: boolean;
}

type Tot = (c: string) => number;
type NumTile = (key: string, label: string, gv: number, tv: number, near: number, fmt: (n: number) => string) => MysteryTile;

export interface KnowledgeProfile {
  /** Games that make a full season (fame credit scales up to it). */
  fullSeason: number;
  /** Games played in a title season for the ring to count. */
  titleGames: number;
  /** Career games to be asked about. */
  careerGames: number;
  /** Career games to count as a Grid answer. */
  gridGames: number;
  /** Games both played for the same team-season to count as teammates. */
  chainGames: number;
  /** Career numbers for hints. */
  career: (sum: Tot) => Record<string, number>;
  /** One season's marks (all teams combined that season). */
  season: (tot: Tot, games: number) => Record<string, number>;
  /** Career line for hints ("Career: 25.1 PPG, 7.0 RPG, 6.9 APG"). */
  careerLine: (f: CareerFacts) => string;
  /** Grid clues besides teams. */
  clues: (index: PackIndex) => ClueDef[];
  /** Mystery tiles after team, conference, division, position and number. */
  mysteryTiles: (index: PackIndex, g: CareerFacts, t: CareerFacts, gp: PackPlayer, tp: PackPlayer, num: NumTile) => MysteryTile[];
  /** First hint (before the career line and the teams). */
  firstHint: (f: CareerFacts, pl: PackPlayer) => string;
  statPacks: StatPack[];
  /** Grid rows are all marks and columns come from the best-known teams (college: hundreds of schools). */
  college?: boolean;
  /** Labels for the MVP and title clues. */
  mvpLabel: string;
  titleLabel: string;
}

const f1 = (x: number) => x.toFixed(1);
const comma = (x: number) => Math.round(x).toLocaleString("en-US");
const mark = (key: string, label: string, stat: string, min: number): ClueDef => ({ key, label, kind: "mark", fits: (f) => (f.best[stat] ?? 0) >= min });
const award = (key: string, label: string, fits: (f: CareerFacts) => boolean): ClueDef => ({ key, label, kind: "award", fits });
const career = (key: string, label: string, fits: (f: CareerFacts) => boolean): ClueDef => ({ key, label, kind: "career", fits });
const honored = (index: PackIndex, key: string) => {
  const set = new Set(index.pack.honors?.[key] ?? []);
  return (f: CareerFacts) => set.has(f.p);
};

// ---------- basketball ----------

function hoops(sport: "nba" | "wnba" | "ncaam" | "ncaaw"): KnowledgeProfile {
  const wnba = sport === "wnba";
  const college = sport === "ncaam" || sport === "ncaaw";
  const minSeason = wnba ? 20 : college ? 15 : 40;
  const g = (t: Tot) => Math.max(1, t("gp"));
  return {
    fullSeason: wnba ? 25 : college ? 20 : 50,
    titleGames: wnba ? 10 : college ? 10 : 20,
    careerGames: wnba ? 40 : college ? 30 : 60,
    gridGames: 10,
    chainGames: 5,
    career: (sum) => {
      const n = Math.max(1, sum("gp"));
      return { ppg: sum("pts") / n, rpg: (sum("orb") + sum("drb")) / n, apg: sum("ast") / n };
    },
    season: (tot, games) => {
      const enough = games >= minSeason;
      return {
        ppg: enough ? tot("pts") / games : 0,
        rpg: enough ? (tot("orb") + tot("drb")) / games : 0,
        apg: enough ? tot("ast") / games : 0,
        bpg: enough ? tot("blk") / games : 0,
        spg: enough ? tot("stl") / games : 0,
        tpm: tot("tpm"),
        pts: tot("pts"),
      };
    },
    careerLine: (f) => `Career: ${f1(f.stat["ppg"] ?? 0)} PPG, ${f1(f.stat["rpg"] ?? 0)} RPG, ${f1(f.stat["apg"] ?? 0)} APG`,
    clues: () =>
      college
        ? [
            mark("m:ppg", "18+ PPG season", "ppg", 18),
            mark("m:ppg12", "12+ PPG season", "ppg", 12),
            mark("m:rpg", "8+ RPG season", "rpg", 8),
            mark("m:apg", "5+ APG season", "apg", 5),
            mark("m:bpg", "1.5+ BPG season", "bpg", 1.5),
            mark("m:spg", "2+ SPG season", "spg", 2),
            mark("m:tpm", "60+ threes in a season", "tpm", 60),
            mark("m:pts", "500+ points in a season", "pts", 500),
            award("a:mvp", "Player of the Year", (f) => f.mvps > 0),
            award("a:ring", "Won a national title", (f) => f.titles > 0),
            career("c:transfer", "Played for 2+ schools", (f) => f.teams.length >= 2),
            career("c:4yr", "4 seasons in the data", (f) => f.seasons >= 4),
          ]
        : [
            mark("m:ppg", wnba ? "20+ PPG season" : "25+ PPG season", "ppg", wnba ? 20 : 25),
            mark("m:rpg", "10+ RPG season", "rpg", 10),
            mark("m:apg", wnba ? "6+ APG season" : "8+ APG season", "apg", wnba ? 6 : 8),
            mark("m:bpg", wnba ? "2+ BPG season" : "2.5+ BPG season", "bpg", wnba ? 2 : 2.5),
            mark("m:spg", "2+ SPG season", "spg", 2),
            mark("m:tpm", wnba ? "80+ threes in a season" : "200+ threes in a season", "tpm", wnba ? 80 : 200),
            award("a:mvp", "MVP", (f) => f.mvps > 0),
            award("a:ring", "Won a title", (f) => f.titles > 0),
            career("c:15", wnba ? "12+ seasons" : "15+ seasons", (f) => f.seasons >= (wnba ? 12 : 15)),
            career("c:5teams", "Played for 5+ teams", (f) => f.teams.length >= 5),
          ],
    mysteryTiles: (_i, g2, t, _gp, _tp, num) => [num("ppg", "PPG", Math.round(g2.stat["ppg"] ?? 0), Math.round(t.stat["ppg"] ?? 0), 2, (n) => String(n))],
    firstHint: (f) => `${f.seasons} seasons, ${f.games} games`,
    statPacks: [
      { key: "ppg", label: "Points per game", unit: "PPG", dp: 1, value: (t) => (t("gp") >= minSeason ? t("pts") / g(t) : null) },
      { key: "rpg", label: "Rebounds per game", unit: "RPG", dp: 1, value: (t) => (t("gp") >= minSeason ? (t("orb") + t("drb")) / g(t) : null) },
      { key: "apg", label: "Assists per game", unit: "APG", dp: 1, value: (t) => (t("gp") >= minSeason ? t("ast") / g(t) : null) },
      { key: "tpm", label: "Threes made", unit: "3PM", dp: 0, value: (t) => (t("gp") >= minSeason && t("tpm") >= 20 ? t("tpm") : null) },
      { key: "bpg", label: "Blocks per game", unit: "BPG", dp: 1, value: (t) => (t("gp") >= minSeason ? t("blk") / g(t) : null) },
      {
        key: "fpts",
        label: "Fantasy points per game",
        unit: "FPTS",
        dp: 1,
        fantasy: true,
        // Points-league scoring: PTS 1, REB 1.2, AST 1.5, STL 3, BLK 3, TOV −1.
        value: (t) => (t("gp") >= minSeason ? (t("pts") + 1.2 * (t("orb") + t("drb")) + 1.5 * t("ast") + 3 * t("stl") + 3 * t("blk") - t("tov")) / g(t) : null),
      },
    ],
    college,
    mvpLabel: college ? "Player of the Year" : "MVP",
    titleLabel: college ? "Won a national title" : "Won a title",
  };
}

// ---------- football ----------

function football(sport: "nfl" | "ncaaf"): KnowledgeProfile {
  const college = sport === "ncaaf";
  return {
    fullSeason: college ? 10 : 12,
    titleGames: 4,
    careerGames: college ? 12 : 16,
    gridGames: 4,
    chainGames: 2,
    career: (sum) => ({ pyd: sum("pyd"), ryd: sum("ryd"), wyd: sum("wyd"), sacks: sum("sacks"), dint: sum("dint"), td: sum("ptd") + sum("rtd") + sum("wtd") }),
    season: (tot) => ({
      pyd: tot("pyd"),
      ptd: tot("ptd"),
      ryd: tot("ryd"),
      rtd: tot("rtd"),
      wyd: tot("wyd"),
      rec: tot("rec"),
      wtd: tot("wtd"),
      sacks: tot("sacks"),
      dint: tot("dint"),
      ppr: tot("ppr"),
      td: tot("ptd") + tot("rtd") + tot("wtd"),
    }),
    careerLine: (f) => {
      const k = nflGroup(f.pos);
      if (k === "QB") return `Career passing yards: ${comma(f.stat["pyd"] ?? 0)}`;
      if (k === "RB") return `Career rushing yards: ${comma(f.stat["ryd"] ?? 0)}`;
      if (k === "EDGE") return `Career sacks: ${f1(f.stat["sacks"] ?? 0)}`;
      if (k === "DB") return `Career interceptions: ${f.stat["dint"] ?? 0}`;
      return `Career receiving yards: ${comma(f.stat["wyd"] ?? 0)}`;
    },
    clues: (index) => {
      if (college)
        return [
          mark("m:pyd", "3,000+ pass yd season", "pyd", 3000),
          mark("m:ptd", "25+ pass TD season", "ptd", 25),
          mark("m:ryd", "1,000+ rush yd season", "ryd", 1000),
          mark("m:wyd", "800+ rec yd season", "wyd", 800),
          mark("m:rec", "60+ catch season", "rec", 60),
          mark("m:td", "12+ TD season", "td", 12),
          award("a:mvp", "Heisman winner", (f) => f.mvps > 0),
          award("a:ring", "Won a national title", (f) => f.titles > 0),
          career("c:first", "NFL 1st-round pick", (f) => player(index, f.p).dr === 1),
          career("c:transfer", "Played for 2+ schools", (f) => f.teams.length >= 2),
        ];
      const defs: ClueDef[] = [
        mark("m:pyd4000", "4,000+ pass yd season", "pyd", 4000),
        mark("m:ryd1000", "1,000+ rush yd season", "ryd", 1000),
        mark("m:wyd1000", "1,000+ rec yd season", "wyd", 1000),
        mark("m:sacks10", "10+ sack season", "sacks", 10),
        mark("m:dint5", "5+ INT season (defense)", "dint", 5),
        mark("m:td15", "15+ TD season", "td", 15),
        award("a:mvp", "MVP", (f) => f.mvps > 0),
        award("a:ring", "Won a Super Bowl", (f) => f.titles > 0),
        career("c:first", "1st-round pick", (f) => player(index, f.p).dr === 1),
        career("c:undrafted", "Undrafted", (f) => player(index, f.p).dy === 0 && player(index, f.p).dr === 0),
        career("c:12", "12+ seasons", (f) => f.seasons >= 12),
      ];
      const colleges = new Map<string, number>();
      for (const pl of index.pack.players) if (pl.col) colleges.set(pl.col, (colleges.get(pl.col) ?? 0) + 1);
      for (const [col] of [...colleges].sort((a, b) => b[1] - a[1]).slice(0, 12)) defs.push(career(`col:${col}`, `College: ${col}`, (f) => player(index, f.p).col === col));
      return defs;
    },
    mysteryTiles: (_i, _g, _t, gp, tp, num) => [
      num("height", "Ht", gp.ht, tp.ht, 1, (n) => `${Math.floor(n / 12)}'${n % 12}"`),
      college
        ? { key: "home", label: "Home", value: gp.col || "—", state: gp.col && gp.col === tp.col ? "hit" : "miss", arrow: null }
        : { key: "college", label: "College", value: gp.col || "—", state: gp.col && gp.col === tp.col ? "hit" : "miss", arrow: null },
      num("draft", college ? "NFL Draft" : "Draft", gp.dy, tp.dy, 2, (n) => String(n)),
    ],
    firstHint: (f, pl) => (college ? (pl.col ? `Hometown state: ${pl.col}` : `${f.seasons} seasons in the data`) : pl.col ? `College: ${pl.col}` : `${f.seasons} seasons in the data`),
    statPacks: college
      ? [
          { key: "pyd", label: "Passing yards", unit: "YDS", dp: 0, value: (t) => (t("att") >= 150 ? t("pyd") : null) },
          { key: "ptd", label: "Passing TDs", unit: "TD", dp: 0, value: (t) => (t("att") >= 150 ? t("ptd") : null) },
          { key: "ryd", label: "Rushing yards", unit: "YDS", dp: 0, value: (t) => (t("car") >= 80 ? t("ryd") : null) },
          { key: "wyd", label: "Receiving yards", unit: "YDS", dp: 0, value: (t) => (t("rec") >= 25 ? t("wyd") : null) },
          { key: "rec", label: "Receptions", unit: "REC", dp: 0, value: (t) => (t("rec") >= 25 ? t("rec") : null) },
          { key: "ppr", label: "Fantasy points (PPR)", unit: "PTS", dp: 1, fantasy: true, value: (t) => (t("ppr") >= 80 ? t("ppr") : null) },
        ]
      : [
          { key: "pyd", label: "Passing yards", unit: "YDS", dp: 0, value: (t) => (t("att") >= 150 ? t("pyd") : null) },
          { key: "ptd", label: "Passing TDs", unit: "TD", dp: 0, value: (t) => (t("att") >= 150 ? t("ptd") : null) },
          { key: "ryd", label: "Rushing yards", unit: "YDS", dp: 0, value: (t) => (t("car") >= 80 ? t("ryd") : null) },
          { key: "wyd", label: "Receiving yards", unit: "YDS", dp: 0, value: (t) => (t("tgt") >= 50 ? t("wyd") : null) },
          { key: "rec", label: "Receptions", unit: "REC", dp: 0, value: (t) => (t("tgt") >= 50 ? t("rec") : null) },
          { key: "sacks", label: "Sacks", unit: "SACKS", dp: 1, value: (t) => (t("sacks") >= 3 ? t("sacks") : null) },
          { key: "ppr", label: "Fantasy points (PPR)", unit: "PTS", dp: 1, fantasy: true, value: (t) => (t("ppr") >= 80 ? t("ppr") : null) },
        ],
    college,
    mvpLabel: college ? "Heisman winner" : "MVP",
    titleLabel: college ? "Won a national title" : "Won a Super Bowl",
  };
}

// ---------- hockey ----------

const hockey: KnowledgeProfile = {
  fullSeason: 60,
  titleGames: 20,
  careerGames: 80,
  gridGames: 20,
  chainGames: 10,
  career: (sum) => ({ g: sum("g"), a: sum("a"), pts: sum("pts"), gw: sum("gw"), gp: sum("gp") }),
  season: (tot) => ({ g: tot("g"), a: tot("a"), pts: tot("pts"), pm: tot("pm"), gw: tot("gw"), ppg: tot("ppg"), so: tot("gs") >= 30 && tot("sa") > 0 ? Math.round((tot("sv") / tot("sa")) * 1000) : 0 }),
  careerLine: (f) => (f.pos === "G" ? `Career: ${f.stat["gw"] ?? 0} wins in ${f.stat["gp"] ?? 0} games` : `Career: ${f.stat["g"] ?? 0} goals, ${f.stat["a"] ?? 0} assists, ${f.stat["pts"] ?? 0} points`),
  clues: () => [
    mark("m:g40", "40-goal season", "g", 40),
    mark("m:pts90", "90-point season", "pts", 90),
    mark("m:a60", "60-assist season", "a", 60),
    mark("m:pm30", "+30 season", "pm", 30),
    mark("m:ppg15", "15 power-play goals in a season", "ppg", 15),
    mark("m:gw35", "35-win season (goalie)", "gw", 35),
    mark("m:sv920", ".920 save % season (30+ starts)", "so", 920),
    award("a:mvp", "Hart Trophy", (f) => f.mvps > 0),
    award("a:ring", "Won the Stanley Cup", (f) => f.titles > 0),
    career("c:4teams", "Played for 4+ teams", (f) => f.teams.length >= 4),
    career("c:12", "12+ seasons", (f) => f.seasons >= 12),
  ],
  mysteryTiles: (_i, g, t, _gp, _tp, num) => [num("pts", "Points", Math.round(g.stat["pts"] ?? 0), Math.round(t.stat["pts"] ?? 0), 60, (n) => String(n))],
  firstHint: (f) => `${f.seasons} seasons, ${f.games} games`,
  statPacks: [
    { key: "g", label: "Goals", unit: "G", dp: 0, value: (t) => (t("gp") >= 40 && t("toi") > 0 ? t("g") : null) },
    { key: "a", label: "Assists", unit: "A", dp: 0, value: (t) => (t("gp") >= 40 && t("toi") > 0 ? t("a") : null) },
    { key: "pts", label: "Points", unit: "PTS", dp: 0, value: (t) => (t("gp") >= 40 && t("toi") > 0 ? t("pts") : null) },
    { key: "sog", label: "Shots on goal", unit: "SOG", dp: 0, value: (t) => (t("gp") >= 40 && t("toi") > 0 ? t("sog") : null) },
    { key: "gw", label: "Goalie wins", unit: "W", dp: 0, value: (t) => (t("gs") >= 25 ? t("gw") : null) },
    {
      key: "fpts",
      label: "Fantasy points",
      unit: "FPTS",
      dp: 1,
      fantasy: true,
      // Skater points: G 3, A 2, SOG 0.5, BLK 0.5, HIT 0.25.
      value: (t) => (t("gp") >= 40 && t("toi") > 0 ? 3 * t("g") + 2 * t("a") + 0.5 * t("sog") + 0.5 * t("blk") + 0.25 * t("hit") : null),
    },
  ],
  mvpLabel: "Hart Trophy",
  titleLabel: "Won the Stanley Cup",
};

// ---------- baseball ----------

const qualifiedAvg = (t: Tot) => (t("pa") >= 3.1 * Math.max(100, t("gp")) || t("pa") >= 502 ? (t("ab") > 0 ? t("h") / t("ab") : 0) : 0);

const baseball: KnowledgeProfile = {
  fullSeason: 120,
  titleGames: 40,
  careerGames: 300,
  gridGames: 50,
  chainGames: 20,
  career: (sum) => ({ hr: sum("hr"), h: sum("h"), avg: sum("ab") > 0 ? sum("h") / sum("ab") : 0, sb: sum("sb"), w: sum("w"), k: sum("pso"), sv: sum("sv"), ipo: sum("ipo"), pa: sum("pa") }),
  season: (tot) => ({
    hr: tot("hr"),
    rbi: tot("rbi"),
    sb: tot("sb"),
    h: tot("h"),
    avg: Math.round(qualifiedAvg(tot) * 1000),
    w: tot("w"),
    k: tot("pso"),
    sv: tot("sv"),
  }),
  careerLine: (f) =>
    (f.stat["ipo"] ?? 0) > 3 * (f.stat["pa"] ?? 0)
      ? `Career: ${f.stat["w"] ?? 0} wins, ${comma(f.stat["k"] ?? 0)} strikeouts, ${f.stat["sv"] ?? 0} saves`
      : `Career: ${(f.stat["avg"] ?? 0).toFixed(3).replace(/^0/, "")} AVG, ${f.stat["hr"] ?? 0} HR, ${comma(f.stat["h"] ?? 0)} hits`,
  clues: (index) => [
    mark("m:hr40", "40-homer season", "hr", 40),
    mark("m:avg330", ".330 season (qualified)", "avg", 330),
    mark("m:rbi120", "120-RBI season", "rbi", 120),
    mark("m:sb40", "40-steal season", "sb", 40),
    mark("m:h200", "200-hit season", "h", 200),
    mark("m:w20", "20-win season", "w", 20),
    mark("m:k250", "250-strikeout season (pitching)", "k", 250),
    mark("m:sv40", "40-save season", "sv", 40),
    award("a:mvp", "MVP", (f) => f.mvps > 0),
    award("a:ring", "Won the World Series", (f) => f.titles > 0),
    award("a:cy", "Cy Young", honored(index, "cy")),
    award("a:allstar", "All-Star", honored(index, "allstar")),
    award("a:hof", "Hall of Famer", honored(index, "hof")),
    award("a:gg", "Gold Glove", honored(index, "gg")),
    award("a:roy", "Rookie of the Year", honored(index, "roy")),
  ],
  mysteryTiles: (_i, g, t, gp, tp, num) => [
    num("height", "Ht", gp.ht, tp.ht, 1, (n) => `${Math.floor(n / 12)}'${n % 12}"`),
    num("hr", "HR", Math.round(g.stat["hr"] ?? 0), Math.round(t.stat["hr"] ?? 0), 40, (n) => String(n)),
  ],
  firstHint: (f, pl) => (pl.col ? `College: ${pl.col}` : `${f.seasons} seasons, ${comma(f.games)} games`),
  statPacks: [
    { key: "hr", label: "Home runs", unit: "HR", dp: 0, value: (t) => (t("pa") >= 300 ? t("hr") : null) },
    { key: "rbi", label: "RBI", unit: "RBI", dp: 0, value: (t) => (t("pa") >= 300 ? t("rbi") : null) },
    { key: "sb", label: "Stolen bases", unit: "SB", dp: 0, value: (t) => (t("pa") >= 300 && t("sb") >= 5 ? t("sb") : null) },
    { key: "h", label: "Hits", unit: "H", dp: 0, value: (t) => (t("pa") >= 300 ? t("h") : null) },
    { key: "w", label: "Pitching wins", unit: "W", dp: 0, value: (t) => (t("gs") >= 20 ? t("w") : null) },
    { key: "k", label: "Strikeouts (pitching)", unit: "K", dp: 0, value: (t) => (t("ipo") >= 300 ? t("pso") : null) },
    {
      key: "fpts",
      label: "Fantasy points (hitters)",
      unit: "FPTS",
      dp: 0,
      fantasy: true,
      // 1B 1, 2B 2, 3B 3, HR 4, R 1, RBI 1, BB 1, SB 2.
      value: (t) => (t("pa") >= 300 ? t("h") + t("d") + 2 * t("t") + 3 * t("hr") + t("r") + t("rbi") + t("bb") + 2 * t("sb") : null),
    },
  ],
  mvpLabel: "MVP",
  titleLabel: "Won the World Series",
};

export function knowledgeProfile(sport: GameSport): KnowledgeProfile {
  switch (SPORT_GAMES[sport].family) {
    case "football":
      return football(sport === "ncaaf" ? "ncaaf" : "nfl");
    case "hockey":
      return hockey;
    case "baseball":
      return baseball;
    default:
      return hoops(sport as "nba" | "wnba" | "ncaam" | "ncaaw");
  }
}

/** Team units (a college defense) are draftable in Perfect Season but aren't people: no guessing games. */
export function isUnit(index: PackIndex, p: number): boolean {
  return index.pack.players[p]?.p === "DEF";
}

/** "2016-17" or "2016" for a debut tile. */
export function debutLabel(sport: GameSport, season: number): string {
  return seasonLabel(sport, season);
}
