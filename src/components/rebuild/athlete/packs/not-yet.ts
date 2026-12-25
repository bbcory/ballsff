// Written by scripts/athlete/bar.ts: moves that do not pass yet. The game plays what each is like instead; the catalogue shows them.
export default {
  "nba-dunks": ["d_cannon", "d_pump", "d_switch"],
  "nfl-catches": ["ctSky", "ctLace", "ctDrag", "ctBrace", "ctDiveFar"],
  "nfl-cheer": ["clChop", "clTurnPoint", "clAxe", "clKneeSlide", "clBump", "clLowFive"],
  "nfl-coverage": ["swUp", "swHack", "swJab", "cvFlip", "cvWhip", "ctPickLow", "cvSpun"],
  "nfl-jukes": ["juke7L", "juke7R", "juke8L", "juke8R", "juke9L", "juke9R", "juke10L", "juke10R", "juke11L", "juke11R", "spin4L", "spin4R", "spin5L", "spin5R", "truck4", "truck5", "stiff3", "hurdle2", "hurdle3"],
  "nfl-pregame": ["pgToes", "pgKnees", "pgCoin"],
  "nfl-routes": ["rlBlast", "rlHop", "rlSwipe", "rlOver", "rlUnder", "rlSell", "rlSkip", "rlStack", "brSlant", "brChop", "brOut", "brLean", "brClub", "brTurf", "brWhip", "brDuck", "brHitch", "rcCrack"],
  "nfl-tackles": ["tkGang3", "tkGang3b", "tkGang3c", "tkFlip", "tkFlipb"],
} as Readonly<Record<string, readonly string[]>>;
