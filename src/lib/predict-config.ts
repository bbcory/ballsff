/** Client-safe Predict settings. */

import type { SportKey } from "./sports-config";

/** Sports that carry markets. College is deliberately left out for now. */
export const PREDICT_SPORTS: SportKey[] = ["nfl", "nba", "nhl", "mlb"];

export const DAILY_EARN_CAP = 400;
export const MIN_STAKE = 25;
