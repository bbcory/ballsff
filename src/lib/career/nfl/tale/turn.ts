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
    lines: [see("You're on the cart. Dooley is walking next to it with his helmet still on. He's not supposed to leave the field."), L.dooley("I had my guy, I swear I did. I just never saw the other one. I'm so sorry, man.")],
    choices: [
      a("not", "It wasn't your fault.", [L.dooley("You don't know that. You were under everybody.")]),
      a("call", "Can you call my family?", [see("The phone just about disappears in his hand."), L.dooley("It's ringing. What do I say? Do I say hi first?")]),
      a("back", "Go on, get back in there.", [L.dooley("Yeah, in a minute."), see("He walks you all the way to the doctor.")]),
    ],
  }),
  scene("parking.car", who("parent", "turn"), L.hurtFor(8), {
    kind: "phone", title: "The parking lot", end: "drove",
    lines: [L.parent("Okay, I'm in the parking lot. There's a bunch of parking lots. Which one are you near?"), L.parent("I didn't plan on driving here. I was going to the store, and I just didn't turn.")],
    choices: [
      a("drove", "You drove nine hours?", [L.parent("Ten. I pulled over for a while in the middle.")]),
      a("home", "Go home. I'm fine.", [L.parent("Really? Then stand up and tell me that again.")]),
      a("scared", "I'm scared.", [see("You hear the engine stop."), L.parent("Okay. I turned the radio off. I'm listening, so take as long as you want.")], { do: [mark("turn.scared")] }),
    ],
  }),
  scene("report.leg", who("mari", "turn", { is: ["hurt"] }), L.hurtFor(4), {
    place: "training", title: "The report", end: "written",
    lines: [...firstOf("told",
      L.mari("I went through your whole chart twice. You know that time you told me it was worse than you'd said? That saved you a month.", { if: L.chose("nfl.body.long", "worse") }),
      L.mari("I went through your whole chart twice. I kept hoping I'd read it wrong the first time.")),
      iff(L.chose("nfl.knee.year", "wed"), L.mari("And those Wednesdays off helped. Not a ton, but they did help.")),
      L.mari("So upstairs wants to know if you're coming back. What are we telling them, leg?")],
    choices: [
      a("yes", "Tell them yes.", [L.mari("I'll write that you \"intend to.\" They hate that word, but I can sign it.")]),
      a("truth", "Tell them the truth.", [L.mari("The truth is I don't know yet. I really wish I did."), see("She puts her hand flat on your shin and leaves it there.")]),
      a("paid", "Tell them whatever gets me paid.", [L.mari("Nice try. I'm not that kind of doctor. I'm actually not a doctor at all.")]),
    ],
  }),
  scene("tablet.cut", ch("any", { is: ["traded"], day: true }), L.cut, {
    place: "office", title: "Bring your tablet", end: "out",
    lines: [{ who: "A man you have never met", t: "Hey, sorry, are you busy? Coach is asking for you. He said you should bring your tablet." }, L.hollings("It's six ten. Sit down, please."), see("He doesn't say anything else for a long time."), L.hollings("I like the way you play. This is about your salary, and I don't get a say in that. That's upstairs.")],
    choices: [
      a("less", "I would've taken less money.", [see("He looks up at the clock to check. It's the wrong clock."), L.hollings("I believe you. Somebody should have asked you, and nobody did.")]),
      a("name", "Can you at least say my name?", [L.hollings((n) => `${n.save.player.last}. It's ${n.save.player.last}. I practiced it before you came in.`), see("He gets it right on the first try.")]),
      a("hand", "Hand him the tablet and go.", [L.hollings("The bus leaves at... no. You have a car. Drive carefully.")]),
    ],
  }),
  scene("locker.change", ch("turn", { is: ["benched"] }), all((n) => !L.cut(n), L.ever("benched")), {
    place: "locker", title: "We've made a change", end: "done",
    lines: [L.mulgrew("So we're making a change this week. Did anybody tell us yet? No? Okay. Well, we're telling you now."), iff(L.vickeryHere, see("Two lockers down, Vickery is tying a shoe that's already tied."))],
    choices: [
      a("knee", "Is this because of my knee?", [L.mulgrew("I don't know, is it? Are we hurting? We'd want to hear about that."), see("He's really asking.")]),
      a("better", "He's not better than me.", [L.mulgrew("Not on Wednesdays, no. On Sundays, this month, we think he might be.")]),
      a("fine", "All right, Coach.", [L.mulgrew("That's all? We practiced this for an hour. We thought there'd be yelling.")]),
    ],
  }),
  scene("other.stool", ch("turn"), L.vickeryStarts, {
    when: "before-game", place: "locker", title: "The stool, from the other side", end: "given",
    lines: [L.vickery("I don't want to make this weird. But, like, where do you want to sit now? You can pick.")],
    choices: [
      a("by", "I'll put my stool next to yours.", [L.vickery("Cool. Are you going to talk to me, or...?"), you("Nope."), L.vickery("Okay. Good. I'd probably throw up.")], { do: [mark("turn.stool-by")] }),
      a("there", "Over there's fine.", [L.vickery("Oh. Yeah, sure, that's totally fine."), see("He keeps looking over at you all afternoon.")], { do: [mark("turn.stool-there")] }),
      a("mine", "Right where I always sit.", [see("That's his chair now. He jumps up out of it, and then you both just stand there looking at it.")], { do: [mark("turn.stool-mine")] }),
    ],
  }),
  scene("flight.tryout", who("agent", "turn"), L.cut, {
    kind: "phone", title: "A team calls",
    lines: [L.bad("It's just a tryout. You and four other guys, and one of them's twenty-two."), L.agent("They're not promising anything. They won't even cover the flight, so I'm covering the flight.")],
    choices: [
      a("go", "I'll go.", [L.agent("Great. And please don't wear anything with your old team on it.")]),
      a("better", "I'm better than a tryout.", [L.agent("You were, back in January. Right now they've got the job and we don't.")]),
      a("paying", "You're paying for it yourself?", [L.agent("Don't make it a big deal. If you stay home, I get three percent of nothing.")]),
    ],
  }),
  scene("flight.newteam", then, all(L.seen("nfl.flight.tryout"), (n) => !L.cut(n)), {
    place: "tunnel", title: "Had you before", end: "signed",
    lines: [see("New building, new field. The man on the line has a watch in each hand. It's Rusk."), { who: "Rusk", t: "Toes behind the line. Hold on, I've timed you before, haven't I? You were a kid." }],
    choices: [
      a("run", "What did I run that day?", [{ who: "Rusk", t: "You know exactly what you ran. Everybody does. Let's see what's left of it." }]),
      a("dont", "Please don't say the number.", [{ who: "Rusk", t: "I wasn't going to. I'm not a monster. On the line." }]),
    ],
  }),
  // ---- B. who still calls
  scene("sundays.quiet", ch("turn"), down, {
    kind: "phone", title: "Sundays, quiet", end: "done",
    lines: [see("Sixty people texted you the first week. It's the fourth week now, and there are three."), L.crandall("Neighbor, get out of bed. I don't care what time it is there."), L.tull("I wrote you two messages and this is the shorter one. How are you holding up?"), L.sut("Are you still running every day?")],
    choices: [
      a("crandall", "Answer Crandall.", [L.crandall("There he is. I'm coming over Friday, and don't you dare clean up for me.")], { do: [mark("turn.answered-crandall")] }),
      a("tull", "Answer Tull.", [L.tull("Oh, you wrote back! I honestly didn't think you would. Now I don't know what to say.")], { do: [mark("turn.answered-tull")] }),
      a("sut", "Answer Sut.", [L.sut("Good. When a team calls, that's the first thing they ask you. Every time.")], { do: [mark("turn.answered-sut")] }),
      a("over", "Turn the phone over.", [see("It buzzes twice more on the table, and then it stops.")]),
    ],
  }),
  scene("porch.tie", ch("turn", { day: true }), all(down, L.chose("nfl.sundays.quiet", "over", "crandall", "sut")), {
    place: "home", title: "The longer one", end: "stayed",
    lines: [see("Emory Tull is standing on your porch in a tie."), L.tull("I was in the neighborhood. No, that's a lie, it was a six-hour drive."), L.tull("It isn't any fun without you out there. I've been playing just terribly, and nobody will tell me so.")],
    choices: [
      a("in", "Well, come in.", [L.tull("Only for an hour. I did bring dinner, though. I brought two.")]),
      a("score", "Is this about our score?", [see("He looks at his shoes."), L.tull("A little bit, yes. It hasn't moved in weeks, and I check.")]),
      a("why", "Why do you even care?", [L.tull("I don't know! I've asked a few people about it, and they don't know either.")]),
    ],
  }),
  scene("couch.friday", who("crandall", "turn"), down, {
    place: "home", title: "Crandall's Friday", end: "cooked",
    lines: [see("Crandall is on your couch with his bad leg up on your table."), L.crandall("Here's how it goes, neighbor. The first week you watch every game. The second week you hate every game. By week three you're cooking."), L.crandall("Don't laugh. I made it to the cooking part three different times.")],
    choices: [
      a("cook", "What did you cook?", [L.crandall("Chili. That's it, just chili, and it was awful. My wife still can't look at a bean.")]),
      a("done", "I'm not done playing.", [L.crandall("Did you hear me say done? I said you're gonna cook. Move your foot.")]),
      a("roof", "How's your roof?", [see("He's been waiting for somebody to ask."), L.crandall("It rained all week, and I didn't get one drop in the house. Not one!")]),
    ],
  }),
  scene("saturdays.hurt", who("friend", "turn"), all(down, L.friendTires), {
    kind: "phone", title: "Saturdays", end: "worked",
    lines: [L.friend("get up"), L.friend("it's saturday, you're coming to work with me"), L.friend("i can't pay you. also you're gonna be bad at it")],
    choices: [
      a("go", "Go to the tire place.", [see("You change tires until four. A customer asks if you're that football player, and your friend says no.")]),
      a("bend", "I can't even bend down.", [L.friend("then sit there and do receipts. sitting is most of the job anyway")]),
      a("seen", "I don't want people to see me.", [L.friend("what people. it's tires")]),
    ],
  }),
  scene("radio.stands", ch("end"), all(L.chose("nfl.table.quiet", "spot", "story"), down), {
    place: "locker", title: "The room stands up", end: "done",
    lines: [see("A radio guy asks Vickery if you're finished. Vickery says to ask him something else, so the guy asks it again."), L.dooley("Hey. He's not finished. I stand in front of him for a living, I think I'd notice."), iff(L.chose("nfl.noise.cart", "back"), L.dooley("And I'm the one who walked him to the doctor, so quit asking the kid."))],
    choices: [
      a("didnt", "You guys didn't have to do that.", [L.vickery("He asked twice! Who asks that twice?")]),
      a("quiet", "Say nothing.", [see("You sit in your truck for a long time before you start it.")]),
    ],
  }),
  // ---- C. the Lot, two seasons
  scene("court.sign", town("grounds", "summer"), () => true, {
    place: "home", title: "Apartments",
    lines: [see("There's a second sign on the fence at the Lot, and this one has a date on it."), L.junie("It's the same family in the picture! Why are they so happy? Do they know people play here?"), orr("It's forty-eight apartments, and people need a place to live. I grew up in one room, so please don't look at me like I'm the bad guy.")],
    choices: [
      a("buy", "What if I buy the lot?", [orr("Then you'd better have forty-eight good reasons for me.")]),
      a("play", "We'll play you for it.", [orr("Play who, me? I'm five foot two.")]),
      a("name", "Put my name on it.", [orr("On the Lot, or on my building? Those are two very different meetings.")]),
      a("need", "She's right. People need homes.", [see("Junie looks at you for a second. Then she picks up her ball and goes home.")]),
    ],
  }),
  scene("court.offer", town("grounds", "turn", { then: true }), L.chose("nfl.court.sign", "buy"), {
    place: "home", title: "The offer",
    lines: [L.bad("The only sure money you've got is the guaranteed part, and this would take all of it."), L.agent("You'd own a parking lot's worth of dirt, and you've got that knee. Do you really want to do this?")],
    choices: [
      a("yes", "Yeah. I do.", [L.agent("Okay, then I'll write it up. Just don't make a speech about the kids, or she'll raise the price.")]),
      a("half", "Half. Can we find the other half?", [L.lou("I got a jar. What? It's a big jar, I've been putting money in there for years.")]),
      a("no", "No. I can't.", [L.agent("That's okay. Nobody's going to be mad at you. Well, one kid, maybe.")]),
    ],
  }),
  scene("court.game", town("grounds", "summer", { then: true }), L.chose("nfl.court.sign", "play"), {
    place: "home", title: "The game on the Lot",
    lines: [see("It's a summer night on the Lot, and all the light comes off somebody's truck."), L.dooley("I'm not running tonight. I'll just stand there. That's most of what I do at work anyway."), L.tull("I brought shirts for both teams. I ironed them, so please try not to fall down."), iff(L.hurtFor(1), see("You're sitting on a cooler, calling the plays."))],
    choices: [
      a("last", "Junie gets the last play.", [see("Junie's already in the huddle, telling Dooley where to stand.")]),
      a("home", "We play till the city people go home.", [see("The city people don't go home. One of them asks if he can get in.")]),
    ],
  }),
  scene("court.name", town("grounds", "turn", { then: true }), L.chose("nfl.court.sign", "name"), {
    place: "home", title: "The name",
    lines: [{ who: "Ms. Orr", t: "Here's the drawing. That's your court, with your name on it. The little square by the trash bins." }, L.junie("That's not a court! My rug's bigger than that!")],
    choices: [
      a("full", "Full size, or take my name off.", [orr("Full size makes it forty apartments, not forty-eight. So that's eight families you're telling no.")]),
      a("small", "Small's fine.", [L.junie("Oh. Okay, I guess.")]),
      a("off", "Then take my name off it.", [orr("It's already painted on the fence."), see("She looks at you for a while."), orr("All right. I'll get somebody to paint over it.")]),
    ],
  }),
  scene("court.drainage", town("grounds", "turn", { then: true, years: 1 }), L.seen("nfl.court.sign"), {
    place: "home", title: "Ms. Orr at Lou's",
    lines: [orr("That kid with the football wrote me a letter. Five pages, and the entire last page is about drainage."), orr("Tell me the truth, was that you?")],
    choices: [
      a("junie", "That was all Junie.", [see("She turns back to the last page and reads it again."), orr("Well, she's right about the drainage. I'm a little annoyed about it.")]),
      a("one", "I helped with the first page.", [orr("Then I'd let her write the first page too, next time.")]),
    ],
  }),
  scene("court.meeting", town("grounds", "end", { then: true, years: 1 }), L.seen("nfl.court.sign"), {
    place: "office", title: "Six fifteen",
    lines: [see("The city meeting. There's a flag, and a microphone that keeps squealing."), { who: "The chairman", t: "Next, please. Just say if you're for it or against it, and you get three minutes." }],
    choices: [
      a("speak", "Get up and speak.", [see("Halfway through you lose your place. Somebody in the back says take your time, so you do.")]),
      a("junie", "Let Junie talk.", [L.junie("Hi. I'm against it. We play there. Okay, that's all."), see("She sits back down. She has two and a half minutes left.")]),
      a("stay", "Stay home.", [see("Your friend goes for you and reads your text out loud, even the part that says \"anyway\".")]),
    ],
  }),
  // (Which way it went, kept for the later chapters.)
  scene("court.kept", then, all(L.seen("nfl.court.meeting"), stays), { kind: "moment", when: "event", lines: [], do: [mark("turn.lot-stays")] }),
  scene("court.built", then, all(L.seen("nfl.court.meeting"), not(stays)), { kind: "moment", when: "event", lines: [], do: [mark("turn.lot-gone")] }),
  scene("court.after", town("grounds", "summer", { then: true, years: 1 }), L.seen("nfl.court.meeting"), {
    place: "home", title: "The first summer after", end: "settled",
    lines: [...firstOf("lot",
      see("The Lot's still here, with a new post that's actually straight. Junie says the bent one was better. She has a whistle now, and a list.", { if: stays }),
      see("The apartments are going up on the Lot. Junie is throwing between a parked van and a hatchback, with two painted lines behind them.")),
      ...firstOf("junie", L.junie("You're playing with the little kids today. You're not ready for us.", { if: stays }), L.junie("It's actually kind of good here! You have to throw it super straight, or somebody comes out and yells."))],
    choices: [
      a("where", "Okay, where do you want me?", [see("Junie points. It's far away from where the good players are.")]),
      a("show", "Show me.", [L.junie("Okay, watch the mirror on the van. Watch how close I get."), see("The ball goes by the mirror with about an inch to spare.")]),
    ],
  }),
  // ---- D. coming back, or not all the way
  scene("back.snap", ch("turn"), all(any(L.seen("nfl.noise.cart"), L.seen("nfl.flight.newteam"), L.seen("nfl.other.stool")), (n) => !L.cut(n) && !L.hurtFor(1)(n)), {
    when: "before-game", place: "tunnel", title: "First one back",
    lines: [iff(any(L.chose("nfl.sundays.quiet", "crandall"), L.seen("nfl.couch.friday")), L.crandall("Do me a favor and don't be brave today. I was brave once, and now I've got this knee.")), iff(L.seen("nfl.tablet.cut"), see("Harold mailed you something. It's a strip of white tape with your name on it.")), see("This is your first one back.")],
  }),
  scene("back.after", then, L.just("nfl.back.snap"), {
    must: true, when: "after-game", place: "locker", title: "After the first one", end: "back",
    lines: [...firstOf("how",
      L.tull("Our score moved! I'm behind again, and I've never been so happy about it.", { if: all(L.won, L.didIt) }),
      L.parent("I watched the whole thing. I didn't even get up to check on the rice. It burned.", { if: L.won }),
      L.friend("you were out there. like actually out there. that's it, that's the text"))],
  }),
  scene("third.down", ch("end", { role: ["bench"] }), all((n) => !L.cut(n), any(L.seen("nfl.back.after"), L.seen("nfl.locker.change"))), {
    place: "office", title: "Smaller", end: "taken",
    lines: [L.mulgrew("We'd like you out there on third downs. Just third downs. Is that a demotion? We talked about it, and we decided it isn't.")],
    choices: [
      a("take", "Third downs. I'll take it.", [L.mulgrew("Oh, good! Because we didn't have another idea.")]),
      a("all", "I want every down.", [L.mulgrew("We know. We wanted that for you too.")]),
      a("teach", "Then let me teach Vickery the rest.", [see("That's not what he expected you to say."), L.mulgrew("You'd do that? Would you come sit in on our meetings?")], { if: L.vickeryHere, do: [mark("turn.sit-in")] }),
    ],
  }),
  scene("october.sut", who("sut", "turn", { day: true }), all(down, L.sutCut), {
    kind: "phone", title: "Sut, at a bad time", end: "rang",
    lines: [L.sut("I know you've got your own stuff going on, so I'll keep it short."), L.sut("It's October, and nobody's called me. I checked that the phone works.")],
    choices: [
      a("come", "Come stay here. We'll be miserable together.", [L.sut("Okay. Yeah, I'd like that. How's the parking?")]),
      a("call", "Let me call somebody for you.", [L.sut("That's nice, but you're not playing either. Who's going to pick up?")]),
      a("cant", "I can't do this today, man.", [L.sut("No, that's fair. I shouldn't have called."), see("It takes him a long time to hang up.")]),
    ],
  }),
  scene("shop.nothim", town("barber", "turn"), L.seen("nfl.back.after"), {
    place: "home", title: "That's not him", end: "sat",
    lines: [L.two("Nope, that's not him. I've seen him run, and he doesn't run like that."), L.barber("He does now, genius. Don't you watch the news?")],
    choices: [
      a("now", "Yeah, I run like that now.", [see("He looks at your leg for a while."), L.two("Well, then what are you standing for? Here, take mine."), see("He gets up out of his chair. Nobody in here has ever seen him do that.")]),
      a("month", "Give it a month, man.", [L.two("A month? I'll give you two. I'm a nice guy.")]),
    ],
  }),
  scene("square.last", town("wall", "end", { day: true }), any(L.seen("nfl.noise.cart"), L.seen("nfl.court.sign"), L.seen("nfl.back.after"), L.seen("nfl.porch.tie")), {
    place: "home", title: "The panel", end: "painted",
    lines: [L.painter("I saved you a spot up here. I just wanted to wait and see how the year turned out. So what do you want?")],
    choices: [
      a("porch", "Paint the porch.", [L.painter("Your porch? Okay. Who's on it?"), see("You explain, and two dinners go up in chalk.")], { if: L.seen("nfl.porch.tie") }),
      a("cart", "Paint the cart.", [L.painter("Are you sure? People don't like walking by that kind of thing."), see("The paint's already getting mixed.")], { if: L.seen("nfl.noise.cart") }),
      a("lot", "Paint the Lot.", [L.painter("Oh, nice. I've been wanting to do that post for years.")], { if: L.seen("nfl.court.sign") }),
      a("grey", "Leave it gray this year.", [L.painter("Sure. It'll be here if you change your mind.")]),
    ],
  }),
];
