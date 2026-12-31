/**
 * Career · Football: Emory Tull in the late years. His own thread has nothing to say after about the seventh season, and a
 * long career went on without him. Two short ones, each once, nothing to win or lose. Pure.
 */
import type { Moment, TalePack, Test } from "../../tale/types";
import { rivalIn } from "./friend";
import { a } from "./late";
import { all, emory, pros, W } from "./read";

const late = (years: number): Test => (n) => !!W(n).tale?.arcade && W(n).stage === "pro" && pros(n) >= years && !!rivalIn(W(n)) && !!n.tale.seen["nfl.tull.two-coffees"];

export const LATE_RIVAL_MOMENTS: Moment[] = [
  {
    id: "nfl.tull-late.both", thread: "tull.late", kind: "phone", when: "between", stage: ["pro"], title: "Emory Tull", end: "told", if: late(8),
    lines: [emory("I bought two coffees this morning without thinking. You're nowhere near me, so I drank both."), emory("I've cleaned out a whole closet since. Anyway, hello!")],
    choices: [
      a("okay", "You okay over there?", [emory("I'm wonderful. I can hear the refrigerator and I've got opinions about it.")]),
      a("save", "Save me one next time.", [emory("I will! I'll keep it warm for as long as that's reasonable, and then a while after.")]),
    ],
  },
  {
    id: "nfl.tull-late.best", thread: "tull.late", kind: "phone", when: "between", stage: ["pro"], title: "Emory Tull", end: "told", if: late(10),
    lines: [emory("A kid at a camp asked me who the best was that I ever lined up against."), emory("I said your name before he'd finished asking, and that's been bothering me all day.")],
    choices: [
      a("soft", "You're getting soft on me.", [emory("I've been soft for years. You were too busy trying to beat me to notice.")]),
      a("film", "Tell him to watch the film.", [emory("He did. He says you look slow now. I had a very serious word with him.")]),
    ],
  },
];

export const LATE_RIVAL: TalePack = { people: () => [], moments: LATE_RIVAL_MOMENTS, quiet: [] };
