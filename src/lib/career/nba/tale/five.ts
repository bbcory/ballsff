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
    act("Warm-ups are over. Both teams are walking off. One player is still out there, alone at the far basket, getting his own rebounds. You walk past him."),
    bell("You're the one they wrote about.", { mood: "tense" }),
  ],
  choices: [
    pick("too", "\"They wrote about you too.\"", [bell("Four lines. I counted.")], [near(1), note("talked-first")]),
    pick("nod", "Nod. Keep walking.", [act("He shoots once more. It rims out. He looks at the rim as if it owes him money.")], [rate(1), note("nodded")]),
    pick("who", "\"Who are you?\"", [bell("Ask me after.")], [rate(-1), note("didnt-know-him")]),
  ],
};

// ---------------------------------------------------------------- 2. The book

const bookLost: Moment = {
  id: "nba.bell.the-book-lost", thread: T, kind: "talk", when: "after-game", stage: HS, place: "gym",
  if: all(inWeek(1), lost(1)),
  lines: [
    act("Half the lights are already off. At the dark end a ball is bouncing."),
    say(AMOS, "Junie. Home."),
    say(JUNIE, "One more."),
    act((n) => `You are at the scorer's table, packing your bag. ${B(n)} comes back out of the tunnel for a warm-up top lying on the table.`),
    bell("That's mine."),
    act("He takes it. He doesn't leave."),
    bell((n) => `${his(n, 1)}, by the way. In case the book's wrong.`),
    say(AMOS, "The book's not wrong."),
    ...first("aside",
      bell((n) => `${full(n)}. You asked.`, mark("didnt-know-him")),
      bell("I'd ask what you had, but I was guarding you.", (n) => pts(n, 1) < 10),
      bell("You had more. I checked. I've decided it doesn't count.", (n) => pts(n, 1) > his(n, 1)),
      bell("They'll write five lines about tonight. Four of them about me.", mark("talked-first"))),
  ],
  choices: [
    pick("needle", "\"You walked on the last one.\"", [
      bell("I did."), act("A moment."), bell("Nobody called it."),
      say(AMOS, "I saw it."), say(JUNIE, "I saw it too."), act("That came from the dark."),
      bell("You keep the book, Coach. Not the whistle."), act("Then, to the dark:"), bell("And you're eleven."),
    ], [rate(1), note("needle")]),
    pick("hand", "Say nothing. Hold out your hand.", [
      act("He looks at the hand a second too long. Then he shakes it once, hard, like he is testing it."),
      bell("That's it? No speech?"), say(AMOS, "That's it. Lights are on a timer."),
      act("The rest of the lights go out on all of you. In the dark, a ball bounces twice."), say(AMOS, "Junie."),
    ], [near(1), note("kept-it-short")]),
    pick("promise", "\"Enjoy it. You won't get another.\"", [
      act("He laughs, properly."), bell("There he is. I was worried you'd be nice about it."),
      say(JUNIE, "Ooooh."), say(AMOS, "Want that written down?"), bell("Write that down."),
    ], [rate(-1), note("promised")]),
  ],
};
const bookWon: Moment = {
  id: "nba.bell.the-book-won", thread: T, kind: "talk", when: "after-game", stage: HS, place: "gym",
  if: all(inWeek(1), wonIt(1)),
  do: [],
  lines: [
    act((n) => `Half the lights are already off. ${B(n)} sits at the end of his team's bench, still in uniform, a towel over his head. Junie is shooting at the dark end. You come back for your bag.`),
    bell("Coach. Read me my line."),
    say(AMOS, (n) => `${his(n, 1)}.`),
    bell("Out loud."),
    say(AMOS, "That was out loud."),
    ...first("aside",
      bell("Still don't know who I am?", mark("didnt-know-him")),
      bell("One possession. I'm going to think about it until spring.", (n) => night(n, 1)!.margin <= 3),
      bell("And his?", big(1))),
    say(AMOS, "You don't want his.", (n) => !has(n, "didnt-know-him") && night(n, 1)!.margin > 3 && pts(n, 1) >= 20),
  ],
  choices: [
    pick("needle", "\"You left your top. And your jump shot.\"", [
      act("He pulls the towel off."), bell("Okay. That's good. I'm using that."), say(AMOS, "On who?"), bell("On him. Later."),
      act("At the dark end, Junie tries the line out quietly on nobody."),
    ], [rate(1), note("needle")]),
    pick("sit", "Say nothing. Sit down at the other end of the bench.", [
      act("Neither of you talks. Amos's pencil and Junie's ball are the only sounds."),
      bell("You're not going to say anything."), act("You shake your head."), bell("Good."), say(AMOS, "I lock up in five."),
    ], [near(1), note("kept-it-short")]),
    pick("promise", "\"Get used to it.\"", [
      act("He stands up."), bell("Say it again at our place."), say(JUNIE, "We will."), say(AMOS, "Should that go in the book?"), bell("In ink."),
    ], [rate(-1), note("promised")]),
  ],
};

// ---------------------------------------------------------------- 3. 2:07 a.m.

const late: Moment = {
  id: "nba.bell.two-oh-seven", thread: T, kind: "phone", when: "between", stage: HS, title: "2:07 a.m.",
  if: all(inWeek(1), any(mark("needle"), mark("kept-it-short"), mark("promised"))),
  lines: [
    act((n) => `A clip from ${B(n)}: his last basket, slowed right down.`, all(mark("needle"), lost(1))),
    bell("clean", all(mark("needle"), lost(1))),
    act("A minute later:", all(mark("needle"), lost(1))),
    bell("ok it's a walk. don't tell the old man", all(mark("needle"), lost(1))),
    act((n) => `A clip from ${B(n)}: the one time tonight you lost the ball.`, all(mark("needle"), wonIt(1))),
    bell("found your jump shot. it was with this", all(mark("needle"), wonIt(1))),
    tays((n) => `${b(n)} asked coach amos for your number. amos said no`, mark("kept-it-short")),
    tays("then amos gave it to ME. what am i supposed to do with this", mark("kept-it-short")),
    tays("i gave it to him", mark("kept-it-short")),
    act("Then, from a number you don't have:", mark("kept-it-short")),
    say(UNKNOWN, ".", mark("kept-it-short")),
    act((n) => `${B(n)} has posted a photo: a paper wall calendar. One date is circled in red. Nothing is written on it.`, mark("promised")),
    tays("he bought a calendar for this. a paper one", mark("promised")),
  ],
};

// ---------------------------------------------------------------- 4. A quick one for tomorrow's page

const quickOne: Moment = {
  id: "nba.bell.quick-one", thread: T, kind: "phone", when: "after-game", stage: HS, title: "The Ledger calling",
  if: inWeek(2),
  lines: first("ask",
    say(PRUITT, (n) => `Quick one. ${B(n)} had ${his(n, 2)}. You had ${pts(n, 2)}. People are asking whether the first game was the real you.`, (n) => pts(n, 2) < 10),
    say(PRUITT, (n) => `Quick one for tomorrow's page. ${B(n)} had ${his(n, 2)}. You had ${pts(n, 2)}. Same class of player, you and him?`)),
  choices: [
    pick("after", "\"Ask me after we play them again.\"", [
      say(PRUITT, "That's not a quote."), act((n) => `Tomorrow's page: a photo of ${B(n)}. You aren't in it.`), tays("you're not even in it. smart or sad. can't tell"),
    ], [note("gave-him-nothing")]),
    pick("praise", "\"Hardest worker I've played against.\"", [
      act("Printed as you said it. The next morning:"), bell("don't do that", talking), say(DAD, "saw the paper. good"),
    ], [near(1), note("praised-him")]),
    pick("volume", "\"He takes a lot of shots to get there.\"", [
      act((n) => `Tomorrow's page, in big letters: "${BB(n)} IS ALL VOLUME".`), tays("you didn't say it like that. did you say it like that"), say(DAD, "saw the paper"), act("Nothing after it."),
    ], [rate(-1), near(-1), fans(9), note("was-quoted"), quiet(true)]),
  ],
};

// ---------------------------------------------------------------- 5. Film or the top row

const film: Moment = {
  id: "nba.bell.film-or-top-row", thread: T, kind: "moment", when: "between", stage: HS, place: "gym", title: "The night before",
  if: all(inWeek(2), after("nba.bell.quick-one")),
  lines: [tays((n) => `${b(n)} plays tonight. 7. i've got a ride`), say(COACH, "Film at 7. Everyone.")],
  choices: [
    pick("film", "Go to film.", [act("Seven o'clock. The projector hums. You are in the second row, and one chair behind you is empty.")], [coach(2), note("went-to-film")]),
    { ...pick("watch", "Go and watch him.", [
      act((n) => `The top row of ${B(n)}'s gym. Warm-ups below. He looks up and finds you.`),
      ...first("look", act("He looks. Then he looks away, and doesn't look up again.", silent), act("After his first basket he points up at the top row, once, without looking.")),
      act('A text from your coach: "You start on the bench tomorrow. You know why."'),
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
    lines: [act("Your bench, a minute before the tip. Tay leans over."), tays("Top row. Hood up. Don't look."), act("A moment."), tays("You looked.")],
  },
  {
    id: "nba.bell.is-he-coaching-you", thread: T, kind: "phone", when: "between", stage: HS, if: all(inWeek(2), chose, talking, mark("kept-it-short"), not(mark("promised"))),
    lines: [act("A clip arrives from the number that sent the dot. It is you, driving left, getting the ball taken. No words."), tays("is he. is he coaching you")],
  },
];

// ---------------------------------------------------------------- 6. The turn

const chair: Moment = {
  id: "nba.bell.the-chair", thread: T, kind: "talk", when: "between", stage: HS, place: "gym", title: PAPER,
  if: all(inWeek(3), not(yours)),
  lines: [act((n) => `The paper: "${BB(n)} DOWN. ANKLE. A DOUBT FOR FRIDAY."`), tays("he landed on somebody's foot. he tried to stay in. they carried him")],
  choices: [
    { ...pick("go", "Go to his gym. (You'd miss shootaround.)", [
      act((n) => `His gym, empty. ${B(n)} is on a bench under the basket, ankle taped, shooting from the bench. Balls everywhere.`),
      bell("If you're here to look at it, it's the left one."),
      act("You pick up a ball and pass it to him. He shoots. You get the rebound. You pass. He shoots."),
      ...first("chair",
        bell("All volume.", mark("was-quoted")),
        bell("I'm playing Friday. So you know. You don't get to say I wasn't there.", mark("promised")),
        bell("You can't tell anybody I shoot better sitting down.")),
      act("He shoots. It goes in.", mark("was-quoted")),
      bell("That's what volume looks like. You can print that.", mark("was-quoted")),
    ], [near(2), coach(-1), note("showed-up"), quiet(false)]), away: true },
    pick("text", "Text him: \"get right.\"", [act("Under your message: Delivered.")], [note("texted")], silent),
    pick("text-him", "Text him: \"get right.\"", [bell("k")], [near(1), note("texted")], talking),
    pick("easier", "Tell Pruitt: \"Guess Friday got easier.\"", [act("Tomorrow's page is one word, in quotes: EASIER."), tays("that one wasn't you")], [rate(-2), fans(12), note("piled-on"), note("said-easier")]),
  ],
};
const goesQuiet: TaleLine = act((n) => `The paper, by Pruitt: "ONE GOOD NIGHT? THE NEW KID GOES QUIET". Under it, your line from ${third(n)}: ${pts(n, 3)} points.`);
const warm: Test = (n) => close(n) >= 1 && !silent(n);
const elbow: Moment = {
  id: "nba.bell.your-elbow", thread: T, kind: "phone", when: "between", stage: HS, title: "One good night",
  if: all(inWeek(3), yours, warm, not(after("nba.bell.no-words"))),
  lines: [goesQuiet, bell("you're dropping your elbow"), bell("don't tell anyone i said")],
  choices: [
    pick("clip", "\"Send me the clip.\"", [act("He sends four. The last one is him, doing it wrong on purpose, badly.")], [near(2), note("took-his-help")]),
    pick("fine", "\"I'm fine.\"", [bell("ok")], [near(-1), note("too-proud")]),
    pick("friday", "\"Worry about Friday.\"", [bell("there he is")], [rate(1), note("promised")]),
  ],
};
const noWords: Moment = {
  id: "nba.bell.no-words", thread: T, kind: "phone", when: "between", stage: HS, title: "One good night",
  if: all(inWeek(3), yours, not(warm), not(after("nba.bell.your-elbow"))),
  lines: [goesQuiet, act((n) => `${B(n)} has posted your line from ${third(n)}. No words.`, talking), act((n) => `${B(n)} has posted your line from ${third(n)}. One word under it: "volume."`, silent)],
  choices: [
    pick("fair", "Text him: \"Fair.\"", [act("Three dots. For a long time. Then, from him: \"ok\"")], [near(1), note("owned-it"), quiet(false)]),
    pick("leave", "Leave it.", [], [note("let-it-go")]),
    pick("back", "Post his worst line of the season back.", [tays(() => "that one wasn't you")], [rate(-1), fans(8), note("piled-on"), note("posted-his-line")]),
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
      act("Under it, a small photo from your gym: Junie, a number drawn on her shirt in marker. It is his.", mark("piled-on")),
      act((n) => `Under it, a small photo from your gym: Junie, a number drawn on her shirt in marker. It is yours, ${num(n)}.`)),
  ],
};

// ---------------------------------------------------------------- 8. Face-off

const faceOff: Moment = {
  id: "nba.bell.face-off", thread: T, kind: "faceoff", when: "before-game", stage: HS, place: "gym",
  if: inWeek(4),
  lines: [
    act("He taps the taped ankle, then points at you.", all(mark("showed-up"), not(mark("piled-on")))),
    act("He draws a small circle in the air with one finger.", (n) => !has(n, "piled-on") && !has(n, "showed-up") && !has(n, "took-his-help") && has(n, "promised")),
    act("He taps his chest twice.", (n) => !has(n, "piled-on") && !has(n, "showed-up") && !has(n, "promised") && silent(n)),
    ...first("look",
      act("No words. He doesn't look at you. His crowd does, and they have one word for you, over and over.", mark("piled-on")),
      bell("Don't you dare go easy.", { if: mark("showed-up"), mood: "easy" }),
      bell("Elbow.", mark("took-his-help")),
      bell("Circled.", { if: mark("promised"), mood: "tense" }),
      bell("All volume.", { if: silent, mood: "hurt" }),
      bell("Top row. I saw you. Learn anything?", mark("came-to-watch")),
      bell("Coach Amos is keeping the book tonight. I asked for him.", mark("needle")),
      act("No words. This time he nods first.", mark("nodded")),
      bell("Know who I am now?", mark("didnt-know-him")),
      bell("Six lines this time. Both of us.")),
    act("You nod.", (n) => has(n, "took-his-help") && !has(n, "piled-on") && !has(n, "showed-up")),
    bell("We'll see.", (n) => has(n, "took-his-help") && !has(n, "piled-on") && !has(n, "showed-up")),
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
      act((n) => `${B(n)} is waiting by the door with his bag. Everybody else has gone.`),
      bell("There's an open gym Sundays. Seven.", wonIt(5)), act("A moment.", wonIt(5)), bell("In the morning.", wonIt(5)),
      act("He goes. He comes back.", wonIt(5)), bell("Don't bring people.", wonIt(5)), bell("Bring the one who gave me your number.", wonIt(5)),
      bell("Sundays. Seven. Open gym.", lost(5)), bell("You need it more than I do. That's not an insult.", lost(5)), act("He thinks about it.", lost(5)), bell("It's a little bit an insult.", lost(5)),
    ],
  }, [["lost", by(0), []], ["one", by(1), [rate(1)]], ["two", by(2), [rate(2)]]]),
  ...versions({
    id: "nba.bell.six-lines", thread: T, kind: "moment", when: "after-game", stage: HS, place: "gym", must: true,
    if: all(over, none, sixLines), do: [note("bell-respects-you"), quiet(false)],
    lines: [
      act("The handshake line. He holds on half a second longer than he has to."),
      act((n) => `Later, a photo from ${B(n)}: the paper, one paragraph ringed in pen.`),
      bell("six lines. four are yours. i counted", wonIt(5)),
      bell("six lines. four are mine. you got two. that's up from one", lost(5)),
    ],
  }, [["lost", by(0), []], ["one", by(1), [rate(1)]], ["two", by(2), [rate(2)]]]),
  ...versions({
    id: "nba.bell.delivered", thread: T, kind: "moment", when: "after-game", stage: HS, place: "gym", must: true,
    if: all(over, none, (n) => !sundays(n) && !sixLines(n)), do: [note("bell-went-cold"), quiet(true)],
    lines: [
      act("The handshake line. He touches your hand without looking, the way he does with everybody."),
      act("Your phone. You write \"good game\". Under it: Delivered."),
      act((n) => `Next morning's page: "${BB(n)} AND ${another(n).toUpperCase()}: THE MATCHUP OF THE SPRING".`),
      tays((n) => `who is ${another(n).toLowerCase()}`),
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
  lines: [act((n) => `"${said(n)}" And under it: "HE GOT ANOTHER."`), bell("i enjoyed it. as instructed", all(talking, not(mark("bell-went-cold"))))],
};

// ---------------------------------------------------------------- 10. Two

const clean = not(mark("piled-on"));
const two: Moment = {
  id: "nba.home.two", thread: "nba.home", kind: "talk", when: "event", end: "fed", stage: HS, place: "gym", must: true,
  if: all(over, ended),
  lines: [
    act("Outside the gym: Lou's cart, the only light in the lot. Dad is already there, toolbox at his feet, straight from the yard.", (n) => n.save.story.cast.parent !== "Mom"),
    act("Outside the gym: Lou's cart, the only light in the lot. Mom is already there, toolbox at her feet, straight from the yard.", (n) => n.save.story.cast.parent === "Mom"),
    say(LOU, "Two?"), say(DAD, "Two."),
    say(DAD, "I got there for the second half.", clean), act("A moment.", clean),
    say(DAD, "Good half.", all(clean, wonIt(5))), say(LOU, "On the house.", all(clean, wonIt(5))), say(DAD, "It's never been on the house.", all(clean, wonIt(5))), say(LOU, "First time for everything.", all(clean, wonIt(5))),
    say(DAD, "You hungry?", all(clean, lost(5))), say(LOU, "Extra onion. For the loss.", all(clean, lost(5))),
    say(DAD, "I read the paper at lunch.", mark("piled-on")), say(LOU, "I read it too.", mark("piled-on")),
    act("Lou hands over the first plate. Lou holds yours a second longer than necessary, and then hands it over too.", mark("piled-on")),
    say(DAD, "Get in the truck.", mark("piled-on")),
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
