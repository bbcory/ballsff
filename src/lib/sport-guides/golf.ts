import type { SportGuide } from "./types";

const guide: SportGuide = {
  sport: "golf",
  title: "Golf, explained",
  tagline: "Fewest strokes wins. Four days, 72 holes, and Sunday afternoon is when it gets tense.",
  minutes: 5,
  quick: [
    "Get the ball into the hole in as few shots (**strokes**) as possible.",
    "Each hole has a **par** — the number of strokes a good player should take. Most courses add up to par 70–72.",
    "Scores are shown against par: **-8** means eight under par for the tournament.",
    "A tournament is **four rounds** of 18 holes, Thursday to Sunday. After two rounds, the bottom half is **cut**.",
    "Lowest total score wins. Ties for first go to a **playoff**.",
  ],
  sections: [
    {
      id: "hole",
      title: "A hole, from tee to cup",
      body: [
        "Every hole starts at the **tee**. The long stretch of short grass is the **fairway**; the long grass on the sides is the **rough**. Hit it in the fairway and the next shot is a lot easier.",
        "The **green** is the smooth grass around the hole, where players **putt**. **Bunkers** (sand) and water are the hazards.",
        "Par 3s are short (one shot to the green), par 4s are medium, par 5s are long.",
      ],
      visual: "golf-hole",
    },
    {
      id: "scores",
      title: "Birdies, bogeys and the scoreboard",
      body: [
        "One under par on a hole is a **birdie**. Two under is an **eagle**. One over is a **bogey**, two over is a **double bogey**. A **hole in one** is just that.",
        "The leaderboard shows each player's total **to par**: E is even, -5 is five under.",
        "\"Thru 12\" means the player has finished 12 holes of today's round.",
      ],
      inApp: "Our golf leaderboard shows to-par totals, today's round and how many holes each player has finished.",
    },
    {
      id: "tournament",
      title: "How a tournament works",
      body: [
        "Rounds are played Thursday to Sunday. After Friday, about the top 65 and ties **make the cut** and play the weekend; the rest go home.",
        "Players go out in groups at different times, so the leaderboard is always a little out of sync — someone at -10 thru 12 may be better placed than the leader at -11 who's finished.",
        "If two or more players tie for the lead after 72 holes, they play extra holes (a **playoff**) until there's a winner.",
      ],
      players: [
        { name: "Scottie Scheffler", note: "Hits the ball so straight and so far that his bad days still end near the top." },
        { name: "Rory McIlroy", note: "Huge driver of the ball. He won the 2025 Masters to complete the career Grand Slam." },
      ],
    },
    {
      id: "majors",
      title: "The majors",
      body: [
        "Four tournaments matter most: **The Masters** (April), the **PGA Championship** (May), the **U.S. Open** (June) and **The Open Championship** (July, in the UK).",
        "Winning all four in a career is the **Grand Slam** — only a handful of players have done it.",
        "The **Ryder Cup** (USA vs Europe, every two years) is match play: players win holes, not strokes.",
      ],
    },
  ],
  glossary: [
    { term: "Par", plain: "The expected number of strokes for a hole or round." },
    { term: "Birdie / Eagle", plain: "One / two under par on a hole." },
    { term: "Bogey", plain: "One over par on a hole." },
    { term: "Cut", plain: "After two rounds, the bottom half of the field is sent home." },
    { term: "Up and down", plain: "Getting into the hole in two shots from off the green — a chip, then a putt." },
    { term: "Match play", plain: "A format where each hole is won or lost, not total strokes." },
  ],
  onScreen: [
    { label: "-11", plain: "Eleven under par for the tournament." },
    { label: "E", plain: "Even par." },
    { label: "Thru 14", plain: "Has finished 14 holes in today's round." },
    { label: "T4", plain: "Tied for 4th." },
    { label: "MC", plain: "Missed the cut." },
  ],
};

export default guide;
