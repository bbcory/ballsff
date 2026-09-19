/** Client-safe Predict settings. */

import type { SportKey } from "./sports-config";

/** Sports that carry markets. College is deliberately left out for now. */
export const PREDICT_SPORTS: SportKey[] = ["nfl", "nba", "nhl", "mlb"];

export const MINI_GAMES = [
  {
    key: "quick_snap" as const,
    name: "Quick Snap",
    fee: 25,
    blurb: "Four calls off tonight's board. Three right pays 60, sweep it for 120.",
  },
  {
    key: "drive" as const,
    name: "Drive",
    fee: 50,
    blurb: "Three reads on one game before it starts. 30 points for each one you nail.",
  },
  {
    key: "hot_take" as const,
    name: "Hot Take",
    fee: 15,
    blurb: "Five quick questions, graded on the spot. Four right pays 40, five pays 70.",
  },
];

export const DAILY_EARN_CAP = 400;
export const DAILY_RISK_CAP = 500;
export const FREE_PICK_REWARD_CAP = 12;
export const MIN_STAKE = 25;
