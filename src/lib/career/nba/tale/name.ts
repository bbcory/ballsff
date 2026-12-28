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
      narr("Coral Street. The wall has what it has. A boy is standing in front of it eating cereal out of the box."),
      ...first("q", boy("Why's there a grey one?", chose("wall.panel", "grey")), boy("Why's there all that space?")),
    ],
    choices: [
      pick("bad", "\"I had a bad year.\"", [boy("Like how bad.")], [near(1, LOU)]),
      pick("next", "\"That's for the next one.\"", [boy("What if there isn't one?")], [rate(1, LOU)]),
      pick("ask", "\"Ask the painter.\"", [narr("From behind the ladder:"), painter("Don't you dare.")], [near(1, LOU)]),
    ],
  }),
  scene("seven", "door", "talk", "between", person(BELL, "summer"), all(talks, mark("fed-bell")), {
    place: "home", end: "breakfast",
    lines: [narr("Seven in the morning. Your door. Bell, standing very straight."), bell("you said food"), bell((n) => `it has been ${months(n)} months`)],
    choices: [
      pick("in", "\"Come in.\"", [narr("He takes his shoes off and lines them up."), bell("ok. 7:04")], [near(3, BELL)]),
      pick("how", "\"How did you get this address?\"", [bell("you said it. on the bus. i wrote it down")], [near(1, BELL)]),
      pick("seven", "\"It's seven, Bell.\"", [bell("yes. i waited")], [near(1, BELL)]),
    ],
  }),
  scene("awning", "up", "talk", "between", town("stand", ["summer", "open", "turn"]), atHome, {
    place: "home",
    lines: [narr("Your name is not on a sandwich. It is on the awning."), lou("Sandwich got too small. People were ordering two."), lou("I put the price up. That's you too.")],
    choices: [
      pick("down", "\"Take it down.\"", [lou("It's sewn.")], [near(1, LOU)]),
      pick("free", "\"Do I eat free now?\"", [lou("You eat exact.")], [rate(1, LOU)]),
      pick("good", "\"Looks good, Lou.\"", [narr("Lou looks up at it a while."), lou("It does.")], [near(2, LOU)]),
    ],
  }),
  scene("list", "forty-one", "phone", "between", person(TAY, ["summer", "open", "turn"]), mark("hired"), {
    end: "sorted",
    lines: [tay("ok i have forty one requests"), tay("a school. a car place. your old barber wants a photo"), tay("a man says he's your uncle")],
    choices: [
      pick("you", "\"You pick.\"", [tay("that's a lot of trust for a director", mark("director")), tay("that's a lot of trust", not(mark("director"))), tay("...yes to the school")], [near(2, TAY)]),
      pick("no", "\"No to everything.\"", [tay("copy"), tay("i told the school it was you who said it")], [near(-1, TAY), note("said-no")]),
      pick("uncle", "\"Which uncle?\"", [tay("the one with the boat"), tay("you don't have a boat uncle. i checked")], [near(1, TAY)]),
    ],
  }),
  scene("floor", "corner", "phone", "between", person(TAY, ["summer", "open", "turn"]), mark("tay-key"), {
    lines: [tay("can i ask a thing"), tay("the floor's coming up. in the corner. a kid went through it"), tay("not asking you. telling you about floors")],
    choices: [
      pick("fix", "\"I'll fix the floor.\"", [tay("don't make it a plaque")], [near(2, TAY), note("floor")]),
      pick("ask", "\"Do you want me to ask someone?\"", [tay("...yeah"), tay("you're someone though")], [near(1, TAY), note("floor")]),
    ],
  }),
  scene("trey", "partner", "talk", "between", person(PARENT, ["summer", "open"]), (n) => pay(n) >= 0.1, {
    place: "home", end: "told",
    lines: [
      narr("Your parent's kitchen."), par("Your cousin Trey came by. He used the word partner."), par("He wants to open a car wash and he wants it to have your face."),
      par("I fed him. That's all I did. I fed him and he's still here."),
    ],
    choices: [
      pick("no", "\"Tell him no.\"", [par("You tell him. He's in the bathroom.")], [near(-1, PARENT)]),
      pick("family", "\"Is he still family?\"", [narr("A long pause."), par("He's family until the folder.")], [near(1, PARENT)]),
      pick("want", "\"What do you want?\"", [narr("The pot lid."), par("I want my chair back.")], [near(2, PARENT)]),
    ],
  }),

  // ================================================================ B. the turn
  scene("folder", "both", "talk", "between", part(["turn", "end"], { day: true, role: ["star", "starter"], chapter: ["name", "turn"] }), all(phase("deal", "free"), (n) => (W(n).pro?.offers?.length ?? 0) > 0), {
    place: "home", do: [door("table")],
    lines: [
      narr("A diner, the same one."), vance("Is it time? It's time. Who's calling? Everybody's calling. Is that nice? It's nice for a week."),
      vance("One of them pays you the most there is. One of them has two players and needs a third. And one is home. Which one is stupid? Do I get to say?"),
      vance("Are you going to listen this time? Don't answer. You'll say yes.", any(mark("can"), seen("pages.today"))),
    ],
    choices: [
      pick("most", "\"The most.\"", [vance("The most. Is it a good building? It's a building.")], [note("wants-most")]),
      pick("wins", "\"The one that wins.\"", [vance("Winning? You'll take less? Say it again, I want to hear it twice.")], [near(1, VANCE), note("wants-win")]),
      pick("home", "\"Home.\"", [vance("Home."), narr("She closes the folder."), vance("All right.")], [near(1, VANCE), note("wants-home")]),
      pick("tell", "\"Tell me which not to sign.\"", [narr("A long look."), vance("The first one. Just that. Don't sign the first one.")], [near(2, VANCE), note("not-first")]),
    ],
  }),
  scene("folder", "that-one", "phone", "between", THEN, all(mark("not-first"), season, signed, (n) => { const t = chair(n).table; return !!t && L(n)?.t === t.t && Math.abs(pay(n) * W(n).lg.cap - t.first) < t.first * 0.04; }), { end: "that-one", lines: [vance("That was the one.")], do: [rate(-2, VANCE)] }),
  quietly("folder", "closed", all(seen("folder.both"), season, any(not(mark("not-first")), since("folder.both", 40)))),
  scene("bycar", "asks", "talk", "between", part(["open", "turn"], { role: ["star", "starter"] }), all(season, dellHere), {
    place: "gym",
    lines: [
      narr("After practice. He has waited by your car."), dell("Sorry. I'll be fast. Can you, when you've got, no. It's stupid."), dell("My mom's coming Friday and I haven't played."),
      narr("Sunny, passing:", sunnyHere), sunny("He's been standing there an hour. I brought him a chair.", sunnyHere),
    ],
    choices: [
      pick("early", "\"Come early. Bring shoes.\"", [dell("How early? Like, your early?")], [near(3, DELL), note("dell-yes")]),
      pick("coach", "\"That's coach's business.\"", [dell("Yeah. No, yeah."), narr("He is still by the car when you pull out.")], [near(-2, DELL), note("dell-no")]),
      pick("spot", "\"Who showed you this spot?\"", [dell("Nobody. I just figured you have to go home sometime.")], [near(1, DELL)]),
    ],
  }),
  scene("bycar", "friday", "faceoff", "before-game", THEN, all(season, chose("bycar.asks", "early"), dellHere), {
    place: "tunnel", must: true, do: [door("note:Dell is in the corner")],
    lines: [dell("She's in row twelve. Green coat. Don't look."), dell("If I get in, where do I, you said the corner.")],
  }),
  scene("bycar", "after", "talk", "after-game", THEN, all(just("bycar.friday"), any((n) => stat(n, "dlFed") + stat(n, "dlMissed") > 0, (n) => known(n, "dlMin") && stat(n, "dlPts") === 0)), {
    place: "locker", end: "green-coat", must: true,
    lines: first("how",
      dell("Did she stand up? I couldn't look. Did she?", (n) => stat(n, "dlFed") > 0),
      dell("You threw it anyway.", (n) => stat(n, "dlMissed") > 0),
      dell("It's fine. She saw me warm up. She liked the warming up.")),
    do: [near(1, DELL)],
  }),
  quietly("bycar", "over", all(seen("bycar.asks"), any(not(chose("bycar.asks", "early")), not(dellHere), summer, all(since("bycar.friday", 2), not(seen("bycar.after")))))),
  scene("plane", "quiet-room", "talk", "between", part(["turn", "end"], { role: ["star", "starter"], team: ["winning"] }), all(season, winning, top, any(sunnyHere, dellHere)), {
    place: "locker", end: "again",
    lines: [
      narr("You walk in. A story stops in the middle."),
      ...first("who", sunny("We weren't talking about you. We were talking about a different very good person with your car.", sunnyHere), dell("It wasn't about you.")),
      narr("To the others:", not(sunnyHere)), dell("Tell him it wasn't.", not(sunnyHere)),
    ],
    choices: [
      pick("finish", "\"Finish it.\"", [...first("a", sunny("Okay so. It's about the plane. You get two seats now. Who decided you get two seats.", sunnyHere), dell(echo("Okay so. It's about the plane. You get two seats now. Who decided you get two seats.")))], [near(1, SUNNY), near(1, DELL), note("room")]),
      pick("sorry", "\"Sorry. Carry on.\"", [narr("They don't.")], [near(-1, DELL)]),
      pick("sit", "Sit down with your shoes and take a long time.", [narr("After a while the story starts again from the top, louder.")], [near(1, SUNNY), near(1, DELL), note("room")]),
    ],
  }),
  scene("crossed", "list", "talk", "between", part(["turn", "end"], { role: ["star", "starter"], team: ["even", "losing"] }), all(season, any(sunnyHere, dellHere), (n) => { const f = finishes(n, 2); return f.length === 2 && f.every((x) => /missed the playoffs/i.test(x)); }), {
    place: "office", end: "crossed",
    lines: [
      narr("The film room, lights on for once."),
      ...first("a", renner("They're asking me who. Who goes. To make room.", rennerHere), say(COACH, echo("They're asking me who. Who goes. To make room."))),
      ...first("b", renner("I've got a list. Your, the man next to you is on it. You want him on it?", rennerHere), say(COACH, echo("I've got a list. The man next to you is on it. You want him on it?"))),
    ],
    choices: [
      pick("keep", "\"Keep him.\"", [...first("a", renner("Then it's somebody. It's always.", rennerHere), say(COACH, echo("Then it's somebody. It's always."))), narr("He crosses out, writes."), ...first("b", renner("It's the kid.", rennerHere), say(COACH, echo("It's the kid.")))], [near(1, SUNNY), door("dell-goes")], dellHere),
      pick("help", "\"Get me help.\"", [narr("He turns the list over."), ...first("a", renner("Yeah.", rennerHere), say(COACH, echo("Yeah.")))], [near(-2, SUNNY), note("sent-him"), door("sunny-goes")], sunnyHere),
      pick("not", "\"I'm not choosing.\"", [...first("a", renner("No. Good.", rennerHere), say(COACH, echo("No. Good."))), narr("He looks much more tired.")], [near(1, RENNER)]),
    ],
  }),

  // ================================================================ C. games that count
  scene("notebook", "door", "talk", "before-game", part(["turn", "end"], { day: true }), all(talks, (n) => { const l = L(n); return !!l?.next?.po && l.next.opp === l.bell; }), {
    place: "home", must: true, do: [door("note:Bell is guarding you")],
    lines: [
      narr("No phone this time. Bell is at your door, at night."), bell("i am not here"), bell((n) => `${score(n)}. i wanted you to see the book. one time`),
      narr("A school notebook. Every game since you were seventeen. Some pages have been wet."),
    ],
    choices: [
      pick("read", "Read the first page.", [narr("The first line is a game you don't remember. He drew the court.")], [near(2, BELL)]),
      pick("back", "Hand it back closed.", [bell("ok."), narr("A long moment."), bell("ok")], [rate(1, BELL)]),
      pick("why", "\"Why do you do this?\"", [bell("so i know it happened")], [near(1, BELL)]),
    ],
  }),
  scene("notebook", "after", "talk", "between", THEN, all(talks, (n) => !!L(n)?.series), {
    place: "locker", end: "pen", must: true,
    lines: [
      ...first("who", bell("you write this one.", (n) => (L(n)?.series?.[0] ?? 0) >= 4), bell("i'm not going to say anything.")),
      ...first("does", narr("He holds out the pen.", (n) => (L(n)?.series?.[0] ?? 0) >= 4), narr("He sits next to you on the floor until the building is empty.")),
    ],
    do: [note("notebook"), near(1, BELL)],
  }),
  quietly("notebook", "shut", all(since("notebook.door", 14), not(seen("notebook.after")))),
  scene("done", "number", "faceoff", "before-game", person(BELL, ["turn", "end"], { day: true }), all(talks, (n) => { const l = L(n); return !!l?.next?.po && l.next.opp === l.bell && l.ends; }), {
    place: "tunnel", do: [door("note:Bell's season is on this one")],
    lines: [bell("if we lose this one we're done"), bell("i am telling you so you play")],
  }),
  scene("done", "after", "phone", "after-game", THEN, just("done.number"), {
    end: "tried", must: true,
    lines: [...first("how", bell((n) => `good. ${pts(n)}. you didn't take any off`, won), bell("did you try.")), narr("A minute.", not(won)), bell("say you tried", not(won))],
    choices: [pick("tried", "\"I tried.\"", [bell("i know. i counted")], [near(2, BELL)]), pick("nothing", "Leave it there.", [], [near(-1, BELL)])],
  }),
  quietly("done", "unplayed", all(since("done.number", 2), not(seen("done.after")))),
  scene("four", "minutes", "faceoff", "before-game", part("end", { day: true, chapter: ["name", "turn", "again"] }), all(lateGame, any(sunnyHere, dellHere)), {
    place: "locker", must: true, do: [door("note:They're in the corner")],
    lines: [
      narr("The whole room is quiet except one."), dez("Young man. Everyone in this room will give you the ball. That's the problem with them.", (n) => chair(n).dez === "coach" && dezNear(n)),
      ...first("who", sunny("I'm in the corner. I'm always in the corner. It's on my taxes.", sunnyHere), dell(echo("I'm in the corner."))),
    ],
  }),
  scene("four", "title", "talk", "after-game", THEN, all(since("four.minutes", 0), final("me")), {
    place: "locker", end: "title", must: true, hush: ["all.pro.title", "nba.pro.title"],
    lines: [
      ...first("how",
        sunny("No. No no.", (n) => sunnyHere(n) && close10(n) && stat(n, "nkLast") === 1 && stat(n, "lastIn") === 1),
        narr("Nobody speaks. Somebody is pouring water on your shoes.")),
      ...first("then",
        narr("He sits down where he is and will not be moved.", (n) => sunnyHere(n) && close10(n) && stat(n, "nkLast") === 1 && stat(n, "lastIn") === 1),
        sunny("You did it. You did the whole thing. I watched from the corner.", sunnyHere), dell(echo("You did it. You did the whole thing. I watched from the corner."), dellHere)),
    ],
  }),
  scene("four", "lost", "talk", "after-game", THEN, all(just("four.minutes"), not(won)), {
    place: "locker", end: "lost", must: true,
    lines: [
      ...first("how",
        dez("That was the right pass. It will not feel like it until about August.", (n) => dezNear(n) && close10(n) && stat(n, "nkLast") + stat(n, "dlLast") > 0),
        par("There's food. That's all. There's food when you come.")),
    ],
  }),
  quietly("four", "went-on", all(seen("four.minutes"), any(phase("review", "deal", "free", "summer"), since("four.minutes", 16)))),
  scene("paper", "morning", "talk", "between", part("end", { day: true, chapter: ["name", "turn", "again", "last"] }), all(thisYear("title"), over), {
    place: "home", end: "gold", must: true, hush: ["nba.pro.title-day-after"],
    lines: [narr("Coral Street is under paper. Lou is sweeping around one man asleep on the curb."), lou("That's Mr. Abara from the bank. He's not usually like this."), lou("You want your sandwich?")],
    choices: [
      pick("yes", "\"Yes.\"", [narr("Lou makes it without a word and puts two on the paper.")], [near(2, LOU)]),
      pick("sit", "\"Sit with me.\"", [narr("Lou turns the sign to closed. You have never seen the back of it.")], [near(3, LOU)]),
      pick("watch", "\"Did you watch?\"", [lou("I had fish on."), narr("The radio was in the fryer all night. Everybody knows.")], [near(1, LOU)]),
    ],
  }),
  scene("tie", "all-along", "talk", "between", person(QUADE, "end"), all(any(season, over), thisYear("title", "mvp", "allstar", "allpro")), {
    place: "home", end: "watched",
    lines: [
      narr("The screen at Lou's."),
      quade("There are analysts, and I will not name them, because I was taught not to name them, who said three years. I have reviewed the footage. The man saying it has my tie."),
      quade("A front door! A front door is how you get INTO a house."),
    ],
    choices: [
      pick("clip", "Watch the old clip to the end.", [narr("He says \"three years\" very clearly. Lou rewinds it.")], [rate(1, QUADE)]),
      pick("off", "Turn it off.", [lou("I paid for that.")], [near(-1, LOU)]),
    ],
  }),

  // ================================================================ D. what being on top does
  scene("unpaid", "march", "talk", "between", person(TAY, ["open", "turn", "end"]), all(season, mark("hired"), mark("said-no")), {
    place: "bus", end: "settled",
    lines: [narr("The car."), tay("i want to stop getting paid"), tay("not stop coming. stop the money part"), tay("when you pay me i laugh at different stuff")],
    choices: [
      pick("keep", "\"Keep the money, say what you like.\"", [tay("i can't do both. i tried in march")], [near(-1, TAY)]),
      pick("ok", "\"Okay.\"", [tay("ok"), narr("Nothing until the next exit."), tay("you said that fast")], [near(2, TAY), note("unpaid")]),
      pick("quit", "\"Are you quitting me?\"", [tay("no"), tay("the opposite"), tay("don't make me explain the opposite")], [near(3, TAY), note("unpaid")]),
    ],
  }),
  scene("goose", "april", "talk", "between", person(SUNNY, ["open", "turn", "end"]), all(season, sunnySits, (n) => sunnyTeam(n) !== undefined || sunnyHere(n)), {
    place: "tunnel", end: "goose",
    lines: [
      narr("Very late, the arena lot."), narr("He stays in his car. The window is down.", mark("sent-him")),
      sunny("I'm not saying you changed. I'm saying your phone did."), sunny("I sent you a video of a goose. In April. A very good goose."),
    ],
    choices: [
      pick("show", "\"Show me now.\"", [narr("You watch it twice. It is a very good goose."), sunny("See? April.")], [near(2, SUNNY), note("goose")]),
      pick("lot", "\"I've had a lot on.\"", [sunny("Yeah. Totally. You're a lot-on guy.")], [near(-2, SUNNY), note("lot-on")]),
      pick("sorry", "\"I'm sorry.\"", [narr("He looks away for a bit."), sunny("Okay. Don't do it in the good voice.")], [near(1, SUNNY), note("goose")]),
    ],
  }),
  scene("grape", "kitchen", "talk", "between", person(DEZ, "summer", { role: ["star"] }), (n) => chapterYears(n) >= 2 && !!W(n).tale?.top, {
    place: "home",
    lines: [
      narr("Dez, in your kitchen, in his socks."), dez("I came to tell you you're doing beautifully."), narr("He eats one grape."),
      dez("Your teammates have started waiting for you to shoot. All of them. Standing."),
    ],
    choices: [
      pick("bad", "\"Is that bad?\"", [dez("It's very restful for them.")], [rate(1, DEZ)]),
      pick("move", "\"They should move.\"", [dez("They did. In your second year. Nothing came to them.")], [rate(1, DEZ)]),
      pick("stay", "\"Stay for dinner.\"", [dez("I'd like that.")], [near(2, DEZ)]),
    ],
  }),
  scene("grape", "saw", "phone", "between", THEN, all(season, seen("grape.kitchen"), more), { end: "saw", lines: [dez("I saw."), narr("He hangs up before you can be pleased.")], do: [near(2, DEZ)] }),
  quietly("grape", "same", all(since("grape.kitchen", 25), over)),
  scene("kitchens", "two", "talk", "between", town("place", ["summer", "open"]), most, {
    place: "home", end: "two",
    lines: [narr("A new, very large house."), par("Which room is the kitchen."), par("That's two kitchens."), par("I'm not using the other one. I don't know it.")],
    choices: [
      pick("yours", "\"It's yours too.\"", [par("It's very far from the bus.")], [near(1, PARENT)]),
      pick("room", "\"Pick a room.\"", [narr("The smallest one, by the door.")], [near(2, PARENT)]),
      pick("hate", "\"You hate it.\"", [par("I said nothing. I said it was two kitchens.")], [near(-1, PARENT)]),
    ],
  }),
  scene("lobby", "moved", "talk", "between", person(PIKE, "open", { day: true }), all(less, atHome, (n) => chair(n).pf === undefined), {
    place: "office", end: "thanked",
    lines: [
      pike("First, we are moved. Truly. Several of us are moved."), pike("With the room you've made we've been able to add a wonderful young man and to redo the lobby."),
      pike("And we still have your note about Mr. Hollis. We value your views on staffing. So fewer of them, going forward.", mark("spoke-up")),
    ],
    choices: [
      pick("lobby", "\"The lobby?\"", [pike("It's a beautiful lobby.")], [near(-1, PIKE)]),
      pick("add", "\"Add a player.\"", [pike("Noted, with real appreciation.")], [rate(1, PIKE)]),
      pick("welcome", "\"You're welcome.\"", [narr("He stands to shake your hand and does it twice.")], [near(1, PIKE)]),
    ],
  }),
  scene("onwater", "gym", "talk", "between", town("train", ["open", "turn", "end"]), all(season, mark("can")), {
    place: "gym", end: "asked",
    lines: [narr("A school gym you are opening. A girl in the front row is drinking the can with your face on it, carefully, with both hands."), girl("Is it good for you? It's got your face.")],
    choices: [
      pick("no", "\"No.\"", [narr("She considers this and finishes it."), girl("Then why are you so happy on it?")], [near(1, VANCE)]),
      pick("water", "\"Drink water.\"", [girl("There isn't a you on water.")], [rate(1, VANCE)]),
      pick("ask", "\"Ask your teacher.\"", [narr("The teacher is already shaking her head.")], [near(1, LOU)]),
    ],
  }),
  scene("tapebottle", "gym", "moment", "between", town("train", ["open", "turn", "end"]), all(season, mark("unsigned")), {
    place: "gym", end: "seen", lines: [narr("A school gym you are opening. A girl in the front row has a water bottle with a strip of tape on it, and your number in marker."), narr("She doesn't know you know.")],
  }),
  scene("cominghome", "bowl", "talk", "between", town("stand", ["summer", "open"], { day: true }), home, {
    place: "home", end: "home", lines: [narr("Lou's. You signed for home."), lou("I didn't keep anything warm."), narr("There is a sandwich under a bowl.")], do: [near(2, LOU), note("came-home")],
  }),
  scene("awning", "down", "talk", "between", THEN, all(seen("awning.up"), left), {
    place: "home", end: "folded", must: true,
    lines: [narr("Lou has a ladder out. The awning is half down."), lou("It's sewn. I told you. I have to unsew.")],
    choices: [
      pick("hold", "Hold the ladder.", [narr("Neither of you talks until it's down. Lou folds it like a flag, badly.")], [near(3, LOU), note("awning")]),
      pick("half", "\"Leave half.\"", [lou("Half a name. That's what you want people to eat?")], [near(1, LOU), note("awning")]),
      pick("back", "\"I'll be back.\"", [lou("Exact change when you are.")], [near(1, LOU), note("awning")]),
    ],
  }),
  quietly("awning", "stays", all(since("awning.up", 260), atHome)),
  scene("letter", "camp", "talk", "between", town("junie", "summer"), () => true, {
    place: "gym", end: "asked",
    lines: [
      narr("The Cage."), junie("There's a camp. They want somebody important to say I'm not a waste of a bed."),
      junie("You're the only important one I know. I asked Lou. Lou's exact, not important."),
    ],
    choices: [
      pick("write", "Write it.", [junie("Don't say I'm nice.")], [near(3, JUNIE), note("camp-letter")]),
      pick("earn", "\"Earn it. One game to eleven.\"", [narr("She doesn't smile. She takes the ball out.")], [near(3, JUNIE), note("camp-letter")]),
      pick("someone", "\"I'll get someone to.\"", [junie("Okay."), narr("She folds the form very small.")], [near(-2, JUNIE)]),
    ],
  }),

  // ================================================================ E. the end of a season
  scene("floor", "plaque", "talk", "between", THEN, all(mark("floor"), since("floor.corner", 20), any(over, summer)), {
    place: "gym", end: "plaque",
    lines: [narr("A brass plate by the rec center door."), tay("i didn't put your name"), narr("It says THE CORNER."), tay("you know which one")],
    choices: [
      pick("dont", "\"I don't.\"", [tay("the soft one. where i beat you 11 to 2"), tay("you said the floor did it")], [near(1, TAY)]),
      pick("do", "\"I do.\"", [tay("ok"), tay("don't")], [near(2, TAY)]),
    ],
  }),
  scene("ladder", "happened", "talk", "between", town("wall", "end", { day: true }), over, {
    place: "home",
    lines: [painter("You're running out of low wall. The rest is ladder.")],
    choices: [
      pick("title", "The title.", [narr("One panel, gold paint.")], [note("wall-title")], (n) => n.save.facts.some((f) => f.k === "title" && f.v === "pro")),
      pick("bell", "The series with Bell.", [narr("Two small men and a great deal of floor.")], [note("wall-bell")], seen("notebook.after")),
      pick("coat", "Dell's Friday.", [narr("A green coat, up in row twelve.")], [note("wall-dell")], seen("bycar.after")),
      pick("night", "Your best night.", [narr("The number first, then the man under it.")], [note("wall-night")]),
    ],
  }),
  scene("ladder", "face", "talk", "between", THEN, all(seen("ladder.happened"), since("ladder.happened", 1)), {
    place: "home", end: "beside",
    lines: [painter("A man from the club asked for a big one of just your face. I told him I only paint what happened.")],
    choices: [
      pick("face", "\"Paint the face.\"", [narr("A long look."), painter("When did your face happen?")], [rate(-1, LOU)]),
      pick("sunny", "\"Put Sunny next to me.\"", [painter("The one with the photo. All right.")], [near(2, SUNNY), note("beside-sunny")]),
      pick("bell", "\"Put Bell next to me.\"", [painter("Looking at you, or past you?")], [near(2, BELL), note("beside-bell")]),
      pick("dez", "\"Put Dez next to me.\"", [painter("In the socks?")], [near(2, DEZ), note("beside-dez")]),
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
