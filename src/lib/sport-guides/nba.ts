import type { SportGuide } from "./types";

const guide: SportGuide = {
  sport: "nba",
  title: "Basketball, explained",
  tagline: "Put the ball in the hoop more than they do. The details are where it gets good.",
  minutes: 6,
  quick: [
    "Five players a side. Score by shooting the ball through the hoop.",
    "Baskets are worth **2**, or **3** from behind the arc. Free throws are **1** each.",
    "Four 12-minute quarters. The clock stops often, so a game takes a bit over two hours.",
    "The offense has **24 seconds** to shoot. That keeps it fast.",
    "Six personal fouls and a player is out of the game.",
  ],
  sections: [
    {
      id: "court",
      title: "The court",
      body: [
        "The rim is 10 feet high. The big curved line is the **three-point line**: 23 feet 9 inches at the top, a bit shorter (22 feet) in the corners, which is why the corner three is a favorite shot.",
        "The painted rectangle under the basket is **the paint** (or the lane). Offensive players can't stand in it for more than 3 seconds at a time.",
        "The **free-throw line** is 15 feet from the hoop. That's where fouled shooters take their free shots.",
      ],
      visual: "basketball-court",
    },
    {
      id: "scoring",
      title: "How you score",
      body: [
        "**2 points** for any basket inside the arc — a layup, a dunk, a jumper.",
        "**3 points** from behind the arc. The league shoots more threes every year because 3 beats 2 even if you make fewer.",
        "**1 point** per free throw. Fouled while shooting a two: two free throws. A three: three free throws. Made the basket anyway? It counts, and you get one more — that's an **and-one**.",
      ],
      players: [
        { name: "Stephen Curry", note: "The reason everyone shoots threes now — he pulls up from 30 feet like it's a layup." },
        { name: "Shai Gilgeous-Alexander", note: "Lives at the free-throw line by getting defenders to foul him on drives." },
      ],
    },
    {
      id: "defense",
      title: "Defense: blocks, steals and goaltending",
      body: [
        "A **block** is swatting a shot away. A **steal** is taking the ball from the offense. Both start fast breaks.",
        "There's a catch on blocks: once a shot is coming down toward the rim, or touching it, you can't touch it. That's **goaltending**, and the basket counts anyway.",
        "Teams can play **man-to-man** (each defender guards one player) or **zone** (each defender guards an area).",
      ],
      players: [
        { name: "Victor Wembanyama", note: "Over 7 feet tall with arms that go on forever. Players drive in, see him, and change their shot — that's a block that doesn't even show up in the box score." },
      ],
    },
    {
      id: "fouls",
      title: "Fouls and the bonus",
      body: [
        "A foul is illegal contact: hitting a shooter's arm, pushing, blocking someone who's already set. Each player gets **6 personal fouls** before he fouls out.",
        "Teams have a foul count too. After a team's **5th foul in a quarter**, every foul after that sends the other team to the line for two shots. That's **the bonus**.",
        "A **charge** is when the defender is set and the offensive player runs into him — the foul goes on the offense. A **block** (the foul kind, not the swat) is the opposite: the defender was still moving.",
        "**Flagrant** and **technical** fouls are for dirty hits and arguing. Two technicals and you're ejected.",
      ],
      visual: "basketball-fouls",
      inApp: "Watch the team foul count on the box score late in quarters — once a team is in the bonus, scoring gets a lot easier.",
    },
    {
      id: "clock",
      title: "The shot clock and the end of games",
      body: [
        "The offense has **24 seconds** to get a shot to hit the rim. If it hits the rim and they get the rebound, the clock resets to 14.",
        "In the last two minutes, teams that are behind foul on purpose. It stops the clock and makes the leader earn points at the free-throw line. That's why the last minute can take 15 real minutes.",
        "Coaches get one **challenge** per game to ask for a replay review (a second one if the first is right).",
      ],
    },
    {
      id: "positions",
      title: "Positions (and why they're blurring)",
      body: [
        "Traditionally: **point guard** (runs the offense), **shooting guard**, **small forward**, **power forward** and **center** (the big guy near the rim).",
        "Today players are versatile. A center might be the best passer on the team, and a guard might be the best rebounder on the floor.",
      ],
      players: [
        { name: "Nikola Jokić", note: "A center who passes like a point guard and regularly gets a triple-double — 10 or more in points, rebounds and assists." },
        { name: "Giannis Antetokounmpo", note: "Covers half the court in two steps on his way to the rim." },
        { name: "Luka Dončić", note: "Slow-looking until he's already past you — step-back threes and lob passes." },
      ],
    },
    {
      id: "season",
      title: "The season",
      body: [
        "82 games from October to April. In November and December there's the **NBA Cup**, an in-season tournament where most games also count in the standings.",
        "The top 6 in each conference make the playoffs. Teams 7 through 10 play a short **play-in tournament** for the last two spots.",
        "Every playoff round is **best of seven**: first to four wins. The last round is the NBA Finals.",
      ],
    },
    {
      id: "fantasy",
      title: "What it means for your fantasy team",
      body: [
        "Basketball fantasy is about **minutes**. A player on the floor 36 minutes a night gets more chances at everything.",
        "Back-to-back games, rest days and blowouts (starters sit the fourth quarter) are the main reasons a player's line comes in low.",
        "The number of games a team plays in a week matters. Four games beats two.",
      ],
      inApp: "In basketball leagues, My Team shows games left this week for each player, and the Live box score marks your players.",
    },
  ],
  glossary: [
    { term: "Rebound", plain: "Grabbing a missed shot. Offensive rebounds give your team another try." },
    { term: "Assist", plain: "A pass that leads straight to a basket." },
    { term: "Turnover", plain: "Losing the ball to the other team without a shot — a bad pass, stepping out of bounds, traveling." },
    { term: "Traveling", plain: "Taking too many steps without dribbling." },
    { term: "Pick and roll", plain: "A teammate stands in the defender's way (the pick), then rolls to the basket for a pass. The most common play in basketball." },
    { term: "Triple-double", plain: "10 or more in three stat categories in one game — usually points, rebounds and assists." },
    { term: "Fast break", plain: "Running the other way quickly after a steal or rebound, before the defense sets up." },
    { term: "And-one", plain: "Scoring while being fouled. The basket counts and you get one free throw." },
    { term: "Alley-oop", plain: "A pass thrown near the rim that a teammate catches in the air and dunks." },
  ],
  onScreen: [
    { label: "Q4 2:31", plain: "Fourth quarter, 2:31 left." },
    { label: "Bonus", plain: "The team is in the bonus: every foul from now on gives the other team two free throws." },
    { label: "PTS / REB / AST", plain: "Points, rebounds, assists." },
    { label: "FG 8-15", plain: "Made 8 of 15 shots." },
    { label: "3PT 3-7", plain: "Made 3 of 7 three-pointers." },
    { label: "+/-", plain: "How many points the team won or lost by while that player was on the floor." },
  ],
};

export default guide;
