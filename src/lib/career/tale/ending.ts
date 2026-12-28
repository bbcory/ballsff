/**
 * Career story · the last chapter for whoever's career ends before the story got there (Cory, Dec 28: the end is big, and everybody gets
 * one). The chapters move with seasons (season.ts), so a career cut short never reaches "The Last One". This is its short ending: one
 * page, both sports, skippable like any scene, saying only what the save knows. A career that reached the chapter has its own.
 */
import { seasonOf } from "./season";
import type { Moment, TaleLine, TaleNow, TalePack } from "./types";

const seasons = (n: TaleNow) => seasonOf(n.save.tale)?.n ?? 0;
const parent = (n: TaleNow) => n.tale.people["parent"]?.name ?? "Mom";
const narr = (t: TaleLine["t"]): TaleLine => ({ who: "narrator", t });
const par = (t: string): TaleLine => ({ who: "parent", t });

const SHORT_END: Moment = {
  id: "all.ending.short", thread: "all.ending", kind: "talk", when: "between", stage: ["retired"], must: true, place: "home", title: "The last one",
  if: (n) => seasons(n) > 0 && seasonOf(n.save.tale)!.ch !== "last",
  lines: [
    narr((n) => `${seasons(n) === 1 ? "One season" : `${seasons(n)} seasons`} in the league, and that was the last of them. ${parent(n)} puts a plate down in front of you without asking.`),
    par("Sit. You don't have to be anywhere."),
    narr("You look at the clock anyway. Then you stop looking at it."),
    par("You did it, you know. All of it, the whole way from here."),
  ],
  choices: [
    { id: "home", t: "\"I'm home.\"", lines: [par("Good. Eat.")] },
    { id: "miss", t: "\"I'm going to miss it.\"", lines: [par("Course you are. Eat anyway.")] },
  ],
};

export const ENDING: TalePack = { people: () => [], moments: [SHORT_END], quiet: [] };
