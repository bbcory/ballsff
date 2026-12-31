/**
 * What kind of night it is (arcade, picture only): a rival, the play-offs or the title game. The stadium's boards say it and the crowd stays half up,
 * more when the other side is on third down. An ordinary game is left exactly as it was. Pure.
 */
export type Occasion = "rivalry" | "playoff" | "title";

export const OCCASION_WORDS: Record<Occasion, string> = { rivalry: "RIVALRY", playoff: "PLAYOFFS", title: "TITLE GAME" };

/** Franchise: weeks 19 to 22 are the play-offs, the last the title game; before that a team of your own division is a rival. */
export function franchiseOccasion(week: number, mine?: { conf?: string; div?: string }, theirs?: { conf?: string; div?: string }): Occasion | undefined {
  if (week >= 22) return "title";
  if (week >= 19) return "playoff";
  return mine?.div !== undefined && mine.div === theirs?.div && mine.conf === theirs?.conf ? "rivalry" : undefined;
}

/** Career: the story marks its big games, and says which in the line under the teams. */
export function careerOccasion(big?: boolean, stakes?: string): Occasion | undefined {
  if (!big) return undefined;
  if (/rival/i.test(stakes ?? "")) return "rivalry";
  return /super bowl|national title|championship game/i.test(stakes ?? "") ? "title" : "playoff";
}

/** How far up the fans stay between plays (the stadium's `hype`, 0 to 1): under what a good play does. */
export function crowdFloor(kit: { occasion?: Occasion | undefined; loud?: boolean | undefined } | null): number {
  return !kit?.occasion ? 0 : kit.loud ? 0.3 : 0.12;
}
