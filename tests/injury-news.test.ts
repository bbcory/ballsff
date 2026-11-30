import { describe, expect, it } from "vitest";
import { newsStatusApplies, statusForPlayer, statusFromHeadline } from "@/lib/injury-news";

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
  it("leaves other players alone", () => {
    expect(statusForPlayer("Ladd McConkey active, Brock Bowers inactive", "", "Justin Herbert", false)).toBeNull();
  });
});
