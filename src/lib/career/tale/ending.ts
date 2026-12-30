/**
 * Career story · the last chapter for whoever's career ends before the story got there (Cory, Dec 28: the end is big, and everybody gets
 * one). The chapters move with seasons (season.ts), so a career cut short never reaches "The Last One". This is its short ending: one
 * page, both sports, skippable like any scene, saying only what the save knows. A career that reached the chapter has its own.
 */
import { seasonOf } from "./season";
import type { Moment, TaleLine, TaleNow, TalePack } from "./types";

// (The season he walked away from before a game of it isn't one of his.)
const seasons = (n: TaleNow) => {
  const d = seasonOf(n.save.tale);
  return d ? Math.max(1, d.n - (d.g ? 0 : 1)) : 0;
};
// (From the save itself: the story's cast calls an unnamed parent "Mom", and it may be Dad.)
const parent = (n: TaleNow) => n.save.story.cast.parent ?? "Somebody";
const narr = (t: TaleLine["t"]): TaleLine => ({ who: "narrator", t });
const par = (t: string, o: Omit<TaleLine, "who" | "t"> = {}): TaleLine => ({ who: "parent", t, ...o });
const ring = (n: TaleNow) => n.save.facts.some((f) => f.k === "title" && f.v === "pro");

/** Some of the last chapter's scenes come a season early: whoever has had the goodbye itself has had his ending. */
const hadGoodbye = (n: TaleNow) => !!(n.tale.seen["nba.lastone.speech"] || n.tale.seen["nfl.sign.a"]);

const SHORT_END: Moment = {
  id: "all.ending.short", thread: "all.ending", kind: "talk", when: "between", stage: ["retired"], must: true, place: "home", title: "The last one",
  if: (n) => seasons(n) > 0 && seasonOf(n.save.tale)!.ch !== "last" && !hadGoodbye(n),
  lines: [
    narr((n) => `${seasons(n) === 1 ? "One season" : `${seasons(n)} seasons`}, and that's it. ${parent(n)} puts a plate down before you even sit.`),
    par("I keep looking at that ring. You really went and did it, didn't you?", { if: ring }),
    par("I know how bad you wanted a ring. I watched you go after it, okay? Every time.", { if: (n) => !ring(n) }),
    par("So what are you gonna do with yourself tomorrow?"),
  ],
  choices: [
    { id: "home", t: "\"Sleep in. Then I'm coming back here.\"", lines: [par("Good. I'll make way too much again.")] },
    { id: "park", t: "\"Go beat everybody at the park.\"", lines: [par("Oh, sure. Call me when your knees give out.")] },
    { id: "lost", t: "\"I don't know. That's kinda the scary part.\"", lines: [par("Yeah. You can not know and still eat. Come on.")] },
  ],
};

export const ENDING: TalePack = { people: () => [], moments: [SHORT_END], quiet: [] };
