// Written by scripts/athlete/football/defend-at.ts, from the moves as the game plays them.
/** Where his hand (or the middle of both) is at the contact: ahead of him, to his right and up from his soles, in his heights, before any flip. How high he has jumped is not in it. */
export const DEFEND_AT: Readonly<Record<string, readonly [ahead: number, right: number, up: number]>> = {
  dfSpike: [0.22, 0.07, 1.1],
  dfWall: [0.2, 0, 1.11],
  dfCross: [0.14, -0.31, 0.78],
  dfBehind: [0.4, -0.09, 0.86],
  dfPick: [0.04, 0, 1.15],
  dfPickOne: [-0.02, 0.47, 0.96],
  twOver: [0.12, -0.14, 1.13],
  twUnder: [0.1, -0.2, 1.05],
};
