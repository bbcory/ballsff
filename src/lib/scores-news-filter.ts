/** Keep gambling promotions out of Scores' editorial news. */
export function isEditorialSportsNews(item: { headline: string; summary: string }) {
  return !/\b(?:draftkings|fanduel|sportsbook|betting|casino|parlay|wager|gambling)\b/i.test(`${item.headline} ${item.summary}`);
}