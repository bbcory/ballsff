import type { SportGuide } from "./types";

const guide: SportGuide = {
  sport: "mlb",
  title: "Baseball, explained",
  tagline: "No clock, nine innings, and every pitch is a small duel.",
  minutes: 7,
  quick: [
    "Teams take turns batting. Each turn (a **half-inning**) ends after **3 outs**.",
    "Hit the ball, run the bases, and touch home plate to score a **run**.",
    "A game is **9 innings**. Most runs wins. No ties — tied games go to extra innings.",
    "Every at-bat is pitcher vs batter: **3 strikes** and you're out, **4 balls** and you walk to first.",
    "A pitch clock keeps games around two and a half hours.",
  ],
  sections: [
    {
      id: "field",
      title: "The field",
      body: [
        "The infield is a square called the **diamond**, with a base at each corner: first, second, third, and **home plate**. They're 90 feet apart.",
        "The pitcher stands on the **mound** in the middle, 60 feet 6 inches from home. Everything past the infield dirt is the outfield, and a ball hit over the outfield wall is a **home run**.",
        "The defense has nine players: the pitcher, the catcher, four infielders and three outfielders.",
      ],
      visual: "baseball-diamond",
    },
    {
      id: "count",
      title: "The at-bat: balls, strikes and the count",
      body: [
        "A **strike** is a pitch in the strike zone that the batter doesn't hit, any swing and miss, or a foul ball (but a foul can't be strike three, unless it's a bunt).",
        "A **ball** is a pitch outside the zone that the batter doesn't swing at.",
        "**3 strikes** = strikeout. **4 balls** = a walk to first base.",
        "The **count** is always balls first: \"3-2\" (a full count) means three balls and two strikes. The next pitch decides it.",
      ],
      visual: "baseball-count",
      inApp: "Our live scoreboard shows B-S-O: balls, strikes and outs, plus which bases have runners.",
    },
    {
      id: "zone",
      title: "The strike zone (and the robot umpires)",
      body: [
        "The zone is the width of home plate, from roughly the batter's knees to the middle of his chest.",
        "The home plate umpire calls it. Starting in 2026, teams can **challenge** a ball or strike call: the batter, pitcher or catcher taps his helmet or cap and a camera system (ABS) shows whether the pitch was in the zone. Each team starts with two challenges and keeps the ones it wins.",
      ],
      visual: "strike-zone",
    },
    {
      id: "hits",
      title: "Hits, outs and running",
      body: [
        "A **single** gets the batter to first, a **double** to second, a **triple** to third. A **home run** scores him and everyone on base. A home run with the bases loaded is a **grand slam** — four runs on one swing.",
        "The defense gets outs by catching a ball before it lands (a **fly out**), by throwing the ball to a base before the runner gets there, or by tagging a runner who's off a base.",
        "Two outs on one play is a **double play**. It's the defense's favorite thing.",
        "Runners can try to **steal** a base while the pitcher throws. Bigger bases and limits on pickoff throws have made it a lot more common.",
      ],
      players: [
        { name: "Aaron Judge", note: "6 foot 7 and hits the ball harder than almost anyone — when he connects, outfielders just turn and watch." },
        { name: "Shohei Ohtani", note: "Hits home runs and also pitches. Nobody has done both at this level since Babe Ruth." },
      ],
    },
    {
      id: "pitching",
      title: "Pitchers",
      body: [
        "The **starting pitcher** goes as long as he can — usually five or six innings. Then **relievers** from the bullpen take over. The **closer** pitches the ninth inning of a close game.",
        "Pitchers throw a mix: a fastball (often 95+ mph), and pitches that move — sliders, curveballs, changeups. The idea is to make the batter guess wrong.",
        "A pitcher who gives up no hits for a whole game has thrown a **no-hitter**. No baserunners at all is a **perfect game**. Both are rare.",
      ],
      players: [
        { name: "Paul Skenes", note: "Throws over 100 mph and a pitch called the splinker that dives late — one of the hardest pitchers to hit in the game." },
      ],
    },
    {
      id: "clock",
      title: "The pitch clock and extra innings",
      body: [
        "Since 2023, pitchers have **15 seconds** to throw with nobody on base and **18 seconds** with a runner on. Batters have to be ready with 8 seconds left. It cut about 25 minutes from the average game.",
        "Tied after nine? In the regular season, each extra inning starts with a runner already on second base, so games end sooner. In the playoffs, there's no runner — just baseball until someone wins.",
      ],
    },
    {
      id: "season",
      title: "The season",
      body: [
        "162 games from late March to September, nearly every day. One game rarely matters much; a week of games does.",
        "**12 teams** make the playoffs: six from the American League and six from the National League. The top two in each league skip the first round.",
        "The final is the **World Series**, best of seven.",
      ],
    },
    {
      id: "fantasy",
      title: "What it means for your fantasy team",
      body: [
        "Hitters score for hits, runs, RBIs, home runs and steals. Pitchers score for strikeouts, innings and wins, and lose points for runs allowed.",
        "Check who's pitching that day: a hitter facing a weak pitcher is a better start than a better hitter facing an ace.",
        "Weekly start limits in some leagues cap how many pitcher starts count.",
      ],
    },
  ],
  glossary: [
    { term: "RBI", plain: "Run batted in — a run that scored because of the batter's hit (or walk, or sacrifice)." },
    { term: "ERA", plain: "Earned run average: runs a pitcher allows per nine innings. Under 3.00 is very good." },
    { term: "WHIP", plain: "Walks plus hits per inning pitched. Lower is better." },
    { term: "Bullpen", plain: "The relief pitchers, and the area where they warm up." },
    { term: "Sacrifice fly", plain: "A fly ball caught for an out that lets a runner on third tag up and score." },
    { term: "Bases loaded", plain: "Runners on first, second and third." },
    { term: "Walk-off", plain: "A hit in the home team's last turn that wins the game on the spot." },
    { term: "Quality start", plain: "A starter goes at least six innings and allows three earned runs or fewer." },
  ],
  onScreen: [
    { label: "▲7 / ▼7", plain: "Top (away team batting) or bottom (home team batting) of the 7th inning." },
    { label: "B 2 · S 1 · O 1", plain: "Two balls, one strike, one out." },
    { label: "Diamond icon", plain: "Filled bases have runners on them." },
    { label: "R / H / E", plain: "Runs, hits and errors for each team in the line score." },
    { label: "P: 87", plain: "The pitcher has thrown 87 pitches. Starters rarely go past 100." },
  ],
};

export default guide;
