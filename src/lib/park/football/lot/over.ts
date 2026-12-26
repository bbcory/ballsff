/**
 * The words on the card after a game at the Lot. Against the computer: who won, and the team's name behind the score.
 * Between two people there is no computer team: the friend's name leads if the phone knows it, and nothing follows the score.
 */
export function overWords(won: boolean, pair: boolean, team: string, them?: string): { head: string; after: string } {
  if (!pair) return { head: won ? "You win" : "They win", after: team };
  const name = them?.trim().slice(0, 12).trim();
  return { head: won ? "You win" : name ? `${name} wins` : "They win", after: "" };
}
