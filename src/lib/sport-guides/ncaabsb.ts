import type { SportGuide } from "./types";

const guide: SportGuide = {
  sport: "ncaabsb",
  title: "College baseball, explained",
  tagline: "Metal bats, weekend series, and the road to Omaha.",
  minutes: 4,
  quick: [
    "The rules are baseball's: **9 innings**, **3 outs** per half-inning, 3 strikes and 4 balls.",
    "Hitters use **metal bats** (BBCOR), so the ball jumps and scores run higher than in MLB.",
    "Conference games come in **three-game weekend series**.",
    "In June, **64 teams** play for eight spots in the College World Series in Omaha.",
  ],
  sections: [
    {
      id: "basics",
      title: "If you're brand new",
      body: [
        "Teams take turns batting. Three outs ends a team's turn. Hit the ball, run the bases, and touch home to score a **run**. Nine innings, most runs wins.",
        "Each at-bat is pitcher vs batter: three **strikes** and the batter is out, four **balls** and he walks to first.",
      ],
      visual: "baseball-diamond",
    },
    {
      id: "differences",
      title: "Coming from MLB?",
      body: [
        "**Metal bats.** They're regulated to play close to wood, but games still see more offense and big comebacks.",
        "**Run rules.** Many conferences end games early when one team leads by 10 or more after seven innings.",
        "**Weekend rotations.** Teams save their best pitcher for Friday night. Sunday starters are a step down, which is why Sunday games can get wild.",
        "**Midweek games** are often bullpen games where coaches use lots of pitchers.",
      ],
      visual: "baseball-count",
    },
    {
      id: "omaha",
      title: "The road to Omaha",
      body: [
        "The NCAA Tournament starts with **64 teams** in 16 four-team regionals (double elimination: you're out after two losses).",
        "The regional winners pair off in **super regionals**, best of three.",
        "The last eight go to the **College World Series** in Omaha, Nebraska, which ends with a best-of-three championship series.",
      ],
      players: [
        { name: "Paul Skenes", note: "Before he was throwing 100 in the majors, he won the 2023 College World Series with LSU." },
      ],
    },
  ],
  glossary: [
    { term: "BBCOR", plain: "The standard metal bats have to meet, so they don't hit the ball much harder than wood." },
    { term: "Regional", plain: "A four-team, double-elimination mini-tournament — the first round of the NCAA Tournament." },
    { term: "Super regional", plain: "A best-of-three series between two regional winners." },
    { term: "Friday night starter", plain: "A team's best starting pitcher, who opens each weekend series." },
  ],
  onScreen: [
    { label: "▲5 / ▼5", plain: "Top or bottom of the 5th inning." },
    { label: "B-S-O", plain: "Balls, strikes and outs." },
  ],
};

export default guide;
