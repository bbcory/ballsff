/**
 * Career · Football: the nights that get marked. A title, a lost championship game and an MVP: one scene the first time, one line from the second on. (The first title and
 * the first MVP are in some careers told by one of today's scenes instead: aside.ts.) Every number is the career's own. Pure.
 */
import type { Moment, TaleLine, TaleNow, Test } from "../../tale/types";
import { TELLS, tellsIt } from "./aside";
import { a, first, friendTalks, iff, parent } from "./late";
import { all, him, pros, says, see, W } from "./read";

const mate = says("A teammate"), voice = says("A voice from the league.phone");
/** The seasons it happened in. (The league files a title twice, on the night and in its books.) */
const years = (n: TaleNow, k: string) => [...new Set(n.save.facts.filter((f) => f.k === k && (k !== "title" || f.v === "pro")).map((f) => f.s))];
const at = (n: TaleNow, k: string) => n.save.facts.filter((f) => f.k === k && f.s === years(n, k).at(-1)).at(0)?.at ?? 0;
const lost = (n: TaleNow) => W(n).hist.filter((h) => h.stage === "pro" && h.finish === "Lost the championship game").length;
/** This one, and it has only just happened. */
const count = (k: "title" | "mvp", c: number): Test => (n) => years(n, k).length === c && n.step - at(n, k) <= 8;
/** The first one, told here: it is ours to tell in this career, or the scene that should have hasn't come. */
const ours = (k: "title" | "mvp"): Test => (n) => count(k, 1)(n) && !TELLS[k].some((id) => n.save.story.seen[id]) && (!tellsIt(n.save, k) || n.step - at(n, k) >= 3);
const lostNow = (c: number): Test => (n) => lost(n) === c && W(n).pro?.phase === "decide" && W(n).hist.at(-1)?.finish === "Lost the championship game";
const NTH = ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth"];

const one = (thread: string, name: string, cond: Test, lines: TaleLine[], choices?: Moment["choices"]): Moment =>
  ({ id: `nfl.${thread}${name}.a`, thread: `nfl.${thread}${name}`, kind: "talk", when: "between", stage: ["pro"], place: "home", end: "told", if: all((n) => !!W(n).tale?.arcade && W(n).stage === "pro", cond), lines, ...(choices ? { choices } : {}) });
/** One line. */
const line = (thread: string, c: number, cond: Test, l: TaleLine): Moment => one(thread, NTH[c]!, cond, [l]);

export const MARKED: Moment[] = [
  one("ring", "first", ours("title"), [
    ...first("night",
      iff((n) => n.save.player.age >= 32, see("The locker room, late. You are sitting down. Everybody who comes past puts a hand on your head, as if to check.")),
      iff((n) => pros(n) <= 3, see("The locker room, late. You have the trophy on your knees and nobody has told you what to do with it.")),
      see("The locker room, late. Someone has put a helmet on the trophy. It fits.")),
    mate("Is it always this loud in there?"),
    ...first("old", iff((n) => n.save.player.age >= 32, see("You tell him you wouldn't know.")), see("Neither of you knows.")),
    parent("I had the sound on, all the way up. I'm not doing that again."),
  ], [
    a("call", "Did you eat?", [parent("Did I eat? Look who's asking me that now."), see("You can hear plates.")]),
    a("again", "You might have to.", [parent("Okay, then you warn me in the fall.")]),
  ]),
  line("ring", 2, count("title", 2), parent("Two. I heard the neighbors before I heard the television.")),
  line("ring", 3, count("title", 3), see("Three. You found the bus this time without following anybody.")),
  line("ring", 4, count("title", 4), iff(friendTalks, him("four. i ran out of things to yell so i yelled your address"))),
  ...[5, 6, 7, 8].map((c) => line("ring", c, count("title", c), see(`Your ${NTH[c]} title. You know which door the confetti comes in by.`))),

  one("lostone", "first", lostNow(1), [
    see("Their confetti gets on you too. It is still in your bag on Tuesday."),
    mate("Do we have to do the handshakes?"),
    parent("I'm not going to say anything. There's rice."),
  ], [
    a("stay", "Stay out there and watch.", [see("You watch all of it. A man with a broom waits for you to finish.")]),
    a("rice", "Which rice?", [parent("The big one.")]),
  ]),
  line("lostone", 2, lostNow(2), parent("Same rice. I'm not superstitious. It's what there was.")),
  ...[3, 4, 5, 6].map((c) => line("lostone", c, lostNow(c), see(`The ${NTH[c]} one you've lost. You still shake every hand.`))),

  one("best", "first", ours("mvp"), [
    see("A number you don't know, in the middle of breakfast."),
    voice("You've been voted Most Valuable Player. Is this a good time?"),
    see("There is egg on the phone."),
    parent("Who is it? Is it bad?"),
  ], [
    a("tell", "It's the league. I won a thing.", [parent("Which thing? Write it down, I'll say it wrong at the store.")]),
    a("bad", "It's good.", [parent("Then why are you standing like that?")]),
  ]),
  line("best", 2, count("mvp", 2), parent("Again? I only just learned to say the first one.")),
  line("best", 3, count("mvp", 3), see("Most Valuable Player, for the third time. You finish your eggs first.")),
  ...[4, 5, 6, 7, 8, 9].map((c) => line("best", c, count("mvp", c), see(`Most Valuable Player. It is your ${NTH[c]}. The man on the phone says hello like a cousin.`))),
];

