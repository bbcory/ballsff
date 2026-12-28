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
    lines: [see("Dooley, or whoever's the biggest guy out there, is walking next to the cart with his helmet still on. He's not supposed to."), L.dooley("I had him. Man, I did have him. I just didn't have the other one.")],
    choices: [
      a("not", "It wasn't you.", [L.dooley("You didn't see it. You were under it.")]),
      a("call", "Call my family.", [see("He's never used a phone that small in his life."), L.dooley("Okay, it's ringing.")]),
      a("back", "Go on back in.", [L.dooley("Yeah, in a minute."), see("And he walks the whole way to the doctor.")]),
    ],
  }),
  scene("parking.car", who("parent", "turn"), L.hurtFor(8), {
    kind: "phone", title: "The parking lot", end: "drove",
    lines: [L.parent("I'm in the parking lot. Which parking lot are you in?"), L.parent("I drove. I didn't decide to. I was at the grocery store, and then there was a sign for your state.")],
    choices: [
      a("drove", "You drove nine hours?", [L.parent("Ten. I had to stop and be upset.")]),
      a("home", "Go home. I'm fine.", [L.parent("Are you? Can you stand up and say that?")]),
      a("scared", "I'm scared.", [see("The car engine shuts off."), L.parent("Okay. All right."), see("It's quiet a long time."), L.parent("I turned the radio off. I'm listening.")], { do: [mark("turn.scared")] }),
    ],
  }),
  scene("report.leg", who("mari", "turn", { is: ["hurt"] }), L.hurtFor(4), {
    place: "training", title: "The report", end: "written",
    lines: [...firstOf("told",
      L.mari("I've read your file twice. You told me it was worse, and that saved you about a month.", { if: L.chose("nfl.body.long", "worse") }),
      L.mari("I've read your file twice. So, here we are.")),
      iff(L.chose("nfl.knee.year", "wed"), L.mari("Those Wednesdays bought you something. Not a whole lot, but something.")),
      L.mari("So they're gonna ask me if you're coming back. What do I tell 'em about that leg?")],
    choices: [
      a("yes", "Tell 'em yes.", [L.mari("All right, I'll write \"intends to.\"")]),
      a("truth", "Just tell 'em the truth.", [L.mari("Well, the truth is I don't know yet."), see("She lays her hand flat on your shin.")]),
      a("paid", "Say whatever gets me paid.", [L.mari("I'm not that kind of doctor. I'm not a doctor at all.")]),
    ],
  }),
  scene("tablet.cut", ch("any", { is: ["traded"], day: true }), L.cut, {
    place: "office", title: "Bring your tablet", end: "out",
    lines: [{ who: "A man you have never met", t: "Hey. Coach wants a word with you. Bring your tablet." }, L.hollings("Six ten."), see("You wait for the rest of it, and nothing comes for a long while."), L.hollings("Look, it's not the player, it's the number. And the number comes from upstairs.")],
    choices: [
      a("less", "I'd have taken less, coach.", [see("He looks at the wrong clock."), L.hollings("Yeah. Nobody asked you, did they. That's right.")]),
      a("name", "Coach, say my name.", [L.hollings((n) => `${n.save.player.last}.`), see("He gets it right on the first try.")]),
      a("hand", "Hand him the tablet and walk out.", [L.hollings("I'll get you on the bus. No, wait. You've got a car.")]),
    ],
  }),
  scene("locker.change", ch("turn", { is: ["benched"] }), all((n) => !L.cut(n), L.ever("benched")), {
    place: "locker", title: "We've made a change", end: "done",
    lines: [L.mulgrew("So we've made a change. Has anybody told you? Well, we're telling you."), iff(L.vickeryHere, see("Vickery's two lockers down, lacing up a shoe that's already laced."))],
    choices: [
      a("knee", "Is this about the knee?", [L.mulgrew("Is it?"), see("He really does wanna know.")]),
      a("better", "He's not better than me.", [L.mulgrew("Not all week, no. But on Sundays, this month, we think he is.")]),
      a("fine", "All right.", [L.mulgrew("Is it, though? We kind of wish you'd yell.")]),
    ],
  }),
  scene("other.stool", ch("turn"), L.vickeryStarts, {
    when: "before-game", place: "locker", title: "The stool, from the other side", end: "given",
    lines: [L.vickery("Hey, I don't wanna make it weird. Where do you want to sit?")],
    choices: [
      a("by", "He sets your stool down next to him.", [L.vickery("So are you gonna talk to me?"), you("No."), L.vickery("Okay. That's fair."), see("He lets out a breath.")], { do: [mark("turn.stool-by")] }),
      a("there", "Over there.", [L.vickery("Yeah, okay."), see("He keeps looking over all afternoon.")], { do: [mark("turn.stool-there")] }),
      a("mine", "Where I always sit.", [see("That's his chair now. He gets up anyway, and you both stand there looking at it.")], { do: [mark("turn.stool-mine")] }),
    ],
  }),
  scene("flight.tryout", who("agent", "turn"), L.cut, {
    kind: "phone", title: "A team calls",
    lines: [L.bad("So it's a tryout, you and four other guys. One of 'em is twenty-two."), L.agent("Nothing's guaranteed, not even the flight. Actually, I'm paying for the flight.")],
    choices: [
      a("go", "I'll be there.", [L.agent("Good. Wear something without your old team on it.")]),
      a("better", "I'm better than a tryout.", [L.agent("You were. Back in January.")]),
      a("paying", "Wait, you're paying?", [L.agent("Don't make a whole thing about it."), see("A pause."), L.agent("Otherwise it's three percent of nothing.")]),
    ],
  }),
  scene("flight.newteam", then, all(L.seen("nfl.flight.tryout"), (n) => !L.cut(n)), {
    place: "tunnel", title: "Had you before", end: "signed",
    lines: [see("It's a new building, and there's a guy with a stopwatch. It's Rusk."), { who: "Rusk", t: "Get on the line." }, see("He takes a second look at you."), { who: "Rusk", t: "I've had you before." }],
    choices: [
      a("run", "What'd I run, coach?", [{ who: "Rusk", t: "You know what you ran. Back then." }]),
      a("dont", "Don't say it out loud.", [{ who: "Rusk", t: "Wasn't gonna." }]),
    ],
  }),
  // ---- B. who still calls
  scene("sundays.quiet", ch("turn"), down, {
    kind: "phone", title: "Sundays, quiet", end: "done",
    lines: [see("Sixty texts the first week. Three by the fourth one."), L.crandall("Get up, neighbor! Whatever time it is where you are."), L.tull("I wrote you two messages. This is the short one."), L.sut("So are you running yet?")],
    choices: [
      a("crandall", "Text Crandall back.", [L.crandall("Good. I'm coming over Friday. Don't you clean.")], { do: [mark("turn.answered-crandall")] }),
      a("tull", "Text Tull back.", [L.tull("Oh! I didn't think you would. I don't have anything ready.")], { do: [mark("turn.answered-tull")] }),
      a("sut", "Text Sut back.", [L.sut("Good. See, when it's them, they ask.")], { do: [mark("turn.answered-sut")] }),
      a("over", "Flip the phone over.", [see("It buzzes two more times and quits.")]),
    ],
  }),
  scene("porch.tie", ch("turn", { day: true }), all(down, L.chose("nfl.sundays.quiet", "over", "crandall", "sut")), {
    place: "home", title: "The long drive", end: "stayed",
    lines: [see("There's Tull on your porch, wearing a tie."), L.tull("So I drove over. I want to be clear it wasn't far. It was six hours."), L.tull("It's no fun out there without you in it. I've been playing very badly.")],
    choices: [
      a("in", "Come on in.", [L.tull("I'll only stay an hour. I brought two dinners.")]),
      a("score", "Is this about the score?", [see("He's quiet a long time."), L.tull("Partly. It's stuck.")]),
      a("why", "Why do you even care?", [L.tull("I don't know. I've had people look into it.")]),
    ],
  }),
  scene("couch.friday", who("crandall", "turn"), down, {
    place: "home", title: "Crandall's Friday", end: "cooked",
    lines: [see("Crandall's on your couch with his own bad leg up on your table."), L.crandall("Okay, first week you watch every game. Second week you hate every game. Third week you learn to cook."), L.crandall("I've done that third week three times, man.")],
    choices: [
      a("cook", "So what'd you cook?", [L.crandall("One thing. Real bad. A whole lot of it.")]),
      a("done", "Man, I'm not done playing.", [L.crandall("Did I say you were done?"), see("He shifts his bad leg."), L.crandall("I said go cook something.")]),
      a("roof", "How's your roof doing?", [see("He's quiet, and very pleased with himself."), L.crandall("Dry.")]),
    ],
  }),
  scene("saturdays.hurt", who("friend", "turn"), all(down, L.friendTires), {
    kind: "phone", title: "Saturdays", end: "worked",
    lines: [L.friend("get up"), L.friend("its saturday. youre working for me today"), L.friend("i cant pay you. youre overqualified and also bad at it")],
    choices: [
      a("go", "Go on over.", [see("You change tires till four. Some guy asks if you're you, and your friend tells him no.")]),
      a("bend", "Man, I can't even bend.", [L.friend("then sit and do the receipts. anyway")]),
      a("seen", "I don't want anybody seeing me.", [L.friend("who is gonna see you. its tires")]),
    ],
  }),
  scene("radio.stands", ch("end"), all(L.chose("nfl.table.quiet", "spot", "story"), down), {
    place: "locker", title: "The room stands up", end: "done",
    lines: [see("A radio guy asks Vickery if you're finished."), L.vickery("Ask me something else."), see("So the radio guy asks him again."), L.dooley("He's not finished, okay? I'd have noticed. I'm the one standing in front of him."), iff(L.chose("nfl.noise.cart", "back"), L.dooley("I walked him over to the doctor. I'd know."))],
    choices: [
      a("didnt", "You didn't have to do that.", [L.vickery("Man, he asked twice.")]),
      a("quiet", "Don't say anything.", [see("You sit in your truck a long time before you turn the key.")]),
    ],
  }),
  // ---- C. the Lot, two seasons
  scene("court.sign", town("grounds", "summer"), () => true, {
    place: "home", title: "Apartments",
    lines: [see("There's a second sign on the fence now, and it's got a date."), L.junie("Same family on the sign. They haven't moved an inch, and they're still real happy."), orr("It's forty-eight apartments, and people need someplace to live. I'm not the bad guy here. I grew up in one room.")],
    choices: [
      a("buy", "Then I'll buy the Lot.", [orr("Then you're gonna need forty-eight reasons.")]),
      a("play", "Let's play for it.", [orr("Play who? I'm five foot two.")]),
      a("name", "Put my name on it.", [orr("On the Lot, or on the building?")]),
      a("need", "Yeah. People do need someplace.", [see("Junie looks at you for a second, and then she goes home.")]),
    ],
  }),
  scene("court.offer", town("grounds", "turn", { then: true }), L.chose("nfl.court.sign", "buy"), {
    place: "home", title: "The offer",
    lines: [L.bad("The guaranteed money is what you've got. This would take all you'd have left."), L.agent("Do you really want a parking lot's worth of dirt, on that knee?")],
    choices: [
      a("yes", "Yeah, I do.", [L.agent("Okay, I'll write it up. No speeches about the children, though. Speeches cost extra.")]),
      a("half", "I'll do half. Somebody else finds the rest.", [L.lou("I've got a jar going!")]),
      a("no", "No. I can't.", [see("Your agent closes the folder."), L.agent("All right. It was a good one to say no to, at least somebody asked you.")]),
    ],
  }),
  scene("court.game", town("grounds", "summer", { then: true }), L.chose("nfl.court.sign", "play"), {
    place: "home", title: "The game on the Lot",
    lines: [see("It's a summer evening, with work lights running off some guy's truck."), L.dooley("I'm not gonna run. I'll just stand. Standing's a position."), L.tull("I brought shirts, enough for both teams."), iff(L.hurtFor(1), see("You're sitting on a cooler, calling the game."))],
    choices: [
      a("last", "Junie gets the last spot.", [see("Junie's already in the huddle.")]),
      a("home", "Play till somebody from the city goes home.", [see("Not one person from the city goes home.")]),
    ],
  }),
  scene("court.name", town("grounds", "turn", { then: true }), L.chose("nfl.court.sign", "name"), {
    place: "home", title: "The name",
    lines: [{ who: "Ms. Orr", t: "So the court gets your name on it, which is lovely. It's there on the drawing. It's small." }, L.junie("That's not a court, that's a rug.")],
    choices: [
      a("full", "Full size, or take my name off.", [orr("Then it's forty apartments instead of forty-eight. That's eight families.")]),
      a("small", "Small's fine.", [L.junie("Okay, then.")]),
      a("off", "Take my name off it.", [orr("Well, it's already painted on the fence."), see("She looks at you a long time."), orr("All right, I'll paint over it.")]),
    ],
  }),
  scene("court.drainage", town("grounds", "turn", { then: true, years: 1 }), L.seen("nfl.court.sign"), {
    place: "home", title: "Ms. Orr at Lou's",
    lines: [orr("So your kid with the ball wrote me a letter. Five pages. Page five is all about drainage."), orr("Was that you?")],
    choices: [
      a("junie", "Nope, that was all Junie.", [see("She reads page five over again."), orr("You know, she's right about the drainage.")]),
      a("one", "I helped with page one.", [orr("Page one was the weak one.")]),
    ],
  }),
  scene("court.meeting", town("grounds", "end", { then: true, years: 1 }), L.seen("nfl.court.sign"), {
    place: "office", title: "Six fifteen",
    lines: [see("It's a room with a flag in it and a really bad microphone."), { who: "The chairman", t: "Are you speaking for or against? You get three minutes." }],
    choices: [
      a("speak", "Get up and speak.", [see("You get about halfway and lose your place. Somebody in the back says take your time.")]),
      a("junie", "Let Junie do it.", [L.junie("Um, that's where we play."), see("And Junie sits back down.")]),
      a("stay", "Don't even go.", [see("Your friend reads your text out loud to the room, even the \"anyway.\"")]),
    ],
  }),
  // (Which way it went, kept for the later chapters.)
  scene("court.kept", then, all(L.seen("nfl.court.meeting"), stays), { kind: "moment", when: "event", lines: [], do: [mark("turn.lot-stays")] }),
  scene("court.built", then, all(L.seen("nfl.court.meeting"), not(stays)), { kind: "moment", when: "event", lines: [], do: [mark("turn.lot-gone")] }),
  scene("court.after", town("grounds", "summer", { then: true, years: 1 }), L.seen("nfl.court.meeting"), {
    place: "home", title: "The first summer after", end: "settled",
    lines: [...firstOf("lot",
      see("The Lot stays, with a brand new post that's straight. Junie says it was better bent. She's got a whistle and a list now.", { if: stays }),
      see("By fall there's windows going up where the Lot was. Junie's throwing between a van and a hatchback, two painted lines back there.")),
      ...firstOf("junie", L.junie("You get the little ones. No offense, you're not ready.", { if: stays }), L.junie("No, it's good. You gotta be really accurate back here."))],
    choices: [
      a("where", "So where do you want me?", [see("Junie points at a spot.")]),
      a("show", "All right, show me.", [L.junie("Okay, watch the car mirror."), see("He misses it by about nothing.")]),
    ],
  }),
  // ---- D. coming back, or not all the way
  scene("back.snap", ch("turn"), all(any(L.seen("nfl.noise.cart"), L.seen("nfl.flight.newteam"), L.seen("nfl.other.stool")), (n) => !L.cut(n) && !L.hurtFor(1)(n)), {
    when: "before-game", place: "tunnel", title: "First one back",
    lines: [iff(any(L.chose("nfl.sundays.quiet", "crandall"), L.seen("nfl.couch.friday")), L.crandall("Now don't go being brave. Being brave is how I got this one.")), iff(L.seen("nfl.tablet.cut"), see("Harold mailed you something, a strip of tape with your name on it.")), see("First one back.")],
  }),
  scene("back.after", then, L.just("nfl.back.snap"), {
    must: true, when: "after-game", place: "locker", title: "After the first one", end: "back",
    lines: [...firstOf("how",
      L.tull("It moved! I've never been so happy to be behind on the score.", { if: all(L.won, L.didIt) }),
      L.parent("I watched the whole thing. I didn't go check on the rice one time.", { if: L.won }),
      L.friend("you were out there. thats it thats the whole message"))],
  }),
  scene("third.down", ch("end", { role: ["bench"] }), all((n) => !L.cut(n), any(L.seen("nfl.back.after"), L.seen("nfl.locker.change"))), {
    place: "office", title: "Smaller", end: "taken",
    lines: [L.mulgrew("We'd like to use you on third down. Is that a demotion? We've decided it's not.")],
    choices: [
      a("take", "I'll take it.", [L.mulgrew("Good. Good, good."), see("He didn't have anything else planned.")]),
      a("all", "I want all of the downs.", [L.mulgrew("Yeah, so did we.")]),
      a("teach", "Well, then go teach Vickery the rest of it.", [see("It's quiet a long time."), L.mulgrew("Would you come sit in while I do?")], { if: L.vickeryHere, do: [mark("turn.sit-in")] }),
    ],
  }),
  scene("october.sut", who("sut", "turn", { day: true }), all(down, L.sutCut), {
    kind: "phone", title: "Sut, at a bad time", end: "rang",
    lines: [L.sut("I know you've got your own thing going on. I'll be quick."), L.sut("Nobody called me. It's October.")],
    choices: [
      a("come", "Come over and be hurt with me.", [L.sut("Is there parking, though?")]),
      a("call", "I'll call somebody for you.", [L.sut("You're out yourself, man. Who's gonna pick up for you?")]),
      a("cant", "I can't today.", [L.sut("Nah, that's all right."), see("It takes him a long time to hang up.")]),
    ],
  }),
  scene("shop.nothim", town("barber", "turn"), L.seen("nfl.back.after"), {
    place: "home", title: "That's not him", end: "sat",
    lines: [L.two("Nah, that's not him. He don't run like that."), L.barber("Well, he does now.")],
    choices: [
      a("now", "Yeah. That's how I run now.", [see("He looks a long time at your leg."), L.two("Huh. Okay, you sit down, then."), see("He gets up out of the chair. Nobody in this shop has ever seen him do that.")]),
      a("month", "Give it a month, man.", [L.two("I'll give it two, how about that.")]),
    ],
  }),
  scene("square.last", town("wall", "end", { day: true }), any(L.seen("nfl.noise.cart"), L.seen("nfl.court.sign"), L.seen("nfl.back.after"), L.seen("nfl.porch.tie")), {
    place: "home", title: "The panel", end: "painted",
    lines: [L.painter("I saved you a spot. I don't paint stuff that's still going on.")],
    choices: [
      a("porch", "Paint the porch.", [L.painter("Whose porch are we talking about?"), see("She sketches out two dinners.")], { if: L.seen("nfl.porch.tie") }),
      a("cart", "Paint the cart.", [L.painter("People aren't gonna like looking at that one."), see("She gets started on it anyway.")], { if: L.seen("nfl.noise.cart") }),
      a("lot", "Paint the Lot.", [L.painter("Oh, I get to do the post. The post's the fun part.")], { if: L.seen("nfl.court.sign") }),
      a("grey", "Just leave it gray.", [L.painter("Gray's honest, I'll give you that.")]),
    ],
  }),
];
