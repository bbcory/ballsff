import type { SportGuide } from "./types";

const guide: SportGuide = {
  sport: "nfl",
  title: "Football, explained",
  tagline: "It looks like chaos. It's really a game of inches, four tries at a time.",
  minutes: 7,
  quick: [
    "Two teams, 11 players each. One has the ball (offense), one is trying to stop them (defense).",
    "The offense gets **4 tries (downs) to move 10 yards**. Make it and the count resets. Miss it and the other team gets the ball.",
    "Get it into the end zone for a **touchdown (6)**, then kick for 1 or go for 2. Kick it through the uprights for a **field goal (3)**.",
    "Four 15-minute quarters. The clock stops a lot, so a game takes about three hours.",
    "Most teams punt the ball away on 4th down instead of risking it — when they don't, that's the moment to pay attention.",
  ],
  sections: [
    {
      id: "field",
      title: "The field",
      body: [
        "The field is 100 yards long with a 10-yard **end zone** at each end. The numbers count up from each goal line to the 50 in the middle, so \"the 30\" could be on either side — that's why you'll hear \"their own 30\" or \"the Chiefs' 30\".",
        "Each team defends one end zone and attacks the other. They switch ends every quarter.",
        "The two rows of short lines down the middle are the **hash marks**. Every play starts between them, so a ball that goes out of bounds gets brought back in.",
      ],
      visual: "football-field",
      inApp: "On a live game, the little field in the scoreboard shows where the ball is and which way the offense is going.",
    },
    {
      id: "downs",
      title: "Downs: the whole game in one idea",
      body: [
        "This is the one thing to get and everything else clicks. The offense gets **four plays (downs) to gain 10 yards**. If they get there, it's a **first down** and they get four new tries.",
        "So \"**2nd & 6**\" means: second try, 6 yards still to go. \"3rd & 1\" is easy. \"3rd & 12\" is trouble.",
        "On 4th down most teams **punt** (kick it far away) or try a **field goal** if they're close enough. Going for it on 4th down and missing hands the other team great field position, which is why it's a big decision.",
      ],
      visual: "football-downs",
      players: [
        { name: "Josh Allen", note: "Built like a linebacker and runs QB sneaks on short downs — 3rd & 1 with him is close to automatic." },
      ],
      inApp: "Our scoreboard shows it as \"2nd & 6 · KC 35\" — down, yards to go, and where the ball is.",
    },
    {
      id: "scoring",
      title: "How you score",
      body: [
        "**Touchdown — 6 points.** Carry the ball into the end zone or catch it there.",
        "**Extra point — 1 point.** After a touchdown, kick it through the uprights from about 33 yards. It's usually good, but not always.",
        "**Two-point conversion — 2 points.** Or skip the kick and run one more play from the 2-yard line. Teams do this when they're chasing.",
        "**Field goal — 3 points.** Kick it through the uprights from wherever you are. Anything past about 55 yards is a long try.",
        "**Safety — 2 points** for the defense, if they tackle the ball carrier in his own end zone. Rare, and the team that gave it up has to kick the ball away too.",
      ],
      visual: "football-scoring",
      players: [
        { name: "Brandon Aubrey", note: "A kicker with a huge leg — 60-yard field goals stop being a prayer when he's lining up." },
      ],
    },
    {
      id: "positions",
      title: "Who does what",
      body: [
        "**Quarterback (QB):** touches the ball every play. Throws it, hands it off, or runs. The most important player on the field.",
        "**Running back (RB):** takes handoffs and runs. Also catches short passes and blocks.",
        "**Wide receivers (WR) and tight ends (TE):** catch passes. Tight ends are bigger and block too.",
        "**Offensive line:** five big guys whose only job is to protect the QB and open holes for runs. You'll only hear their names when something goes wrong.",
        "**Defense:** linemen try to get to the QB (a **sack** is tackling him before he throws), linebackers do a bit of everything, and **cornerbacks and safeties** cover receivers.",
      ],
      players: [
        { name: "Patrick Mahomes", note: "Throws from weird angles while running sideways — the reason defenses can't relax even when they've covered everyone." },
        { name: "Lamar Jackson", note: "A quarterback who's also one of the fastest runners on the field." },
        { name: "Myles Garrett", note: "The kind of pass rusher who gets a sack and changes the whole drive." },
        { name: "Ja'Marr Chase", note: "A receiver who turns a short catch into a long touchdown." },
      ],
    },
    {
      id: "clock",
      title: "Why the clock stops so much",
      body: [
        "A game is four 15-minute quarters, but the clock stops on incomplete passes, when a player runs out of bounds, after scores, for penalties and timeouts. That's why an hour of game time takes about three.",
        "Each team gets **3 timeouts per half**. At the **two-minute warning** (2:00 left in each half) the clock stops automatically.",
        "Late in close games, the team that's ahead runs the ball to keep the clock moving. The team behind throws to the sideline so the receiver can step out and stop it. Watching that tug-of-war is half the fun of the last five minutes.",
      ],
      inApp: "Our win probability and live fantasy projections know about this: a team down 10 with three minutes left throws a lot more, so their receivers' projections go up.",
    },
    {
      id: "penalties",
      title: "Flags (penalties)",
      body: [
        "When a ref throws a yellow flag, someone broke a rule. The team that did it loses yards.",
        "The ones you'll hear most: **holding** (grabbing a player to block him — 10 yards), **false start** (an offensive player moves before the snap — 5 yards), **offside** (a defender crosses the line early — 5 yards), and **pass interference** (blocking a receiver from catching the ball — the ball goes to the spot of the foul, which can be 40 yards).",
        "Coaches can **challenge** some calls by throwing a red flag. If the replay shows the refs were wrong, the call changes.",
      ],
    },
    {
      id: "kicks",
      title: "Kickoffs and punts",
      body: [
        "Every half starts with a **kickoff**, and the scoring team kicks to the other team after every score.",
        "The NFL changed its kickoff in 2024 so players start closer together and fewer kicks are just knelt down. A kick that goes into the end zone and isn't returned (a **touchback**) puts the ball at the 35 now.",
        "A **punt** is a 4th-down kick to push the other team back. A great punt pins them inside their own 10, which matters more than you'd think.",
      ],
    },
    {
      id: "overtime",
      title: "Overtime and the playoffs",
      body: [
        "Tied after four quarters? There's a 10-minute **overtime** in the regular season. Both teams are guaranteed a possession, then the next score wins. It can still end in a tie in the regular season.",
        "In the playoffs, overtime keeps going until someone wins.",
        "The season is 17 games. Seven teams from each conference (AFC and NFC) make the playoffs. The top seed in each gets a week off. One loss and you're out, all the way to the **Super Bowl**.",
      ],
    },
    {
      id: "fantasy",
      title: "What it means for your fantasy team",
      body: [
        "In most leagues, receivers get points for yards and catches, quarterbacks for passing yards and touchdowns, and everyone loses points for turnovers.",
        "Short yardage near the goal line is where touchdowns come from. A running back who gets those carries (the **goal-line back**) can score a lot even if his yardage is small.",
        "Garbage time is real: a team losing big throws a lot late, and that can save a fantasy week even though the game was over.",
      ],
      inApp: "Gold edges and the \"Yours\" tag on a play mean that player is on one of your fantasy teams.",
    },
  ],
  glossary: [
    { term: "Snap", plain: "The center hands the ball back between his legs to start the play." },
    { term: "Line of scrimmage", plain: "The imaginary line where the ball sits before a play. Neither team can cross it before the snap." },
    { term: "Red zone", plain: "Inside the opponent's 20-yard line. Teams that score touchdowns here, not field goals, win games." },
    { term: "Turnover", plain: "Giving the ball away: an interception (a defender catches a pass) or a fumble (the ball comes loose and the defense gets it)." },
    { term: "Sack", plain: "Tackling the quarterback behind the line before he throws." },
    { term: "Play action", plain: "The QB fakes a handoff, then throws. It works when the defense believes the run." },
    { term: "Blitz", plain: "The defense sends extra players after the QB. Risky — if it doesn't get there, someone's open." },
    { term: "Pick-six", plain: "An interception returned for a touchdown." },
    { term: "Two-minute drill", plain: "The hurry-up offense at the end of a half: no huddle, throws to the sideline, spiking the ball to stop the clock." },
    { term: "Hail Mary", plain: "A long, desperate throw into the end zone on the last play." },
    { term: "Bye week", plain: "Each team gets one week off during the season. Bad news for your fantasy lineup that week." },
  ],
  onScreen: [
    { label: "2nd & 6", plain: "Second down, 6 yards needed for a first down." },
    { label: "KC 35", plain: "The ball is on the Chiefs' 35-yard line (their side of the field)." },
    { label: "1st & Goal", plain: "Close enough that the next first down would be a touchdown." },
    { label: "Q3 8:42", plain: "Third quarter, 8 minutes 42 seconds left in it." },
    { label: "TO ●●○", plain: "Timeouts left — two in this example." },
    { label: "Ball icon", plain: "The team that has the ball right now." },
  ],
};

export default guide;
