import type { SportGuide } from "./types";

const guide: SportGuide = {
  sport: "ncaaf",
  title: "College football, explained",
  tagline: "Same game as the NFL, louder stadiums, and a few rules that change everything late.",
  minutes: 6,
  quick: [
    "The basics are the same as the NFL: **4 downs to go 10 yards**, touchdowns are 6, field goals 3.",
    "There are over 130 teams in the top division (FBS), grouped into conferences like the SEC and Big Ten.",
    "A catch only needs **one foot** in bounds, not two.",
    "Overtime is a shootout: each team gets the ball at the opponent's **25-yard line**.",
    "A **12-team playoff** decides the national champion.",
  ],
  sections: [
    {
      id: "basics",
      title: "If you're brand new",
      body: [
        "The offense has **four tries (downs) to move 10 yards**. Make it and they get four more. Get the ball into the end zone for a **touchdown (6 points)**, then kick for 1 or try a play from the 3 for 2. A **field goal** is 3.",
        "On 4th down, most teams punt it away. When a coach goes for it instead, everyone in the stadium holds their breath.",
        "Four 15-minute quarters. Games run about three and a half hours.",
      ],
      visual: "football-downs",
    },
    {
      id: "differences",
      title: "Coming from the NFL? Here's what changes",
      body: [
        "**One foot in bounds.** A receiver only needs one foot down for a catch on the sideline. In the NFL it's two.",
        "**Down when you hit the ground.** In college, a runner is down the moment a knee or elbow touches the ground, even if nobody touched him. In the NFL he can get up and keep running if no defender touched him.",
        "**The clock.** Since 2024 the clock no longer stops after first downs except in the last two minutes of each half, which made games shorter. There's also now a two-minute timeout like the NFL's.",
        "**Two-point tries start at the 3**, and extra points are kicked from the same short distance as they used to be in the NFL.",
        "**Targeting.** A hit to the head of a defenseless player gets the hitter ejected, and if it's in the second half, he misses the first half of the next game too.",
      ],
      players: [
        { name: "Travis Hunter", note: "Played receiver and cornerback in the same games at Colorado — the kind of thing only college allows a player to try." },
      ],
    },
    {
      id: "overtime",
      title: "Overtime: the best part",
      body: [
        "There's no sudden-death kickoff. Each team gets the ball at the opponent's **25-yard line** and gets one possession. Whoever's ahead after both have had a turn wins.",
        "From the **second overtime**, a touchdown has to be followed by a **two-point try** (no kicking).",
        "From the **third overtime** on, it's just alternating two-point plays, like a penalty shootout. Games have gone seven, eight, nine overtimes.",
      ],
    },
    {
      id: "conferences",
      title: "Conferences and rivalries",
      body: [
        "Teams play most of their games inside their **conference** — the SEC, Big Ten, Big 12 and ACC are the big four. Conference championship games happen the first weekend of December.",
        "Rivalry week (the last regular-season Saturday) is the best day of the year: Ohio State–Michigan, Alabama–Auburn and dozens more, where records go out the window.",
        "A team's **ranking** (the AP Top 25 and the playoff committee's rankings) matters because it decides who gets into the playoff.",
      ],
    },
    {
      id: "playoff",
      title: "The College Football Playoff",
      body: [
        "Since 2024, **12 teams** make the playoff. The highest-ranked conference champions get spots, and the rest go to the highest-ranked teams in the committee's poll.",
        "The top seeds get a first-round bye. First-round games are played on campus at the higher seed's stadium, then the big bowl games (Rose, Sugar, Orange and the rest) host the quarterfinals and semifinals.",
        "The other bowl games are exhibitions for teams with winning records. They're still fun, and a lot of stars sit them out to get ready for the NFL draft.",
      ],
    },
    {
      id: "players",
      title: "Watching for future NFL stars",
      body: [
        "College players can turn pro after three years. The best players at the big schools are on NFL draft boards long before they leave.",
        "Since 2021, players can earn money from their name and likeness (**NIL**), and the **transfer portal** lets them change schools without sitting out. Rosters change a lot more from year to year than they used to.",
      ],
      players: [
        { name: "Joe Burrow", note: "His 2019 season at LSU — 60 touchdown passes and a national title — is the kind of year that turns a backup into the first pick in the draft." },
      ],
    },
  ],
  glossary: [
    { term: "FBS", plain: "The top level of college football — the schools you'll see on TV every Saturday." },
    { term: "Power conference", plain: "The SEC, Big Ten, Big 12 and ACC — the conferences with the most money and the best records." },
    { term: "Bowl game", plain: "A postseason game. A few are playoff games; most are rewards for a good season." },
    { term: "Redshirt", plain: "A player who sits out a year (or plays four games or fewer) to keep a year of eligibility." },
    { term: "Transfer portal", plain: "The list players join to switch schools." },
    { term: "Targeting", plain: "A hit to a defenseless player's head or neck. Automatic ejection." },
    { term: "Rivalry week", plain: "The last regular-season Saturday, packed with the oldest rivalries." },
  ],
  onScreen: [
    { label: "#5", plain: "Ranking next to a team name — 5th in the AP poll." },
    { label: "3rd & 4 · OSU 40", plain: "Third down, 4 yards to go, ball at Ohio State's 40." },
    { label: "OT2", plain: "Second overtime — touchdowns now need a two-point try." },
  ],
};

export default guide;
