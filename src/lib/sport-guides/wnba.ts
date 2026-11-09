import type { SportGuide } from "./types";

const guide: SportGuide = {
  sport: "wnba",
  title: "The WNBA, explained",
  tagline: "Shorter games, deeper threes than college, and some of the best shooting in basketball.",
  minutes: 4,
  quick: [
    "Five players a side. Baskets are 2, threes are 3, free throws are 1.",
    "Four **10-minute** quarters (the NBA plays 12), so games are about two hours.",
    "**24-second** shot clock, same as the NBA.",
    "The season runs May to October, with a best-of-seven Finals.",
  ],
  sections: [
    {
      id: "basics",
      title: "The basics",
      body: [
        "Score by shooting through a 10-foot hoop. Inside the arc is **2 points**, behind it is **3**, and free throws are **1**.",
        "The three-point line is **22 feet 1.75 inches** — the same as international basketball, a bit closer than the NBA's.",
        "Players foul out after **6 fouls**. A team is in the bonus (two free throws on every foul) after its **5th foul in a quarter**.",
      ],
      visual: "basketball-court",
    },
    {
      id: "differences",
      title: "Coming from the NBA?",
      body: [
        "Quarters are **10 minutes**, not 12, so a 40-minute game.",
        "The ball is a bit smaller (28.5 inches around, versus 29.5).",
        "The rim is the same height. The game is played more below the rim, with more passing and cutting, and the shooting is excellent.",
      ],
    },
    {
      id: "stars",
      title: "Players to watch",
      body: [
        "The league has grown fast in the last few years, with new teams, sold-out arenas and record TV audiences.",
      ],
      players: [
        { name: "Caitlin Clark", note: "Shoots from the logo and throws passes most players don't see — her range pulls defenders way out." },
        { name: "A'ja Wilson", note: "Scores in the paint, defends, rebounds — the definition of a dominant big." },
        { name: "Paige Bueckers", note: "A smooth scorer who makes hard shots look easy." },
      ],
    },
    {
      id: "season",
      title: "The season",
      body: [
        "Teams play a 44-game regular season. Midseason there's the **Commissioner's Cup**, an in-season competition built into the schedule.",
        "Eight teams make the playoffs. The Finals are best of seven.",
      ],
    },
  ],
  glossary: [
    { term: "Commissioner's Cup", plain: "An in-season competition. Certain regular-season games count toward it, and the top teams meet in a final." },
    { term: "Rebound", plain: "Grabbing a missed shot." },
    { term: "Assist", plain: "A pass that leads straight to a basket." },
    { term: "Bonus", plain: "After a team's 5th foul in a quarter, every foul gives the other team two free throws." },
  ],
  onScreen: [
    { label: "Q2 4:10", plain: "Second quarter, 4:10 left in it." },
    { label: "PTS / REB / AST", plain: "Points, rebounds, assists." },
    { label: "3PT 4-9", plain: "Made 4 of 9 three-pointers." },
  ],
};

export default guide;
