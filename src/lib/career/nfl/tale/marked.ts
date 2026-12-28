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
      iff((n) => n.save.player.age >= 32, see("It's late, and you're finally sitting down in the locker room. Everybody who walks by pats you on the head.")),
      iff((n) => pros(n) <= 3, see("It's late, and you're in the locker room with the trophy on your lap. Nobody told you what to do with it.")),
      see("It's late in the locker room, and somebody put a helmet on the trophy. It actually fits.")),
    mate("My ears are still ringing. Is it always this loud?"),
    ...first("old", iff((n) => n.save.player.age >= 32, see("You tell him you have no idea. You waited a long time for this one.")), see("Neither of you has any idea.")),
    parent("I watched it with the sound all the way up! My heart can't take that. I'm never doing it again."),
  ], [
    a("call", "Did you eat?", [parent("Did I eat? Listen to you! No, I didn't eat, I was yelling."), see("You can hear a plate coming out of the cupboard.")]),
    a("again", "You might have to.", [parent("Then you call me in the fall and warn me, so I can get ready.")]),
  ]),
  line("ring", 2, count("title", 2), parent("Two of them! I had the TV on mute, but I heard the neighbors screaming, so I knew.")),
  line("ring", 3, count("title", 3), see("That's three. This time you find the bus after the parade without asking anybody.")),
  line("ring", 4, count("title", 4), iff(friendTalks, him("FOUR. i ran out of stuff to yell so i just yelled your address"))),
  ...[5, 6, 7, 8].map((c) => line("ring", c, count("title", c), see(`Your ${NTH[c]} title. By now you know where to stand so the confetti doesn't get in your mouth.`))),

  one("lostone", "first", lostNow(1), [
    see("The other team's confetti gets all over you, too. On Tuesday you're still finding it in your bag."),
    mate("Do we really have to go shake their hands right now?"),
    parent("I'm not going to say anything about it. I made rice. Come home."),
  ], [
    a("stay", "Stay out there and watch.", [see("You stay for all of it. A guy with a broom waits until you're ready to go.")]),
    a("rice", "The big pot?", [parent("Of course the big pot. What do you think I am?")]),
  ]),
  line("lostone", 2, lostNow(2), parent("I made the rice again. I know, I know. I'm making something else next year.")),
  ...[3, 4, 5, 6].map((c) => line("lostone", c, lostNow(c), see(`The ${NTH[c]} one you've lost. You still go down the line and shake every hand.`))),

  one("best", "first", ours("mvp"), [
    see("You're eating breakfast when a number you don't know calls."),
    voice("Good morning! I'm calling to tell you you've been voted Most Valuable Player. Is this a bad time?"),
    see("You've got egg on your hand, and now it's on the phone."),
    parent("Who's calling this early? Is it something bad?"),
  ], [
    a("tell", "It's the league. I won a thing!", [parent("What thing? Write it down for me, or I'll say it wrong at the grocery store.")]),
    a("bad", "No, it's good. It's really good.", [parent("Then why do you look like that? Sit down before you fall down.")]),
  ]),
  line("best", 2, count("mvp", 2), parent("You won it again? I just finished telling everybody about the first one!")),
  line("best", 3, count("mvp", 3), see("Most Valuable Player, for the third time. You ask if you can call them back after your eggs.")),
  ...[4, 5, 6, 7, 8, 9].map((c) => line("best", c, count("mvp", c), see(`Most Valuable Player. It's your ${NTH[c]}. The guy on the phone just goes, "Hey, it's me again."`))),
];

