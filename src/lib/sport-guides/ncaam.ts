import type { SportGuide } from "./types";

const guide: SportGuide = {
  sport: "ncaam",
  title: "Men's college basketball, explained",
  tagline: "Two halves, 30 seconds, and the best three weeks in sports every March.",
  minutes: 5,
  quick: [
    "Same scoring as the NBA: **2** inside the arc, **3** outside, **1** per free throw.",
    "Two **20-minute halves**, not four quarters.",
    "**30-second** shot clock — six seconds longer than the NBA.",
    "Players foul out after **5 fouls**, not 6.",
    "March Madness: **68 teams**, one loss and you're out.",
  ],
  sections: [
    {
      id: "basics",
      title: "The basics",
      body: [
        "Score by shooting through a 10-foot hoop. **2 points** inside the arc, **3** behind it, **1** per free throw.",
        "The three-point line is **22 feet 1.75 inches** — closer than the NBA's.",
        "Games are two 20-minute halves. That's 40 minutes total, versus 48 in the NBA.",
      ],
      visual: "basketball-court",
    },
    {
      id: "fouls",
      title: "Fouls: one-and-one and the double bonus",
      body: [
        "This is the rule that confuses NBA fans. Team fouls count per **half**, not per quarter.",
        "After a team's **7th foul** in a half, the other team shoots a **one-and-one**: make the first free throw and you get a second. Miss it and play goes on.",
        "After the **10th foul**, it's the **double bonus**: two shots every time.",
        "Each player fouls out after **5 fouls**. With fewer minutes and fewer fouls allowed, foul trouble benches stars a lot more often than in the NBA.",
      ],
      visual: "basketball-fouls",
    },
    {
      id: "march",
      title: "March Madness",
      body: [
        "In mid-March, **68 teams** make the NCAA Tournament. Every conference champion gets in automatically; a committee picks the rest and seeds them 1 to 16 in four regions.",
        "It's single elimination: lose and you're done. That's why upsets happen. A 12 seed beating a 5 seed happens almost every year, and a few 16 seeds have beaten 1 seeds.",
        "The last four teams standing are the **Final Four**, then a championship game in early April.",
        "Filling out a **bracket** — picking every game before it starts — is how most people follow it.",
      ],
      players: [
        { name: "Zion Williamson", note: "His one season at Duke in 2019 — dunks that broke a shoe — is what one great freshman can do to a whole season." },
      ],
    },
    {
      id: "season",
      title: "The season",
      body: [
        "Teams play about 30 regular-season games from November to early March, most of them against their own conference.",
        "Then each conference holds a tournament. Winning it is a guaranteed ticket to March Madness, so even bad teams have a shot in early March.",
        "The **AP Top 25** ranks the best teams every week. The number next to a team name on the scoreboard is that ranking.",
      ],
    },
    {
      id: "differences",
      title: "Coming from the NBA?",
      body: [
        "**30-second** shot clock (reset to 20 on an offensive rebound).",
        "**Fouls out at 5.** Team fouls reset at halftime.",
        "Teams can play **zone defense** without the NBA's defensive three-second rule, so you'll see a lot of it.",
        "Players are younger and change every year, so teams are built around coaches and systems more than stars.",
      ],
    },
  ],
  glossary: [
    { term: "One-and-one", plain: "After a team's 7th foul in a half: make the first free throw to earn a second." },
    { term: "Double bonus", plain: "After the 10th team foul in a half, every foul is two free throws." },
    { term: "Seed", plain: "A team's ranking in its tournament region, from 1 (best) to 16." },
    { term: "Cinderella", plain: "A low seed that keeps winning in the tournament." },
    { term: "Bubble", plain: "Teams on the edge of getting into the tournament." },
    { term: "Final Four", plain: "The last four teams in the tournament." },
  ],
  onScreen: [
    { label: "2H 6:40", plain: "Second half, 6:40 left." },
    { label: "#12", plain: "Ranked 12th in the AP poll." },
    { label: "Bonus / Dbl bonus", plain: "One-and-one (7+ team fouls) or two free throws every foul (10+)." },
  ],
};

export default guide;
