/**
 * Career · Football, chapter 5, "The Turn": hurt, let go or the job gone, whichever the career brings, and the Lot over two seasons. Written from
 * BB Players/STORY-CHAPTER-5-FOOTBALL.md (numbers below are its scenes). Story only: no coins and no game money move. Pure.
 */
import { all, any, mark, not } from "./read";
import type { Moment } from "../../tale/types";
import * as L from "./later";

const { a, byJob, firstOf, iff, see, you } = L;
const { scene, ch, who, town, then } = L.chapter("turn");
const orr = (t: string): { who: string; t: string } => ({ who: "Ms. Orr", t });
const down = any(L.hurtFor(8), L.cut, L.vickeryStarts);
/** The Lot stays: he bought it, half with Lou's jar, they played for it, or he held the court at full size. */
const stays = any(L.chose("nfl.court.offer", "yes", "half"), L.chose("nfl.court.sign", "play"), L.chose("nfl.court.name", "full"));

export const TURN: Moment[] = [
  // ---- A. the turn
  scene("noise.cart", ch("turn", { is: ["hurt"], day: true }), L.hurtFor(8), {
    place: "tunnel", title: "The noise", end: "walked",
    lines: [see("Dooley, or whoever is biggest, is walking beside the cart in his helmet. He is not allowed to."), L.dooley("I had him. I did have him. Then I didn't have the other one.")],
    choices: [
      a("not", "It wasn't you.", [L.dooley("You didn't see. You were under it.")]),
      a("call", "Call my family.", [see("He has never used a phone that small."), L.dooley("It's ringing.")]),
      a("back", "Go back in.", [L.dooley("In a minute."), see("He walks all the way to the doctor.")]),
    ],
  }),
  scene("parking.car", who("parent", "turn"), L.hurtFor(8), {
    kind: "phone", title: "The parking lot", end: "drove",
    lines: [L.parent("I'm in the parking lot. Which parking lot are you in?"), L.parent("I drove. I didn't decide to. I was at the store and then there was a sign for the state.")],
    choices: [
      a("drove", "You drove nine hours.", [L.parent("Ten. I stopped to be upset.")]),
      a("home", "Go home. I'm fine.", [L.parent("Can you stand up and say it?")]),
      a("scared", "I'm scared.", [see("The engine stops."), L.parent("All right."), see("A long time."), L.parent("I've got the radio off.")], { do: [mark("turn.scared")] }),
    ],
  }),
  scene("report.leg", who("mari", "turn", { is: ["hurt"] }), L.hurtFor(4), {
    place: "training", title: "The report", end: "written",
    lines: [...firstOf("told",
      L.mari("I've read you. Twice. You said it was worse. It saved you a month.", { if: L.chose("nfl.body.long", "worse") }),
      L.mari("I've read you. Twice. Here we are.")),
      iff(L.chose("nfl.knee.year", "wed"), L.mari("Those Wednesdays bought you something. Not much. Something.")),
      L.mari("They'll ask me if you're coming back. What do I say, to the leg?")],
    choices: [
      a("yes", "Yes.", [L.mari("I'll write \"intends\".")]),
      a("truth", "The truth.", [L.mari("The truth is I don't know yet."), see("She puts her hand flat on your shin.")]),
      a("paid", "Say what gets me paid.", [L.mari("I'm not that kind of doctor. I'm not a doctor.")]),
    ],
  }),
  scene("tablet.cut", ch("any", { is: ["traded"], day: true }), L.cut, {
    place: "office", title: "Bring your tablet", end: "out",
    lines: [{ who: "A man you have never met", t: "Coach wants a word. Bring your tablet." }, L.hollings("Six ten."), see("You wait for the rest. There isn't any for a long while."), L.hollings("It isn't the player. It's the number. The number is upstairs.")],
    choices: [
      a("less", "I'd have taken less.", [see("He looks at the wrong clock."), L.hollings("Nobody asked you. That's correct.")]),
      a("name", "Say my name.", [L.hollings((n) => `${n.save.player.last}.`), see("He gets it right the first time.")]),
      a("hand", "Hand him the tablet and go.", [L.hollings("The bus. No. You've got a car.")]),
    ],
  }),
  scene("locker.change", ch("turn", { is: ["benched"] }), all((n) => !L.cut(n), L.ever("benched")), {
    place: "locker", title: "We've made a change", end: "done",
    lines: [L.mulgrew("We've made a change. Have we told you? We're telling you."), iff(L.vickeryHere, see("Vickery is two lockers down, lacing a shoe that's laced."))],
    choices: [
      a("knee", "Is it the knee?", [L.mulgrew("Is it?"), see("He really wants to know.")]),
      a("better", "He's not better than me.", [L.mulgrew("Not all week. On Sundays, we think, this month.")]),
      a("fine", "All right.", [L.mulgrew("Is it? We wish you'd shout.")]),
    ],
  }),
  scene("other.stool", ch("turn"), L.vickeryStarts, {
    when: "before-game", place: "locker", title: "The stool, from the other side", end: "given",
    lines: [L.vickery("I don't want to be weird about it. Where do you want to sit?")],
    choices: [
      a("by", "Put your stool by him.", [L.vickery("Are you going to talk?"), you("No."), L.vickery("Okay."), see("He breathes out.")], { do: [mark("turn.stool-by")] }),
      a("there", "Over there.", [L.vickery("Yeah."), see("He looks over all afternoon.")], { do: [mark("turn.stool-there")] }),
      a("mine", "Where I always sit.", [see("That's his chair now. He gets up. You both look at it.")], { do: [mark("turn.stool-mine")] }),
    ],
  }),
  scene("flight.tryout", who("agent", "turn"), L.cut, {
    kind: "phone", title: "A team calls",
    lines: [L.bad("It's a tryout. You and four others. One of them is twenty-two."), L.agent("Nothing's guaranteed. Not the flight. I'm paying the flight.")],
    choices: [
      a("go", "I'll go.", [L.agent("Good. Wear something with no old team on it.")]),
      a("better", "I'm better than a tryout.", [L.agent("You were. In January.")]),
      a("paying", "You're paying?", [L.agent("Don't make it a thing."), see("A pause."), L.agent("It's three percent of nothing otherwise.")]),
    ],
  }),
  scene("flight.newteam", then, all(L.seen("nfl.flight.tryout"), (n) => !L.cut(n)), {
    place: "tunnel", title: "Had you before", end: "signed",
    lines: [see("A new building. A man with a watch. It is Rusk."), { who: "Rusk", t: "On the line." }, see("He looks at you."), { who: "Rusk", t: "Had you before." }],
    choices: [
      a("run", "What did I run?", [{ who: "Rusk", t: "You know what. Then." }]),
      a("dont", "Don't say it.", [{ who: "Rusk", t: "Wasn't going to." }]),
    ],
  }),
  // ---- B. who still calls
  scene("sundays.quiet", ch("turn"), down, {
    kind: "phone", title: "Sundays, quiet", end: "done",
    lines: [see("Sixty texts the first week. Three the fourth."), L.crandall("Get up, neighbor. Whatever time it is there."), L.tull("I've written two messages. This is the shorter."), L.sut("Are you running?")],
    choices: [
      a("crandall", "Answer Crandall.", [L.crandall("Good. I'm coming Friday. Don't clean.")], { do: [mark("turn.answered-crandall")] }),
      a("tull", "Answer Tull.", [L.tull("I didn't expect you to. I've nothing prepared.")], { do: [mark("turn.answered-tull")] }),
      a("sut", "Answer Sut.", [L.sut("Good. When it's them they ask.")], { do: [mark("turn.answered-sut")] }),
      a("over", "Turn it over.", [see("It buzzes twice more and quits.")]),
    ],
  }),
  scene("porch.tie", ch("turn", { day: true }), all(down, L.chose("nfl.sundays.quiet", "over", "crandall", "sut")), {
    place: "home", title: "The longer one", end: "stayed",
    lines: [see("Tull is on your porch, in a tie."), L.tull("I drove here. I want to be clear it wasn't far. It was six hours."), L.tull("It's no good when you're not in it. I've played very badly.")],
    choices: [
      a("in", "Come in.", [L.tull("I'll only stay an hour. I've brought two dinners.")]),
      a("score", "Is this about the score?", [see("A long time."), L.tull("Partly. It's stuck.")]),
      a("why", "Why do you care?", [L.tull("I don't know. I've had it looked into.")]),
    ],
  }),
  scene("couch.friday", who("crandall", "turn"), down, {
    place: "home", title: "Crandall's Friday", end: "cooked",
    lines: [see("Crandall is on your couch, his own leg up on your table."), L.crandall("First week you watch every game. Second week you hate every game. Third week you learn to cook."), L.crandall("I went to the third week three times.")],
    choices: [
      a("cook", "What did you cook?", [L.crandall("One thing. Badly. A lot of it.")]),
      a("done", "I'm not done.", [L.crandall("Did I say done?"), see("He moves his leg."), L.crandall("I said cook.")]),
      a("roof", "How's the roof?", [see("A long, pleased silence."), L.crandall("Dry.")]),
    ],
  }),
  scene("saturdays.hurt", who("friend", "turn"), all(down, L.friendTires), {
    kind: "phone", title: "Saturdays", end: "worked",
    lines: [L.friend("get up"), L.friend("it's saturday. you're working for me"), L.friend("i can't pay you. you're overqualified and also bad at it")],
    choices: [
      a("go", "Go.", [see("You change tires until four. A man asks if you're you. Your friend says no.")]),
      a("bend", "I can't bend.", [L.friend("then sit and do the receipts. anyway")]),
      a("seen", "I don't want to be seen.", [L.friend("by who. it's tires")]),
    ],
  }),
  scene("radio.stands", ch("end"), all(L.chose("nfl.table.quiet", "spot", "story"), down), {
    place: "locker", title: "The room stands up", end: "done",
    lines: [see("A radio man asks Vickery if you're finished."), L.vickery("Ask me something else."), see("The man asks again."), L.dooley("He's not finished. I'd have noticed. I stand in front of him."), iff(L.chose("nfl.noise.cart", "back"), L.dooley("I walked him to the doctor. I'd know."))],
    choices: [
      a("didnt", "You didn't have to.", [L.vickery("He asked twice.")]),
      a("quiet", "Say nothing.", [see("You sit in your truck a long while before you start it.")]),
    ],
  }),
  // ---- C. the Lot, two seasons
  scene("court.sign", town("grounds", "summer"), () => true, {
    place: "home", title: "Apartments",
    lines: [see("A second sign on the fence, with a date."), L.junie("It's the same family on the sign. They haven't moved. They're still really happy."), orr("Forty-eight apartments. People need somewhere. I'm not the villain; I grew up in one room.")],
    choices: [
      a("buy", "I'll buy the lot.", [orr("Then you'll need forty-eight reasons.")]),
      a("play", "We'll play for it.", [orr("Play who? I'm five foot two.")]),
      a("name", "Put my name on it.", [orr("On the Lot, or on the building?")]),
      a("need", "People need somewhere.", [see("Junie looks at you, then goes home.")]),
    ],
  }),
  scene("court.offer", town("grounds", "turn", { then: true }), L.chose("nfl.court.sign", "buy"), {
    place: "home", title: "The offer",
    lines: [L.bad("Guaranteed money is what you've got. This is all of it you'd have left."), L.agent("Do you want a parking lot's worth of dirt, on your knee?")],
    choices: [
      a("yes", "Yes.", [L.agent("Then I'll write it up. No speeches about the children. Speeches cost extra.")]),
      a("half", "Half. Somebody find the other half.", [L.lou("I've got a jar.")]),
      a("no", "No.", [see("Your agent closes the folder."), L.agent("All right. It was a good no to have been asked for.")]),
    ],
  }),
  scene("court.game", town("grounds", "summer", { then: true }), L.chose("nfl.court.sign", "play"), {
    place: "home", title: "The game on the Lot",
    lines: [see("A summer evening, work lights off somebody's truck."), L.dooley("I'm not running. I'll stand. Stand is a position."), L.tull("I've brought two teams' worth of shirts."), iff(L.hurtFor(1), see("You're on a cooler, calling it."))],
    choices: [
      a("last", "Junie takes the last one.", [see("Junie is already in the huddle.")]),
      a("home", "Play until somebody from the city goes home.", [see("Nobody from the city goes home.")]),
    ],
  }),
  scene("court.name", town("grounds", "turn", { then: true }), L.chose("nfl.court.sign", "name"), {
    place: "home", title: "The name",
    lines: [{ who: "Ms. Orr", t: "The court has your name. It's lovely. The court's on the drawing. Small." }, L.junie("That's not a court. That's a rug.")],
    choices: [
      a("full", "Full size or my name's off.", [orr("Then it's forty apartments, not forty-eight. Eight families.")]),
      a("small", "Small's fine.", [L.junie("Okay.")]),
      a("off", "Take my name off.", [orr("It's on the fence already."), see("A long look."), orr("I'll paint it out.")]),
    ],
  }),
  scene("court.drainage", town("grounds", "turn", { then: true, years: 1 }), L.seen("nfl.court.sign"), {
    place: "home", title: "Ms. Orr at Lou's",
    lines: [orr("Your kid with the ball wrote to me. Five pages. Page five is about drainage."), orr("Was that you?")],
    choices: [
      a("junie", "That was all Junie.", [see("She reads page five again."), orr("He's right about the drainage.")]),
      a("one", "I helped with page one.", [orr("Page one was the weak one.")]),
    ],
  }),
  scene("court.meeting", town("grounds", "end", { then: true, years: 1 }), L.seen("nfl.court.sign"), {
    place: "office", title: "Six fifteen",
    lines: [see("A room with a flag and a bad microphone."), { who: "The chairman", t: "Speak for or against. Three minutes." }],
    choices: [
      a("speak", "Speak.", [see("You get to the middle and lose your place. Somebody at the back says take your time.")]),
      a("junie", "Let Junie.", [L.junie("We play there."), see("Junie sits down.")]),
      a("stay", "Stay home.", [see("Your friend reads your text out loud, including \"anyway\".")]),
    ],
  }),
  // (Which way it went, kept for the later chapters.)
  scene("court.kept", then, all(L.seen("nfl.court.meeting"), stays), { kind: "moment", when: "event", lines: [], do: [mark("turn.lot-stays")] }),
  scene("court.built", then, all(L.seen("nfl.court.meeting"), not(stays)), { kind: "moment", when: "event", lines: [], do: [mark("turn.lot-gone")] }),
  scene("court.after", town("grounds", "summer", { then: true, years: 1 }), L.seen("nfl.court.meeting"), {
    place: "home", title: "The first summer after", end: "settled",
    lines: [...firstOf("lot",
      see("The Lot stays. A new post, straight. Junie says it was better bent. Junie has a whistle and a list.", { if: stays }),
      see("By fall there are windows on the Lot. Junie is throwing between a van and a hatchback, two painted lines behind.")),
      ...firstOf("junie", L.junie("You're with the little ones. You're not ready.", { if: stays }), L.junie("It's good. You have to be accurate."))],
    choices: [
      a("where", "Where do you want me?", [see("Junie points.")]),
      a("show", "Show me.", [L.junie("Watch the mirror."), see("He misses it by nothing.")]),
    ],
  }),
  // ---- D. coming back, or not all the way
  scene("back.snap", ch("turn"), all(any(L.seen("nfl.noise.cart"), L.seen("nfl.flight.newteam"), L.seen("nfl.other.stool")), (n) => !L.cut(n) && !L.hurtFor(1)(n)), {
    when: "before-game", place: "tunnel", title: "First one back",
    lines: [iff(any(L.chose("nfl.sundays.quiet", "crandall"), L.seen("nfl.couch.friday")), L.crandall("Don't be brave. Brave's how I got this one.")), iff(L.seen("nfl.tablet.cut"), see("By mail, from Harold: a strip with your name on it.")), see("First one back.")],
  }),
  scene("back.after", then, L.just("nfl.back.snap"), {
    must: true, when: "after-game", place: "locker", title: "After the first one", end: "back",
    lines: [...firstOf("how",
      L.tull("It moved. I've never been so happy to be behind.", { if: all(L.won, L.didIt) }),
      L.parent("I watched all of it. I didn't go to check the rice once.", { if: L.won }),
      L.friend("you were out there. that's it that's the message"))],
  }),
  scene("third.down", ch("end", { role: ["bench"] }), all((n) => !L.cut(n), any(L.seen("nfl.back.after"), L.seen("nfl.locker.change"))), {
    place: "office", title: "Smaller", end: "taken",
    lines: [L.mulgrew("We'd like you on third down. Is that a demotion? We've decided it isn't.")],
    choices: [
      a("take", "I'll take it.", [L.mulgrew("Good. Good."), see("He didn't have a second plan.")]),
      a("all", "I want all of it.", [L.mulgrew("So did we.")]),
      a("teach", "Teach Vickery the rest, then.", [see("A long time."), L.mulgrew("Would you sit in?")], { if: L.vickeryHere, do: [mark("turn.sit-in")] }),
    ],
  }),
  scene("october.sut", who("sut", "turn", { day: true }), all(down, L.sutCut), {
    kind: "phone", title: "Sut, at a bad time", end: "rang",
    lines: [L.sut("You've got your thing. I'll be quick."), L.sut("Nobody called. It's October.")],
    choices: [
      a("come", "Come and be hurt with me.", [L.sut("Is there parking, though.")]),
      a("call", "I'll call somebody.", [L.sut("You're out yourself. Who picks up?")]),
      a("cant", "I can't today.", [L.sut("That's all right."), see("It's a long time before he hangs up.")]),
    ],
  }),
  scene("shop.nothim", town("barber", "turn"), L.seen("nfl.back.after"), {
    place: "home", title: "That's not him", end: "sat",
    lines: [L.two("Nah, that's not him. He don't run like that."), L.barber("Well, he does now.")],
    choices: [
      a("now", "Yeah, I run like that now.", [see("A long look at your leg."), L.two("Huh. Okay, sit down, then."), see("He gets out of the chair. Nobody in here has ever seen that.")]),
      a("month", "Give it a month, man.", [L.two("I'll give it two, how about that.")]),
    ],
  }),
  scene("square.last", town("wall", "end", { day: true }), any(L.seen("nfl.noise.cart"), L.seen("nfl.court.sign"), L.seen("nfl.back.after"), L.seen("nfl.porch.tie")), {
    place: "home", title: "The panel", end: "painted",
    lines: [L.painter("I saved you one. I don't paint stuff that's still going on.")],
    choices: [
      a("porch", "Paint the porch.", [L.painter("Whose porch are we talking about?"), see("She draws two dinners.")], { if: L.seen("nfl.porch.tie") }),
      a("cart", "Paint the cart.", [L.painter("People aren't gonna like that one."), see("She starts on it anyway.")], { if: L.seen("nfl.noise.cart") }),
      a("lot", "Paint the Lot.", [L.painter("I get to do the post. The post's the fun part.")], { if: L.seen("nfl.court.sign") }),
      a("grey", "Leave it grey.", [L.painter("Grey's honest, I'll give you that.")]),
    ],
  }),
];
