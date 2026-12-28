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
    lines: [{ who: "Junie", t: "Why are you bigger up there?" }, L.painter("That's how paint works."), L.junie("He's not bigger. I've stood next to him.")],
    choices: [
      a("right", "Junie's right.", [L.painter("Then stand on something.")]),
      a("big", "Leave me big.", [L.junie("Okay. I'll just know.")]),
      a("her", "Paint Junie in.", [L.painter("Has Junie happened?"), see("Junie thinks about this for a long time.")], { do: [mark("name.girl")] }),
    ],
  }),
  scene("jersey.window", ch("open"), () => true, {
    place: "tunnel", title: "The jersey", end: "done",
    lines: [see("Your number in the team store window, in four sizes. A man buys the smallest and holds it against his dog."), L.dooley("Three hundred and eighteen pounds. Nine years. They don't make mine."), L.dooley("I asked. The woman at the store says there's no call.")],
    choices: [
      a("buy", "I'll buy one.", [L.dooley("You can't buy what there isn't.")]),
      a("take", "Take mine.", [see("He holds it up to one arm."), L.dooley("Thank you. I'll keep it flat.")], { do: [mark("name.jersey")] }),
      a("shout", "Do you want people shouting at you?", [see("He answers honestly."), L.dooley("Once.")]),
    ],
  }),
  scene("number.big", ch("summer", { role: ["star"] }), (n) => !L.cut(n), {
    place: "home", title: "The big one", end: "chosen",
    lines: [L.bad("The number is large. About a third of it is yours. The rest is weather."), L.agent("Three of them. One pays, one wins, one is home. Don't answer while you're eating.")],
    choices: [
      a("most", "The most.", [L.agent("Then I'll fight them for the guaranteed part, not the pretty part.")], { do: [mark("name.money")] }),
      a("win", "The team that wins.", [L.agent("For less?"), see("A napkin."), L.agent("Write it down yourself. I can't.")], { do: [mark("name.title")] }),
      a("home", "Home.", [L.agent("Banner Bay."), see("Your agent turns to page nine and leaves it open.")], { do: [mark("name.home")] }),
      a("take", "What can they take back?", [see("A long pause."), L.agent("Nearly all of it. You're the first to ask before.")], { do: [mark("name.asked-back")] }),
    ],
  }),
  scene("mercer.asks", ch("turn"), L.vickeryHere, {
    place: "tunnel", title: "Can I ask one thing",
    lines: [see("After practice, in the dark, by your truck."), L.vickery("Can I ask one thing. And then a second thing."), L.vickery("I told my dad I'm starting by October."), see("A breath."), L.vickery("This October."),
      byJob(L.vickery, { qb: "How do you read them before the snap?", rb: "How do you see the hole?", wr: "How do you get open late?", db: "How do you stay with a man?", front: "What's your second move?" })],
    choices: [
      a("yes", "Five thirty tomorrow.", [L.vickery("Is that a time people have?")], { do: [mark("name.drafted-yes")] }),
      a("job", "That's Mulgrew's job.", [L.vickery("He answered with a question. For an hour.")], { do: [mark("name.drafted-coach")] }),
      a("after", "Ask me when you're not after mine.", [see("A long time."), L.vickery("When would that be?")], { do: [mark("name.drafted-not")] }),
    ],
  }),
  // (He was told no: nothing more comes of it.)
  scene("mercer.over", then, (n) => ["job", "after"].includes(n.tale.seen["nfl.mercer.asks"]?.pick ?? ""), { kind: "moment", when: "event", end: "no", lines: [] }),
  scene("mercer.early", then, all(L.chose("nfl.mercer.asks", "yes"), L.vickeryHere, L.fit), {
    when: "before-game", place: "locker", title: "Five thirty",
    lines: [L.vickery("My dad drove. Fourteen hours. He's in the top row with a sign. The sign's wrong.")],
  }),
  scene("mercer.after", then, L.just("nfl.mercer.early"), {
    must: true, when: "after-game", place: "locker", title: "The top row", end: "seen",
    lines: [...firstOf("how",
      L.vickery("He saw it. He held the sign up. Still wrong.", { if: L.won }),
      L.vickery("He says warm-ups were very good. Did you see the sign? Don't answer that."))],
  }),
  scene("table.quiet", ch("turn", { role: ["star"], team: ["winning"] }), () => true, {
    place: "locker", title: "Quiet at your table", end: "done",
    lines: [see("You sit down. A story stops. Somebody moves his tray."), L.dooley("We weren't saying anything. We were saying you got a parking spot with a roof."), L.dooley("I park in the gravel. I'm three hundred and eighteen pounds and I walk through gravel.")],
    choices: [
      a("spot", "Use my spot.", [L.dooley("Thank you."), L.dooley("I will.")]),
      a("story", "Finish your story.", [see("He starts over, louder, and you are in it.")]),
      a("away", "Eat somewhere else.", [see("Nobody stops you.")]),
    ],
  }),
  scene("upstairs.asks", ch("end", { role: ["star"], team: ["even", "losing"] }), () => true, {
    place: "office", title: "The man upstairs asks", end: "done",
    lines: [L.gm("We can keep your line or add a man for you to share it with. Not both. Which? Briefly.")],
    choices: [
      a("line", "Keep the line.", [see("He writes."), L.gm("The line. People never say the line.")]),
      a("help", "Get me help.", [L.gm("Then somebody's lunch is free. Guess whose.")]),
      a("job", "That's your job.", [L.gm("It is. I wanted somebody to blame as well.")]),
    ],
  }),
  scene("knee.year", who("mari", "turn"), (n) => !L.cut(n), {
    place: "training", title: "The body, this year", end: "booked",
    lines: [...firstOf("part",
      byJob(L.mari, { qb: "Good morning, shoulder. You're older than the rest of him.", rb: "Good morning, knees. You're older than the rest of him.", wr: "Good morning, hamstring. You're older than the rest of him.", db: "Good morning, groin. You're older than the rest of him.", front: "Good morning, neck. You're older than the rest of him." })),
      L.mari("You can have Wednesdays off or you can have this conversation in three years without me.")],
    choices: [
      a("wed", "Give me Wednesdays.", [see("She writes."), L.mari("Who are you and what have you done with him.")]),
      a("practice", "I practice.", [L.mari("Then I'll tape what's left.")]),
      a("ask", "Ask the body part.", [L.mari("I did. It's on my side.")]),
    ],
  }),
  scene("front.before", ch("turn"), all(L.fit, (n) => L.week(n) >= 10), {
    when: "before-game", place: "locker", title: "In front of you",
    lines: [see("Dooley is eating a sandwich in full pads."), L.dooley("The man across from me says he's going to go through me. He said it on the radio."), L.dooley("If I hold him I'd like it mentioned.")],
  }),
  scene("front.after", then, L.just("nfl.front.before"), {
    must: true, when: "after-game", place: "locker", title: "I had him", end: "done",
    lines: [...firstOf("how",
      see("A writer asks you about the game.", { if: all(L.won, L.didIt) }),
      L.dooley("I had him."))],
    choices: [
      a("him", "Ask Dooley.", [L.dooley("I had him. I had him. I had him."), see("He says it to each writer.")]),
      a("saw", "I saw it open up.", [L.dooley("It opened. I was the part that opened.")]),
    ],
  }),
  scene("milk.call", who("tull", "end"), all(L.playsTull, L.playoffs, L.fit), {
    kind: "phone", when: "before-game", title: "Midnight",
    lines: [L.tull("I can't sleep, so I've had two warm milks."), L.tull("If you win this one I don't think it'll matter what the others were. Is that right?")],
    choices: [
      a("right", "It's right.", [L.tull("Then I wish you hadn't said.")]),
      a("all", "They all count.", [see("A long breath out."), L.tull("Thank you. I needed the small ones.")]),
      a("emory", "Go to bed, Emory.", [L.tull("You've never used it. The name.")], { do: [mark("name.emory")] }),
    ],
  }),
  scene("milk.after", then, L.just("nfl.milk.call"), {
    must: true, when: "after-game", place: "tunnel", title: "Both gloves off", end: "over",
    lines: [...firstOf("how",
      L.tull("I hope you go all the way. I've tried not to mean it.", { if: L.won }),
      L.tull("I'm sorry about your season. I mean it the ordinary way."))],
  }),
  scene("final.before", ch("end", { day: true }), all((n) => L.week(n) === 22, L.fit), {
    when: "before-game", place: "locker", title: "The last drive", must: true,
    lines: [see("The room is quiet except Dooley's stomach."), iff(L.crandallGone, L.crandall("Don't look for your people. They're fine. They've got chairs.")), iff(L.vickeryHere, L.vickery("If something happens to you, I'm not ready. I want it on record.")),
      byJob(see, { qb: "Bring them home.", rb: "Hold on to it.", wr: "Catch it.", db: "Nothing behind you.", front: "Get to him." })],
  }),
  scene("final.after", then, L.just("nfl.final.before"), {
    must: true, when: "after-game", place: "locker", title: "After the last drive", end: "played",
    lines: [...firstOf("how",
      see("Dooley lifts you, then has to put you down. It's his back.", { if: all(L.won, L.scored) }),
      L.crandall("You've got one. It doesn't ask who did what.", { if: L.won }),
      L.mulgrew("Did we do enough? You did."))],
  }),
  scene("flatbed.parade", who("friend", "end"), all(L.thisYear("title"), L.friendOk), {
    place: "home", title: "The parade", end: "rode",
    lines: [see("A float that is a flatbed truck. Your friend has got on it. Nobody knows how."), L.friend("i'm not supposed to be up here"), L.friend("a man gave me a flag. i'm security i think")],
    choices: [
      a("stay", "Stay.", [L.friend("ok"), see("An hour."), L.friend("they're waving at me. some of them")]),
      a("tires", "Where are your tires?", [L.friend("i shut the place. first saturday ever")]),
      a("hat", "Put your hat on your friend.", [see("Nothing for a while."), L.friend("ok don't")]),
    ],
  }),
  scene("ninetyfour.sut", who("sut", "turn", { role: ["star"] }), L.sutCut, {
    kind: "phone", title: "Sut, late",
    lines: [L.sut("Can I tell you something and you don't do anything."), L.sut("Ninety-four dollars till Friday. That's all right. I've done it on sixty.")],
    choices: [
      a("let", "Let me.", [L.sut("No. Thank you. I'm all right till Friday.")]),
      a("need", "What do you need, not money?", [see("A long while."), L.sut("Somebody to run routes against. Tuesdays.")]),
      a("dinner", "Say nothing, and buy him dinner.", [L.sut("Thank you. That was good.")]),
    ],
  }),
  // (Whenever a club calls him, that season or a later one.)
  scene("ninetyfour.tuesdays", then, all(L.chose("nfl.ninetyfour.sut", "need"), L.since("nfl.ninetyfour.sut", 3), L.sutOn), {
    place: "tunnel", title: "Tuesdays", end: "called",
    lines: [L.sut("A team called. They saw film. It was film of Tuesdays."), L.sut("Who sent it?")],
    choices: [
      a("me", "I did.", [see("A long blink."), L.sut("Were you allowed?")]),
      a("no", "No idea.", [L.sut("All right."), see("He writes your initials.")]),
    ],
  }),
  scene("sauce.man", who("friend", "turn", { role: ["star"] }), L.friendOk, {
    kind: "phone", title: "Somebody has a thing", end: "asked",
    lines: [L.friend("a man at the shop wants to sell a sauce"), L.friend("with your face. he says i said it was fine"), L.friend("did i say that"), L.friend("i might have said that")],
    choices: [
      a("no", "No sauce.", [L.friend("ok"), L.friend("he's made four hundred bottles")]),
      a("good", "Is it good?", [L.friend("it's really good. that's the problem")]),
      a("take", "Did you take anything for it?", [see("A long gap."), L.friend("tires. he gave me tires")]),
    ],
  }),
  scene("grass.less", ch("summer"), L.chose("nfl.number.big", "win"), {
    place: "office", title: "Less", end: "done",
    lines: [L.gm("Briefly: you left money on the table, so we used it."), see("He shows you a new practice field. There is no new player.")],
    choices: [
      a("man", "Where's the man?", [L.gm("He cost more than the grass.")]),
      a("nice", "Nice grass.", [L.gm("Thank you. It's very fast.")]),
      a("person", "I want the next one spent on a person.", [see("He writes \"person\"."), L.gm("Any size?")]),
    ],
  }),
  scene("kept.board", town("stand", "summer"), L.chose("nfl.number.big", "home"), {
    place: "home", title: "Coming home", end: "home",
    lines: [L.lou("I kept the board."), see("Your sandwich, from the first year, the chalk gone brown."), L.lou("Fish is up. You pay the old price. Once.")],
    choices: [
      a("bread", "Still just bread?", [L.lou("It's earned a filling.")]),
      a("new", "I'll pay the new one.", [see("He nods for a long time."), L.lou("Good.")]),
    ],
  }),
  scene("chairtwo.found", town("barber", "turn"), L.ever("allstar", "allpro"), {
    place: "home", title: "That's him", end: "found",
    lines: [see("Chair Two, to a stranger:"), L.two("I knew him when he was nobody. I'm the one found him."), L.barber("You said it wasn't him for a year and a half.")],
    choices: [
      a("did", "He did find me.", [see("Chair Two is so moved he has to look at the floor.")]),
      a("never", "Never seen this man.", [L.two("That's not him.")]),
      a("shut", "Sit down and shut your eyes.", [L.barber("That's the only one of you with sense.")]),
    ],
  }),
  scene("goodbye.dooley", ch("summer"), all(L.seen("nfl.jersey.window"), L.chose("nfl.upstairs.asks", "help")), {
    place: "home", title: "Dooley goes", end: "shouted",
    lines: [L.dooley("They called at nine. I was having the second breakfast."), L.dooley("Nine years and nobody shouted my name. I'd have liked one.")],
    choices: [
      a("shout", "DOOLEY!", [see("You shout it, in the parking lot. He stands very still."), L.dooley("Again.")]),
      a("best", "I'll tell them you were the best.", [L.dooley("Say I had him.")]),
      a("flat", "Have you still got the jersey?", [L.dooley("I've still got it. It's flat.")], { if: L.chose("nfl.jersey.window", "take") }),
    ],
  }),
  scene("window.exit", ch("end"), L.over, {
    place: "office", title: "Exit", end: "done",
    lines: [see("Mulgrew, unpacking."), L.mulgrew("We've been offered a bigger job. Should we take it?")],
    choices: [
      a("take", "Take it.", [L.mulgrew("Would we be all right?"), see("He means you.")]),
      a("stay", "Stay.", [L.mulgrew("Then we'd better be worth it.")]),
      a("want", "What do you want?", [see("It has not been asked before."), L.mulgrew("A window.")]),
    ],
  }),
  scene("free.lou", town("stand", "end", { is: ["title"] }), L.thisYear("title"), {
    place: "home", title: "Before it is light", end: "done",
    lines: [L.lou("I don't do free."), see("He puts your sandwich in front of you and turns his back to scrape the grill, for a very long time.")],
    choices: [
      a("money", "Leave the money.", [see("It is in your pocket again by noon. You don't know how.")]),
      a("eat", "Just eat.", [see("He keeps scraping. The grill is clean."), you("It's good.")]),
    ],
  }),
  scene("ladder.wall", town("wall", "end"), () => true, {
    place: "home", title: "A longer ladder", end: "done",
    lines: [L.painter("I'm going to need a longer ladder or a smaller you.")],
    choices: [
      a("dooley", "Put Dooley up.", [L.painter("Whole?")]),
      a("me", "Put me up.", [L.painter("Again.")]),
      a("title", "The title.", [L.painter("Gold. I'll have to buy gold.")], { if: L.ever("title") }),
    ],
  }),
];
