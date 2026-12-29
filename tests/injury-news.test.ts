import { describe, expect, it } from "vitest";
import { aboutAFinishedGame, clauseMayBeAboutSomeoneElse, namedOpponent, namesSomeoneElse, namedStarterFromText, newsStatusApplies, returnWeekFromText, starterCallCovers, statusForPlayer, statusFromHeadline } from "@/lib/injury-news";

describe("status from a headline", () => {
  it.each([
    ["Kenneth Walker ruled out for Sunday's game vs. Rams", "Out"],
    ["Seahawks' Kenneth Walker III won't play Sunday", "Out"],
    ["Walker (ankle) is out for Week 12", "Out"],
    ["Jaxon Smith-Njigba declared inactive", "Out"],
    ["Christian McCaffrey placed on injured reserve", "IR"],
    ["49ers move McCaffrey to IR with Achilles injury", "IR"],
    ["Tank Dell suffers season-ending knee injury", "IR"],
    ["Drake Maye listed doubtful for Sunday", "Doubtful"],
    ["Ja'Marr Chase questionable for Week 12 with hamstring", "Questionable"],
    ["Tee Higgins will play Sunday", ""],
    ["Bengals activate Joe Burrow from injured reserve", ""],
    ["Joe Burrow activated from IR", ""],
  ])("%s → %s", (text, want) => {
    expect(statusFromHeadline(text)).toBe(want);
  });

  it.each([
    "Kenneth Walker not ruled out for Sunday",
    "Puka Nacua avoids IR, expected to miss no time",
    "Tyreek Hill won't miss any time with wrist injury",
    "Brian Thomas Jr. breaks out with 150 yards",
    "Bijan Robinson sits out of practice Wednesday",
    "Who's out? Week 12 injury roundup",
    "Josh Allen says he isn't worried about the questionable call",
    "Fantasy football: players to start in Week 12",
  ])("ignores: %s", (text) => {
    expect(statusFromHeadline(text)).toBeNull();
  });
});

describe("a hedged season-ending (Dec 26, 2026: DJ Moore caught the game-winning TD and was read as IR)", () => {
  const headline = "Bills WR DJ Moore returns from injury scare to catch game-winning TD";
  const summary = "DJ Moore bounced back from what looked like could be a season-ending injury to catch the game-deciding TD off a 46-yard heave from Josh Allen.";
  it("is not IR", () => {
    expect(statusFromHeadline(summary)).toBeNull();
    expect(statusForPlayer(headline, summary, "dj moore", false)).not.toBe("IR");
    expect(statusFromHeadline("Jaguars fear season-ending injury for Travis Hunter")).toBeNull();
    expect(statusFromHeadline("Ladd McConkey avoids what could have been a season-ending injury")).toBeNull();
  });
  it("a plain one still is", () => {
    expect(statusFromHeadline("Tank Dell suffers season-ending knee injury")).toBe("IR");
    expect(statusFromHeadline("Jake Ferguson has season-ending surgery")).toBe("IR");
  });
});

describe("does the news status apply", () => {
  it("worse news always applies", () => {
    expect(newsStatusApplies("", "Out", "")).toBe(true);
    expect(newsStatusApplies("Questionable", "Out", "")).toBe(true);
    expect(newsStatusApplies("Out", "IR", "")).toBe(true);
  });
  it("same status does nothing", () => {
    expect(newsStatusApplies("Out", "Out", "")).toBe(false);
    expect(newsStatusApplies("O", "Out", "")).toBe(false);
  });
  it("cleared lifts game tags, IR only when activated", () => {
    expect(newsStatusApplies("Questionable", "", "will play")).toBe(true);
    expect(newsStatusApplies("IR", "", "will play")).toBe(false);
    expect(newsStatusApplies("IR", "", "activated from IR")).toBe(true);
    expect(newsStatusApplies("", "", "will play")).toBe(false);
  });
  it("never downgrades IR to questionable/doubtful", () => {
    expect(newsStatusApplies("IR", "Questionable", "")).toBe(false);
  });
});


describe("one player's status from an item naming several", () => {
  it("inactive lists", () => {
    expect(statusForPlayer("Ladd McConkey active, Brock Bowers inactive for Chargers-Raiders", "", "Brock Bowers", false)).toBe("Out");
    expect(statusForPlayer("Ladd McConkey active, Brock Bowers inactive for Chargers-Raiders", "", "Ladd McConkey", false)).toBe("");
    expect(statusForPlayer("Raiders' Meyers, Bowers inactive, Crosby hurt in loss", "Jakobi Meyers (knee/toe) and tight end Brock Bowers (knee) were inactive for Sunday's loss.", "Jakobi Meyers", false)).toBe("Out");
  });
  it("the status is in the summary", () => {
    expect(statusForPlayer("Raiders' Brock Bowers: Missing first game of career", "Bowers (knee) is inactive for Sunday's game against the Colts.", "Brock Bowers", true)).toBe("Out");
    expect(statusForPlayer("Raiders will not have Brock Bowers on Sunday", "", "Brock Bowers", true)).toBe("Out");
    expect(statusForPlayer("Browns' Denzel Boston: Inactive Sunday night", "", "Denzel Boston", true)).toBe("Out");
  });
  it("another player's IR never lands on the teammate named with him", () => {
    // Dec 5, 2026: Gainwell went on IR; the stories named Bucky Irving as the next man up.
    expect(statusForPlayer("Buccaneers place Kenny Gainwell on injured reserve", "His absence puts more responsibility on running backs Bucky Irving and Sean Tucker.", "Bucky Irving", true)).toBeNull();
    expect(statusForPlayer("Buccaneers Place Kenneth Gainwell on Injured Reserve", "Gainwell's shoulder injury forces a depth reshuffle behind emerging starter Bucky Irving.", "Bucky Irving", true)).toBeNull();
    expect(statusForPlayer("Kenny Gainwell placed on IR, Bucky Irving to start", "", "Bucky Irving", true)).toBeNull();
    expect(statusForPlayer("Bucky Irving to carry the load, Kenny Gainwell placed on IR", "", "Bucky Irving", false)).toBeNull();
    expect(statusForPlayer("Bucky Irving to start with Kenny Gainwell placed on IR", "", "Bucky Irving", true)).toBeNull();
    // The headline that did it (from Cory's screenshot, Dec 6, 2026).
    expect(statusForPlayer("How is Bucky Irving affected by Kenny Gainwell heading to IR?", "", "Bucky Irving", true)).toBeNull();
    expect(statusForPlayer("How is Bucky Irving affected by Kenny Gainwell heading to IR?", "", "Bucky Irving", false)).toBeNull();
    // A last name alone, and a headline short enough to look like Title Case.
    expect(statusForPlayer("Irving to start with Gainwell placed on IR", "", "Bucky Irving", true)).toBeNull();
    expect(statusForPlayer("Bucky Irving replaces Kenny Gainwell, who heads to IR", "", "Bucky Irving", true)).toBeNull();
    expect(clauseMayBeAboutSomeoneElse("Tampa Bay Buccaneers place Bucky Irving on IR", "Bucky Irving")).toBe(false);
    expect(statusForPlayer("Tampa Bay Buccaneers place Bucky Irving on IR", "", "Bucky Irving", true)).toBe("IR");
    expect(statusForPlayer("Bucs RB Bucky Irving (shoulder) placed on injured reserve Tuesday", "", "Bucky Irving", true)).toBe("IR");
    // Said about him, it still counts.
    expect(statusForPlayer("Buccaneers' Kenny Gainwell: Placed on IR", "", "Kenny Gainwell", true)).toBe("IR");
    expect(statusForPlayer("Buccaneers place Kenny Gainwell on injured reserve", "", "Kenny Gainwell", true)).toBe("IR");
    expect(statusForPlayer("Kenny Gainwell placed on IR, Bucky Irving to start", "", "Kenny Gainwell", false)).toBe("IR");
    expect(namesSomeoneElse("Raiders will not have Brock Bowers on Sunday", "Brock Bowers")).toBe(false);
    expect(namesSomeoneElse("Tampa Bay rules out Bucky Irving", "Bucky Irving")).toBe(false);
    expect(namesSomeoneElse("Todd Bowles said Bucky Irving will play", "Bucky Irving")).toBe(true);
  });
  it("leaves other players alone", () => {
    expect(statusForPlayer("Ladd McConkey active, Brock Bowers inactive", "", "Justin Herbert", false)).toBeNull();
  });
});


describe("a return week from the news", () => {
  it.each([
    ["Commanders' Brandon Aiyuk won't play until at least Week 14", 12, 14],
    ["Brandon Aiyuk (knee) not expected to play before Week 14, coach says", 12, 14],
    ["Aiyuk out until Week 15", 12, 15],
    ["49ers targeting a Week 14 return for Ricky Pearsall", 12, 14],
    ["Josh Jacobs expected to return in Week 15", 13, 15],
    ["Puka Nacua will miss at least three games", 12, 15],
    ["Jacobs to miss at least 2 more weeks", 12, 14],
  ])("%s", (text, now, want) => {
    expect(returnWeekFromText(text, now)).toBe(want);
  });
  it.each([
    ["Brandon Aiyuk had 80 yards in Week 14", 12],
    ["Aiyuk won't play until at least Week 10", 12], // already past
    ["Commanders hope Aiyuk plays this season", 12],
    ["Justin Jefferson breaks out in Week 13 win", 12],
    ["", 12],
  ])("ignores: %s", (text, now) => {
    expect(returnWeekFromText(text, now)).toBeNull();
  });
});

describe("a quarterback named the starter", () => {
  it.each([
    "Browns name Shedeur Sanders starter for Week 13",
    "Shedeur Sanders named the starting quarterback",
    "Shedeur Sanders will start Sunday against the 49ers",
    "Colts' Anthony Richardson: Gets the start in Week 12",
    "Anthony Richardson to start vs. Texans",
    "Sanders taking over as the starter in Cleveland",
    "Browns' Shedeur Sanders: Starting Sunday",
    "Richardson is the new starter in Indianapolis",
    "Sanders set to make his first NFL start",
  ])("%s", (text) => {
    expect(namedStarterFromText(text)).toBe(true);
  });
  it.each([
    "Shedeur Sanders could start if Deshaun Watson can't go",
    "Shedeur Sanders won't start Sunday",
    "Browns haven't named a starter; Sanders in the competition",
    "Sanders will start the season as the backup",
    "Sanders will start throwing next week",
    "Stefanski may start Sanders on Sunday",
    "Shedeur Sanders throws two touchdowns in relief",
    "Browns considering Sanders to start Sunday",
    "Sanders benched; Watson named the starter",
  ])("not an announcement: %s", (text) => {
    expect(namedStarterFromText(text)).toBe(false);
  });
  it("covers only the next game after the news", () => {
    const at = "2026-11-30T15:00:00Z";
    expect(starterCallCovers(at, "2026-12-06T18:00:00Z")).toBe(true);
    expect(starterCallCovers(at, "2026-12-13T18:00:00Z")).toBe(false);
    expect(starterCallCovers(at, "2026-11-29T18:00:00Z")).toBe(false); // that game was already played
    // A fill-in named for last week's game doesn't carry over to this week's (Mac Jones, then Brock Purdy back).
    expect(starterCallCovers("2026-11-27T20:00:00Z", "2026-11-29T21:25:00Z")).toBe(true);
    expect(starterCallCovers("2026-11-27T20:00:00Z", "2026-12-06T18:00:00Z")).toBe(false);
    expect(starterCallCovers("2026-11-29T14:00:00Z", "2026-12-06T18:00:00Z")).toBe(false);
    // Named after last week's game, for this week's: still counts.
    expect(starterCallCovers("2026-11-30T01:00:00Z", "2026-12-06T18:00:00Z")).toBe(true);
  });
});

describe("leaving a game says nothing about next week", () => {
  const gibbs = (h: string, s = "") => statusForPlayer(h, s, "Jahmyr Gibbs", true);
  it("in-game reports set no status", () => {
    expect(gibbs("Lions' Jahmyr Gibbs: Ruled out for rest of game")).toBeNull();
    expect(gibbs("Lions rule out Jahmyr Gibbs for the remainder of Sunday's game")).toBeNull();
    expect(gibbs("Lions' Jahmyr Gibbs: Won't return Sunday")).toBeNull();
    expect(gibbs("Lions' Jahmyr Gibbs: Injures ankle, iffy to return Sunday", "Gibbs is questionable to return to Sunday's game against the Falcons due to an ankle injury.")).toBeNull();
    expect(gibbs("Jahmyr Gibbs carted to locker room, ruled out")).toBeNull();
    expect(gibbs("Jahmyr Gibbs exits game with ankle injury, out for the night")).toBeNull();
  });
  it("a real ruling for the coming game still counts", () => {
    expect(gibbs("Lions' Jahmyr Gibbs: Ruled out for Week 14")).toBe("Out");
    expect(gibbs("Lions rule out Jahmyr Gibbs vs. Titans", "Jahmyr Gibbs has been ruled out for Sunday's game.")).toBe("Out");
    expect(gibbs("Lions' Jahmyr Gibbs: Listed as questionable")).toBe("Questionable");
    expect(gibbs("Lions' Jahmyr Gibbs: Won't play Sunday")).toBe("Out");
  });
});

describe("headlines about two players (Dec 18, 2026)", () => {
  it("never puts the returning player on Out because someone else in the headline is out", () => {
    expect(statusForPlayer("Injury report: Jahmyr Gibbs back, 2 Lions RBs ruled OUT", "", "Jahmyr Gibbs", true)).not.toBe("Out");
    expect(statusForPlayer("Injury report: Jahmyr Gibbs back, 2 Lions RBs ruled OUT", "", "Jahmyr Gibbs", false)).not.toBe("Out");
  });
  it("reads the starter as playing and the injured one as out", () => {
    const h = "Quinn Ewers to start for Jags after Trevor Lawrence is ruled out";
    expect(statusForPlayer(h, "", "Quinn Ewers", false)).not.toBe("Out");
    expect(statusForPlayer(h, "", "Trevor Lawrence", false)).toBe("Out");
  });
  it("never reads a status for a team defense", () => {
    expect(statusForPlayer("Bengals RB Samaje Perine questionable with hip injury", "Cincinnati faces the Carolina Panthers on Sunday.", "Carolina Panthers", false)).toBeNull();
  });
  it("still reads plain single-player news", () => {
    expect(statusForPlayer("Brandon Aiyuk won't play in Week 15", "", "Brandon Aiyuk", true)).toBe("Out");
    expect(statusForPlayer("Lions' Jahmyr Gibbs: Ruled out for Week 15", "", "Jahmyr Gibbs", true)).toBe("Out");
    expect(statusFromHeadline("NFL Week 15 injury report: Lions' Jahmyr Gibbs back in action")).toBe("");
  });
});

describe("name lists share the status after them", () => {
  it("reads each listed player, and never takes a group's status", () => {
    const h = "NFL injury tracker Week 15: Latest news, fantasy implications as Trevor Lawrence (concussion), Bucky Irving (ankle/personal) ruled out; Jahmyr Gibbs (ankle), Parker Washington (shoulder) set for returns";
    expect(statusForPlayer(h, "", "Trevor Lawrence", false)).toBe("Out");
    expect(statusForPlayer(h, "", "Bucky Irving", false)).toBe("Out");
    expect(statusForPlayer(h, "", "Jahmyr Gibbs", false)).not.toBe("Out");
    expect(statusForPlayer("NFL news roundup: Joe Burrow, Jahmyr Gibbs good to go; Jaycee Horn questionable to make return", "", "Joe Burrow", false)).toBe("");
    expect(statusForPlayer("49ers injury report vs. Chargers: Mike Evans, Deebo Samuel among 4 players questionable with 1 player ruled out", "", "Mike Evans", true)).not.toBe("Out");
  });
});

describe("Title Case headlines about two players (Dec 19, 2026)", () => {
  it("never puts the new starter on Out", () => {
    expect(statusForPlayer("Jaguars Turn to Quinn Ewers as Lawrence Ruled Out vs Texans", "", "Quinn Ewers", true)).not.toBe("Out");
    expect(statusForPlayer("Trevor Lawrence (concussion) out vs. Texans; Quinn Ewers to start for Jaguars", "", "Quinn Ewers", true)).not.toBe("Out");
    expect(statusForPlayer("Trevor Lawrence (concussion) out vs. Texans; Quinn Ewers to start for Jaguars", "", "Trevor Lawrence", true)).toBe("Out");
    expect(statusForPlayer("Jaguars Rule Out QB Trevor Lawrence For Week 15", "", "Trevor Lawrence", true)).not.toBe("");
  });
});

// Found by replaying four weeks of real headlines (Nov 24 to Dec 20, 2026) through the reader.
describe('"out" inside an everyday football phrase is not an injury (Nov 29, 2026)', () => {
  it("the headline that read as Out on a game-day morning", () => {
    // C.J. Stroud played that day and scored 24.5.
    expect(statusForPlayer("Ravens vs. Texans prediction: CJ Stroud aires it out against horrid defense", "New York Post", "cj stroud", true)).toBeNull();
  });
  it("phrasal verbs before vs. / against / a day", () => {
    for (const h of [
      "CJ Stroud ready to air it out against Ravens", "Can CJ Stroud break out against the Ravens?", "CJ Stroud speaks out against officiating",
      "CJ Stroud to tough it out vs. Ravens", "CJ Stroud strikes out against Ravens", "CJ Stroud and Lamar Jackson slug it out Sunday",
      "CJ Stroud stands out vs. Ravens", "CJ Stroud lashes out against critics", "CJ Stroud comes out against expanded playoffs",
    ]) expect(statusForPlayer(h, "", "cj stroud", true), h).toBeNull();
  });
  it("real \"out\" lines still read as Out", () => {
    for (const h of [
      "CJ Stroud out vs. Ravens", "Texans QB CJ Stroud (concussion) out against Ravens", "Texans QB CJ Stroud out Sunday", "CJ Stroud remains out this week",
      "CJ Stroud held out vs. Ravens", "CJ Stroud sits out vs. Ravens", "CJ Stroud will sit out Sunday", "CJ Stroud kept out against Ravens", "CJ Stroud is out vs. Ravens",
      "CJ Stroud ruled out vs. Ravens", "CJ Stroud inactive vs. Ravens",
    ]) expect(statusForPlayer(h, "", "cj stroud", true), h).toBe("Out");
  });
});

describe("a status for a game that is already over is not news (Dec 16, 2026)", () => {
  // A feed re-dated a three-day-old story. D'Andre Swift had been cleared the day before; the Bears' next game was the Bills.
  const stale = "Bears RB D’Andre Swift (knee) inactive vs. Dolphins";
  const bears = { opp: "BUF", kickoff: "2026-12-19T21:30:00Z", prevOpp: "MIA" };
  const wednesday = Date.parse("2026-12-17T02:18:00Z");
  it("reads the opponent a line names", () => {
    expect(namedOpponent(stale)).toBe("MIA");
    expect(namedOpponent("Tucker Kraft Ruled Out Vs. Bills Due to Knee Injury")).toBe("BUF");
    expect(namedOpponent("Jayden Daniels ruled out at Tennessee")).toBe("TEN");
    expect(namedOpponent("Brock Purdy out against the 49ers")).toBe("SF");
    expect(namedOpponent("Saquon Barkley out vs. Seattle Seahawks")).toBe("SEA");
    expect(namedOpponent("Malik Nabers ruled out vs. New York")).toBeNull(); // two teams share the city
    expect(namedOpponent("Garrett Wilson out Sunday")).toBeNull();
    expect(namedOpponent("Joe Burrow at practice Wednesday")).toBeNull();
  });
  it("last week's game: skipped", () => {
    expect(aboutAFinishedGame("Out", stale, bears, wednesday)).toBe(true);
    expect(aboutAFinishedGame("", "D'Andre Swift active vs. Dolphins", bears, wednesday)).toBe(true);
  });
  it("this week's game, before and during it: counts", () => {
    expect(aboutAFinishedGame("Out", "Bears RB D'Andre Swift out vs. Bills", bears, wednesday)).toBe(false);
    expect(aboutAFinishedGame("Out", "D'Andre Swift ruled out vs. Bills", bears, Date.parse("2026-12-19T23:00:00Z"))).toBe(false);
  });
  it("this week's game, the day after: skipped", () => {
    expect(aboutAFinishedGame("Out", "Bears RB D'Andre Swift was inactive vs. Bills", bears, Date.parse("2026-12-20T15:00:00Z"))).toBe(true);
  });
  it("no opponent named, next week's opponent, IR, or no schedule: taken at face value", () => {
    expect(aboutAFinishedGame("Out", "D'Andre Swift out Sunday", bears, wednesday)).toBe(false);
    expect(aboutAFinishedGame("Out", "D'Andre Swift out vs. Packers next week", bears, wednesday)).toBe(false);
    expect(aboutAFinishedGame("IR", "Bears place D'Andre Swift on IR after injury vs. Dolphins", bears, wednesday)).toBe(false);
    expect(aboutAFinishedGame("Out", stale, null, wednesday)).toBe(false);
    expect(aboutAFinishedGame("Out", stale, {}, wednesday)).toBe(false);
  });
  it("a status for a named night game that isn't this week's game: skipped (Dec 29, 2026: 'Lions' Isaac TeSlaa inactive for MNF' came in Tuesday morning and put him Out for a Sunday game)", () => {
    const lions = { opp: "CHI", kickoff: "2027-01-03T21:25:00Z", prevOpp: "NYG" };
    const tuesday = Date.parse("2026-12-29T14:52:00Z");
    expect(aboutAFinishedGame("Out", "Lions' Isaac TeSlaa inactive for MNF due to rules violation", lions, tuesday)).toBe(true);
    expect(aboutAFinishedGame("Out", "Isaac TeSlaa Won't play Monday night", lions, tuesday)).toBe(true);
    // The night game IS this week's game: counts.
    const mnf = { opp: "DET", kickoff: "2026-12-29T01:15:00Z", prevOpp: "MIN" };
    expect(aboutAFinishedGame("Out", "Darnell Mooney Ruled Out for Monday Night Football", mnf, Date.parse("2026-12-26T21:34:00Z"))).toBe(false);
    expect(aboutAFinishedGame("Out", "Tank Dell is inactive on Thursday night", { opp: "PHI", kickoff: "2026-12-25T01:15:00Z", prevOpp: "JAX" }, Date.parse("2026-12-24T23:55:00Z"))).toBe(false);
  });
  it("a rematch the very next week still counts", () => {
    expect(aboutAFinishedGame("Out", "D'Andre Swift out vs. Packers", { opp: "GB", kickoff: "2026-12-27T18:00:00Z", prevOpp: "GB" }, Date.parse("2026-12-23T18:00:00Z"))).toBe(false);
  });
});
