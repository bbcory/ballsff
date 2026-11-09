import type { SportGuide } from "./types";

const guide: SportGuide = {
  sport: "soccer",
  title: "Soccer, explained",
  tagline: "Ninety minutes, a running clock, and goals so rare that every one is an event.",
  minutes: 6,
  quick: [
    "Eleven players a side. Get the ball into the other team's goal without using your hands (only the goalkeeper can).",
    "Two **45-minute halves** and a running clock. The ref adds **stoppage time** at the end of each half.",
    "A league match can end in a **draw**. Win = **3 points**, draw = **1**, loss = 0.",
    "**Offside** keeps attackers from camping next to the goal.",
    "A **yellow card** is a warning. A **red card** sends a player off and his team plays a man down.",
  ],
  sections: [
    {
      id: "pitch",
      title: "The pitch",
      body: [
        "The field (the **pitch**) is about 110 yards long. The big box in front of each goal is the **penalty area** — a foul by the defense inside it gives the attacking team a penalty kick.",
        "The goal is 8 yards wide and 8 feet tall. The goalkeeper can use his hands, but only inside his own penalty area.",
      ],
      visual: "soccer-pitch",
    },
    {
      id: "clock",
      title: "The clock and stoppage time",
      body: [
        "The clock never stops. When the ball goes out, when there's an injury, or for a substitution, the referee keeps track and adds that time at the end of the half: **stoppage time** (or added time). \"90+4'\" means four minutes into it.",
        "So a match isn't over at 90:00. Plenty of games are won in the 94th minute.",
      ],
    },
    {
      id: "offside",
      title: "Offside",
      body: [
        "An attacker is offside if, **when the pass is played**, he's closer to the goal line than the ball and the **second-to-last defender** (usually the last outfield defender, since the goalkeeper is the last).",
        "Being in an offside position isn't a foul by itself — it only matters if he gets involved in the play.",
        "You can't be offside in your own half, or from a throw-in, goal kick or corner.",
        "Defenses step up together to catch attackers offside. Fast forwards time their runs to beat it — that half-second is where goals come from.",
      ],
      visual: "soccer-offside",
      players: [
        { name: "Erling Haaland", note: "Lives on the shoulder of the last defender and times his runs so well that one pass is all he needs." },
      ],
    },
    {
      id: "fouls",
      title: "Fouls, cards and penalties",
      body: [
        "Fouls (tripping, pushing, holding, a reckless tackle) give the other team a **free kick**. Close to the goal, that's a real chance to score.",
        "A foul by the defense **inside its own penalty area** is a **penalty kick**: one shooter, the goalkeeper, 12 yards. Most go in.",
        "A **yellow card** is a caution. Two yellows in a match make a **red**. A straight red is for serious fouls or denying an obvious goal. A sent-off player can't be replaced, so his team plays with 10.",
        "**VAR** (video review) checks goals, penalties, red cards and mistaken identity.",
      ],
    },
    {
      id: "players",
      title: "Who does what",
      body: [
        "**Goalkeeper:** stops shots and starts attacks.",
        "**Defenders:** center backs stop strikers; full backs cover the wings and run forward.",
        "**Midfielders:** connect defense and attack — the busiest players on the field.",
        "**Forwards / wingers:** score and create goals.",
        "Each team gets **five substitutions** (in three windows). A player who comes off can't come back on.",
      ],
      players: [
        { name: "Mohamed Salah", note: "Starts wide on the right, cuts inside onto his left foot and curls it into the far corner." },
        { name: "Kylian Mbappé", note: "Blinding speed in behind the defense." },
        { name: "Bukayo Saka", note: "A winger who beats defenders one-on-one and creates chances all game." },
      ],
    },
    {
      id: "competitions",
      title: "Leagues, cups and the table",
      body: [
        "In a league like the **Premier League**, teams play everyone twice (home and away). The table ranks them by points, then goal difference.",
        "At the bottom, the worst three teams are **relegated** to the league below, and three teams come up. That's why a game between two bad teams in May can be the most stressful match of the year.",
        "Cup competitions (the FA Cup, the **Champions League** knockout rounds) can't end in a draw. Tied knockout ties go to **extra time** (two 15-minute halves) and then a **penalty shootout**. Some two-leg ties are decided by **aggregate** — the combined score over both games.",
      ],
    },
    {
      id: "fantasy",
      title: "Reading a match",
      body: [
        "Goals are rare: 2 or 3 per game is normal. A 1–0 can be a great game.",
        "Watch shots on target, **expected goals (xG)** and corners to see which team is actually creating chances.",
      ],
      inApp: "Our soccer game page shows the goals, cards and substitutions as they happen, with lineups and player stats.",
    },
  ],
  glossary: [
    { term: "Clean sheet", plain: "A game where a team doesn't concede a goal." },
    { term: "Brace", plain: "Two goals by one player in a match." },
    { term: "Hat trick", plain: "Three goals by one player in a match." },
    { term: "Own goal", plain: "A player accidentally puts the ball into his own net." },
    { term: "Corner kick", plain: "When the defense knocks the ball over its own goal line, the attacking team kicks it in from the corner." },
    { term: "xG", plain: "Expected goals: how often a shot like that usually goes in. Adds up to how many goals a team 'should' have." },
    { term: "Relegation", plain: "Dropping to the league below for finishing near the bottom." },
    { term: "Aggregate", plain: "Combined score over two matches." },
  ],
  onScreen: [
    { label: "67'", plain: "67th minute." },
    { label: "45+2'", plain: "Two minutes into first-half stoppage time." },
    { label: "HT / FT", plain: "Half time / full time." },
    { label: "Yellow / red square", plain: "A caution or a sending-off." },
    { label: "(agg 3–2)", plain: "The combined score over two legs." },
    { label: "PK / pens", plain: "Penalty kick, or a game decided by a penalty shootout." },
  ],
};

export default guide;
