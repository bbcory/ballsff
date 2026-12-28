/**
 * Career story · Basketball, chapter 6, "The Chair Again": the rookie season from the other chair. Junie is the first-year player at his spot, and he is Dez. Written from
 * BB Players/STORY-CHAPTER-6.md, line by line; what she says goes by what he did in chapter 2, 4 and 5. Which Junie comes goes only by how many seasons he has behind him.
 */
import type { CareerSave } from "../../contract";
import type { Moment, TaleNow, TalePack, Test } from "../../tale/types";
import { BARBER, bell, by, chose, dez, door, echo, hurt, junie, JUNIE, junieHere, just, known, lou, MANAGER, me, over, par, PARENT, pts, quade, QUADE, quietly, REUBEN, scene, season, seen, since, stat, summer, tagsOf, talks, tay, THEN, THREE, TWO, vance, VANCE, vs, won } from "./kit";
import { atHome, chair, chapterIs, L, lostRow, sunnyHere } from "./league";
import { act as narr, all, any, first, LOU, lucky, mark, near, not, note, pick, proYears, rate, say, TAY, W } from "./read";
import { turnDoors } from "./turn";
import { BELL, bellIn, game, worldOf, youIn } from "./world";

const { part, person, town } = tagsOf("again", "last");
const CHILD = "A child you don't know", WRITER = "A writer", HERS = "A woman at a car window";
const manager = by(MANAGER);
const nth = (n: TaleNow) => proYears(n) + 1;
/** Her first season on your team. */
const fresh: Test = (n) => junieHere(n) && chair(n).jn?.s === W(n).season;
const here: Test = junieHere, benched: Test = (n) => W(n).pro?.starter === false;
const hers = (n: TaleNow) => stat(n, "jnPts");
/** What she has had a night, in his games. */
const herAvg = (n: TaleNow) => { const y = chair(n).jn?.y; return y && y.s === W(n).season && y.gp >= 6 ? y.pts / y.gp : undefined; };
/** Bell in the league still, or beside somebody's coach by now. */
const plays: Test = (n) => (bellIn(W(n))?.t ?? -3) >= 0;
const meets: Test = (n) => { const l = L(n), at = plays(n) ? l?.bell : chair(n).bt; return !!l?.next && at !== undefined && l.next.opp === at && at !== l.t; };
/** Points to the next round number, when one night could do it. */
const ROUND = [1000, 5000, 10_000, 15_000, 20_000, 25_000, 30_000];
const total = (n: TaleNow) => { const m = youIn(W(n)); return m ? (m.cs?.pts ?? 0) + (m.s?.pts ?? 0) : 0; };
const short = (n: TaleNow) => { const t = total(n), r = ROUND.find((x) => x > t); return r === undefined ? 999 : r - t; };
const WORDS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const word = (k: number) => WORDS[k] ?? String(k);
const reached: Test = (n) => { const t = total(n); return ROUND.some((r) => t >= r && t - pts(n) < r); };

export const AGAIN_MOMENTS: Moment[] = [
  scene("june", "comes", "moment", "event", null, all(any(summer, season), chapterIs("again", "last"), (n) => !chair(n).jn), { must: true, end: "came", lines: [], do: [door("junie-comes")] }),
  scene("whosebench", "bell", "moment", "event", null, all(chapterIs("again", "last"), (n) => !!W(n).tale?.bell.lg && (bellIn(W(n))?.t ?? -3) === -3 && chair(n).bt === undefined), { must: true, end: "coach", lines: [], do: [door("bell-coaches")] }),

  // ================================================================ she comes
  scene("weird", "call", "phone", "between", part(["summer", "open"], { day: true }), fresh, {
    lines: [
      junie("So Dell says you came early for him.", mark("dell-yes")), junie("Dell says you told him that was up to coach.", mark("dell-no")),
      junie("So they picked me. Yours. Your team. Is that gonna be weird for you?"),
    ],
    choices: [
      pick("yes", "\"Yeah, a little.\"", [junie("Okay."), narr("She lets out a long breath."), junie("Thank you.")], [near(2, JUNIE), note("said-weird")]),
      pick("no", "\"Nah, not at all.\"", [junie("You said that real fast.")], [near(-1, JUNIE), note("not-weird")]),
      pick("who", "\"Who ended up writing your camp letter?\"", [junie("Some guy. And he didn't say I was nice.")], [near(2, JUNIE)], mark("camp-letter")),
    ],
  }),
  scene("weird", "coat", "moment", "between", THEN, all(seen("weird.call"), mark("dell-yes"), since("weird.call", 1)), { place: "home", end: "card", lines: [narr("That week there's a card in the mail, with a green coat drawn on it in pen.")] }),
  quietly("weird", "said", all(seen("weird.call"), not(mark("dell-yes")))),
  scene("stripes", "tape", "talk", "between", part("open", { day: true }), all(season, fresh), {
    place: "locker", end: "sat",
    lines: [
      narr("It's her first day. The folding chair's by the door, with a whole stack of tape strips on it now."), junie("Is this the one?"), narr("She peels down through them. Yours is down near the bottom, with Kettering's under it."),
      ...first("age", junie("I'm the oldest rookie they've ever had. Don't.", (n) => nth(n) >= 14), narr("Out in the hall her phone rings. It's home, and she stands up to take it.", (n) => nth(n) <= 9)),
    ],
    choices: [
      pick("knees", "\"Heads up, it hits your knees.\"", [narr("She sits down anyway, waits till the door shuts, and takes it."), junie("Okay.")], [near(2, JUNIE)]),
      pick("had", "\"Man, I had that one.\"", [junie("I know you did. There's a picture.")], [near(1, JUNIE)]),
      pick("take", "\"Take my stall. I'll take that one.\"", [junie("No. That's you acting old at me.")], [near(1, JUNIE), note("took-chair")]),
    ],
  }),
  scene("socks", "light", "talk", "between", part(["open", "turn"]), all(season, here, seen("stripes.tape")), {
    place: "gym", end: "given",
    lines: [narr("The practice gym, just one light on. This time you got there first."), junie("You're in your socks."), narr("She shoots. That's three. Four.")],
    choices: [
      pick("corner", "\"When coach points at the wing, go to the corner.\"", [junie("How come?")], [near(1, JUNIE), note("gave-corner")]),
      pick("move", "Show her the move.", [narr("You're already in the corner before she sees you leave."), junie("Do it again. I was looking at your knees.")], [near(3, JUNIE), note("gave-move")], mark("dez-showed")),
      pick("year", "\"I've got one more year in me.\"", [narr("She holds on to the ball a long time."), junie("Wait, am I the reason?")], [near(1, JUNIE)]),
    ],
  }),
  scene("plates", "two", "phone", "between", person(JUNIE, ["open", "turn"]), all(season, here), {
    end: "fed",
    lines: [par("Did you feed that child?")],
    choices: [
      pick("not", "\"Hey, she's not a child.\"", [par("Did you feed her or not?"), narr("She eats two plates. Your parent talks to her for an hour and doesn't say one word to you.")], [near(1, JUNIE), near(1, PARENT)]),
      pick("cereal", "\"She had cereal.\"", [narr("A really long silence."), par("Bring her over here.")], [near(2, JUNIE), near(1, PARENT)]),
      pick("your", "\"Hey, I'm your child.\"", [par("You're fine. Bring her anyway."), narr("She gets two plates, and she gets the big one.")], [near(2, JUNIE)]),
    ],
  }),
  scene("herfirst", "tunnel", "faceoff", "before-game", part(["open", "turn"], { day: true }), all(season, fresh), {
    place: "tunnel", must: true, do: [door("note:Junie's first night")],
    lines: [junie("So what do I do with my first one?")],
    choices: [
      pick("wait", "\"Wait for the open one.\"", [junie(echo("Okay."))], [near(1, JUNIE)]),
      pick("dream", "\"Take the one you've been dreaming about.\"", [junie("For real?"), narr("She doesn't believe you.")], [near(1, JUNIE)]),
      pick("top", "\"Just don't look up in the top rows.\"", [junie("I've already been up there. That's where we used to sit.")], [near(2, JUNIE)]),
    ],
  }),
  scene("herfirst", "after", "talk", "after-game", THEN, all(just("herfirst.tunnel"), (n) => known(n, "jnMin")), {
    place: "locker", must: true, end: "played",
    lines: [
      ...first("how",
        junie("You threw it early! You knew I'd be there.", (n) => stat(n, "jnFed") > 0),
        junie("Did you see it? 'Cause you were looking at your shoe.", (n) => hers(n) > 0),
        junie(echo("Okay."))),
      narr("She waits for you to do it, just like she used to by the fence.", (n) => stat(n, "jnFed") === 0 && hers(n) === 0),
    ],
  }),
  quietly("herfirst", "missed", all(since("herfirst.tunnel", 2), not(seen("herfirst.after")))),
  scene("oldchairs", "training", "talk", "between", town("barber", ["open", "turn", "end"]), all(season, here), {
    place: "home", end: "argued",
    lines: [narr("Back at Fresh Cuts. The guys in chair two and chair three got old."), say(TWO, "Look, he's teaching her. Now that's a grown man."), say(THREE, "Nah, she's gonna take his job, and he's the one showing her how!"), say(BARBER, "Well, ask him.")],
    choices: [
      pick("good", "\"She's good, y'all.\"", [narr("Chair three, talking to the mirror:"), say(THREE, "He said it! Write that under the other one.")], [near(1, JUNIE)]),
      pick("not", "\"She's not all that good.\"", [say(TWO, "So now you're lying, in my barber chair.")], [rate(1, LOU)]),
      pick("eyes", "Close your eyes.", [narr("The clippers come on, and not one person quits arguing.")], [near(1, LOU)]),
    ],
  }),

  // ================================================================ the season
  scene("funeral", "bag", "talk", "between", part(["open", "turn", "end"]), all(season, here, seen("herfirst.tunnel"), (n) => lucky(n, "junie-knee", 0.6)), {
    place: "training", end: "sat", do: [door("junie-hurt")],
    lines: [narr("The training room. She went down at practice, didn't even land on anybody's foot. Three weeks."), junie("Don't sit there looking like it's a funeral."), narr("You know what Dez asked you for that time, and you remember if you did it.", mark("knee"))],
    choices: [
      pick("bag", "Pick up her bag without being asked.", [junie("Okay, who told you to do that?")], [near(3, JUNIE)], chose("chair.knee", "need")),
      pick("stay", "Hang around.", [narr("She talks about a dog for an hour. When you get to the door:"), junie(echo("Ten more minutes."))], [near(3, JUNIE)]),
      pick("fine", "\"You're gonna be fine.\"", [junie("You don't know that. Tell me something you do know.")], [near(-1, JUNIE)]),
    ],
  }),
  scene("january", "day", "talk", "between", person(JUNIE, ["open", "turn", "end"], { day: true }), all(season, fresh, (n) => (herAvg(n) ?? 99) < 9), {
    place: "bus",
    lines: [junie("There's this day that comes in January. You know all about it."), junie("And don't tell me Sunny's thing. He already told me Sunny's thing. Twice.")],
    choices: [
      pick("find", "\"I'll find you in the corner.\"", [junie("I'll be there.")], [near(3, JUNIE), door("note:Junie is in the corner")]),
      pick("help", "\"You want some help?\"", [junie("From a veteran?"), narr("A long pause."), junie("Yeah. I do.")], [near(2, JUNIE), door("note:Junie is in the corner")]),
      pick("make", "\"You're gonna make it.\"", [junie("Sunny told me somebody said that once.")], [near(1, JUNIE)]),
    ],
  }),
  scene("january", "stays", "phone", "between", THEN, all(seen("january.day"), any(over, since("january.day", 8)), here, (n) => (herAvg(n) ?? 0) >= 5), {
    end: "june-e", lines: [narr("Next morning your phone buzzes with a picture of a parking space with a name painted on it, spelled JUNE E."), junie("Sunny ordered it for me.")], do: [near(1, JUNIE), door("junie-stays")],
  }),
  scene("january", "fountain", "talk", "between", THEN, all(seen("january.day"), any(over, since("january.day", 8)), here, (n) => (herAvg(n) ?? 9) < 5), {
    place: "locker", end: "down", do: [door("junie-down")],
    lines: [narr("Morning."), junie("So they told me over by the water fountain.")],
    choices: [
      pick("last", "\"That's not gonna be your last team.\"", [junie("How do you know?"), me("I knew a guy with one sock.")], [near(2, JUNIE)]),
      pick("lou", "\"Come on over to Lou's.\"", [junie("Is that all you got for me?"), narr("She comes, though.")], [near(2, JUNIE)]),
    ],
  }),
  quietly("january", "gone", all(seen("january.day"), any(not(here), summer))),
  scene("besideyou", "seat", "talk", "between", part(["open", "turn"]), all(season, fresh), {
    place: "bus",
    lines: [narr("The first long flight, and your bag's on the seat next to you.")],
    choices: [
      pick("move", "Move your bag over for her.", [narr("She sits down."), junie("So are you ever gonna tell me about the guy before you?")], [near(3, JUNIE)]),
      pick("leave", "Leave your bag right where it is.", [...first("a", junie("Okay. I'll go sit with Sunny.", sunnyHere), narr("She ends up sitting by herself."))], [near(-2, JUNIE)]),
    ],
  }),
  scene("besideyou", "later", "talk", "between", THEN, chose("besideyou.seat", "move"), {
    place: "bus", end: "told",
    lines: [narr("Later on, flying over some state or other. So he showed you..."), narr("And you've gotta finish it with something true.")],
    choices: [
      pick("all", "\"He showed me everything.\"", [narr("She slept through the whole first half of it.")], [near(1, JUNIE)], mark("dez-showed")),
      pick("one", "\"He showed me one thing.\"", [junie("What thing?"), narr("She's asleep before you can pick one.")], [near(1, JUNIE)]),
      pick("chair", "\"He showed me where to sit.\"", [narr("Now that one she writes down.")], [near(2, JUNIE)]),
    ],
  }),
  quietly("besideyou", "alone", chose("besideyou.seat", "leave")),
  scene("twoseats", "reuben", "talk", "between", person(JUNIE, ["turn", "end"]), all(season, here), {
    place: "bus", end: "answered",
    lines: [junie("There's some kid back home on TV who keeps calling himself my friend."), junie("That's Reuben, from the rec center. He counts your wall out loud.")],
    choices: [
      pick("two", "\"Get him two seats.\"", [junie("Watch, he's gonna want four.")], [near(1, JUNIE)]),
      pick("call", "\"You oughta call him back yourself.\"", [junie("Like, right now?")], [near(1, JUNIE)]),
      pick("tay", "\"Ask Tay. That used to be Tay's whole job.\"", [tay("Don't you say the friend thing to him."), tay("Trust me.")], [near(2, TAY), near(1, JUNIE)]),
    ],
  }),
  scene("under", "laundry", "talk", "between", part(["open", "turn", "end"]), all(season, here, seen("stripes.tape")), {
    place: "locker",
    lines: [narr("The laundry room."), junie("Who's that under you on the tape?")],
    choices: [
      pick("tell", "Tell her about him.", [narr("You tell her everything Sunny told you, even the dog."), junie("Did you ever get to meet him?"), me("No, I didn't.")], [near(2, JUNIE)]),
      pick("good", "\"Just a guy who was good.\"", [junie("Better than me?"), me("Ask me again in April."), junie("April? Oh, that's mean. Who does that to a person?")], [near(1, JUNIE)]),
      pick("sunny", "\"Sunny's the guy to ask.\"", [narr("So she goes and asks, and it takes him the whole afternoon.")], [near(1, JUNIE)]),
    ],
    end: "told",
  }),
  scene("newpage", "kid", "phone", "before-game", person(BELL, ["open", "turn", "end"], { day: true }), all(season, talks, here, meets), {
    must: true,
    lines: [bell("who is the kid"), bell("i started a new page for her. it is short"), bell("i am going to run everything at you. not her. you are slower", not(plays))],
    choices: [
      pick("keep", "\"Keep her page out of this.\"", [bell("ok. then you get two")], [near(1, BELL)]),
      pick("big", "\"Write it big. She's gonna need it.\"", [bell("i do not write big")], [near(1, BELL)]),
    ],
  }),
  scene("newpage", "after", "phone", "after-game", THEN, all(just("newpage.kid"), any((n) => !!n.last?.other, (n) => hers(n) > pts(n))), {
    must: true, end: "page",
    lines: [...first("how", bell((n) => `she had ${hers(n)}. you had ${pts(n)}. are you all right`, (n) => hers(n) > pts(n)), bell((n) => `${vs(n)[0]}, ${vs(n)[1]}. still counting`))],
  }),
  quietly("newpage", "blank", all(since("newpage.kid", 2), not(seen("newpage.after")))),
  scene("window", "drink", "talk", "between", part(["open", "turn", "end"]), all(season, here), {
    place: "tunnel", end: "read",
    lines: [narr("There's a car outside practice with the window down, and it's not Vance's. Vance's is older than that."), junie("She says it's a drink company. Should I?")],
    choices: [
      pick("six", "\"Read page six first.\"", [narr("She reads the whole entire thing, and it takes till dark.")], [near(1, JUNIE)]),
      pick("vance", "\"Call Vance about it.\"", [vance("Is she yours now? Is she? Then does she get to say \"forever\"? Over my dead body she does.")], [near(1, VANCE), near(1, JUNIE)]),
      pick("signed", "\"I signed one of those.\"", [junie("I know. You're on the train. You look thirsty.")], [near(1, JUNIE)], mark("can")),
    ],
  }),
  scene("lostfour", "film", "talk", "between", part(["turn", "end"], { day: true }), all(season, here, lostRow(4)), {
    place: "office",
    lines: [narr("The film room. Coach stops the tape on her, lost, right in the middle of the floor.")],
    choices: [
      pick("mine", "\"That's on me, coach. I sent her there.\"", [narr("You didn't, and Junie looks at you the whole way out.")], [near(3, JUNIE)]),
      pick("nothing", "Don't say anything.", [narr("Later:"), junie("You could've helped me out."), me("Nah, that was you helping.")], [near(-1, JUNIE)]),
      pick("fix", "\"She'll get it fixed.\"", [narr("Junie, out in the hall:"), junie("Don't go promising stuff for me.")], [near(1, JUNIE)]),
    ],
    end: "shown",
  }),
  scene("carried", "chair", "faceoff", "before-game", part(["open", "turn", "end"], { day: true, role: ["bench"] }), all(season, here, benched), {
    place: "tunnel", must: true, do: [door("junie-starts")],
    lines: [narr("She's starting tonight and you're not."), narr("However you were with Dez about this, nice or not, you know how it sounds.", mark("took-it")), junie("I didn't ask for it.")],
    choices: [
      pick("carry", "Carry that folding chair over to the door yourself.", [junie("Please don't."), narr("She can't even look at it.")], [near(2, JUNIE)]),
      pick("nice", "\"Nah. Don't make me be nice about it.\"", [narr("She almost smiles."), junie("Okay, who says that?")], [near(2, JUNIE)]),
      pick("three", "\"First three minutes, don't do anything fancy.\"", [junie(echo("Okay."))], [near(2, JUNIE)]),
    ],
  }),
  scene("carried", "after", "talk", "after-game", THEN, all(just("carried.chair"), (n) => known(n, "jnMin")), {
    place: "locker", must: true,
    lines: [
      ...first("how", narr("Her shoes are all over the floor.", (n) => hers(n) >= 12), me("Same time Saturday.")),
      junie("Are you gonna tell 'em that?", (n) => hers(n) < 12),
    ],
    choices: [
      pick("shelf", "Put 'em up on the shelf for her.", [narr("Somebody did that for you once, and you never did find out who.")], [near(2, JUNIE)], (n) => hers(n) >= 12),
      pick("dont", "Don't, okay?", [narr("She picks 'em up herself on the way out.")], [near(-1, JUNIE)], (n) => hers(n) >= 12),
      pick("yes", "\"Yeah, I will.\"", [narr("And you do, too.")], [near(2, JUNIE)], (n) => hers(n) < 12),
      pick("if", "\"If somebody asks.\"", [narr("Nobody ever asks.")], [near(-1, JUNIE)], (n) => hers(n) < 12),
    ],
  }),
  scene("carried", "writers", "talk", "after-game", THEN, all(since("carried.chair", 2), here), {
    place: "press", end: "asked",
    lines: [
      say(WRITER, (n) => `So is ${n.save.player.last} finished?`),
      ...first("she",
        junie(echo("Go ask him."), chose("press.finished", "him")), junie("He's the reason I can even do this.", chose("press.finished", "why")), narr("She looks over at you, and you know this look.", chose("press.finished", "time")), junie("Ask him! He's right there.")),
      junie("It's time.", chose("press.finished", "time")),
    ],
    choices: [
      pick("laugh", "Just laugh.", [narr("It's the first time all week you have.")], [near(2, JUNIE)]),
      pick("sock", "Pull on your sock and finish getting dressed.", [narr("She waits till you get the other one on.")], [near(1, JUNIE)]),
      pick("morning", "\"Good morning, young woman.\"", [narr("And you don't say one other thing for a month.")], [near(-2, JUNIE)], chose("press.finished", "time")),
    ],
  }),
  quietly("carried", "over", all(seen("carried.chair"), any(summer, not(here)))),
  scene("daughter", "door", "talk", "between", person(QUADE, ["turn", "end"]), all(season, here), {
    place: "home", end: "one-door",
    lines: [
      narr("The screen at Lou's."), quade("Now I said it about the father and I'm saying it about the daughter, and they tell me she's not actually the daughter, and I say it's the PRINCIPLE: a lovely front door."),
      narr("Lou, to nobody in particular:"), lou("All these years, and it's still the one door."),
    ],
    choices: [
      pick("text", "Text her \"It's a compliment.\"", [junie("It's really not.")], [near(1, JUNIE)]),
      pick("off", "\"Turn it off before she sees.\"", [lou("She's already at the counter.")], [near(1, LOU)]),
    ],
  }),
  scene("oneboard", "half", "talk", "between", town("stand", ["turn", "end"]), all(season, here, atHome, (n) => (herAvg(n) ?? 0) >= 9), {
    place: "home", end: "wiped",
    lines: [lou("One board."), lou("I could do a half and half, but nobody orders a half and half. It looks like you can't make up your mind.")],
    choices: [
      pick("give", "\"Give her the board, Lou.\"", [narr("Lou takes the flat of his rag and wipes yours off, real slow.")], [near(3, JUNIE), near(1, LOU)]),
      pick("over", "\"Over my career, you will.\"", [lou("Yeah, that's the one I was gonna use.")], [rate(1, LOU)]),
      pick("ask", "\"Go ask her.\"", [junie("Can I be honest? I just want to sell fish.")], [near(1, JUNIE)]),
    ],
  }),
  scene("leftold", "child", "talk", "between", town("junie", ["summer", "open"]), all(any(summer, season), here), {
    place: "gym", end: "shown",
    lines: [
      ...first("where", narr("The sidewalk, over by the garage.", mark("cage-gone")), narr("The Cage.")), say(CHILD, "Can you still go left when you're old?"), narr("Before you even get to answer:"), junie(echo("Show me.")),
    ],
    choices: [
      pick("show", "Go on, show.", [narr("It takes you a while, but you get there.")], [near(2, JUNIE)]),
      pick("ask", "\"Go ask her. She's the one taking my minutes.\"", [junie("Don't go saying that to a little kid.")], [near(1, JUNIE)], here),
      pick("later", "\"Sure, after I've sat down a minute.\"", [narr("The kid waits. They always wait.")], [near(1, LOU)]),
    ],
  }),
  scene("anyway", "up", "phone", "between", person(JUNIE, ["open", "turn", "end"], { day: true, is: ["hurt"] }), all(season, here, hurt(5)), {
    end: "slept",
    lines: [narr("It's twenty till two in the morning."), junie("It's fine, I'm up anyway."), narr("Your parent says that exact same thing, usually holding a pot lid.")],
    choices: [
      pick("fine", "\"I'm fine.\"", [junie("Man, you said that about your knee right in front of me in June.")], [near(-1, JUNIE)]),
      pick("scared", "\"Are you scared?\"", [narr("A long pause, and then:"), junie("So what'd you have for dinner?")], [near(3, JUNIE)]),
      pick("sleep", "\"Go to sleep, June.\"", [junie("You first.")], [near(2, JUNIE)]),
    ],
  }),
  scene("advice", "about-you", "talk", "between", part(["turn", "end"]), all(season, here), {
    place: "office", end: "agreed",
    lines: [manager("We value you so much that we'd love to get your advice about you."), manager("So she says there's no problem at all. Would you agree?", mark("not-weird"))],
    choices: [
      pick("agree", "\"Yeah, I agree.\"", [manager("Wonderful."), narr("He writes for a long time.")], [near(1, JUNIE)]),
      pick("face", "\"Why don't you just ask me what you mean, to my face?\"", [manager("Minutes. Hers are going up. So, yours.")], [near(1, JUNIE)]),
      pick("trade", "\"Then trade me.\"", [manager("Oh, nobody's asked for you."), narr("A little cough."), manager("Yet.")], [near(-1, JUNIE)]),
    ],
  }),

  // ---- story night: your number
  scene("tenshort", "number", "faceoff", "before-game", part(["open", "turn", "end"], { day: true }), all(season, here, (n) => !!L(n)?.next?.home, (n) => short(n) <= 25), {
    place: "tunnel", must: true, do: [door("note:You are near a milestone")],
    lines: [junie((n) => `So Sunny says you're ${word(short(n))} short of it.`), me("Just play your own game."), junie("The second half of it could happen to be near you.")],
  }),
  scene("tenshort", "after", "talk", "after-game", THEN, all(just("tenshort.number"), any(reached, (n) => pts(n) > 0)), {
    place: "locker", must: true, end: "number",
    lines: [
      ...first("how",
        narr("They stop the game. You're standing there holding the ball, you look up, and you only look for one person.", (n) => reached(n) && stat(n, "jnTo") > 0), junie("Nice ball. Where are you gonna put it?", reached), junie("Next time, okay?")),
      me("I'd have liked it better if I didn't like you so much.", (n) => reached(n) && stat(n, "jnTo") > 0), junie("No, you wouldn't.", (n) => reached(n) && stat(n, "jnTo") > 0),
      narr("You both know all about next time.", not(reached)),
      narr("That night Dez is by the door with a ball under his arm. He sets it on your stool and doesn't say why.", (n) => reached(n) && seen("night.number-after")(n)),
    ],
    do: [near(1, JUNIE)],
  }),
  quietly("tenshort", "missed", all(since("tenshort.number", 2), not(seen("tenshort.after")))),

  // ================================================================ the end of it
  scene("tradition", "exit", "talk", "between", part("end", { day: true }), all(over, here, (n) => (W(n).season - (chair(n).jn?.s ?? 9999)) >= 1), {
    place: "office", must: true,
    lines: [manager("It's about you. And we'd just love for it to feel like your idea."), manager("We hear she listens to you, so we've asked her to have a little talk with you.")],
    choices: [
      pick("sent", "\"You sent the rookie to do it?\"", [manager("Well, we thought you'd appreciate the tradition.")], [near(1, JUNIE)]),
      pick("find", "Get up and go find her.", [narr("You leave the water sitting in the glass.")], [near(2, JUNIE)]),
    ],
  }),
  scene("tradition", "how", "talk", "between", THEN, seen("tradition.exit"), {
    place: "gym", end: "heard", must: true,
    lines: [
      narr("Practice gym, one light, same folding chair. This time you're the one in it, and she's got a serious face on."), me("Sit down, you're making me tired."),
      ...first("how",
        junie("Okay, they asked me to talk to you. They want you to quit.", chose("chair.how", "retire")), junie("They say they wanna know what you want. They don't. I do.", chose("chair.how", "want")), narr("She talks about anything but that. When you get to the door:")),
      junie(echo("Whenever you do get around to telling me, I already know."), not(chose("chair.how", "retire", "want"))),
    ],
    choices: [
      pick("pretty", "\"Thanks for not dressing it up.\"", [narr("She nods for a long time.")], [near(3, JUNIE), note("last-soon")], chose("chair.how", "retire")),
      pick("year", "\"One more year. I wanna be bad at it.\"", [junie("You're gonna hate that."), narr("She's already lacing her shoes up.")], [near(2, JUNIE), note("last-more")]),
      pick("you", "\"What would you do?\"", [junie("Man, I'm the wrong one to ask. I want your minutes, and I don't want you gone.")], [near(3, JUNIE), note("last-open")]),
    ],
  }),
];

/**
 *   junie-comes   the first-year player at your spot is on your team.   junie-starts  in your place, whenever you don't.   junie-hurt  three weeks.
 *   junie-down    the end of her first try: she is not on your team for the rest of the season; next autumn she is.   junie-stays  nothing more to settle.
 *   bell-coaches  he has stopped playing: whose bench he is on now.
 */
export function againDoors(save: CareerSave, name: string): CareerSave {
  const w = worldOf(save), t = w.tale, c = t?.chair, mine = youIn(w)?.t ?? -1;
  if (!t || !c || !["junie-comes", "junie-starts", "junie-hurt", "junie-down", "junie-stays", "bell-coaches"].includes(name)) return turnDoors(save, name);
  if (mine < 0) return save;
  const put = (x: typeof c): CareerSave => ({ ...save, world: { ...w, tale: { ...t, chair: x } } });
  if (name === "junie-comes") return put({ ...c, jn: { t: mine, s: w.season } });
  if (name === "bell-coaches") return put({ ...c, bt: (mine + 1 + ((w.seed + 29) % (w.lg.teams.length - 1))) % w.lg.teams.length });
  if (!c.jn) return save;
  if (name === "junie-starts") return put({ ...c, jn: { ...c.jn, st: true } });
  if (name === "junie-hurt") return put({ ...c, jn: { ...c.jn, out: w.lg.day + 21, os: w.season } });
  if (name === "junie-down") return put({ ...c, jn: { ...c.jn, out: 9999, os: w.season } });
  return save;
}

export const AGAIN: TalePack = {
  people: () => [],
  moments: AGAIN_MOMENTS,
  quiet: [],
  world: againDoors,
  game,
  later: {
    "said-weird": "chapter 7", "took-chair": "chapter 7", "gave-corner": "chapter 7: the last game", "gave-move": "chapter 7: the last game", "last-soon": "chapter 7: the kitchen", "last-more": "chapter 7: the kitchen", "last-open": "chapter 7: the kitchen",
  },
};
void [dez, HERS, REUBEN];
