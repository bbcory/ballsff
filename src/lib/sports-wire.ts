// Sports Wire: curated Bluesky follows for live news, per sport.
// Data-only list — the app renders, filters and links out to these profiles.

export type WireSport = "nfl" | "nba" | "mlb" | "nhl" | "soccer" | "ncaaf";

export interface WireSource {
  name: string;
  role: string;
  url: string;
  sport: WireSport;
  /** True when the account is an automated mirror/bot, not the person. */
  bot?: boolean;
}

export const WIRE_SPORT_LABELS: Record<WireSport, string> = {
  nfl: "NFL",
  nba: "NBA",
  mlb: "MLB",
  nhl: "NHL",
  soccer: "Soccer",
  ncaaf: "College",
};

export const SPORTS_WIRE: WireSource[] = [
  // NFL
  { name: "Ian Rapoport", role: "Insider", url: "https://bsky.app/profile/rapsheet.bsky.social", sport: "nfl" },
  { name: "Mina Kimes", role: "Analysis", url: "https://bsky.app/profile/minakimes.bsky.social", sport: "nfl" },
  { name: "Bill Barnwell", role: "Analysis", url: "https://bsky.app/profile/billbarnwell.com", sport: "nfl" },
  { name: "Gregg Rosenthal", role: "Analysis", url: "https://bsky.app/profile/greggrosenthal.bsky.social", sport: "nfl" },
  { name: "The Athletic", role: "Newsroom", url: "https://bsky.app/profile/theathletic.com", sport: "nfl" },
  { name: "Arif Hasan", role: "Film & roster", url: "https://bsky.app/profile/arif.bsky.social", sport: "nfl" },
  // NBA
  { name: "NBA", role: "Official", url: "https://bsky.app/profile/nba.com", sport: "nba" },
  { name: "Shams Charania Tweets", role: "Insider mirror", url: "https://bsky.app/profile/shamsbot.bsky.social", sport: "nba", bot: true },
  // MLB
  { name: "Ken Rosenthal", role: "Insider", url: "https://bsky.app/profile/ken-rosenthal.bsky.social", sport: "mlb" },
  { name: "Jon Heyman", role: "Insider", url: "https://bsky.app/profile/jonheyman.bsky.social", sport: "mlb" },
  { name: "Bob Nightengale", role: "Insider", url: "https://bsky.app/profile/bnightengale.bsky.social", sport: "mlb" },
  { name: "Mark Feinsand", role: "Insider", url: "https://bsky.app/profile/feinsand.bsky.social", sport: "mlb" },
  { name: "Chelsea Janes", role: "Reporting", url: "https://bsky.app/profile/chelseajanes.bsky.social", sport: "mlb" },
  // NHL
  { name: "MoneyPuck", role: "Stats", url: "https://bsky.app/profile/moneypuck.bsky.social", sport: "nhl" },
  { name: "The Hockey Writers", role: "Newsroom", url: "https://bsky.app/profile/thehockeywriters.bsky.social", sport: "nhl" },
  { name: "Ryan Kennedy", role: "Reporting", url: "https://bsky.app/profile/ryankennedyhockey.bsky.social", sport: "nhl" },
  { name: "Dimitri Filipovic", role: "Analysis", url: "https://bsky.app/profile/dimfilipovic.bsky.social", sport: "nhl" },
  { name: "TSN", role: "Newsroom", url: "https://bsky.app/profile/tsnofficial.bsky.social", sport: "nhl" },
  // Soccer
  { name: "OptaJoe", role: "Stats", url: "https://bsky.app/profile/optajoe.com", sport: "soccer" },
  // College
  { name: "Brett McMurphy", role: "Insider", url: "https://bsky.app/profile/brettmcmurphy.bsky.social", sport: "ncaaf" },
];

export function wireSourcesFor(sport: WireSport | "all"): WireSource[] {
  return sport === "all" ? SPORTS_WIRE : SPORTS_WIRE.filter((s) => s.sport === sport);
}
