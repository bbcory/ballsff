import { describe, expect, it } from "vitest";
import { playLabel } from "@/lib/play-label";
import { fakeKick, finalRuling, readFootballPlay, stripFormation } from "@/lib/football-play";
import { specialTeamsPlay } from "@/lib/special-teams";
import { scoreBanner, touchdownHeadline, turnoverBanner } from "@/lib/score-banner";

const P = (playType: string, text: string, f: Partial<{ isScoring: boolean; isTurnover: boolean; scoreValue: number; shootingPlay: boolean; shotMade: boolean }> = {}) => ({ playType, text, isScoring: false, isTurnover: false, ...f });
const nfl: Array<[string, ReturnType<typeof P>]> = [
  ["fake punt pass", P("Pass Reception", "(Punt formation) J.Fox pass short left to T.Martin pushed ob at TEN 49 for 10 yards (M.Harris).")],
  ["fake punt run", P("Rush", "(Punt formation) J.Fox right end to DET 45 for 8 yards (K.Byard).")],
  ["fake FG TD", P("Passing Touchdown", "(Field Goal formation) J.Fox pass short right to B.Wright for 6 yards, TOUCHDOWN. J.Bates extra point is GOOD.", { isScoring: true })],
  ["real punt", P("Punt", "(Punt formation) J.Fox punts 48 yards to TEN 12, fair catch by M.Harris.")],
  ["real FG", P("Field Goal Good", "(Field Goal formation) J.Bates 44 yard field goal is GOOD, Center-H.Hatten, Holder-J.Fox.", { isScoring: true })],
  ["punt formation penalty", P("Penalty", "(Punt formation) PENALTY on DET, Delay of Game, 5 yards, enforced at DET 30 - No Play.")],
  ["pass + declined flag", P("Pass Reception", "(Shotgun) J.Goff pass deep right to J.Williams to TEN 20 for 32 yards (R.McCreary). PENALTY on TEN-J.Brownlee, Defensive Offside, declined.")],
  ["pass + tacked on flag", P("Pass Reception", "J.Goff pass short middle to S.LaPorta to TEN 30 for 12 yards (K.Byard). PENALTY on TEN-K.Byard, Face Mask, 15 yards, enforced at TEN 30.")],
  ["DPI no play", P("Penalty", "(Shotgun) J.Goff pass incomplete deep left to J.Williams. PENALTY on TEN-L.Sneed, Defensive Pass Interference, 28 yards, enforced at DET 40 - No Play.")],
  ["false start", P("Penalty", "PENALTY on DET-P.Sewell, False Start, 5 yards, enforced at DET 25 - No Play.")],
  ["run fumble lost", P("Fumble Recovery (Opponent)", "T.Pollard left tackle to TEN 34 for 4 yards (A.Anzalone). FUMBLES (A.Anzalone), RECOVERED by DET-B.Branch at TEN 33.", { isTurnover: true })],
  ["run fumble own", P("Fumble Recovery (Own)", "T.Pollard left tackle to TEN 34 for 4 yards (A.Anzalone). FUMBLES (A.Anzalone), recovered by TEN-P.Skoronski at TEN 33.")],
  ["aborted snap own", P("Fumble Recovery (Own)", "C.Ward Aborted. L.Cushenberry FUMBLES at TEN 30, recovered by TEN-C.Ward at TEN 26.")],
  ["kneel", P("Rush", "J.Goff kneels to DET 44 for -1 yards.")],
  ["spike", P("Pass Incompletion", "J.Goff spiked the ball to stop the clock.")],
  ["sack", P("Sack", "(Shotgun) C.Ward sacked at TEN 20 for -7 yards (A.Hutchinson).")],
  ["strip sack lost", P("Fumble Recovery (Opponent)", "(Shotgun) C.Ward sacked at TEN 20 for -7 yards (A.Hutchinson). FUMBLES (A.Hutchinson), RECOVERED by DET-A.McNeill at TEN 18.", { isTurnover: true })],
  ["int", P("Pass Interception Return", "(Shotgun) C.Ward pass deep middle intended for C.Ridley INTERCEPTED by K.Joseph at DET 30. K.Joseph to DET 42 for 12 yards.", { isTurnover: true })],
  ["reversed to incomplete", P("Pass Incompletion", "(Shotgun) J.Goff pass short right to A.St. Brown to TEN 20 for 12 yards (J.Brownlee). The Replay Official reviewed the pass completion ruling, and the play was REVERSED. (Shotgun) J.Goff pass incomplete short right to A.St. Brown.")],
  ["reversed int", P("Pass Incompletion", "C.Ward pass short left intended for C.Ridley INTERCEPTED by T.Arnold at DET 40. The Replay Official reviewed the interception ruling, and the play was REVERSED. C.Ward pass incomplete short left to C.Ridley.")],
  ["2pt good", P("Two Point Pass", "TWO-POINT CONVERSION ATTEMPT. J.Goff pass to A.St. Brown is complete. ATTEMPT SUCCEEDS.", { isScoring: true })],
  ["2pt fail", P("Two Point Rush", "TWO-POINT CONVERSION ATTEMPT. J.Gibbs rushes right end. ATTEMPT FAILS.")],
  ["safety", P("Safety", "(Shotgun) C.Ward sacked in End Zone for -8 yards, SAFETY (A.Hutchinson).", { isScoring: true })],
  ["run no verb", P("Rush", "S.Vaki to TEN 30 for 4 yards (J.Holmes).")],
  ["run", P("Rush", "S.Vaki right guard to TEN 30 for 4 yards (J.Holmes).")],
  ["scramble", P("Rush", "(Shotgun) C.Ward scrambles left end to TEN 45 for 9 yards (J.Campbell).")],
  ["incomplete", P("Pass Incompletion", "(Shotgun) J.Goff pass incomplete short left to S.LaPorta.")],
  ["timeout", P("Timeout", "Timeout #2 by DET at 02:19.")],
  ["2 min", P("Two-minute warning", "Two-Minute Warning")],
  ["end q", P("End Period", "END QUARTER 1")],
  ["kickoff tb", P("Kickoff", "J.Bates kicks 65 yards from DET 35 to end zone, Touchback to the TEN 30.")],
  ["pick six", P("Interception Return Touchdown", "C.Ward pass short right intended for C.Okonkwo INTERCEPTED by B.Branch at TEN 30. B.Branch for 30 yards, TOUCHDOWN.", { isScoring: true, isTurnover: true })],
  ["blocked punt", P("Blocked Punt", "(Punt formation) J.Stonehouse punt is BLOCKED by D.Reed, Center-M.Cox, RECOVERED by DET-K.Dorsey at TEN 10.")],
  ["TD pass", P("Passing Touchdown", "(Shotgun) J.Goff pass short left to A.St. Brown for 9 yards, TOUCHDOWN. J.Bates extra point is GOOD, Center-H.Hatten, Holder-J.Fox.", { isScoring: true })],
  ["cfb Pat pass", P("Pass Reception", "Pat Bryant pass complete to Ryan Wingo for 12 yds to the TEX 40 for a 1ST down")],
  ["cfb run", P("Rush", "Quintrevion Wisner run for 4 yds to the UGA 20")],
  ["cfb fg", P("Field Goal Good", "Bert Auburn 35 yd FG GOOD", { isScoring: true })],
  ["cfb punt", P("Punt", "Michael Kern punt for 45 yds, fair catch by Dillon Bell at the UGA 20")],
  ["cfb sack", P("Sack", "Arch Manning sacked by Mykel Williams for a loss of 7 yards to the TEX 30")],
  ["cfb penalty", P("Penalty", "TEXAS Penalty, False Start (Kelvin Banks Jr.) to the TEX 20")],
  ["cfb fumble lost", P("Fumble Recovery (Opponent)", "Quintrevion Wisner run for 3 yds to the UGA 20 Quintrevion Wisner fumbled, recovered by UGA Jalon Walker", { isTurnover: true })],
  ["turnover on downs", P("Pass Incompletion", "(Shotgun) C.Ward pass incomplete deep right to C.Ridley.", { isTurnover: true })],
];
const other: Array<[string, string, ReturnType<typeof P>]> = [
  ["mlb", "gidp", P("Grounded Into DP", "Freeman grounds into double play, second baseman Edman to shortstop Betts to first baseman Muncy.")],
  ["mlb", "Walker flies out", P("Flyout", "Walker flies out to center fielder Rodriguez.")],
  ["mlb", "walk", P("Walk", "Ohtani walks.")],
  ["mlb", "double", P("Double", "Betts doubles to deep left field.")],
  ["mlb", "steal", P("Stolen Base", "Ohtani steals second base.")],
  ["mlb", "Whit single", P("Single", "Whit Merrifield singles to right.")],
  ["mlb", "strike looking", P("Strike Looking", "Strike 1 Looking")],
  ["mlb", "sac bunt", P("Sac Bunt", "Kim out on a sacrifice bunt, pitcher to first.")],
  ["mlb", "error", P("Reached on Error", "Smith reaches on a throwing error by third baseman Chapman.")],
  ["mlb", "lineout Whitlock", P("Lineout", "Whitlock lines out to shortstop Seager.")],
  ["nba", "blocking foul", P("Personal Foul", "Draymond Green blocking foul (Tony Brothers)")],
  ["nba", "shooting foul", P("Shooting Foul", "Rudy Gobert shooting foul")],
  ["nba", "travel", P("Traveling", "Luka Doncic traveling")],
  ["nba", "steal", P("Bad Pass Turnover", "LeBron James bad pass (Jrue Holiday steals)", { isTurnover: true })],
  ["nba", "block", P("Block", "Victor Wembanyama blocks Jalen Brunson 's 4-foot driving layup")],
  ["nba", "rebound", P("Defensive Rebound", "Nikola Jokic defensive rebound")],
  ["nba", "timeout", P("Full Timeout", "Lakers Full timeout")],
  ["nba", "3", P("Jump Shot", "Stephen Curry makes 27-foot three point jumper", { isScoring: true, scoreValue: 3, shootingPlay: true, shotMade: true })],
  ["nhl", "blocked shot", P("Blocked Shot", "Shot by Auston Matthews blocked by Zach Whitecloud")],
  ["nhl", "missed", P("Missed Shot", "Connor McDavid Wrist Shot missed wide of net")],
  ["nhl", "hit", P("Hit", "Zach Whitecloud credited with hit on Brad Marchand in neutral zone")],
  ["nhl", "faceoff Whitecloud", P("Faceoff", "Whitecloud won faceoff in defensive zone")],
  ["nhl", "save", P("Shot", "Shot on goal by Nathan MacKinnon saved by Jake Oettinger")],
  ["nhl", "giveaway", P("Giveaway", "Giveaway by Cale Makar in defensive zone")],
  ["nhl", "penalty", P("Penalty", "Brad Marchand 2 minutes for Tripping")],
  ["soccer", "goal box", P("Goal", "Goal! Arsenal 1, Chelsea 0. Bukayo Saka (Arsenal) left footed shot from the centre of the penalty area to the bottom left corner.", { isScoring: true })],
  ["soccer", "pen goal", P("Penalty - Scored", "Goal! Arsenal 2, Chelsea 0. Martin Odegaard (Arsenal) converts the penalty with a left footed shot to the bottom right corner.", { isScoring: true })],
  ["soccer", "foul", P("Foul", "Foul by Declan Rice (Arsenal).")],
  ["soccer", "corner", P("Corner", "Corner, Arsenal. Conceded by Levi Colwill.")],
];

const NFL_EXPECT: Record<string, string> = {
  "fake punt pass": "Fake punt",
  "fake punt run": "Fake punt",
  "fake FG TD": "Fake field goal",
  "real punt": "Punt",
  "real FG": "Field goal",
  "punt formation penalty": "Penalty",
  "pass + declined flag": "Pass",
  "pass + tacked on flag": "Pass",
  "DPI no play": "Penalty",
  "false start": "Penalty",
  "run fumble lost": "Fumble lost",
  "run fumble own": "Rush",
  "aborted snap own": "Fumble",
  "kneel": "Kneel",
  "spike": "Spike",
  "sack": "Sack",
  "strip sack lost": "Fumble lost",
  "int": "Interception",
  "reversed to incomplete": "Incomplete",
  "reversed int": "Incomplete",
  "2pt good": "2-pt try",
  "2pt fail": "2-pt try",
  "safety": "Safety",
  "run no verb": "Rush",
  "run": "Rush",
  "scramble": "Rush",
  "incomplete": "Incomplete",
  "timeout": "Timeout",
  "2 min": "Two-minute warning",
  "end q": "End Period",
  "kickoff tb": "Kickoff",
  "pick six": "Touchdown",
  "blocked punt": "Punt",
  "TD pass": "Touchdown",
  "cfb Pat pass": "Pass",
  "cfb run": "Rush",
  "cfb fg": "Field goal",
  "cfb punt": "Punt",
  "cfb sack": "Sack",
  "cfb penalty": "Penalty",
  "cfb fumble lost": "Fumble lost",
  "turnover on downs": "Turnover on downs"
};
const OTHER_EXPECT: Record<string, string> = {
  "gidp": "Double play",
  "Walker flies out": "Out",
  "walk": "Walk",
  "double": "Hit",
  "steal": "Stolen base",
  "Whit single": "Hit",
  "strike looking": "Pitch",
  "sac bunt": "Out",
  "error": "Error",
  "lineout Whitlock": "Out",
  "blocking foul": "Foul",
  "shooting foul": "Foul",
  "travel": "Violation",
  "block": "Block",
  "rebound": "Rebound",
  "timeout": "Full Timeout",
  "3": "3-pointer",
  "blocked shot": "Blocked shot",
  "missed": "Missed shot",
  "hit": "Hit",
  "faceoff Whitecloud": "Faceoff",
  "save": "Save",
  "giveaway": "Giveaway",
  "penalty": "Penalty",
  "goal box": "Goal",
  "pen goal": "Penalty goal",
  "foul": "Foul",
  "corner": "Corner"
};

describe("play labels: football (Dec 13, 2026 audit)", () => {
  for (const [name, p] of nfl) {
    it(`${name} is "${NFL_EXPECT[name]}"`, () => {
      expect(playLabel(name.startsWith("cfb") ? "ncaaf" : "nfl", p).label).toBe(NFL_EXPECT[name]);
    });
  }
  it("covers every play in the list", () => {
    expect(nfl.map(([n]) => n).filter((n) => !NFL_EXPECT[n])).toEqual([]);
  });
  const play = (name: string) => nfl.find(([n]) => n === name)![1];
  it("the fake punt from the Lions game is not a punt anywhere", () => {
    const p = play("fake punt pass");
    expect(specialTeamsPlay(p.playType, p.text)).toBeNull();
    expect(fakeKick(p.text)).toBe("Fake punt");
    expect(playLabel("nfl", p).tone).toBe("positive");
    expect(readFootballPlay(p).kind).toBe("Pass");
  });
  it("a real punt or field goal out of the same formation still is one", () => {
    expect(specialTeamsPlay("Punt", play("real punt").text)?.kind).toBe("Punt");
    expect(specialTeamsPlay("Field Goal Good", play("real FG").text)?.outcome).toBe("Good");
    expect(fakeKick(play("real punt").text)).toBeNull();
    expect(fakeKick(play("blocked punt").text)).toBeNull();
  });
  it("a fake that scores gets a touchdown headline for what it was, never a punt return", () => {
    const fakePuntTd = P("Passing Touchdown", "(Punt formation) J.Fox pass deep left to K.Raymond for 45 yards, TOUCHDOWN.", { isScoring: true });
    expect(touchdownHeadline(fakePuntTd)).toBe("45-yd TD pass");
    expect(scoreBanner("nfl", play("fake FG TD"))?.label).toBe("Touchdown");
  });
  it("a flag leads only when it is the result", () => {
    expect(readFootballPlay(play("pass + declined flag")).penaltyOnly).toBe(false);
    expect(readFootballPlay(play("pass + declined flag")).flagged).toBe(true);
    expect(readFootballPlay(play("DPI no play")).penaltyOnly).toBe(true);
    expect(readFootballPlay(play("false start")).penaltyOnly).toBe(true);
  });
  it("a fumble is a turnover only when the other team got it", () => {
    expect(playLabel("nfl", play("run fumble lost")).tone).toBe("turnover");
    expect(playLabel("nfl", play("run fumble own")).tone).toBe("positive");
    expect(playLabel("nfl", play("aborted snap own")).tone).toBe("warning");
    expect(turnoverBanner("nfl", play("run fumble own"))).toBeNull();
  });
  it("a reversed call is named by the ruling after the reversal", () => {
    expect(finalRuling(play("reversed int").text)).toBe("C.Ward pass incomplete short left to C.Ridley.");
    expect(playLabel("nfl", play("reversed int")).tone).toBe("neutral");
    expect(finalRuling("J.Goff pass short left for 5 yards.")).toBe("J.Goff pass short left for 5 yards.");
  });
  it("a college player named Pat is not an extra point", () => {
    expect(specialTeamsPlay("Pass Reception", play("cfb Pat pass").text)).toBeNull();
    expect(specialTeamsPlay("Extra Point Good", "PAT is GOOD")?.kind).toBe("Extra point");
  });
  it("formation notes come out, other notes stay", () => {
    expect(stripFormation("(Punt formation) J.Fox punts 48 yards")).toBe("J.Fox punts 48 yards");
    expect(stripFormation("(Shotgun) J.Goff pass short left (K.Byard).")).toBe("(Shotgun) J.Goff pass short left (K.Byard).");
  });
});

const OTHER_BY_SPORT: Record<string, string> = { "nba:steal": "Steal", "mlb:steal": "Stolen base", "nba:timeout": "Full Timeout", "nhl:penalty": "Penalty", "soccer:foul": "Foul" };

describe("play labels: other sports", () => {
  for (const [sport, name, p] of other) {
    it(`${sport} ${name}`, () => {
      expect(playLabel(sport as never, p).label).toBe(OTHER_BY_SPORT[`${sport}:${name}`] ?? OTHER_EXPECT[name]);
    });
  }
  it("a basketball foul is never called a penalty, and a blocking foul is not a block", () => {
    const foul = other.find(([s, n]) => s === "nba" && n === "blocking foul")![2];
    expect(playLabel("nba", foul)).toMatchObject({ label: "Foul", tone: "warning" });
  });
});
