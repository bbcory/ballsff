import { describe, expect, it } from "vitest";
import { CATCH_UP_LOOK, missingLastPlay, playKey, playSentence, shortPlaySentence } from "@/lib/catch-up-play";

const feed = [
  { text: "(0:47) (Shotgun) S.Rattler pass incomplete short right to J.Johnson." },
  { text: "(0:54) S.Rattler pass short left to C.Olave to NO 17 for 7 yards (J.Brisker)." },
];

describe("missingLastPlay", () => {
  it("returns the newer play the feed has not shown yet", () => {
    const next = "(0:39) (Shotgun) S.Rattler pass short middle to C.Olave to NO 35 for 18 yards (K.Byard).";
    expect(missingLastPlay(next, feed)).toBe(next);
  });
  it("returns nothing once the play is in the feed, formation note or not", () => {
    expect(missingLastPlay("(0:47) S.Rattler pass incomplete short right to J.Johnson.", feed)).toBe("");
    expect(missingLastPlay(feed[1]!.text, feed)).toBe("");
  });
  it("still matches when the feed's sentence is longer than the situation's", () => {
    expect(missingLastPlay("(0:54) S.Rattler pass short left to C.Olave to NO 17", feed)).toBe("");
  });
  it("ignores text too short to compare", () => {
    expect(missingLastPlay("Timeout", feed)).toBe("");
    expect(missingLastPlay("", feed)).toBe("");
  });
  it("only looks through the newest cards", () => {
    const old = { text: "(9:12) K.Monangai up the middle to CHI 41 for 4 yards." };
    const long = [...Array.from({ length: CATCH_UP_LOOK }, (_, i) => ({ text: `(${i}:00) filler play number ${i} for no gain.` })), old];
    expect(missingLastPlay(old.text, long)).toBe(old.text);
  });
  it("keys on letters and digits without the formation note", () => {
    expect(playKey("(Shotgun) C.Williams pass, 12 yds")).toBe("cwilliamspass12yds");
    expect(playSentence("(0:47) (Shotgun) S.Rattler pass incomplete.")).toBe("S.Rattler pass incomplete.");
  });
});

describe("shortPlaySentence", () => {
  it("drops the formation and the kicking crew after a touchdown", () => {
    expect(shortPlaySentence("(Shotgun) T.DeVito pass short left to E.Raridon for 49 yards, TOUCHDOWN. A.Borregales extra point is GOOD, Center-J.Ashby, Holder-M.Wishnowsky.")).toBe(
      "T.DeVito pass short left to E.Raridon for 49 yards, TOUCHDOWN.",
    );
  });
  it("leaves other plays alone", () => {
    expect(shortPlaySentence("(Shotgun) K.Walker up the middle to NE 30 for 10 yards (C.Jones).")).toBe("K.Walker up the middle to NE 30 for 10 yards (C.Jones).");
    expect(shortPlaySentence("Jalen Brunson makes 26-foot three point jumper")).toBe("Jalen Brunson makes 26-foot three point jumper");
  });
});

