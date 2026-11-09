import type { SportGuide } from "./types";

const guide: SportGuide = {
  sport: "tennis",
  title: "Tennis, explained",
  tagline: "The scoring sounds made up. Here's the version that makes sense.",
  minutes: 5,
  quick: [
    "Points make games, games make sets, sets make a match.",
    "Points in a game go **0 (love), 15, 30, 40, game**. You have to win by two.",
    "First to **6 games** wins the set (by two). At 6–6 it's a **tiebreak**.",
    "Most matches are **best of three sets**. Men at the Grand Slams play **best of five**.",
    "Players take turns serving a whole game. Winning the other player's serve is a **break**.",
  ],
  sections: [
    {
      id: "scoring",
      title: "The scoring",
      body: [
        "Within a game: zero is **love**, then **15, 30, 40**, then the game. Tap through the demo below to see it.",
        "At **40–40** it's **deuce**. The next point gives someone **advantage**; win the next one too and you take the game, lose it and it's back to deuce.",
        "Games: first to **6**, but you need to be two ahead (6–4 wins, 6–5 doesn't). At 6–6, a **tiebreak**: first to 7 points, by two.",
        "At the Grand Slams, the deciding set goes to a longer tiebreak — first to 10.",
      ],
      visual: "tennis-score",
    },
    {
      id: "serve",
      title: "Serving and breaks",
      body: [
        "One player serves the whole game, then they switch. Serving is an advantage, so holding your own serve is expected.",
        "You get two tries to land a serve. Miss both and it's a **double fault** — point to the other player.",
        "Winning a game on the other player's serve is a **break of serve**. One break is often enough to win a set. A **break point** is a point where the receiver could break.",
      ],
      players: [
        { name: "Jannik Sinner", note: "Hits the ball early and flat from the baseline, taking time away from everyone." },
        { name: "Carlos Alcaraz", note: "Power, speed and drop shots nobody sees coming." },
        { name: "Aryna Sabalenka", note: "One of the biggest hitters in the women's game." },
      ],
    },
    {
      id: "court",
      title: "The court",
      body: [
        "Singles uses the inner lines; doubles adds the wider alleys on the sides.",
        "A ball that touches any part of a line is in. Electronic line calling now makes most of those calls.",
        "Surfaces change how the game plays: **clay** is slow with high bounces, **grass** is fast and low, **hard courts** are in between.",
      ],
      visual: "tennis-court",
    },
    {
      id: "season",
      title: "Grand Slams and the tour",
      body: [
        "The four **Grand Slams**: the Australian Open (January, hard court), the French Open (May–June, clay), Wimbledon (July, grass) and the US Open (August–September, hard court).",
        "Around them, the ATP (men) and WTA (women) tours run tournaments almost every week. Rankings come from results over the last 12 months.",
      ],
      players: [
        { name: "Novak Djokovic", note: "The player with the most men's Grand Slam titles ever." },
        { name: "Coco Gauff", note: "Elite speed and defense — she turns defense into winners." },
      ],
    },
  ],
  glossary: [
    { term: "Love", plain: "Zero." },
    { term: "Deuce", plain: "40–40. Someone has to win two points in a row." },
    { term: "Ace", plain: "A serve the opponent can't touch." },
    { term: "Break", plain: "Winning a game on the opponent's serve." },
    { term: "Tiebreak", plain: "A set-deciding game at 6–6: first to 7 points, by two." },
    { term: "Unforced error", plain: "A mistake on a shot that should have been made." },
    { term: "Seed", plain: "A ranked player placed in the draw so the best don't meet early." },
  ],
  onScreen: [
    { label: "6-4 3-2", plain: "Won the first set 6–4, leads the second 3–2." },
    { label: "40-30", plain: "The score in the current game (server's score first)." },
    { label: "AD", plain: "Advantage, after deuce." },
    { label: "7-6(5)", plain: "Won the set in a tiebreak; the loser scored 5 points in it." },
    { label: "Ball dot", plain: "Who's serving." },
  ],
};

export default guide;
