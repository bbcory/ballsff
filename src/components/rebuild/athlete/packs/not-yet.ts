// Written by scripts/athlete/bar.ts: moves that do not pass yet. The game plays what each is like instead; the catalogue shows them.
export default {
  "nba-falls": ["pf_star", "pf_fold"],
  "nfl-catches": ["ctLace", "ctHip", "ctDropIn", "ctThief", "ctAbove", "ctBackHip", "ctSwing"],
  "nfl-cheer": ["clTurnPoint", "clNoNo", "clFan"],
  "nfl-coverage": ["swJab", "cvRide", "ctPickSky", "ctPickLow"],
  "nfl-jukes2": ["spin6R"],
  "nfl-knockouts": ["koSpin", "koSpinb", "koUpSlow"],
  "nfl-pregame": ["pgQuad", "pgCoin"],
  "nfl-routes": ["rlUnder", "rlSell"],
  "nfl-stars": ["rbDrag", "rbDragb", "tkFwd", "tkFwdb", "clFlat"],
  "nfl-tackles": ["tkGang3", "tkGang3b", "tkGang3c"],
} as Readonly<Record<string, readonly string[]>>;
