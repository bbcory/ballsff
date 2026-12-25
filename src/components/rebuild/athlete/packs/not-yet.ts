// Written by scripts/athlete/bar.ts: moves that do not pass yet. The game plays what each is like instead; the catalogue shows them.
export default {
  "nba-dunks": ["d_legs"],
  "nba-jumpers": ["j_heave", "j_pin", "j_double"],
  "nba-layups": ["l_duck", "l_blind"],
  "nba-offball": ["w_direct", "w_shoe"],
  "nba-pregame": ["pg_line"],
  "nfl-catches": ["ctLace", "ctHip", "ctDropIn", "ctThief", "ctAbove", "ctBackHip", "ctSwing"],
  "nfl-cheer": ["clTurnPoint", "clNoNo", "clFan"],
  "nfl-coverage": ["swJab", "cvRide", "ctPickSky", "ctPickLow"],
  "nfl-line": ["blRide"],
  "nfl-pregame": ["pgQuad", "pgCoin"],
  "nfl-routes": ["rlUnder", "rlSell"],
  "nfl-tackles": ["tkGang3", "tkGang3b", "tkGang3c", "tkWhLow", "tkWhSquare", "tkWhSide", "tkHit", "tkHitb", "tkHitSide", "tkHitSideb", "tkFlipOver", "tkFlipOverb"],
} as Readonly<Record<string, readonly string[]>>;
