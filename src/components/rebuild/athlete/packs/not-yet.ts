// Written by scripts/athlete/bar.ts: moves that do not pass yet. The game plays what each is like instead; the catalogue shows them.
export default {
  "nba-dribble": ["m_half", "m_lookoff", "m_jab"],
  "nba-dunks": ["d_legs"],
  "nba-handle": ["o_low", "o_shake", "o_jab"],
  "nba-jumpers": ["j_sling", "j_pin", "j_frog", "j_star", "j_heel", "j_onehand", "j_left", "j_right", "j_lean", "j_apart", "j_double", "j_logo"],
  "nba-layups": ["l_blind", "l_euro2"],
  "nfl-catches": ["ctLace", "ctHip", "ctDropIn", "ctThief", "ctAbove", "ctBackHip", "ctSwing"],
  "nfl-cheer": ["clTurnPoint", "clNoNo", "clFan"],
  "nfl-coverage": ["swJab", "cvRide", "ctPickSky", "ctPickLow"],
  "nfl-jukes": ["hurdle2"],
  "nfl-pregame": ["pgQuad", "pgCoin"],
  "nfl-routes": ["rlUnder", "rlSell"],
  "nfl-tackles": ["tkGang3", "tkGang3b", "tkGang3c", "tkFlip", "tkFlipb"],
} as Readonly<Record<string, readonly string[]>>;
