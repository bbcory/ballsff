/** How he stands and looks on the result screen: one name for what the game was (the poses: alive.ts). */
export type AfterGame = "bigWin" | "win" | "closeLoss" | "badLoss" | "proudLoss" | "hurt";
export const AFTER_GAMES: readonly AfterGame[] = ["bigWin", "win", "closeLoss", "badLoss", "proudLoss", "hurt"];
export const isAfterGame = (s: string): s is AfterGame => (AFTER_GAMES as readonly string[]).includes(s);

/** From the score (his team first). `greatGame`: a great one of his own; `hurt`: he came out of it injured. A tie counts as a close loss. */
export function afterGame(g: { us: number; them: number; sport: "nba" | "nfl"; greatGame?: boolean; hurt?: boolean }): AfterGame {
  const by = g.us - g.them;
  if (g.hurt) return "hurt";
  if (by > 0) return by >= (g.sport === "nba" ? 15 : 17) ? "bigWin" : "win";
  if (g.greatGame) return "proudLoss";
  return -by <= (g.sport === "nba" ? 7 : 8) ? "closeLoss" : "badLoss";
}
