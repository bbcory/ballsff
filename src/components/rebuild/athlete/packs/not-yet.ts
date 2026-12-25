// Written by scripts/athlete/bar.ts: moves that do not pass yet. The game plays what each is like instead; the catalogue shows them.
export default {
  "nfl-catches": ["ctLace", "ctHip", "ctDropIn", "ctThief", "ctAbove", "ctBackHip", "ctSwing"],
  "nfl-cheer": ["clTurnPoint", "clNoNo", "clFan"],
  "nfl-coverage": ["swJab", "cvRide", "ctPickSky", "ctPickLow"],
  "nfl-jukes2": ["spin6R"],
  "nfl-knockouts": ["koWheel", "koWheelb", "koPinch", "koPinchb", "koPinchc", "koTruck", "koUpSlow"],
  "nfl-pregame": ["pgQuad", "pgCoin"],
  "nfl-routes": ["rlUnder", "rlSell"],
  "nfl-tackles": ["tkGang3", "tkGang3b", "tkGang3c", "tkSand", "tkSandb", "tkSandc", "sack3", "sack3b"],
} as Readonly<Record<string, readonly string[]>>;
