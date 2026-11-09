import type { SportGuide } from "./types";

const guide: SportGuide = {
  sport: "ncaaw",
  title: "Women's college basketball, explained",
  tagline: "Four quarters, packed arenas, and some of the best teams in any sport.",
  minutes: 4,
  quick: [
    "Baskets are **2**, threes are **3**, free throws are **1**.",
    "Four **10-minute quarters** (the men's game plays two halves).",
    "**30-second** shot clock.",
    "Five fouls and a player is out. After a team's **5th foul in a quarter**, every foul is two free throws.",
    "The NCAA Tournament has **68 teams**, single elimination.",
  ],
  sections: [
    {
      id: "basics",
      title: "The basics",
      body: [
        "Score by shooting through a 10-foot hoop: **2 points** inside the arc, **3** outside, **1** per free throw.",
        "The three-point line is **22 feet 1.75 inches**.",
        "Four 10-minute quarters with a 30-second shot clock.",
      ],
      visual: "basketball-court",
    },
    {
      id: "fouls",
      title: "Fouls",
      body: [
        "Players foul out after **5 personal fouls**.",
        "Team fouls reset every quarter. From a team's **5th foul in a quarter**, the other team shoots **two free throws** on every foul. There's no one-and-one like the men's game.",
      ],
      visual: "basketball-fouls",
    },
    {
      id: "march",
      title: "March Madness",
      body: [
        "Same idea as the men's tournament: **68 teams**, four regions, seeds 1 to 16, lose and you're out. The top seeds host the first two rounds on their home court.",
        "The Final Four and championship are among the most-watched college events of the year.",
      ],
      players: [
        { name: "Caitlin Clark", note: "Her logo threes at Iowa turned women's college games into sellouts and set the scoring record for all of college basketball." },
        { name: "Paige Bueckers", note: "Led UConn — the program with the most titles — to the 2025 championship before going pro." },
      ],
    },
    {
      id: "season",
      title: "The season",
      body: [
        "About 30 games from November to early March, then conference tournaments. Conference champions get automatic spots in the NCAA Tournament.",
        "The number next to a team name on the scoreboard is its **AP Top 25** ranking.",
      ],
    },
  ],
  glossary: [
    { term: "Seed", plain: "A team's ranking in its tournament region, from 1 to 16." },
    { term: "Bonus", plain: "From a team's 5th foul in a quarter, every foul is two free throws." },
    { term: "Final Four", plain: "The last four teams in the tournament." },
  ],
  onScreen: [
    { label: "Q3 5:02", plain: "Third quarter, 5:02 left." },
    { label: "#3", plain: "Ranked 3rd in the AP poll." },
  ],
};

export default guide;
