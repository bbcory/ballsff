/**
 * Team names and colors for decorating (the Card Room's posters, pennants and
 * jerseys). No logos — just the city, the nickname and two colors. Favorite
 * teams are typed freely in Sports preferences ("Bengals", "cincinnati",
 * "CIN"), so resolveTeam() matches a code, a nickname, a city, or both.
 */
export interface TeamIdentity { sport: "nfl" | "nba"; code: string; city: string; nick: string; primary: string; secondary: string }

type Row = [code: string, city: string, nick: string, primary: string, secondary: string];

const NFL: Row[] = [
  ["ARI", "Arizona", "Cardinals", "#97233f", "#000000"], ["ATL", "Atlanta", "Falcons", "#a71930", "#000000"], ["BAL", "Baltimore", "Ravens", "#241773", "#9e7c0c"], ["BUF", "Buffalo", "Bills", "#00338d", "#c60c30"],
  ["CAR", "Carolina", "Panthers", "#0085ca", "#101820"], ["CHI", "Chicago", "Bears", "#0b162a", "#c83803"], ["CIN", "Cincinnati", "Bengals", "#fb4f14", "#000000"], ["CLE", "Cleveland", "Browns", "#311d00", "#ff3c00"],
  ["DAL", "Dallas", "Cowboys", "#003594", "#869397"], ["DEN", "Denver", "Broncos", "#fb4f14", "#002244"], ["DET", "Detroit", "Lions", "#0076b6", "#b0b7bc"], ["GB", "Green Bay", "Packers", "#203731", "#ffb612"],
  ["HOU", "Houston", "Texans", "#03202f", "#a71930"], ["IND", "Indianapolis", "Colts", "#002c5f", "#a2aaad"], ["JAX", "Jacksonville", "Jaguars", "#006778", "#d7a22a"], ["KC", "Kansas City", "Chiefs", "#e31837", "#ffb81c"],
  ["LV", "Las Vegas", "Raiders", "#000000", "#a5acaf"], ["LAC", "Los Angeles", "Chargers", "#0080c6", "#ffc20e"], ["LAR", "Los Angeles", "Rams", "#003594", "#ffa300"], ["MIA", "Miami", "Dolphins", "#008e97", "#fc4c02"],
  ["MIN", "Minnesota", "Vikings", "#4f2683", "#ffc62f"], ["NE", "New England", "Patriots", "#002244", "#c60c30"], ["NO", "New Orleans", "Saints", "#d3bc8d", "#101820"], ["NYG", "New York", "Giants", "#0b2265", "#a71930"],
  ["NYJ", "New York", "Jets", "#125740", "#ffffff"], ["PHI", "Philadelphia", "Eagles", "#004c54", "#a5acaf"], ["PIT", "Pittsburgh", "Steelers", "#ffb612", "#101820"], ["SF", "San Francisco", "49ers", "#aa0000", "#b3995d"],
  ["SEA", "Seattle", "Seahawks", "#002244", "#69be28"], ["TB", "Tampa Bay", "Buccaneers", "#d50a0a", "#34302b"], ["TEN", "Tennessee", "Titans", "#0c2340", "#4b92db"], ["WAS", "Washington", "Commanders", "#5a1414", "#ffb612"],
];
const NBA: Row[] = [
  ["ATL", "Atlanta", "Hawks", "#e03a3e", "#c1d32f"], ["BOS", "Boston", "Celtics", "#007a33", "#ba9653"], ["BKN", "Brooklyn", "Nets", "#000000", "#ffffff"], ["CHA", "Charlotte", "Hornets", "#1d1160", "#00788c"],
  ["CHI", "Chicago", "Bulls", "#ce1141", "#000000"], ["CLE", "Cleveland", "Cavaliers", "#860038", "#fdbb30"], ["DAL", "Dallas", "Mavericks", "#00538c", "#b8c4ca"], ["DEN", "Denver", "Nuggets", "#0e2240", "#fec524"],
  ["DET", "Detroit", "Pistons", "#c8102e", "#1d42ba"], ["GSW", "Golden State", "Warriors", "#1d428a", "#ffc72c"], ["HOU", "Houston", "Rockets", "#ce1141", "#000000"], ["IND", "Indiana", "Pacers", "#002d62", "#fdbb30"],
  ["LAC", "LA", "Clippers", "#c8102e", "#1d428a"], ["LAL", "Los Angeles", "Lakers", "#552583", "#fdb927"], ["MEM", "Memphis", "Grizzlies", "#5d76a9", "#12173f"], ["MIA", "Miami", "Heat", "#98002e", "#f9a01b"],
  ["MIL", "Milwaukee", "Bucks", "#00471b", "#eee1c6"], ["MIN", "Minnesota", "Timberwolves", "#0c2340", "#78be20"], ["NOP", "New Orleans", "Pelicans", "#0c2340", "#c8102e"], ["NYK", "New York", "Knicks", "#006bb6", "#f58426"],
  ["OKC", "Oklahoma City", "Thunder", "#007ac1", "#ef3b24"], ["ORL", "Orlando", "Magic", "#0077c0", "#c4ced4"], ["PHI", "Philadelphia", "76ers", "#006bb6", "#ed174c"], ["PHX", "Phoenix", "Suns", "#1d1160", "#e56020"],
  ["POR", "Portland", "Trail Blazers", "#e03a3e", "#000000"], ["SAC", "Sacramento", "Kings", "#5a2d81", "#63727a"], ["SAS", "San Antonio", "Spurs", "#c4ced4", "#000000"], ["TOR", "Toronto", "Raptors", "#ce1141", "#000000"],
  ["UTA", "Utah", "Jazz", "#002b5c", "#f9a01b"], ["WAS", "Washington", "Wizards", "#002b5c", "#e31837"],
];
const ALIAS: Record<string, string> = { GS: "GSW", NY: "NYK", NO: "NOP", SA: "SAS", PHO: "PHX", BRK: "BKN", UTAH: "UTA", WSH: "WAS", JAC: "JAX", LA: "LAR", NIN: "SF", NINERS: "SF", SIXERS: "PHI", BUCS: "TB", PATS: "NE", PACK: "GB", CAVS: "CLE", MAVS: "DAL", WOLVES: "MIN", BLAZERS: "POR", DUBS: "GSW" };

const table = (sport: "nfl" | "nba", rows: Row[]): TeamIdentity[] => rows.map(([code, city, nick, primary, secondary]) => ({ sport, code, city, nick, primary, secondary }));
export const TEAMS: TeamIdentity[] = [...table("nfl", NFL), ...table("nba", NBA)];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();

/** Find the team someone typed. Sport narrows it when given ("nfl", "nba"); other sports return null. */
export function resolveTeam(input: string | null | undefined, sport?: string): TeamIdentity | null {
  const raw = (input ?? "").trim();
  if (!raw) return null;
  const pool = sport === "nfl" || sport === "nba" ? TEAMS.filter((t) => t.sport === sport) : sport ? [] : TEAMS;
  if (!pool.length) return null;
  const up = raw.toUpperCase().replace(/\s+/g, "");
  const code = ALIAS[up] ?? up;
  const byCode = pool.find((t) => t.code === code);
  if (byCode) return byCode;
  const n = norm(raw);
  const byNick = pool.find((t) => norm(t.nick) === n || n.endsWith(` ${norm(t.nick)}`) || norm(`${t.city} ${t.nick}`) === n);
  if (byNick) return byNick;
  const partial = pool.find((t) => n.length >= 4 && (norm(t.nick).startsWith(n) || n.includes(norm(t.nick))));
  if (partial) return partial;
  // A city alone only counts when it names one team in the pool.
  const cities = pool.filter((t) => norm(t.city) === n);
  return cities.length === 1 ? cities[0]! : null;
}

/** The teams to decorate with, from a profile's favorite_teams (sport → typed team): NFL, then NBA. Other sports aren't in the table yet. */
export function favoriteIdentities(favorites: Record<string, string> | null | undefined, nflFallback?: string | null): TeamIdentity[] {
  const fav = { ...(favorites ?? {}) };
  if (!fav["nfl"] && nflFallback) fav["nfl"] = nflFallback;
  const out: TeamIdentity[] = [];
  for (const sport of ["nfl", "nba"]) { const t = resolveTeam(fav[sport], sport); if (t) out.push(t); }
  return out;
}
