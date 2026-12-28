/**
 * Career · Football, chapter 4, "Your Name Up": the best years. Written from BB Players/STORY-CHAPTER-4-FOOTBALL.md (numbers below are its scenes).
 * Waiting for the game: 4 (a club asking for a smaller number), 5 (captains) and 15 (which offer he took). Pure.
 */
import { all, mark, not } from "./read";
import type { Moment } from "../../tale/types";
import * as L from "./later";

const { a, byJob, firstOf, iff, see, you } = L;
const { scene, ch, who, town, then } = L.chapter("name");

export const NAME: Moment[] = [
  scene("sidewalk.wall", town("wall", "summer"), () => true, {
    place: "home", title: "From the sidewalk", end: "done",
    lines: [{ who: "Junie", t: "How come you're way bigger up there? Is that on purpose?" }, L.painter("That's just how paint works, kid."), L.junie("He's not that big, though. I've stood next to him, like, a whole bunch.")],
    choices: [
      a("right", "Yeah, Junie's right.", [L.painter("Then go stand on a box or something.")]),
      a("big", "Nah, leave me big.", [L.junie("Okay, but I'm still gonna know.")]),
      a("her", "Put Junie up there too.", [L.painter("Has Junie done anything yet?"), see("Junie thinks about that one for a long time.")], { do: [mark("name.girl")] }),
    ],
  }),
  scene("jersey.window", ch("open"), () => true, {
    place: "tunnel", title: "The jersey", end: "done",
    lines: [see("Your number's in the team store window in four sizes. Some guy buys the littlest one and holds it up to his dog."), L.dooley("Three hundred and eighteen pounds. Nine years. And they don't make mine."), L.dooley("I asked. The lady at the store says nobody calls for it.")],
    choices: [
      a("buy", "Then I'll buy one.", [L.dooley("Man, you can't buy what they don't make.")]),
      a("take", "Here, take mine.", [see("He holds it up against one arm."), L.dooley("Thank you. I'm gonna keep it nice and flat.")], { do: [mark("name.jersey")] }),
      a("shout", "You really want people yelling at you?", [see("He actually thinks about it and tells you the truth."), L.dooley("Just one time.")]),
    ],
  }),
  scene("number.big", ch("summer", { role: ["star"] }), (n) => !L.cut(n), {
    place: "home", title: "The big one", end: "chosen",
    lines: [L.bad("It's a big number. About a third of it is really yours, and the rest is weather."), L.agent("So there's three of them. One pays, one wins, and one is home. And don't answer while you're chewing.")],
    choices: [
      a("most", "The most money.", [L.agent("Then I'm gonna fight 'em for the guaranteed part, not the pretty part.")], { do: [mark("name.money")] }),
      a("win", "The team that wins.", [L.agent("For less money?"), see("She hands you a napkin."), L.agent("Here, you write it down yourself. I can't do it.")], { do: [mark("name.title")] }),
      a("home", "I wanna go home.", [L.agent("Banner Bay, huh."), see("Your agent flips to page nine and leaves it open.")], { do: [mark("name.home")] }),
      a("take", "What can they take back?", [see("A long pause."), L.agent("Just about all of it. You're the first one that ever asked before signing.")], { do: [mark("name.asked-back")] }),
    ],
  }),
  scene("mercer.asks", ch("turn"), L.vickeryHere, {
    place: "tunnel", title: "Can I ask one thing",
    lines: [see("It's after practice, getting dark, and he's waiting by your truck."), L.vickery("Hey, can I ask you one thing? And then, like, a second thing."), L.vickery("I told my dad I'd be starting by October."), see("He takes a breath."), L.vickery("Like, this October."),
      byJob(L.vickery, { qb: "So how do you read 'em before the snap?", rb: "So how do you see the hole?", wr: "So how do you get open that late?", db: "So how do you stay with your guy?", front: "So what's your second move?" })],
    choices: [
      a("yes", "Be here at five thirty tomorrow.", [L.vickery("Is that a time people actually do stuff?")], { do: [mark("name.drafted-yes")] }),
      a("job", "Man, that's Mulgrew's job.", [L.vickery("I asked him. He answered with a question, for like an hour.")], { do: [mark("name.drafted-coach")] }),
      a("after", "Ask me when you're not after my job.", [see("He thinks about that a long time."), L.vickery("So, like, when would that be?")], { do: [mark("name.drafted-not")] }),
    ],
  }),
  // (He was told no: nothing more comes of it.)
  scene("mercer.over", then, (n) => ["job", "after"].includes(n.tale.seen["nfl.mercer.asks"]?.pick ?? ""), { kind: "moment", when: "event", end: "no", lines: [] }),
  scene("mercer.early", then, all(L.chose("nfl.mercer.asks", "yes"), L.vickeryHere, L.fit), {
    when: "before-game", place: "locker", title: "Five thirty",
    lines: [L.vickery("My dad drove fourteen hours. He's up in the top row with a sign, and the sign's spelled wrong.")],
  }),
  scene("mercer.after", then, L.just("nfl.mercer.early"), {
    must: true, when: "after-game", place: "locker", title: "The top row", end: "seen",
    lines: [...firstOf("how",
      L.vickery("He saw it! He held the sign up. It's still wrong.", { if: L.won }),
      L.vickery("He says my warm-ups were real good. Did you see the sign? Don't answer that."))],
  }),
  scene("table.quiet", ch("turn", { role: ["star"], team: ["winning"] }), () => true, {
    place: "locker", title: "Quiet at your table", end: "done",
    lines: [see("You sit down and somebody's story just stops. One guy moves his tray over."), L.dooley("We weren't saying anything. We were just saying you got a parking spot with a roof on it."), L.dooley("I park out in the gravel. I'm three hundred and eighteen pounds, and I walk through gravel.")],
    choices: [
      a("spot", "Take my spot, then.", [L.dooley("Thank you."), L.dooley("I will.")]),
      a("story", "Go ahead, finish your story.", [see("He starts it over from the top, louder, and this time you're in it.")]),
      a("away", "Go eat someplace else.", [see("Nobody tries to stop you.")]),
    ],
  }),
  scene("upstairs.asks", ch("end", { role: ["star"], team: ["even", "losing"] }), () => true, {
    place: "office", title: "The man upstairs asks", end: "done",
    lines: [L.gm("We can keep your linemen, or add a guy for you to split it with. Not both. Which one? Make it quick.")],
    choices: [
      a("line", "Keep my linemen.", [see("He writes it down."), L.gm("The line, huh. People never say the line.")]),
      a("help", "Get me some help.", [L.gm("Then somebody's lunch just got free. Guess whose.")]),
      a("job", "Well, that's your job.", [L.gm("It is. I was hoping to have somebody else to blame too.")]),
    ],
  }),
  scene("knee.year", who("mari", "turn"), (n) => !L.cut(n), {
    place: "training", title: "The body, this year", end: "booked",
    lines: [...firstOf("part",
      byJob(L.mari, { qb: "Good morning, shoulder. You're older than the rest of him, aren't you?", rb: "Good morning, knees. You're older than the rest of him, aren't you?", wr: "Good morning, hamstring. You're older than the rest of him, aren't you?", db: "Good morning, groin. You're older than the rest of him, aren't you?", front: "Good morning, neck. You're older than the rest of him, aren't you?" })),
      L.mari("So you can have Wednesdays off, or in three years you can have this talk with somebody else.")],
    choices: [
      a("wed", "Okay, give me Wednesdays.", [see("She writes that down."), L.mari("Excuse me, who are you, and what did you do with him?")]),
      a("practice", "No, I wanna practice.", [L.mari("Then I'll tape up whatever's left of you.")]),
      a("ask", "Go ask my body about it.", [L.mari("I did. It's on my side.")]),
    ],
  }),
  scene("front.before", ch("turn"), all(L.fit, (n) => L.week(n) >= 10), {
    when: "before-game", place: "locker", title: "In front of you",
    lines: [see("Dooley's eating a sandwich in full pads."), L.dooley("So the guy across from me says he's gonna go right through me. He said it on the radio."), L.dooley("If I hold him, I want somebody to mention it.")],
  }),
  scene("front.after", then, L.just("nfl.front.before"), {
    must: true, when: "after-game", place: "locker", title: "I had him", end: "done",
    lines: [...firstOf("how",
      see("A writer comes over and asks you about the game.", { if: all(L.won, L.didIt) }),
      L.dooley("I had him the whole game."))],
    choices: [
      a("him", "Go ask Dooley about it.", [L.dooley("I had him. I had him! I had him."), see("He says it to every single writer.")]),
      a("saw", "I saw that thing open up.", [L.dooley("Oh, it opened. I was the part that opened.")]),
    ],
  }),
  scene("milk.call", who("tull", "end"), all(L.playsTull, L.playoffs, L.fit), {
    kind: "phone", when: "before-game", title: "Midnight",
    lines: [L.tull("I can't sleep, so I've had two warm milks."), L.tull("If you win this one, I don't think it'll even matter what the other ones were. Is that right?")],
    choices: [
      a("right", "Yeah, that's right.", [L.tull("Then I wish you hadn't told me.")]),
      a("all", "Nah, they all count.", [see("He lets out a long breath."), L.tull("Thank you. I really needed the little ones to count.")]),
      a("emory", "Go to bed, Emory.", [L.tull("You never call me that. Emory.")], { do: [mark("name.emory")] }),
    ],
  }),
  scene("milk.after", then, L.just("nfl.milk.call"), {
    must: true, when: "after-game", place: "tunnel", title: "Both gloves off", end: "over",
    lines: [...firstOf("how",
      L.tull("Well, I hope you go all the way. I tried not to mean it.", { if: L.won }),
      L.tull("I'm sorry about your season. I mean that the regular way."))],
  }),
  scene("final.before", ch("end", { day: true }), all((n) => L.week(n) === 22, L.fit), {
    when: "before-game", place: "locker", title: "The last drive", must: true,
    lines: [see("The whole room's quiet, except for Dooley's stomach."), iff(L.crandallGone, L.crandall("Hey, don't go looking for your people up there. They're fine. They've got chairs.")), iff(L.vickeryHere, L.vickery("If something happens to you out there, I'm not ready. I want that on the record.")),
      byJob(see, { qb: "Bring 'em home.", rb: "Hang on to that thing.", wr: "Catch it.", db: "Nobody gets behind you.", front: "Go get to him." })],
  }),
  scene("final.after", then, L.just("nfl.final.before"), {
    must: true, when: "after-game", place: "locker", title: "After the last drive", end: "played",
    lines: [...firstOf("how",
      see("Dooley picks you up, and then he has to put you right back down. It's his back.", { if: all(L.won, L.scored) }),
      L.crandall("You got one. Nobody's gonna ask who did what for it.", { if: L.won }),
      L.mulgrew("Did we do enough? Oh, you did."))],
  }),
  scene("flatbed.parade", who("friend", "end"), all(L.thisYear("title"), L.friendOk), {
    place: "home", title: "The parade", end: "rode",
    lines: [see("The float's a flatbed truck, and your friend's up on it. Nobody knows how."), L.friend("im not supposed to be up here"), L.friend("a guy gave me a flag. i think im security")],
    choices: [
      a("stay", "Stay up here with me.", [L.friend("ok"), see("ok. an hour"), L.friend("theyre waving at me. some of them")]),
      a("tires", "Who's watching your tires?", [L.friend("i closed the place. first saturday ever")]),
      a("hat", "Put your hat on your friend.", [see("He's got nothing to say for a while."), L.friend("ok dont")]),
    ],
  }),
  scene("ninetyfour.sut", who("sut", "turn", { role: ["star"] }), L.sutCut, {
    kind: "phone", title: "Sut, late",
    lines: [L.sut("So can I tell you something, and you don't do anything about it?"), L.sut("I got ninety-four dollars till Friday. That's all right. I've done it on sixty.")],
    choices: [
      a("let", "Let me help you out.", [L.sut("No. Thank you, though. I'm all right till Friday.")]),
      a("need", "What do you need, if it's not money?", [see("He's quiet a long while."), L.sut("Somebody to run routes against. Like on Tuesdays.")]),
      a("dinner", "Don't say anything about it, and buy him dinner.", [L.sut("Thank you. That was real good.")]),
    ],
  }),
  // (Whenever a club calls him, that season or a later one.)
  scene("ninetyfour.tuesdays", then, all(L.chose("nfl.ninetyfour.sut", "need"), L.since("nfl.ninetyfour.sut", 3), L.sutOn), {
    place: "tunnel", title: "Tuesdays", end: "called",
    lines: [L.sut("A team called me. They saw some film. It was film of our Tuesdays."), L.sut("Wait, who sent it to them?")],
    choices: [
      a("me", "I did, man.", [see("He blinks for a long second."), L.sut("Are you even allowed to do that?")]),
      a("no", "I've got no idea.", [L.sut("All right."), see("He writes down your initials.")]),
    ],
  }),
  scene("sauce.man", who("friend", "turn", { role: ["star"] }), L.friendOk, {
    kind: "phone", title: "Somebody has a thing", end: "asked",
    lines: [L.friend("theres a guy at the shop wants to sell a sauce"), L.friend("with your face on it. he says i told him it was fine"), L.friend("did i say that"), L.friend("i mightve said that")],
    choices: [
      a("no", "No sauce.", [L.friend("ok"), L.friend("hes already made four hundred bottles")]),
      a("good", "Is it any good?", [L.friend("its really good. thats the whole problem")]),
      a("take", "Did you take anything for it?", [see("A real long gap."), L.friend("tires. he gave me some tires")]),
    ],
  }),
  scene("grass.less", ch("summer"), L.chose("nfl.number.big", "win"), {
    place: "office", title: "Less", end: "done",
    lines: [L.gm("Real quick: you left money on the table, so we went ahead and used it."), see("He shows you a brand new practice field. There's no new player.")],
    choices: [
      a("man", "So where's the guy?", [L.gm("He cost more than the grass did.")]),
      a("nice", "Well, it's nice grass.", [L.gm("Thank you. It's very fast grass.")]),
      a("person", "Spend the next one on a person.", [see("He writes down \"person.\""), L.gm("Any particular size?")]),
    ],
  }),
  scene("kept.board", town("stand", "summer"), L.chose("nfl.number.big", "home"), {
    place: "home", title: "Coming home", end: "home",
    lines: [L.lou("I held on to the board, you know. Don't make that face."), see("It's your sandwich from that first year, with the chalk gone brown."), L.lou("Fish is up now. You get the old price one time, and then we're done with that.")],
    choices: [
      a("bread", "Is it still just bread?", [L.lou("All right, all right. I guess it's earned a filling.")]),
      a("new", "I'll pay whatever it costs now.", [see("He nods for a long time."), L.lou("Good. That's real good, kid.")]),
    ],
  }),
  scene("chairtwo.found", town("barber", "turn"), L.ever("allstar", "allpro"), {
    place: "home", title: "That's him", end: "found",
    lines: [see("Chair Two, talking to some stranger:"), L.two("I knew him back when he was nobody! I'm the one that found him!"), L.barber("Man, you spent a year and a half saying that wasn't even him.")],
    choices: [
      a("did", "Nah, he really did find me.", [see("Chair Two gets so choked up he has to stare at the floor.")]),
      a("never", "I never saw this man in my life.", [L.two("See, that's not even him! I told y'all.")]),
      a("shut", "Man, sit down and close your eyes.", [L.barber("Finally, somebody in here with some sense.")]),
    ],
  }),
  scene("goodbye.dooley", ch("summer"), all(L.seen("nfl.jersey.window"), L.chose("nfl.upstairs.asks", "help")), {
    place: "home", title: "Dooley goes", end: "shouted",
    lines: [L.dooley("So they called at nine. I was in the middle of second breakfast."), L.dooley("Nine years, and nobody ever yelled my name. I'd have liked one.")],
    choices: [
      a("shout", "DOOLEY!", [see("You yell it right there in the parking lot, and he stands real still."), L.dooley("Do it again.")]),
      a("best", "I'll tell 'em you were the best.", [L.dooley("Say I had him.")]),
      a("flat", "You still got that jersey?", [L.dooley("I still got it. It's nice and flat.")], { if: L.chose("nfl.jersey.window", "take") }),
    ],
  }),
  scene("window.exit", ch("end"), L.over, {
    place: "office", title: "Exit", end: "done",
    lines: [see("Mulgrew's unpacking a box."), L.mulgrew("So they offered us a bigger job. Should we take it?")],
    choices: [
      a("take", "Yeah, go take it.", [L.mulgrew("Would we be all right without us?"), see("He means you.")]),
      a("stay", "Stay here.", [L.mulgrew("Then you'd better make it worth our while.")]),
      a("want", "What do you want out of it?", [see("Nobody's ever asked him that before."), L.mulgrew("A window.")]),
    ],
  }),
  scene("free.lou", town("stand", "end", { is: ["title"] }), L.thisYear("title"), {
    place: "home", title: "Before it's light out", end: "done",
    lines: [L.lou("I don't do free stuff. You know that."), see("He sets your sandwich down, turns around, and scrapes on that grill for a real long time.")],
    choices: [
      a("money", "I'll just leave it right here.", [see("By noon the money's back in your pocket, and you've got no idea how.")]),
      a("eat", "Just eat the sandwich.", [see("He keeps on scraping, and that grill's already clean."), you("Man, that's so good.")]),
    ],
  }),
  scene("ladder.wall", town("wall", "end"), () => true, {
    place: "home", title: "A longer ladder", end: "done",
    lines: [L.painter("Okay, so I'm gonna need a taller ladder or a littler you.")],
    choices: [
      a("dooley", "Put Dooley up there.", [L.painter("All of him? Okay.")]),
      a("me", "Put me up there again.", [L.painter("You again? All right, hold still.")]),
      a("title", "Paint the title.", [L.painter("Gold, huh? Now I gotta go buy gold paint.")], { if: L.ever("title") }),
    ],
  }),
];
