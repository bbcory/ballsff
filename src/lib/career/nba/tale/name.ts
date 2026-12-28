/**
 * Career story · Basketball, chapter 4, "Your Name Up": the best years. They plan for you now, the most money is on the table, and a first-year man is standing by your car.
 * Written from BB Players/STORY-CHAPTER-4.md, line by line, with the same rule as chapter 3: a fact the game doesn't have keeps its scene waiting.
 */
import type { CareerSave } from "../../contract";
import type { Moment, TaleNow, TalePack, Test } from "../../tale/types";
import { BARBER, bell, by, chose, DELL, dell, dellHere, dez, DEZ, door, echo, just, known, lou, me, ours, over, PAINTER, par, PARENT, pike, PIKE, quade, QUADE, quietly, renner, RENNER, REUBEN, scene, score, season, seen, since, stat, summer, sunny, SUNNY, tagsOf, talks, tay, THEN, vance, VANCE, winning, won, junie, JUNIE, pts, him } from "./kit";
import { atHome, chair, chapterIs, chapterYears, club, dezNear, finishes, homeClub, just as filed, L, pay, phase, rennerHere, seasonsAvg, sunnyAvg, sunnyHere, sunnyTeam, thisYear } from "./league";
import { act as narr, all, any, first, LOU, mark, near, not, note, pick, rate, say, TAY, W } from "./read";
import { BELL, bellIn, game, worldOf, youIn } from "./world";
import { doors as world } from "./somebody";

const { part, person, town } = tagsOf("name", "turn", "again", "last");
const BOY = "A boy with cereal", GIRL = "A girl in the front row", COACH = "Your coach";
const girl = by(GIRL), painter = by(PAINTER), boy: typeof girl = (t, m) => say(BOY, t, m ?? {});
const steps = (fact: string, id: string): Test => (n) => { const x = n.tale.seen[`nba.${id}`]; return !!x && n.save.facts.some((f) => f.k === fact && f.at >= x.at); };
/** A new deal since she laid them out, and what kind it turned out to be. */
const signed = steps("contract", "folder.both");
const most: Test = (n) => signed(n) && mark("wants-most")(n) && pay(n) >= 0.15;
const less: Test = (n) => { const t = chair(n).table; return signed(n) && mark("wants-win")(n) && !!t && pay(n) * W(n).lg.cap < t.most; };
const home: Test = (n) => signed(n) && mark("wants-home")(n) && atHome(n);
/** Away from the club Coral Street is behind, since a summer ago at most. */
const left: Test = (n) => { const t = W(n).tale, l = L(n); return !!l && !atHome(n) && t?.went !== undefined && t.went.from === homeClub(n) && t.went.to === l.t && t.went.s >= W(n).season - 1; };
const top: Test = (n) => L(n)?.rank === 0;
const lateGame: Test = (n) => { const l = L(n); return !!l?.next?.po && (l.edge || (l.po?.rd === 4 && l.ends)); };
/** The final is over: won, or not. */
const final = (k: "me" | "them"): Test => (n) => { const p = L(n)?.po; return !!p && p.rd === 4 && p[k] === 4; };
const close10 = (n: TaleNow) => Math.abs(n.last?.margin ?? 99) < 10;
/** On his own bench, or somewhere else altogether. */
const sunnySits: Test = (n) => !sunnyHere(n) || (sunnyAvg(n) ?? 99) < 8;
const more = (n: TaleNow) => { const a = seasonsAvg(n, "ast"), m = youIn(W(n)); return !!m && m.s.gp >= 25 && a.length > 0 && m.s.ast / m.s.gp >= a.at(-1)! + 0.7; };

export const NAME_MOMENTS: Moment[] = [
  // ---- a first-year man at your spot, from the chapter's first autumn on. (The league's own rookies are nobody he knows: this one is the story's.)
  scene("dell", "comes", "moment", "event", null, all(any(summer, season), chapterIs("name", "turn"), (n) => !chair(n).dl), { must: true, end: "came", lines: [], do: [door("dell-comes")] }),

  // ================================================================ A. summer and opening
  scene("cereal", "wall", "talk", "between", town("wall", "summer"), () => true, {
    place: "home", end: "counted",
    lines: [
      narr("Coral Street. The wall's got what it's got. A little kid's standing in front of it, eating cereal right out of the box."),
      ...first("q", boy("How come there's a gray one?", chose("wall.panel", "grey")), boy("And why's there all that empty space?")),
    ],
    choices: [
      pick("bad", "\"I had a bad year, man.\"", [boy("Like how bad?")], [near(1, LOU)]),
      pick("next", "\"That's saved for the next one.\"", [boy("What if there isn't a next one?")], [rate(1, LOU)]),
      pick("ask", "\"Go ask the painter.\"", [narr("From behind the ladder:"), painter("Don't you dare send him to me.")], [near(1, LOU)]),
    ],
  }),
  scene("seven", "door", "talk", "between", person(BELL, "summer"), all(talks, mark("fed-bell")), {
    place: "home", end: "breakfast",
    lines: [narr("It's seven in the morning and Bell's at your door, standing very straight."), bell("you said there would be food"), bell((n) => `it has been ${months(n)} months`)],
    choices: [
      pick("in", "\"Well, come on in.\"", [narr("He takes his shoes off and lines them up by the door."), bell("ok. 7:04")], [near(3, BELL)]),
      pick("how", "\"How did you even get this address?\"", [bell("you said it. on the bus. i wrote it down")], [near(1, BELL)]),
      pick("seven", "\"Bell, it's seven in the morning.\"", [bell("yes. i waited")], [near(1, BELL)]),
    ],
  }),
  scene("awning", "up", "talk", "between", town("stand", ["summer", "open", "turn"]), atHome, {
    place: "home",
    lines: [narr("Don't look up. All right, look up. I put your name on the awning."), lou("People kept ordering two of your sandwich, so what was I supposed to do?"), lou("Oh, and it's a dollar more now. That's your fault.")],
    choices: [
      pick("down", "\"Lou, take it down.\"", [lou("I can't, it's sewn on.")], [near(1, LOU)]),
      pick("free", "\"So do I eat free now?\"", [lou("You? You still pay, and I want exact change.")], [rate(1, LOU)]),
      pick("good", "\"Looks good up there, Lou.\"", [narr("Lou looks up at it for a while."), lou("Yeah. It does.")], [near(2, LOU)]),
    ],
  }),
  scene("list", "forty-one", "phone", "between", person(TAY, ["summer", "open", "turn"]), mark("hired"), {
    end: "sorted",
    lines: [tay("ok i got forty one requests here"), tay("a school. a car place. your old barber wants a photo"), tay("and a man says hes your uncle")],
    choices: [
      pick("you", "\"You pick one.\"", [tay("thats a lot of trust for a director", mark("director")), tay("wow thats a lot of trust", not(mark("director"))), tay("...im saying yes to the school")], [near(2, TAY)]),
      pick("no", "\"Tell everybody no.\"", [tay("copy"), tay("i told the school you said that. you personally")], [near(-1, TAY), note("said-no")]),
      pick("uncle", "\"Wait, which uncle?\"", [tay("the one with the boat"), tay("you dont have a boat uncle. i checked")], [near(1, TAY)]),
    ],
  }),
  scene("floor", "corner", "phone", "between", person(TAY, ["summer", "open", "turn"]), mark("tay-key"), {
    lines: [tay("hey can i ask you something"), tay("the floors coming up here. in the corner. a kid went through it"), tay("im not asking you for it. im just telling you about floors")],
    choices: [
      pick("fix", "\"I'll get the floor fixed.\"", [tay("ok but dont make it a plaque")], [near(2, TAY), note("floor")]),
      pick("ask", "\"You want me to ask somebody about it?\"", [tay("...yeah"), tay("youre somebody tho")], [near(1, TAY), note("floor")]),
    ],
  }),
  scene("trey", "partner", "talk", "between", person(PARENT, ["summer", "open"]), (n) => pay(n) >= 0.1, {
    place: "home", end: "told",
    lines: [
      narr("You're in your parent's kitchen."), par("Your cousin Trey came by here. He used the word partner."), par("He wants to open a car wash, and he wants your face on it."),
      par("I fed him. That's all I did. I fed him, and he's still here."),
    ],
    choices: [
      pick("no", "\"Just tell him no.\"", [par("You tell him. He's in my bathroom.")], [near(-1, PARENT)]),
      pick("family", "\"I mean, is he still family?\"", [narr("A long pause."), par("He's family right up until he gets out that folder.")], [near(1, PARENT)]),
      pick("want", "\"Okay, what do you want?\"", [narr("A pot lid clanks."), par("I want my chair back.")], [near(2, PARENT)]),
    ],
  }),

  // ================================================================ B. the turn
  scene("folder", "both", "talk", "between", part(["turn", "end"], { day: true, role: ["star", "starter"], chapter: ["name", "turn"] }), all(phase("deal", "free"), (n) => (W(n).pro?.offers?.length ?? 0) > 0), {
    place: "home", do: [door("table")],
    lines: [
      narr("You're at the diner again, same booth."), vance("Is it time? Oh, it's time. Who's calling? Everybody's calling. Is that nice? It's nice for about a week."),
      vance("So one of them pays you the most there is. One has two stars and needs a third. And one is home. Which one's the dumb choice? Do I get to say?"),
      vance("Are you gonna listen to me this time? Don't answer that. You'll just say yes.", any(mark("can"), seen("pages.today"))),
    ],
    choices: [
      pick("most", "\"The most money.\"", [vance("The most, okay. Is it a good building? Well, it's a building.")], [note("wants-most")]),
      pick("wins", "\"Whoever's gonna win.\"", [vance("Winning? You'd take less? Say that again, I want to hear it twice.")], [near(1, VANCE), note("wants-win")]),
      pick("home", "\"I wanna go home.\"", [vance("Home, huh."), narr("She closes the folder."), vance("All right, then.")], [near(1, VANCE), note("wants-home")]),
      pick("tell", "\"Just tell me which one not to sign.\"", [narr("She gives you a long look."), vance("The first one. That's all I'm saying. Don't sign the first one.")], [near(2, VANCE), note("not-first")]),
    ],
  }),
  scene("folder", "that-one", "phone", "between", THEN, all(mark("not-first"), season, signed, (n) => { const t = chair(n).table; return !!t && L(n)?.t === t.t && Math.abs(pay(n) * W(n).lg.cap - t.first) < t.first * 0.04; }), { end: "that-one", lines: [vance("Yeah, that was the first one.")], do: [rate(-2, VANCE)] }),
  quietly("folder", "closed", all(seen("folder.both"), season, any(not(mark("not-first")), since("folder.both", 40)))),
  scene("bycar", "asks", "talk", "between", part(["open", "turn"], { role: ["star", "starter"] }), all(season, dellHere), {
    place: "gym",
    lines: [
      narr("After practice, the kid's waiting by your car."), dell("Sorry, I'll be real quick. Can you, like, when you got time, never mind. It's dumb."), dell("It's just, my mom's coming Friday, and I haven't played yet."),
      narr("Sunny, walking past:", sunnyHere), sunny("Man, he's been standing there an hour. I had to bring him a chair.", sunnyHere),
    ],
    choices: [
      pick("early", "\"Get here early. Bring your shoes.\"", [dell("How early? Like, early like you?")], [near(3, DELL), note("dell-yes")]),
      pick("coach", "\"Man, that's up to coach.\"", [dell("Yeah. No, yeah, for sure."), narr("He's still standing by the spot when you pull out.")], [near(-2, DELL), note("dell-no")]),
      pick("spot", "\"Who told you this was my spot?\"", [dell("Nobody. I just figured you gotta go home sometime.")], [near(1, DELL)]),
    ],
  }),
  scene("bycar", "friday", "faceoff", "before-game", THEN, all(season, chose("bycar.asks", "early"), dellHere), {
    place: "tunnel", must: true, do: [door("note:Dell is in the corner")],
    lines: [dell("So she's in row twelve, green coat. Don't look!"), dell("Okay, if I get in, where do I, you said the corner, right?")],
  }),
  scene("bycar", "after", "talk", "after-game", THEN, all(just("bycar.friday"), any((n) => stat(n, "dlFed") + stat(n, "dlMissed") > 0, (n) => known(n, "dlMin") && stat(n, "dlPts") === 0)), {
    place: "locker", end: "green-coat", must: true,
    lines: first("how",
      dell("Did she stand up? I couldn't even look. Did she?", (n) => stat(n, "dlFed") > 0),
      dell("Man, you threw it to me anyway.", (n) => stat(n, "dlMissed") > 0),
      dell("Nah, it's fine. She saw me warm up, and she really liked the warming up.")),
    do: [near(1, DELL)],
  }),
  quietly("bycar", "over", all(seen("bycar.asks"), any(not(chose("bycar.asks", "early")), not(dellHere), summer, all(since("bycar.friday", 2), not(seen("bycar.after")))))),
  scene("plane", "quiet-room", "talk", "between", part(["turn", "end"], { role: ["star", "starter"], team: ["winning"] }), all(season, winning, top, any(sunnyHere, dellHere)), {
    place: "locker", end: "again",
    lines: [
      narr("You walk in, and somebody's story stops right in the middle."),
      ...first("who", sunny("We weren't talking about you. We were talking about a whole different very good player who's got your car.", sunnyHere), dell("Okay, but it really wasn't about you.")),
      narr("He turns to the other guys.", not(sunnyHere)), dell("Somebody tell him it wasn't!", not(sunnyHere)),
    ],
    choices: [
      pick("finish", "\"Nah, go ahead and finish it.\"", [...first("a", sunny("Okay, so, it's about the plane. You get two seats now. Who decided you get two seats?", sunnyHere), dell(echo("Okay, so, it's about the plane. You get two seats now. Who decided you get two seats?")))], [near(1, SUNNY), near(1, DELL), note("room")]),
      pick("sorry", "\"My bad. Go ahead.\"", [narr("Nobody goes ahead.")], [near(-1, DELL)]),
      pick("sit", "Just sit down with your shoes and take your time.", [narr("After a while the story starts over from the top, even louder.")], [near(1, SUNNY), near(1, DELL), note("room")]),
    ],
  }),
  scene("crossed", "list", "talk", "between", part(["turn", "end"], { role: ["star", "starter"], team: ["even", "losing"] }), all(season, any(sunnyHere, dellHere), (n) => { const f = finishes(n, 2); return f.length === 2 && f.every((x) => /missed the playoffs/i.test(x)); }), {
    place: "office", end: "crossed",
    lines: [
      narr("The film room, and for once the lights are on."),
      ...first("a", renner("So they're asking me who. Who goes, you know, to make room.", rennerHere), say(COACH, echo("So they're asking me who. Who goes, you know, to make room."))),
      ...first("b", renner("I got a list. Your, the guy who sits next to you is on it. You want him on there?", rennerHere), say(COACH, echo("I got a list. The guy who sits next to you is on it. You want him on there?"))),
    ],
    choices: [
      pick("keep", "\"No, keep him, coach.\"", [...first("a", renner("Then it's gotta be somebody. It always, it's somebody.", rennerHere), say(COACH, echo("Then it's gotta be somebody. It always, it's somebody."))), narr("He scratches something out and writes something else."), ...first("b", renner("So it's the kid.", rennerHere), say(COACH, echo("So it's the kid.")))], [near(1, SUNNY), door("dell-goes")], dellHere),
      pick("help", "\"Just get me some help.\"", [narr("He flips the list over."), ...first("a", renner("Yeah. Okay.", rennerHere), say(COACH, echo("Yeah. Okay.")))], [near(-2, SUNNY), note("sent-him"), door("sunny-goes")], sunnyHere),
      pick("not", "\"I'm not gonna be the one who picks.\"", [...first("a", renner("No. Good, you shouldn't.", rennerHere), say(COACH, echo("No. Good, you shouldn't."))), narr("He looks a whole lot more tired.")], [near(1, RENNER)]),
    ],
  }),

  // ================================================================ C. games that count
  scene("notebook", "door", "talk", "before-game", part(["turn", "end"], { day: true }), all(talks, (n) => { const l = L(n); return !!l?.next?.po && l.next.opp === l.bell; }), {
    place: "home", must: true, do: [door("note:Bell is guarding you")],
    lines: [
      narr("No phone this time. Bell's just standing at your door at night."), bell("i am not here"), bell((n) => `${score(n)}. i wanted you to see the book. one time`),
      narr("It's a school notebook with every game you've played since you were seventeen. Some of the pages got wet."),
    ],
    choices: [
      pick("read", "Read the first page.", [narr("The first line is a game you don't even remember. He drew the court.")], [near(2, BELL)]),
      pick("back", "Close it and hand it back.", [bell("ok."), narr("It's quiet for a long time."), bell("ok")], [rate(1, BELL)]),
      pick("why", "\"Why do you even do this?\"", [bell("so i know it happened")], [near(1, BELL)]),
    ],
  }),
  scene("notebook", "after", "talk", "between", THEN, all(talks, (n) => !!L(n)?.series), {
    place: "locker", end: "pen", must: true,
    lines: [
      ...first("who", bell("you write this one.", (n) => (L(n)?.series?.[0] ?? 0) >= 4), bell("i am not going to say anything.")),
      ...first("does", narr("He holds the pen out to you.", (n) => (L(n)?.series?.[0] ?? 0) >= 4), narr("He sits down on the floor next to you till the whole building's empty.")),
    ],
    do: [note("notebook"), near(1, BELL)],
  }),
  quietly("notebook", "shut", all(since("notebook.door", 14), not(seen("notebook.after")))),
  scene("done", "number", "faceoff", "before-game", person(BELL, ["turn", "end"], { day: true }), all(talks, (n) => { const l = L(n); return !!l?.next?.po && l.next.opp === l.bell && l.ends; }), {
    place: "tunnel", do: [door("note:Bell's season is on this one")],
    lines: [bell("if we lose this one we are done"), bell("i am only telling you so you play")],
  }),
  scene("done", "after", "phone", "after-game", THEN, just("done.number"), {
    end: "tried", must: true,
    lines: [...first("how", bell((n) => `good. ${pts(n)}. you did not take any off`, won), bell("did you even try.")), narr("A minute goes by.", not(won)), bell("say you tried", not(won))],
    choices: [pick("tried", "\"Man, I tried.\"", [bell("i know. i counted")], [near(2, BELL)]), pick("nothing", "Just let it sit.", [], [near(-1, BELL)])],
  }),
  quietly("done", "unplayed", all(since("done.number", 2), not(seen("done.after")))),
  scene("four", "minutes", "faceoff", "before-game", part("end", { day: true, chapter: ["name", "turn", "again"] }), all(lateGame, any(sunnyHere, dellHere)), {
    place: "locker", must: true, do: [door("note:They're in the corner")],
    lines: [
      narr("The whole room's quiet except for one guy."), dez("Young man, they're all going to hand you the ball and stand there. Make somebody else shoot one.", (n) => chair(n).dez === "coach" && dezNear(n)),
      ...first("who", sunny("I'm over in the corner. I'm always in the corner. I put it on my taxes.", sunnyHere), dell(echo("I'll be in the corner."))),
    ],
  }),
  scene("four", "title", "talk", "after-game", THEN, all(since("four.minutes", 0), final("me")), {
    place: "locker", end: "title", must: true, hush: ["all.pro.title", "nba.pro.title"],
    lines: [
      ...first("how",
        sunny("No. No, no, no.", (n) => sunnyHere(n) && close10(n) && stat(n, "nkLast") === 1 && stat(n, "lastIn") === 1),
        narr("Nobody says a word, and somebody's pouring water on your shoes.")),
      ...first("then",
        narr("He sits down right where he is, and nobody's gonna move him.", (n) => sunnyHere(n) && close10(n) && stat(n, "nkLast") === 1 && stat(n, "lastIn") === 1),
        sunny("You did it! You did the whole thing, man. I watched it from the corner.", sunnyHere), dell(echo("You did it! You did the whole thing, man. I watched it from the corner."), dellHere)),
    ],
  }),
  scene("four", "lost", "talk", "after-game", THEN, all(just("four.minutes"), not(won)), {
    place: "locker", end: "lost", must: true,
    lines: [
      ...first("how",
        dez("That was the right pass. I know it doesn't feel like it. It was.", (n) => dezNear(n) && close10(n) && stat(n, "nkLast") + stat(n, "dlLast") > 0),
        par("I've got food. That's all I'm saying. There's food when you come.")),
    ],
  }),
  quietly("four", "went-on", all(seen("four.minutes"), any(phase("review", "deal", "free", "summer"), since("four.minutes", 16)))),
  scene("paper", "morning", "talk", "between", part("end", { day: true, chapter: ["name", "turn", "again", "last"] }), all(thisYear("title"), over), {
    place: "home", end: "gold", must: true, hush: ["nba.pro.title-day-after"],
    lines: [narr("Coral Street's buried in paper, and Lou's sweeping around some guy asleep on the curb."), lou("That's Mr. Abara from the bank. He's not usually like this, I swear."), lou("You want your sandwich?")],
    choices: [
      pick("yes", "\"Yeah, I do.\"", [narr("Lou makes it without saying a thing, and sets two of them down on the paper.")], [near(2, LOU)]),
      pick("sit", "\"Come sit with me.\"", [narr("Lou flips the sign to closed. You've never even seen the back of it before.")], [near(3, LOU)]),
      pick("watch", "\"So did you watch?\"", [lou("Some of it. I had fish going."), narr("He had that radio in the fryer room all night. Everybody knows.")], [near(1, LOU)]),
    ],
  }),
  scene("tie", "all-along", "talk", "between", person(QUADE, "end"), all(any(season, over), thisYear("title", "mvp", "allstar", "allpro")), {
    place: "home", end: "watched",
    lines: [
      narr("The screen at Lou's."),
      quade("Now there are some analysts, and I won't name them, because I was raised not to, who said three years. I've reviewed the footage. The man saying it is wearing my tie."),
      quade("A front door! You know why you want a front door? That's how you get INTO a house."),
    ],
    choices: [
      pick("clip", "Watch the old clip all the way through.", [narr("He says \"three years,\" clear as anything, and Lou rewinds it.")], [rate(1, QUADE)]),
      pick("off", "Turn it off, Lou.", [lou("Hey, I paid for that.")], [near(-1, LOU)]),
    ],
  }),

  // ================================================================ D. what being on top does
  scene("unpaid", "march", "talk", "between", person(TAY, ["open", "turn", "end"]), all(season, mark("hired"), mark("said-no")), {
    place: "bus", end: "settled",
    lines: [narr("In the car."), tay("I wanna stop getting paid."), tay("Not stop coming around. Just stop the money part."), tay("When you're paying me I laugh at different stuff.")],
    choices: [
      pick("keep", "\"Keep the money. Say whatever you want.\"", [tay("Can't do both man. I tried it in March.")], [near(-1, TAY)]),
      pick("ok", "\"Okay, then.\"", [tay("Okay."), narr("Neither one of you says anything till the next exit."), tay("Wow you said that fast.")], [near(2, TAY), note("unpaid")]),
      pick("quit", "\"Wait, are you quitting on me?\"", [tay("No."), tay("The opposite."), tay("Don't make me explain the opposite.")], [near(3, TAY), note("unpaid")]),
    ],
  }),
  scene("goose", "april", "talk", "between", person(SUNNY, ["open", "turn", "end"]), all(season, sunnySits, (n) => sunnyTeam(n) !== undefined || sunnyHere(n)), {
    place: "tunnel", end: "goose",
    lines: [
      narr("Real late, out in the arena lot."), narr("He stays in his car with the window down.", mark("sent-him")),
      sunny("I'm not saying you changed, man. I'm saying your phone did."), sunny("I sent you a video of a goose. Back in April. It was a really good goose."),
    ],
    choices: [
      pick("show", "\"All right, show me now.\"", [narr("You watch it twice. It really is a very good goose."), sunny("See? April.")], [near(2, SUNNY), note("goose")]),
      pick("lot", "\"Man, I had a lot going on.\"", [sunny("Yeah. Totally. You're a real lot-going-on guy now.")], [near(-2, SUNNY), note("lot-on")]),
      pick("sorry", "\"I'm sorry, man.\"", [narr("He looks off for a while."), sunny("Okay. Just don't say it in your interview voice.")], [near(1, SUNNY), note("goose")]),
    ],
  }),
  scene("grape", "kitchen", "talk", "between", person(DEZ, "summer", { role: ["star"] }), (n) => chapterYears(n) >= 2 && !!W(n).tale?.top, {
    place: "home",
    lines: [
      narr("Dez is in your kitchen in his socks."), dez("I came over to tell you you're doing beautifully."), narr("He eats one grape."),
      dez("Your teammates have started waiting around for you to shoot. Every one of them, just standing there."),
    ],
    choices: [
      pick("bad", "\"Is that a bad thing?\"", [dez("Oh, it's very restful for them.")], [rate(1, DEZ)]),
      pick("move", "\"Well, they should move.\"", [dez("They did move, your second year. And nothing ever came to them.")], [rate(1, DEZ)]),
      pick("stay", "\"Stay for dinner.\"", [dez("I'd really like that.")], [near(2, DEZ)]),
    ],
  }),
  scene("grape", "saw", "phone", "between", THEN, all(season, seen("grape.kitchen"), more), { end: "saw", lines: [dez("I saw it."), narr("He hangs up before you can even feel good about it.")], do: [near(2, DEZ)] }),
  quietly("grape", "same", all(since("grape.kitchen", 25), over)),
  scene("kitchens", "two", "talk", "between", town("place", ["summer", "open"]), most, {
    place: "home", end: "two",
    lines: [narr("You're showing them a new house, a very big one."), par("Now which room is the kitchen?"), par("That's two kitchens."), par("Well, I'm not using the other one. I don't know it.")],
    choices: [
      pick("yours", "\"It's your house too, you know.\"", [par("It's real far from the bus.")], [near(1, PARENT)]),
      pick("room", "\"Go ahead, pick a room.\"", [narr("The littlest one, by the door.")], [near(2, PARENT)]),
      pick("hate", "\"You hate it, don't you?\"", [par("I didn't say anything. I said it was two kitchens.")], [near(-1, PARENT)]),
    ],
  }),
  scene("lobby", "moved", "talk", "between", person(PIKE, "open", { day: true }), all(less, atHome, (n) => chair(n).pf === undefined), {
    place: "office", end: "thanked",
    lines: [
      pike("First of all, we are moved. Truly. Several of us are moved."), pike("With the room you've made, we've been able to add a wonderful young man, and also redo the lobby."),
      pike("And we still have your note about Mr. Hollis. We really value your views on staffing, so there'll be fewer of them going forward.", mark("spoke-up")),
    ],
    choices: [
      pick("lobby", "\"You redid the lobby?\"", [pike("It's a beautiful lobby.")], [near(-1, PIKE)]),
      pick("add", "\"Go get another player.\"", [pike("So noted, with real appreciation.")], [rate(1, PIKE)]),
      pick("welcome", "\"You're welcome, I guess.\"", [narr("He stands up to shake your hand, and then he does it again.")], [near(1, PIKE)]),
    ],
  }),
  scene("onwater", "gym", "talk", "between", town("train", ["open", "turn", "end"]), all(season, mark("can")), {
    place: "gym", end: "asked",
    lines: [narr("You're opening a school gym. A little girl in the front row is drinking the can with your face on it, real carefully, with both hands."), girl("Is this good for you? 'Cause it's got your face on it.")],
    choices: [
      pick("no", "\"No, it's really not.\"", [narr("She thinks about that, and then she finishes it."), girl("Then how come you're so happy on the can?")], [near(1, VANCE)]),
      pick("water", "\"Drink water, okay?\"", [girl("But you're not on the water.")], [rate(1, VANCE)]),
      pick("ask", "\"Go ask your teacher.\"", [narr("Her teacher's already shaking her head.")], [near(1, LOU)]),
    ],
  }),
  scene("tapebottle", "gym", "moment", "between", town("train", ["open", "turn", "end"]), all(season, mark("unsigned")), {
    place: "gym", end: "seen", lines: [narr("You're opening a school gym. A little girl in the front row has a water bottle with a strip of tape on it, and your number in marker."), narr("She has no idea you noticed.")],
  }),
  scene("cominghome", "bowl", "talk", "between", town("stand", ["summer", "open"], { day: true }), home, {
    place: "home", end: "home", lines: [narr("Lou's. You signed to stay home."), lou("I didn't keep anything warm for you."), narr("There's a sandwich sitting under a bowl.")], do: [near(2, LOU), note("came-home")],
  }),
  scene("awning", "down", "talk", "between", THEN, all(seen("awning.up"), left), {
    place: "home", end: "folded", must: true,
    lines: [narr("Lou's got a ladder out, and the awning's halfway down."), lou("It's sewn on, I told you. So now I gotta unsew it.")],
    choices: [
      pick("hold", "Grab the ladder.", [narr("Neither one of you talks till it's down. Lou folds it up like a flag, and does a bad job.")], [near(3, LOU), note("awning")]),
      pick("half", "\"Leave half of it up.\"", [lou("Half a name? That's what you want people eating?")], [near(1, LOU), note("awning")]),
      pick("back", "\"I'll be back, Lou.\"", [lou("Then bring exact change when you do.")], [near(1, LOU), note("awning")]),
    ],
  }),
  quietly("awning", "stays", all(since("awning.up", 260), atHome)),
  scene("letter", "camp", "talk", "between", town("junie", "summer"), () => true, {
    place: "gym", end: "asked",
    lines: [
      narr("Over at the Cage."), junie("So there's this camp, and they want somebody important to say I'm not a waste of a bed."),
      junie("You're the only important one I know. I asked Lou. Lou says he's exact, not important."),
    ],
    choices: [
      pick("write", "So write it.", [junie("And don't say I'm nice.")], [near(3, JUNIE), note("camp-letter")]),
      pick("earn", "\"Earn it. One game to eleven.\"", [narr("She doesn't smile. She just takes the ball out.")], [near(3, JUNIE), note("camp-letter")]),
      pick("someone", "\"I'll get somebody to write it.\"", [junie("Okay."), narr("She folds the form up real small.")], [near(-2, JUNIE)]),
    ],
  }),

  // ================================================================ E. the end of a season
  scene("floor", "plaque", "talk", "between", THEN, all(mark("floor"), since("floor.corner", 20), any(over, summer)), {
    place: "gym", end: "plaque",
    lines: [narr("There's a brass plate by the rec center door now."), tay("I didn't put your name on it."), narr("it just says THE CORNER."), tay("You know which one.")],
    choices: [
      pick("dont", "\"No, which one?\"", [tay("The soft one. Where I beat you 11 to 2."), tay("You said it was the floor's fault.")], [near(1, TAY)]),
      pick("do", "\"Yeah, I know it.\"", [tay("Okay."), tay("Don't.")], [near(2, TAY)]),
    ],
  }),
  scene("ladder", "happened", "talk", "between", town("wall", "end", { day: true }), over, {
    place: "home",
    lines: [painter("You're running out of low wall. From here up you need the ladder.")],
    choices: [
      pick("title", "The title.", [narr("One panel, all in gold paint.")], [note("wall-title")], (n) => n.save.facts.some((f) => f.k === "title" && f.v === "pro")),
      pick("bell", "The series with Bell.", [narr("Two little men and a whole lot of floor.")], [note("wall-bell")], seen("notebook.after")),
      pick("coat", "Dell's Friday.", [narr("A green coat, way up in row twelve.")], [note("wall-dell")], seen("bycar.after")),
      pick("night", "Your best night.", [narr("The number goes on first, and then the man under it.")], [note("wall-night")]),
    ],
  }),
  scene("ladder", "face", "talk", "between", THEN, all(seen("ladder.happened"), since("ladder.happened", 1)), {
    place: "home", end: "beside",
    lines: [painter("Some man from the club asked for a big one of just your face. I told him I only paint what happened.")],
    choices: [
      pick("face", "\"Just paint the face.\"", [narr("That gets you a long look."), painter("And when did your face happen?")], [rate(-1, LOU)]),
      pick("sunny", "\"Put Sunny next to me.\"", [painter("The one with the photo. All right, then.")], [near(2, SUNNY), note("beside-sunny")]),
      pick("bell", "\"Put Bell next to me.\"", [painter("Is he looking at you, or past you?")], [near(2, BELL), note("beside-bell")]),
      pick("dez", "\"Put Dez next to me.\"", [painter("In his socks?")], [near(2, DEZ), note("beside-dez")]),
    ],
  }),
];

/** Since the night you two ate. (A summer is counted to the year after it.) */
function months(n: TaleNow) {
  const x = n.tale.marks["fed-bell"], then = x && n.save.facts.filter((f) => f.at <= x.at && f.s !== undefined).at(-1)?.s;
  return then === undefined ? 2 : Math.max(0, W(n).season - then - 1) * 12 + 2;
}

/**
 *   dell-comes   the first-year man at your spot is on your team from now on.   dell-goes, sunny-goes  the coach's list: another team.
 *   table        what is on offer the day Vance lays it out.
 */
export function nameDoors(save: CareerSave, name: string): CareerSave {
  const w = worldOf(save), t = w.tale, c = t?.chair, mine = youIn(w)?.t ?? -1;
  if (!t || !c || !["dell-comes", "dell-goes", "sunny-goes", "table"].includes(name)) return world(save, name);
  if (mine < 0) return save;
  const put = (x: typeof c): CareerSave => ({ ...save, world: { ...w, tale: { ...t, chair: x } } });
  const teams = w.lg.teams.length, other = (k: number) => (mine + 1 + ((w.seed + w.season * 7 + k) % (teams - 1))) % teams;
  if (name === "dell-comes") return put({ ...c, dl: { t: mine, s: w.season } });
  if (name === "dell-goes") return c.dl ? put({ ...c, dl: { ...c.dl, t: other(5) } }) : save;
  if (name === "sunny-goes") return put({ ...c, nt: other(23) });
  const o = w.pro?.offers ?? [];
  return o.length ? put({ ...c, table: { t: o[0]!.t, first: o[0]!.first, most: Math.max(...o.map((x) => x.first)), s: w.season } }) : save;
}

const who = (id: string, name: string) => ({ id, name, close: 0, respect: 0, where: "team" as const, memory: [] });
export const NAME: TalePack = {
  people: () => [who(DELL, "Dell")],
  moments: NAME_MOMENTS,
  quiet: [],
  world: nameDoors,
  game,
  later: {
    "dell-yes": "chapter 6: what Junie heard", "dell-no": "chapter 6: what Junie heard", "room": "chapter 5: they stand up for you", "notebook": "chapter 7: it is on the table", "unpaid": "chapter 5: who comes without being asked",
    "goose": "chapter 7: does he pick up", "lot-on": "chapter 7: does he pick up", "came-home": "chapter 7", "awning": "chapter 7: it was in the freezer", "camp-letter": "chapter 6: who wrote it",
    "wall-title": "chapter 7: the wall", "wall-bell": "chapter 7: the wall", "wall-dell": "chapter 7: the wall", "wall-night": "chapter 7: the wall", "beside-sunny": "chapter 7: who is beside you", "beside-bell": "chapter 7: who is beside you", "beside-dez": "chapter 7: who is beside you",
  },
};
void [ours, BARBER, REUBEN, me, him, bellIn, club, filed];
