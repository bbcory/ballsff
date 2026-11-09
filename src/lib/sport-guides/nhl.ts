import type { SportGuide } from "./types";

const guide: SportGuide = {
  sport: "nhl",
  title: "Hockey, explained",
  tagline: "Fastest team sport there is. Once you know offside and icing, you can follow every whistle.",
  minutes: 7,
  quick: [
    "Six players a side: five skaters and a **goalie**. Shoot the puck into the net to score.",
    "Three **20-minute periods**. Every goal is 1 point.",
    "Players change on the fly — shifts are under a minute because skating that hard is exhausting.",
    "Break a rule and you sit in the **penalty box**. Your team plays a player short — that's a **power play** for the other side.",
    "Tied after 60 minutes: **3-on-3 overtime**, then a shootout (regular season only).",
  ],
  sections: [
    {
      id: "rink",
      title: "The rink",
      body: [
        "The rink is 200 feet long. The **red line** cuts it in half. The two **blue lines** split it into three zones: your defensive zone, the neutral zone in the middle, and the attacking zone.",
        "The goal is 6 feet wide and 4 feet tall, with a blue half-circle in front called the **crease** — the goalie's space.",
        "The red dots and circles are **faceoff spots**. Every time play stops, it restarts with a faceoff: two players fight for the puck dropped between them.",
      ],
      visual: "hockey-rink",
    },
    {
      id: "offside",
      title: "Offside (the rule everyone asks about)",
      body: [
        "Simple version: **the puck has to cross the blue line into the attacking zone before any attacking player does**.",
        "If a player skates over the blue line ahead of the puck, the linesman blows the whistle and there's a faceoff outside the zone.",
        "The exact test is the player's skates. One skate still touching the blue line, or behind it, when the puck crosses is fine — that's why replays zoom in on skates.",
        "It stops teams from parking a player next to the other goalie waiting for a long pass.",
      ],
      visual: "hockey-offside",
    },
    {
      id: "icing",
      title: "Icing",
      body: [
        "If a team shoots the puck from **behind the red line** all the way past the other team's **goal line** and nobody touches it, that's **icing**.",
        "Play stops, and the faceoff goes all the way back to the end of the team that iced it. And that team **can't change players** — so tired players have to stay out there. That's the real punishment.",
        "A team that's shorthanded (on the penalty kill) is allowed to ice the puck.",
      ],
    },
    {
      id: "penalties",
      title: "Penalties and power plays",
      body: [
        "A **minor penalty** (tripping, hooking, slashing, high-sticking, holding) sends a player to the box for **2 minutes**. If the other team scores during it, he comes out early.",
        "A **double minor** is 4 minutes — usually a high stick that draws blood. A **major** is 5 minutes, usually fighting, and he serves all of it even if they score.",
        "While he's in the box, his team plays **4 against 5**. The team with the extra skater is on the **power play (PP)**; the other team is on the **penalty kill (PK)**.",
        "If the refs raise an arm, a penalty is coming but they wait until the guilty team touches the puck. Meanwhile the other team pulls its goalie for an extra skater, because they can't give up a goal on that play.",
      ],
      inApp: "Our game screen shows \"PP\" next to the team on the power play and the time left on it.",
    },
    {
      id: "players",
      title: "Who does what",
      body: [
        "**Forwards** (a center and two wingers) attack. The center takes faceoffs.",
        "**Defensemen** (two) protect the net, block shots and start rushes with passes. The best ones join the attack too.",
        "**Goalie:** the most important player on the ice. A hot goalie can steal a playoff series by himself.",
        "Teams roll **four lines** of forwards and **three pairs** of defensemen. Shifts last 40–50 seconds.",
      ],
      players: [
        { name: "Connor McDavid", note: "Skates faster with the puck than most players can without it — he can go end to end in a few seconds." },
        { name: "Cale Makar", note: "A defenseman who drives the offense like a forward." },
        { name: "Connor Hellebuyck", note: "The kind of goalie who makes 40 saves and wins a game his team had no business winning." },
        { name: "Alex Ovechkin", note: "In 2025 he passed Wayne Gretzky for the most goals ever — most of them one-timers from the left circle on the power play." },
      ],
    },
    {
      id: "scoring",
      title: "Goals, assists and the points system",
      body: [
        "A goal counts when the whole puck crosses the goal line. Up to two players who touched it before the scorer get **assists**. In hockey stats, goals and assists are both **points**.",
        "In the standings, a win is **2 points**, an overtime or shootout loss is **1**, and a regulation loss is **0**. That one point for losing in OT is why late-season games that go to overtime matter so much.",
        "Late in a game, a team that's losing by one or two **pulls the goalie** for an extra skater. The other team can then score into the empty net.",
      ],
    },
    {
      id: "ot",
      title: "Overtime and shootouts",
      body: [
        "Regular season: a **5-minute, 3-on-3** sudden-death overtime. With all that open ice, it's chaos. Still tied? A **shootout**: three shooters each, one-on-one against the goalie.",
        "Playoffs: no shootouts. Full **5-on-5 sudden death**, 20-minute periods, until someone scores. Some playoff games go into a fifth or sixth overtime.",
      ],
    },
    {
      id: "season",
      title: "The season",
      body: [
        "82 games from October to April. **16 teams** make the playoffs — eight per conference.",
        "Every round is **best of seven**. The winner of the final gets the **Stanley Cup**, and every player gets a day with it.",
      ],
    },
  ],
  glossary: [
    { term: "Hat trick", plain: "Three goals by one player in a game. Fans throw hats on the ice." },
    { term: "One-timer", plain: "Shooting a pass straight away without stopping it first." },
    { term: "Five-hole", plain: "The gap between a goalie's legs." },
    { term: "Empty net", plain: "When a team pulls its goalie, the net behind is open." },
    { term: "Shorthanded goal", plain: "A goal scored by the team that's a player down." },
    { term: "Save percentage", plain: "Share of shots on goal a goalie stops. .915 is good; .925 is excellent." },
    { term: "Plus/minus", plain: "Even-strength goals for minus goals against while a player is on the ice." },
    { term: "Line change", plain: "Swapping the players on the ice, usually while play keeps going." },
  ],
  onScreen: [
    { label: "P2 12:04", plain: "Second period, 12:04 left." },
    { label: "PP 1:22", plain: "This team is on the power play, 1:22 left on it." },
    { label: "SOG", plain: "Shots on goal — shots that would have gone in if the goalie didn't stop them." },
    { label: "EN", plain: "Empty-net goal." },
    { label: "SO", plain: "Decided in a shootout." },
    { label: "G / A / PTS", plain: "Goals, assists, points (goals + assists)." },
  ],
};

export default guide;
