// Written by scripts/athlete/football/defend-at.ts, from the moves as the game plays them.
/** Where his hand (or the middle of both) is at the contact: ahead of him, to his right and up from his soles, in his heights, before any flip. How high he has jumped is not in it. */
export const DEFEND_AT: Readonly<Record<string, readonly [ahead: number, right: number, up: number]>> = {
  dfSpike: [0.22, 0.07, 1.1],
  dfWall: [0.2, 0, 1.11],
  dfCross: [0.14, -0.31, 0.78],
  dfBehind: [0.4, -0.09, 0.86],
  dfPick: [0.04, 0, 1.15],
  dfPickOne: [-0.02, 0.47, 0.96],
  twOver: [0.13, -0.13, 1.12],
  twUnder: [0.11, -0.19, 1.06],
};
/** The same for each palm, and which of them is after the ball. (twUnder's never gets there: that is where it stops.) */
export const PALMS_AT: Readonly<Record<string, { left: readonly [number, number, number]; right: readonly [number, number, number]; hands: "both" | "right" }>> = {
  dfSpike: { left: [-0.02, -0.39, 0.77], right: [0.22, 0.07, 1.1], hands: "right" },
  dfWall: { left: [0.2, -0.11, 1.1], right: [0.2, 0.11, 1.11], hands: "both" },
  dfCross: { left: [-0.34, -0.27, 0.59], right: [0.14, -0.31, 0.78], hands: "right" },
  dfBehind: { left: [0.24, -0.27, 0.64], right: [0.4, -0.09, 0.86], hands: "right" },
  dfPick: { left: [0.04, -0.07, 1.15], right: [0.04, 0.07, 1.15], hands: "both" },
  dfPickOne: { left: [0.13, -0.34, 0.86], right: [-0.02, 0.47, 0.96], hands: "right" },
  twOver: { left: [0.12, -0.23, 1.1], right: [0.14, -0.04, 1.13], hands: "both" },
  twUnder: { left: [-0.05, -0.59, 0.62], right: [0.11, -0.19, 1.06], hands: "right" },
};
