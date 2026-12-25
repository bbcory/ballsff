// Written by scripts/athlete/bar.ts: moves that do not pass yet. The game plays what each is like instead; the catalogue shows them.
export default {
  "nba-dunks": ["d_cannon", "d_pump", "d_switch"],
  "nfl-cheer": ["clTurnPoint"],
  "nfl-coverage": ["swJab", "ctPickLow"],
  "nfl-jukes": ["juke7L", "juke7R", "juke8L", "juke8R", "juke9L", "juke9R", "juke10L", "juke10R", "juke11L", "juke11R", "spin4L", "spin4R", "spin5L", "spin5R", "truck4", "truck5", "stiff3", "hurdle2", "hurdle3"],
  "nfl-pregame": ["pgToes", "pgKnees"],
  "nfl-routes": ["brOut", "brLean", "brWhip", "brDuck"],
  "nfl-tackles": ["tkGang3", "tkGang3b", "tkGang3c", "tkFlip", "tkFlipb"],
} as Readonly<Record<string, readonly string[]>>;
