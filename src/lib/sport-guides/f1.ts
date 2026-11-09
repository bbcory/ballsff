import type { SportGuide } from "./types";

const guide: SportGuide = {
  sport: "f1",
  title: "Formula 1, explained",
  tagline: "Twenty cars, the fastest racing on earth, and strategy that's half the fun.",
  minutes: 6,
  quick: [
    "About 20 drivers race around a track for roughly 300 km (around 90 minutes).",
    "Where you start depends on **qualifying** the day before. Starting near the front matters a lot.",
    "The top 10 score points: **25** for a win down to **1** for 10th.",
    "Everyone has to **pit** at least once to change tires. When to stop is where races are won.",
    "Two championships: one for drivers, one for teams (constructors).",
  ],
  sections: [
    {
      id: "weekend",
      title: "A race weekend",
      body: [
        "**Friday:** practice sessions. Teams test setups and tires.",
        "**Saturday:** qualifying. Three knockout rounds (Q1, Q2, Q3) where the slowest cars drop out each round. The fastest lap in Q3 earns **pole position** — first place on the grid.",
        "**Sunday:** the race.",
        "Some weekends are **sprint weekends**, with a short Saturday race (about 100 km) that pays points to the top eight.",
      ],
      visual: "race-track",
    },
    {
      id: "points",
      title: "Points and championships",
      body: [
        "The top 10 finishers score: **25, 18, 15, 12, 10, 8, 6, 4, 2, 1**.",
        "Every driver's points add up through the season for the **Drivers' Championship**. Both drivers on a team add up for the **Constructors' Championship**, which decides how prize money is split.",
        "A season has about 24 races, from March to December, all over the world.",
      ],
      visual: "race-points",
    },
    {
      id: "pits",
      title: "Tires and pit stops",
      body: [
        "Tires come in compounds: **soft** (fastest, wears out quickly), **medium**, and **hard** (slower but lasts). In a dry race every car has to use at least two different compounds, so everyone stops at least once.",
        "A pit stop takes about **2 to 3 seconds** for the tire change itself, but driving through the pit lane costs about 20 seconds.",
        "The **undercut**: pit before the car ahead of you, then use your fresh tires to go faster while he's still on old ones. When he pits, you're ahead. The opposite, staying out longer, is the **overcut**.",
        "Rain changes everything: intermediate and full wet tires come out, and the smartest call can win a race.",
      ],
    },
    {
      id: "overtaking",
      title: "Overtaking",
      body: [
        "Passing is hard because the car in front disturbs the air the following car needs for grip.",
        "For 2026 the cars are new. The old DRS flap is gone, and drivers close behind get an extra burst of electric power to help them pass.",
        "On narrow street tracks like Monaco, the whole race can be decided in qualifying.",
      ],
      players: [
        { name: "Max Verstappen", note: "Relentless and aggressive — he'll pass you on the outside where nobody else would try." },
        { name: "Lewis Hamilton", note: "Seven-time champion, now at Ferrari, still one of the best in the rain." },
        { name: "Lando Norris", note: "Smooth and fast over one lap — a qualifying specialist." },
      ],
    },
    {
      id: "flags",
      title: "Flags and safety cars",
      body: [
        "**Yellow flag:** danger ahead, slow down, no passing.",
        "**Safety car:** after a crash, a car leads the field at slow speed while it's cleared. Everyone bunches up, so a big lead disappears — and it's a cheap time to pit.",
        "**Virtual safety car:** same idea, but drivers just slow to a set pace without a car on track.",
        "**Red flag:** race stopped. Cars return to the pit lane and teams can change tires for free.",
        "**Chequered flag:** the race is over.",
      ],
    },
  ],
  glossary: [
    { term: "Pole position", plain: "First place on the starting grid, earned by the fastest qualifying lap." },
    { term: "Grid", plain: "The starting order." },
    { term: "Undercut", plain: "Pitting before a rival to jump him with fresher tires." },
    { term: "Constructor", plain: "A team. Each fields two cars." },
    { term: "Podium", plain: "Finishing in the top three." },
    { term: "DNF", plain: "Did not finish — a crash or a car failure." },
    { term: "Grid penalty", plain: "A driver moved back on the grid, usually for using too many engine parts." },
  ],
  onScreen: [
    { label: "Lap 34/57", plain: "34 laps done out of 57." },
    { label: "+3.412", plain: "This driver is 3.4 seconds behind the leader." },
    { label: "PIT", plain: "In the pit lane right now." },
    { label: "SC / VSC", plain: "Safety car or virtual safety car." },
  ],
};

export default guide;
