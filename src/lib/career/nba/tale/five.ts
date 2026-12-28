/**
 * Career story · Basketball, part one: one rival, five games. The words are the owner's script; what changed is only
 * what a made-up name or a rule of the phone needs (somebody who is silent never texts: then it is told, not sent).
 */
import type { Moment, TaleLine } from "../../tale/types";
import {
  act, after, all, AMOS, another, any, B, b, BB, bell, close, COACH, coach, DAD, door, fans, first, full, has, his, hisAvg, hisSchool, inWeek, JUNIE, LOU, mark, myAvg, mySchool, near, night, not, note, num, PAPER, pick,
  PRUITT, pts, quiet, rate, respect, say, silent, talking, tays, UNKNOWN, versions, W, won, yours, third, fifth } from "./read";
import type { Test } from "../../tale/types";

const T = "nba.bell";
const HS: Moment["stage"] = ["hs"];
const big = (g: number): Test => (n) => pts(n, g) >= 20;
const lost = (g: number): Test => (n) => !won(n, g);
const wonIt = (g: number): Test => (n) => won(n, g);

// ---------------------------------------------------------------- 1. Last one out

const lastOneOut: Moment = {
  id: "nba.bell.last-one-out", thread: T, kind: "faceoff", when: "before-game", stage: HS, place: "gym",
  // (Before the story has its own place in the world: this scene is what makes it, if nobody has.)
  if: (n) => n.stage === "hs" && !!W(n).hs && W(n).hs!.games.every((g) => !g.res),
  // (The door is opened again here in case nobody did when the career was made; the second time it does nothing.)
  do: [door("begin")],
  lines: [
    act("Warm-ups are over and both teams are walking off. One guy's still out there at the far basket, getting his own rebounds. You walk right past him."),
    bell("So you're the one they wrote about.", { mood: "tense" }),
  ],
  choices: [
    pick("too", "\"They wrote about you too.\"", [bell("Yeah, four lines. I counted.")], [near(1), note("talked-first")]),
    pick("nod", "Just nod and keep walking.", [act("He shoots one more and it rims out. He looks at the rim like it owes him money.")], [rate(1), note("nodded")]),
    pick("who", "\"Hold on, who are you?\"", [bell("Ask me after.")], [rate(-1), note("didnt-know-him")]),
  ],
};

// ---------------------------------------------------------------- 2. The book

const bookLost: Moment = {
  id: "nba.bell.the-book-lost", thread: T, kind: "talk", when: "after-game", stage: HS, place: "gym",
  if: all(inWeek(1), lost(1)),
  lines: [
    act("Half the lights are already off, and somebody's bouncing a ball down at the dark end."),
    say(AMOS, "That's Junie. From home."),
    say(JUNIE, "One more!"),
    act((n) => `You're packing your bag at the scorer's table when ${B(n)} comes back out of the tunnel for a warm-up top somebody left there.`),
    bell("That's mine."),
    act("He grabs it, and then he doesn't leave."),
    bell((n) => `I had ${his(n, 1)}, by the way. In case the book's wrong.`),
    say(AMOS, "The book's not wrong."),
    ...first("aside",
      bell((n) => `${full(n)}. Since you asked.`, mark("didnt-know-him")),
      bell("I'd ask how many you got, but I was the one guarding you.", (n) => pts(n, 1) < 10),
      bell("So you got more than me. I checked. I've decided it doesn't count.", (n) => pts(n, 1) > his(n, 1)),
      bell("They're gonna write five lines about tonight, and four of 'em are gonna be me.", mark("talked-first"))),
  ],
  choices: [
    pick("needle", "\"You walked on that last one.\"", [
      bell("Yeah, I did."), act("A moment."), bell("Nobody called it, though."),
      say(AMOS, "I saw it."), say(JUNIE, "I saw it too."), act("That came from over in the dark."),
      bell("You keep the book, Coach. You don't got the whistle."), act("Then he yells into the dark:"), bell("And you're like eleven!"),
    ], [rate(1), note("needle")]),
    pick("hand", "Don't say anything. Just hold out your hand.", [
      act("He looks at your hand a second too long. Then he shakes it one time, real hard, like he's testing it."),
      bell("That's it? No speech?"), say(AMOS, "That's it. The lights are on a timer anyway."),
      act("The rest of the lights shut off on all of you. In the dark you hear a ball bounce twice."), say(AMOS, "That's Junie again."),
    ], [near(1), note("kept-it-short")]),
    pick("promise", "\"Enjoy it. You're not getting another one.\"", [
      act("He laughs, for real this time."), bell("There he is! I was scared you were gonna be nice about it."),
      say(JUNIE, "Ooooh!"), say(AMOS, "You want that written down?"), bell("Write that one down."),
    ], [rate(-1), note("promised")]),
  ],
};
const bookWon: Moment = {
  id: "nba.bell.the-book-won", thread: T, kind: "talk", when: "after-game", stage: HS, place: "gym",
  if: all(inWeek(1), wonIt(1)),
  do: [],
  lines: [
    act((n) => `Half the lights are off. ${B(n)} is at the end of his bench, still in uniform, with a towel over his head. Junie's shooting down at the dark end when you come back for your bag.`),
    bell("Hey, Coach. Read me my line."),
    say(AMOS, (n) => `${his(n, 1)}.`),
    bell("No, out loud."),
    say(AMOS, "That was out loud."),
    ...first("aside",
      bell("You still don't know who I am?", mark("didnt-know-him")),
      bell("One play. I'm gonna be thinking about that one play till spring.", (n) => night(n, 1)!.margin <= 3),
      bell("What about his?", big(1))),
    say(AMOS, "Trust me, you don't want to hear about his.", (n) => !has(n, "didnt-know-him") && night(n, 1)!.margin > 3 && pts(n, 1) >= 20),
  ],
  choices: [
    pick("needle", "\"You left your top over there. Your jump shot, too.\"", [
      act("He pulls the towel off his head."), bell("Okay, that was good. I'm using that."), say(AMOS, "On who?"), bell("On him. Later."),
      act("Down at the dark end, Junie's trying the line out real quiet on nobody."),
    ], [rate(1), note("needle")]),
    pick("sit", "Don't say anything. Go sit at the other end of the bench.", [
      act("Neither one of you talks. All you hear is Amos's pencil and Junie's ball."),
      bell("You're not gonna say anything, are you?"), act("You shake your head."), bell("Good."), say(AMOS, "I'm locking up in five minutes."),
    ], [near(1), note("kept-it-short")]),
    pick("promise", "\"Better get used to it.\"", [
      act("He stands up."), bell("Come say that at our place."), say(JUNIE, "Oh, we will."), say(AMOS, "Should that go in the book?"), bell("In ink."),
    ], [rate(-1), note("promised")]),
  ],
};

// ---------------------------------------------------------------- 3. 2:07 a.m.

const late: Moment = {
  id: "nba.bell.two-oh-seven", thread: T, kind: "phone", when: "between", stage: HS, title: "It's 2:07 in the morning.",
  if: all(inWeek(1), any(mark("needle"), mark("kept-it-short"), mark("promised"))),
  lines: [
    act((n) => `${B(n)} sends you a clip of his last basket, slowed way down.`, all(mark("needle"), lost(1))),
    bell("clean", all(mark("needle"), lost(1))),
    act("A minute later:", all(mark("needle"), lost(1))),
    bell("ok its a walk. dont tell the old man", all(mark("needle"), lost(1))),
    act((n) => `${B(n)} sends you a clip of the one time you lost the ball tonight.`, all(mark("needle"), wonIt(1))),
    bell("found your jump shot. it was with this", all(mark("needle"), wonIt(1))),
    tays((n) => `${b(n)} asked coach amos for your number. amos said no`, mark("kept-it-short")),
    tays("then amos gave it to ME. what am i supposed to do with this", mark("kept-it-short")),
    tays("i gave it to him", mark("kept-it-short")),
    act("Then this, from a number you don't have:", mark("kept-it-short")),
    say(UNKNOWN, ".", mark("kept-it-short")),
    act((n) => `${B(n)} posted a picture of a paper wall calendar with one date circled in red. Nothing's written on it.`, mark("promised")),
    tays("he bought a calendar just for this. a paper one", mark("promised")),
  ],
};

// ---------------------------------------------------------------- 4. A quick one for tomorrow's page

const quickOne: Moment = {
  id: "nba.bell.quick-one", thread: T, kind: "phone", when: "after-game", stage: HS, title: "The Ledger is calling",
  if: inWeek(2),
  lines: first("ask",
    say(PRUITT, (n) => `Real quick. ${B(n)} had ${his(n, 2)} and you had ${pts(n, 2)}. People are asking if that first game was the real you.`, (n) => pts(n, 2) < 10),
    say(PRUITT, (n) => `Real quick, for tomorrow's paper. ${B(n)} had ${his(n, 2)} and you had ${pts(n, 2)}. Would you say you two are the same kind of player?`)),
  choices: [
    pick("after", "\"Ask me after we play 'em again.\"", [
      say(PRUITT, "Come on, that's not a quote."), act((n) => `The next day's paper has a big picture of ${B(n)}. You're not in it.`), tays("youre not even in it. cant tell if that was smart or sad"),
    ], [note("gave-him-nothing")]),
    pick("praise", "\"Hardest worker I ever played against.\"", [
      act("They print it just like you said it, and the next morning:"), bell("dont do that", talking), say(DAD, "saw the paper. good"),
    ], [near(1), note("praised-him")]),
    pick("volume", "\"He takes a lot of shots to get there.\"", [
      act((n) => `The next day, in giant letters: "${BB(n)} IS ALL VOLUME".`), tays("you didnt say it like that. did you say it like that"), say(DAD, "saw the paper"), act("Nothing after that."),
    ], [rate(-1), near(-1), fans(9), note("was-quoted"), quiet(true)]),
  ],
};

// ---------------------------------------------------------------- 5. Film or the top row

const film: Moment = {
  id: "nba.bell.film-or-top-row", thread: T, kind: "moment", when: "between", stage: HS, place: "gym", title: "It's the night before.",
  if: all(inWeek(2), after("nba.bell.quick-one")),
  lines: [tays((n) => `${b(n)} plays tonight. 7. i got a ride`), say(COACH, "Film at seven tonight. Everybody.")],
  choices: [
    pick("film", "Go to film.", [act("Seven o'clock, the projector's humming. You're in the second row, and the chair behind you is empty.")], [coach(2), note("went-to-film")]),
    { ...pick("watch", "Go watch him play.", [
      act((n) => `You're up in the top row of ${B(n)}'s gym during warm-ups. He looks up and spots you.`),
      ...first("look", act("He looks at you, then looks away, and he doesn't look up again.", silent), act("After his first bucket he points up at the top row one time, without even looking.")),
      act("A text from your coach: \"You're coming off the bench tomorrow, and you know why.\""),
    ], [near(1), coach(-2), note("came-to-watch"), door("sit-next")]), away: true },
  ],
};
/** Then one thing he does because of you. Only the first that is true. */
const chose = after("nba.bell.film-or-top-row");
const answers: Moment[] = [
  {
    id: "nba.bell.answers-with", thread: T, kind: "headline", when: "between", stage: HS, title: PAPER, if: all(inWeek(2), chose, silent),
    lines: first("page", act((n) => `"${BB(n)} ANSWERS WITH ${his(n, 3)}"`, (n) => his(n, 3) >= 20), act((n) => `"${BB(n)} HAS NOTHING TO SAY"`)),
  },
  {
    id: "nba.bell.game-five", thread: T, kind: "headline", when: "between", stage: HS, title: PAPER, if: all(inWeek(2), chose, talking, mark("promised")),
    lines: [act((n) => `"${BB(n)} ON THE WIN: '${fifth(n)}.' ${BB(n)} ON THE WEATHER: '${fifth(n)}.'"`)],
  },
  {
    id: "nba.bell.hood-up", thread: T, kind: "talk", when: "before-game", stage: HS, place: "gym", if: all(inWeek(2), chose, talking, mark("needle"), not(mark("promised"))),
    lines: [act("You're on your bench a minute before tip-off, and Tay leans over."), tays("Top row. Hood up. Don't look."), act("A moment."), tays("You looked.")],
  },
  {
    id: "nba.bell.is-he-coaching-you", thread: T, kind: "phone", when: "between", stage: HS, if: all(inWeek(2), chose, talking, mark("kept-it-short"), not(mark("promised"))),
    lines: [act("The number that sent you the dot sends a clip of you driving left and getting the ball taken. No words."), tays("is he. is he coaching you")],
  },
];

// ---------------------------------------------------------------- 6. The turn

const chair: Moment = {
  id: "nba.bell.the-chair", thread: T, kind: "talk", when: "between", stage: HS, place: "gym", title: PAPER,
  if: all(inWeek(3), not(yours)),
  lines: [act((n) => `The paper: "${BB(n)} DOWN. ANKLE. A DOUBT FOR FRIDAY."`), tays("He landed on somebody's foot. He tried to stay in. They carried him off.")],
  choices: [
    { ...pick("go", "Go over to his gym. (You'd have to miss shootaround.)", [
      act((n) => `His gym's empty except for ${B(n)}, on a bench under the basket with his ankle taped, shooting sitting down. There's balls everywhere.`),
      bell("If you came to look at it, it's the left one."),
      act("You pick up a ball and pass it to him. He shoots, you rebound, you pass it back, he shoots."),
      ...first("chair",
        bell("Look at you. All volume.", mark("was-quoted")),
        bell("I'm playing Friday, so you know. You don't get to say I wasn't there.", mark("promised")),
        bell("And you can't tell anybody I shoot better sitting down.")),
      act("He shoots, and it goes in.", mark("was-quoted")),
      bell("See, that's what volume looks like. You can print that.", mark("was-quoted")),
    ], [near(2), coach(-1), note("showed-up"), quiet(false)]), away: true },
    pick("text", "Text him \"get right.\"", [act("Under your message it says Delivered.")], [note("texted")], silent),
    pick("text-him", "Text him: \"get right.\"", [bell("k")], [near(1), note("texted")], talking),
    pick("easier", "Tell Pruitt \"Guess Friday just got easier.\"", [act("The next day's headline is one word, in quotes: EASIER."), tays("That one wasn't you.")], [rate(-2), fans(12), note("piled-on"), note("said-easier")]),
  ],
};
const goesQuiet: TaleLine = act((n) => `Pruitt's headline says "ONE GOOD NIGHT? THE NEW KID GOES QUIET". Under it there's your line from ${third(n)}: ${pts(n, 3)} points.`);
const warm: Test = (n) => close(n) >= 1 && !silent(n);
const elbow: Moment = {
  id: "nba.bell.your-elbow", thread: T, kind: "phone", when: "between", stage: HS, title: "One good night",
  if: all(inWeek(3), yours, warm, not(after("nba.bell.no-words"))),
  lines: [goesQuiet, bell("youre dropping your elbow"), bell("dont tell anyone i said")],
  choices: [
    pick("clip", "\"Send me the clip.\"", [act("He sends four. The last one's him doing it wrong on purpose, real badly.")], [near(2), note("took-his-help")]),
    pick("fine", "\"I'm fine.\"", [bell("ok")], [near(-1), note("too-proud")]),
    pick("friday", "\"Worry about Friday.\"", [bell("there he is")], [rate(1), note("promised")]),
  ],
};
const noWords: Moment = {
  id: "nba.bell.no-words", thread: T, kind: "phone", when: "between", stage: HS, title: "One good night",
  if: all(inWeek(3), yours, not(warm), not(after("nba.bell.your-elbow"))),
  lines: [goesQuiet, act((n) => `${B(n)} posted your line from ${third(n)}. No words.`, talking), act((n) => `${B(n)} posted your line from ${third(n)} with one word under it: "volume."`, silent)],
  choices: [
    pick("fair", "Text him \"Fair.\"", [act("You see three dots for a long time, and then he sends \"ok\"")], [near(1), note("owned-it"), quiet(false)]),
    pick("leave", "Just leave it.", [], [note("let-it-go")]),
    pick("back", "Post his worst game of the season right back.", [tays(() => "that one wasnt you")], [rate(-1), fans(8), note("piled-on"), note("posted-his-line")]),
  ],
};

// ---------------------------------------------------------------- 7. Friday

/** Your own words, as you said them. */
export const said = (n: Parameters<Test>[0]) => (n.tale.seen["nba.bell.your-elbow"]?.pick === "friday" ? "WORRY ABOUT FRIDAY." : won(n, 1) ? "GET USED TO IT." : "ENJOY IT. YOU WON'T GET ANOTHER.");
const friday: Moment = {
  id: "nba.bell.friday", thread: T, kind: "headline", when: "between", stage: HS, title: PAPER,
  if: inWeek(4),
  lines: [
    ...first("head",
      act((n) => `"EASIER? ${BB(n)}'S GYM HAS HEARD."`, mark("said-easier")),
      act((n) => `"${BB(n)}'S GYM HAS SEEN IT."`, mark("posted-his-line")),
      act((n) => `The date, circled in red. Under it: "${said(n)}"`, mark("promised")),
      act((n) => `"${BB(n)}: 'I'M PLAYING.'"`, not(yours)),
      act((n) => `"${mySchool(n).toUpperCase()} AT ${hisSchool(n).toUpperCase()}. FRIDAY." You: ${myAvg(n)} a game. ${B(n)}: ${hisAvg(n)}.`)),
    ...first("photo",
      act("Under it there's a little picture from your gym: Junie, with a number drawn on her shirt in marker. It's his number.", mark("piled-on")),
      act((n) => `Under it there's a little picture from your gym: Junie, with a number drawn on her shirt in marker. It's yours, ${num(n)}.`)),
  ],
};

// ---------------------------------------------------------------- 8. Face-off

const faceOff: Moment = {
  id: "nba.bell.face-off", thread: T, kind: "faceoff", when: "before-game", stage: HS, place: "gym",
  if: inWeek(4),
  lines: [
    act("He taps his taped ankle, then points at you.", all(mark("showed-up"), not(mark("piled-on")))),
    act("He draws a little circle in the air with one finger.", (n) => !has(n, "piled-on") && !has(n, "showed-up") && !has(n, "took-his-help") && has(n, "promised")),
    act("He taps his chest twice.", (n) => !has(n, "piled-on") && !has(n, "showed-up") && !has(n, "promised") && silent(n)),
    ...first("look",
      act("He doesn't say anything or even look at you. His crowd does, though, and they've got one word for you, over and over.", mark("piled-on")),
      bell("Don't you dare go easy on me.", { if: mark("showed-up"), mood: "easy" }),
      bell("Elbow.", mark("took-his-help")),
      bell("Circled.", { if: mark("promised"), mood: "tense" }),
      bell("All volume.", { if: silent, mood: "hurt" }),
      bell("Top row. I saw you. Did you learn anything?", mark("came-to-watch")),
      bell("Coach Amos is doing the book tonight. I asked for him.", mark("needle")),
      act("No words this time. He nods first.", mark("nodded")),
      bell("You know who I am now?", mark("didnt-know-him")),
      bell("Six lines this time, for both of us.")),
    act("You nod.", (n) => has(n, "took-his-help") && !has(n, "piled-on") && !has(n, "showed-up")),
    bell("We'll see about that.", (n) => has(n, "took-his-help") && !has(n, "piled-on") && !has(n, "showed-up")),
  ],
};

// ---------------------------------------------------------------- 9. One of three endings

/** What the last game itself does to how he rates you. */
const earned = (n: Parameters<Test>[0]) => (won(n, 5) ? (has(n, "promised") ? 2 : 1) : pts(n, 5) >= 20 ? 1 : 0);
const sundays: Test = (n) => close(n) >= 3 && !has(n, "piled-on");
const sixLines: Test = (n) => !sundays(n) && respect(n) + earned(n) >= 2;
const over = inWeek(5);
const none = not(any(mark("bells-sunday-gym"), mark("bell-respects-you"), mark("bell-went-cold")));
const by = (k: number): Test => (n) => earned(n) === k;

const endings: Moment[] = [
  ...versions({
    id: "nba.bell.sundays", thread: T, kind: "talk", when: "after-game", stage: HS, place: "gym", must: true,
    if: all(over, none, sundays), do: [note("bells-sunday-gym"), quiet(false)],
    lines: [
      act((n) => `Everybody else is gone, and ${B(n)} is waiting by the door with his bag.`),
      bell("So there's an open gym on Sundays. Seven.", wonIt(5)), act("A moment.", wonIt(5)), bell("In the morning.", wonIt(5)),
      act("He leaves, and then he comes back.", wonIt(5)), bell("And don't bring people.", wonIt(5)), bell("Bring whoever it was that gave me your number.", wonIt(5)),
      bell("Sundays at seven. Open gym.", lost(5)), bell("You need it more than I do. I'm not trying to insult you.", lost(5)), act("He thinks about that.", lost(5)), bell("Okay, it's a little bit of an insult.", lost(5)),
    ],
  }, [["lost", by(0), []], ["one", by(1), [rate(1)]], ["two", by(2), [rate(2)]]]),
  ...versions({
    id: "nba.bell.six-lines", thread: T, kind: "moment", when: "after-game", stage: HS, place: "gym", must: true,
    if: all(over, none, sixLines), do: [note("bell-respects-you"), quiet(false)],
    lines: [
      act("In the handshake line he hangs on half a second longer than he has to."),
      act((n) => `Later ${B(n)} sends you a picture of the paper with one paragraph circled in pen.`),
      bell("six lines. four are yours. i counted", wonIt(5)),
      bell("six lines. four are mine. you got two. thats up from one", lost(5)),
    ],
  }, [["lost", by(0), []], ["one", by(1), [rate(1)]], ["two", by(2), [rate(2)]]]),
  ...versions({
    id: "nba.bell.delivered", thread: T, kind: "moment", when: "after-game", stage: HS, place: "gym", must: true,
    if: all(over, none, (n) => !sundays(n) && !sixLines(n)), do: [note("bell-went-cold"), quiet(true)],
    lines: [
      act("In the handshake line he taps your hand without looking, same as he does with everybody."),
      act("You text him \"good game,\" and under it your phone says Delivered."),
      act((n) => `Next morning's page: "${BB(n)} AND ${another(n).toUpperCase()}: THE MATCHUP OF THE SPRING".`),
      tays((n) => `Who is ${another(n).toLowerCase()}?`),
    ],
  }, [["lost", by(0), []], ["one", by(1), [rate(1)]], ["two", by(2), [rate(2)]]]),
];
const ended = not(none);
const kept: Moment = {
  id: "nba.promise.he-said-it", thread: "nba.promise", kind: "headline", when: "event", end: "kept", stage: HS, must: true, title: PAPER, if: all(over, ended, mark("promised"), wonIt(5)),
  do: [fans(12), note("kept-the-promise")],
  lines: [act("\"HE SAID IT. THEN HE DID IT.\"")],
};
const broke: Moment = {
  id: "nba.promise.he-got-another", thread: "nba.promise", kind: "headline", when: "event", end: "broken", stage: HS, must: true, title: PAPER, if: all(over, ended, mark("promised"), lost(5)),
  do: [fans(-7), note("broke-the-promise")],
  lines: [act((n) => `"${said(n)}" And under it: "HE GOT ANOTHER."`), bell("i enjoyed it. like you told me to", all(talking, not(mark("bell-went-cold"))))],
};

// ---------------------------------------------------------------- 10. Two

const clean = not(mark("piled-on"));
const two: Moment = {
  id: "nba.home.two", thread: "nba.home", kind: "talk", when: "event", end: "fed", stage: HS, place: "gym", must: true,
  if: all(over, ended),
  lines: [
    act("Outside the gym, Lou's cart is the only light in the lot. Dad's already there with his toolbox at his feet, straight from the yard.", (n) => n.save.story.cast.parent !== "Mom"),
    act("Outside the gym, Lou's cart is the only light in the lot. Mom's already there with her toolbox at her feet, straight from the yard.", (n) => n.save.story.cast.parent === "Mom"),
    say(LOU, "Two?"), say(DAD, "Two."),
    say(DAD, "I made it for the second half.", clean), act("A moment.", clean),
    say(DAD, "It was a good half.", all(clean, wonIt(5))), say(LOU, "It's on the house.", all(clean, wonIt(5))), say(DAD, "Since when is anything on the house?", all(clean, wonIt(5))), say(LOU, "First time for everything.", all(clean, wonIt(5))),
    say(DAD, "You hungry?", all(clean, lost(5))), say(LOU, "Extra onion. 'Cause you lost.", all(clean, lost(5))),
    say(DAD, "I read the paper at lunch.", mark("piled-on")), say(LOU, "Yeah, I read it too.", mark("piled-on")),
    act("Lou hands over the first plate. He hangs on to yours a second longer than he needs to, and then he gives it up.", mark("piled-on")),
    say(DAD, "Go on, get in the truck.", mark("piled-on")),
  ],
};

export const FIVE: Moment[] = [
  lastOneOut,
  ...versions(bookLost, [["small", not(big(1)), []], ["big", big(1), [rate(1)]]]),
  { ...bookWon, do: [rate(1)] },
  late, quickOne, film, ...answers, chair, elbow, noWords, friday, faceOff, ...endings, kept, broke, two,
];
/** For the first game's scenes: answered whichever way it went. */
export const theBook = any(after("nba.bell.the-book-lost"), after("nba.bell.the-book-won"));
