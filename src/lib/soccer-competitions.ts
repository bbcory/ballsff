export type SoccerCompetition = {
  id: string;
  label: string;
  shortLabel: string;
  region: string;
  tier: "primary" | "more" | "women" | "cup";
  seasonal?: boolean;
};

export const SOCCER_COMPETITIONS: SoccerCompetition[] = [
  { id: "eng.1", label: "Premier League", shortLabel: "Premier", region: "England", tier: "primary" },
  { id: "esp.1", label: "LaLiga", shortLabel: "LaLiga", region: "Spain", tier: "primary" },
  { id: "ger.1", label: "Bundesliga", shortLabel: "Bundesliga", region: "Germany", tier: "primary" },
  { id: "ita.1", label: "Serie A", shortLabel: "Serie A", region: "Italy", tier: "primary" },
  { id: "fra.1", label: "Ligue 1", shortLabel: "Ligue 1", region: "France", tier: "primary" },
  { id: "usa.1", label: "Major League Soccer", shortLabel: "MLS", region: "United States", tier: "primary" },
  { id: "uefa.champions", label: "UEFA Champions League", shortLabel: "Champions", region: "Europe", tier: "cup", seasonal: true },
  { id: "uefa.europa", label: "UEFA Europa League", shortLabel: "Europa", region: "Europe", tier: "cup", seasonal: true },
  { id: "uefa.europa.conf", label: "UEFA Conference League", shortLabel: "Conference", region: "Europe", tier: "cup", seasonal: true },
  { id: "conmebol.libertadores", label: "Copa Libertadores", shortLabel: "Libertadores", region: "South America", tier: "cup", seasonal: true },
  { id: "fifa.world", label: "FIFA World Cup", shortLabel: "World Cup", region: "International", tier: "cup", seasonal: true },
  { id: "uefa.nations", label: "UEFA Nations League", shortLabel: "Nations", region: "International", tier: "cup", seasonal: true },
  { id: "concacaf.gold", label: "CONCACAF Gold Cup", shortLabel: "Gold Cup", region: "International", tier: "cup", seasonal: true },
  { id: "mex.1", label: "Liga MX", shortLabel: "Liga MX", region: "Mexico", tier: "more" },
  { id: "ned.1", label: "Eredivisie", shortLabel: "Eredivisie", region: "Netherlands", tier: "more" },
  { id: "por.1", label: "Primeira Liga", shortLabel: "Portugal", region: "Portugal", tier: "more" },
  { id: "sco.1", label: "Scottish Premiership", shortLabel: "Scotland", region: "Scotland", tier: "more" },
  { id: "eng.2", label: "EFL Championship", shortLabel: "Championship", region: "England", tier: "more" },
  { id: "usa.nwsl", label: "National Women's Soccer League", shortLabel: "NWSL", region: "United States", tier: "women" },
];

export const DEFAULT_SOCCER_COMPETITION = "eng.1";

export function isSoccerCompetition(value: unknown): value is string {
  return typeof value === "string" && SOCCER_COMPETITIONS.some((competition) => competition.id === value);
}

export function soccerCompetition(value: string | undefined) {
  return SOCCER_COMPETITIONS.find((competition) => competition.id === value)
    ?? SOCCER_COMPETITIONS.find((competition) => competition.id === DEFAULT_SOCCER_COMPETITION);
}

/** Cups promoted beside domestic leagues when their knockout windows are active. */
export function featuredSoccerCompetitions(date = new Date().toISOString().slice(0, 10)) {
  const month = Number(date.slice(5, 7));
  const featured = new Set<string>();
  if ([2, 3, 4, 5, 9, 10, 11, 12].includes(month)) featured.add("uefa.champions");
  if ([2, 3, 4, 5, 9, 10, 11, 12].includes(month)) featured.add("uefa.europa");
  if ([6, 7].includes(month)) featured.add("fifa.world");
  if ([4, 5, 8, 9, 10, 11].includes(month)) featured.add("conmebol.libertadores");
  return SOCCER_COMPETITIONS.filter((competition) => featured.has(competition.id));
}