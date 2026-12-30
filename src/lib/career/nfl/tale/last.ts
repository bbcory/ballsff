/**
 * Career · Football, chapter 7, "The Last One" (BB Players/STORY-CHAPTER-7-FOOTBALL.md): knowing, the people, the last home game, and after. Once he has
 * said it, that season is his last: the world holds him to it (the door "last"), with one single "One more year?" when it is over. Everything that says
 * goodbye asks for that; whoever stops without having said so gets a goodbye of his own. The hall vote waits for a game that has one. Pure.
 */
import type { Moment, TaleChoice, TaleNow, Test } from "../../tale/types";
import { a, agent, agentName, bad, boothOne, first, lastHome, oneMore, over, sameClub, signed, summers, told, week, barber, chair, chapter, coach, mulgrew, crandall, friendName, friendTalks, gm, harold, iff, junie, lou, painter, parent, sut, tullPlays, unsigned, vick, fit, vickeryHere } from "./late";
import { all, emory, has, him, not, saw, see, W } from "./read";

const scene = chapter("last");
const summer = { for: "chapter", at: "summer" } as const;
const open = { for: "chapter", at: "open" } as const;
const turn = { for: "chapter", at: "turn" } as const;
const end = { for: "chapter", at: "end" } as const;
/** Saying it settles it. */
const says = (c: TaleChoice): TaleChoice => ({ ...c, do: [...(c.do ?? []), { world: "last" }] });
const unsaid = not(told);
/** Late in the season, and there is a game to play. */
const from = (k: number): Test => all(told, fit, not(over), (n) => week(n) >= k && week(n) <= 18);
/** One of the season's best, by the league's own awards, this year or last. */
const honored: Test = (n) => n.save.facts.some((f) => ["mvp", "allpro"].includes(f.k) && (f.s ?? 0) >= W(n).pro!.league.season - 1);
/** A number nobody wears again: five seasons at the one club, and a title or one of the league's own awards in them. */
const hung: Test = (n) => {
  const own = W(n).hist.filter((x) => x.stage === "pro");
  return own.length >= 4 && own.slice(-4).every((x) => x.ab === own.at(-1)!.ab) && sameClub(n) && n.save.facts.some((f) => f.k === "mvp" || f.k === "allpro" || (f.k === "title" && f.v === "pro"));
};

/**
 * The day it is over. A retired career takes no more steps, so what comes after is told here, in the three moments that day has: the goodbye, the town (or, in every
 * other career, how it ended with the friend, with Tull or with the kid: those are asked for by nobody else), and the phone.
 */
/** He has stood at the painter's wall before: it is finished for him too, said or not. */
const PAINTER = ["nfl.sidewalk.wall", "nfl.ladder.wall", "nfl.painted.year", "nfl.square.last", "nfl.hispanel.a"];
const painted: Test = (n) => PAINTER.some((id) => !!n.tale.seen[id]);
const chosen: Test = (n) => !(painted(n) && !W(n).tale?.bye) && n.save.seed % 2 === 0 && !n.save.facts.some((f) => f.k === "hof" && f.v === "in");
const after = (name: string, { if: cond, ...s }: Omit<Moment, "id" | "thread" | "stage" | "end" | "if" | "when" | "must"> & { if?: Test }): Moment => {
  const retired: Test = (n) => W(n).stage === "retired" && !!W(n).tale?.arcade;
  return { when: "between", ...s, must: true, id: `nfl.${name}.a`, thread: `nfl.${name}`, end: "done", stage: ["retired"], if: cond ? all(retired, cond) : retired };
};

export const LAST: Moment[] = [
  scene("knowing", {
    tag: summer, place: "home", title: "When", if: unsaid,
    lines: [parent("You keep looking at that knee like it owes you money. What's going on?")],
    choices: [
      says(a("last", "This is going to be my last season.", [see("Your parent pulls out a chair and sits down."), parent("Okay. Wow, okay. Did you tell anybody else yet, or am I first?")])),
      a("more", "One more, and then we'll see.", [parent("You said \"we'll see\" about that paper route, too. You did that for nine years!"), see("It was one summer.")]),
      a("dunno", "I don't know yet.", [parent("Well, you can not know and eat at the same time. Sit.")]),
    ],
  }),
  // (Asked again every summer he goes on.)
  scene("stillknowing", {
    tag: { ...summer, day: true }, place: "home", title: "Another summer", if: all(unsaid, summers("nfl.knowing.a", 1)),
    lines: [parent("So are you doing it again this year? I'm not pushing. I just have to know how much rice to buy.")],
    choices: [
      says(a("last", "This year, and then I'm done.", [see("It's quiet in the kitchen for a minute."), parent("Then I'm making the big pot every single week, and I don't want to hear about it.")])),
      a("not", "Yep, I'm doing it again.", [parent("All right, then. I'll get the small bag.")]),
    ],
  }),
  scene("thirdsummer", {
    tag: { ...summer, day: true }, place: "home", title: "The stairs", if: all(unsaid, summers("nfl.stillknowing.a", 1)),
    lines: [see("You come down the stairs one at a time. Your parent hears every one of them."), parent("I'm not going to ask you this year. I just want you to notice that I'm not asking.")],
    choices: [
      says(a("last", "This is my last one.", [parent("I didn't ask!"), see("Then there's a hand on your head for a second, on the way past.")])),
      a("not", "I noticed. I'm playing.", [parent("Good! Great. I'm making tea."), see("The kettle goes down on the stove pretty hard.")]),
    ],
  }),
  scene("cake", {
    tag: summer, place: "office", title: "A cake", if: all(unsaid, signed, not(honored), sameClub),
    lines: [
      see("There's a cake on the general manager's desk. Nothing's written on it."),
      gm("So we got you a cake, and then nobody knew what to write on it."),
      gm("If you're telling us now, it's a farewell season, and we do it right. If you tell me in September, it's just a hole in my roster."),
    ],
    choices: [
      says(a("retire", "Write \"farewell season\" on it.", [see("He yells down the hall for somebody with icing."), gm("Is \"farewell\" one word or two?")])),
      a("sept", "Write \"see you in September.\"", [gm("That's not going to fit. Would you take just \"September\"?")], "end.cake"),
      a("eat", "Can we just eat it?", [gm("Huh. Nobody's ever asked me that. I don't think I've ever had any."), see("He goes and finds two plates.")], "end.cake"),
    ],
  }),
  scene("nobody", {
    tag: { for: "chapter", at: ["summer", "any"] }, kind: "phone", title: agentName, if: all(unsigned, unsaid),
    lines: [
      see("It's August, and no team has signed you."),
      ...first("none", iff(boothOne, agent("Okay, bad news first. It's the same bad news as last week. Nobody's called back.")), agent("I've called every team there is. I called one guy twice by accident, and he was really nice about it.")),
      iff(has("name.asked-back"), agent("You asked me once what they could take back from you. I should've told you about this part. I'm sorry.")),
    ],
    choices: [
      a("keep", "Keep trying.", [agent("Okay. But give me a date when I stop. Until then I'll call all of them every day.")]),
      says(a("done", "If somebody calls, it's my last season.", [...first("kept", iff(boothOne, see("A few days later you get a napkin in the mail, folded twice. On the outside it says: keep this.")), agent("Okay. I'll tell them that. It might help, people like being part of a goodbye."))])),
      a("quiet", "Say nothing.", [see("Neither of you hangs up. You stay on like that for eleven minutes.")]),
    ],
  }),
  scene("alreadyknew", {
    tag: open, kind: "phone", title: "Who already knew", if: all(told, tullPlays),
    lines: [
      emory("I knew back in April, actually. I'd seen you walking on film. I mean that nicely."),
      sut("I kind of figured. I count your reps, and there were less of them. I didn't want to be the one to say it."),
      crandall("I knew when you bought that big comfy chair, neighbor. Nobody buys that chair with five years left."),
    ],
    choices: [
      a("obvious", "Was it that obvious?", [crandall("Yes! My ROOFER asked me about it.")]),
      a("quiet", "Don't tell anybody yet.", [crandall("Me? Who would I tell?"), see("He already told the barber.")]),
    ],
  }),
  scene("lastcoffee", {
    tag: { for: "person", who: "agent", at: "open" }, place: "home", title: "The last coffee", if: told,
    lines: [
      see("Your agent brought two coffees and no folder."),
      bad("After this year I don't make anything off you. I drove out here anyway."),
      ...first("napkin",
        iff(all(boothOne, saw("nfl.call.booth"), has("call.first-round")), see("There's a napkin on the table from the first day, gone soft. It says: First round.")),
        iff(all(boothOne, saw("nfl.call.booth")), see("There's a napkin on the table from the first day, gone soft. All it says is your name.")),
        see("Your first contract, gone soft at the folds.")),
    ],
    choices: [
      a("kept", "You kept that?", [agent("I keep one from everybody I end up liking. It's not a very big drawer.")]),
      a("right", "So were you right about me?", [agent("I never told you what I thought! You never asked. But yeah, I was right.")]),
    ],
  }),
  scene("finished", {
    tag: { for: "person", who: "crandall" }, place: "home", title: "Crandall's roof",
    lines: [see("Crandall's roof is finished. He's sitting on top of it."), ...first("up", iff(told, crandall("Get up here, neighbor! What are you saving that knee for now?")), crandall("Get up here, neighbor! I won't tell your trainer.")), iff(has("again.card-on"), crandall("Hey, and where's my card? You still got my card?"))],
    choices: [
      a("bag", "It's in the bag, don't worry.", [crandall("The same bag? Good man. I've had that bag longer than I've had my truck.")], undefined, { if: has("again.card-on") }),
      a("up", "Climb up.", [see("You sit up there with him till it gets dark. Nobody says a word about knees.")]),
      a("down", "I'll hold the ladder.", [crandall("Of course you will. All these years, and you're still scared of my roof.")]),
    ],
  }),
  scene("lastpage", {
    tag: { for: "person", who: "sut", at: "turn" }, place: "home", title: "Sut's last page",
    lines: [sut("I finally added it all up. All my reps, and then all of yours."), see("Your number takes up half the line. His is under it, with the date he stopped counting.")],
    choices: [
      a("yours", "Read me yours.", [see("He reads it to you, down to the last one."), sut("You know nobody's ever asked me for that one?")]),
      a("all", "You counted mine this whole time?", [sut("Sure. Mine quit going up, and yours didn't. It was nice to have one that kept going.")]),
    ],
  }),
  scene("emorysum", {
    tag: { for: "person", who: "tull", at: "turn" }, place: "home", title: "Emory", if: told,
    lines: [
      see("Emory Tull is standing on your porch with a small notebook."),
      emory("I brought a pen. Is our score final now? I wanted to ask you before I wrote it down."),
      iff(has("again.june"), emory("You told me to come in June, so I did. I had a lovely time. I kept looking around for something to win.")),
    ],
    choices: [
      a("final", "Yeah. It's final.", [see("He writes it down, underlines it, and looks at it for a while."), emory("Hm. I thought I'd feel something. Do you feel anything?")], "end.final"),
      a("even", "Let's just call it even.", [emory("But it isn't even! I've got the numbers right here."), see("He looks at the page, and then at you."), emory("All right. Even. I'm writing it down fast, before I change my mind.")], "end.even"),
      a("yard", "One more, out in the yard.", [see("He's already taking his tie off."), emory("Oh, thank goodness. There's a ball in my car. There are two, actually.")], "end.yard"),
    ],
  }),
  scene("alotofdays", {
    tag: { for: "person", who: "friend", at: "turn" }, kind: "phone", title: friendName, if: friendTalks,
    lines: [him("ok so i counted all your games i ever went to"), him("i'm not telling you how many. don't make it a thing")],
    choices: [
      a("sunday", "What are you going to do on Sundays?", [him("dude i was gonna ask YOU that")], undefined, { if: told }),
      a("many", "Come on, how many?", [him("i said don't make it a thing"), him("it's a lot")]),
      a("sit", "Come sit with me at one.", [him("like in the stands? like normal PEOPLE?")]),
    ],
  }),
  scene("hinge", {
    tag: turn, place: "office", title: "The hinge",
    lines: [see("You're visiting your old college. Coach got older. He's on the floor with a screwdriver, and it's the same door."), coach("Oh, good, you've got hands. Hold the top of this for me.")],
    choices: [
      says(a("done", "I'm done after this season, Coach.", [see("The screwdriver stops for a second, and then he keeps going."), coach("Huh. I still say you left here a year early. But you did all right, from what I saw.")])),
      a("hold", "Just hold the door.", [see("It takes him an hour. When he's done, the door actually closes.")]),
    ],
  }),
  // ---- the last home game
  scene("onemore", {
    place: "home", title: "One more", if: all(oneMore, not(over)),
    lines: [harold("I'd already put your tape away for good, you know. I had to go through the whole drawer to find it again."), see("He found it. It's sticking out of his apron pocket.")],
    choices: [
      a("sorry", "Sorry, Harold.", [harold("Oh, it's only tape."), see("He's humming when you leave. You've never heard him hum.")]),
      a("last", "This one's really the last one.", [harold("Sure it is. I'm keeping it in the apron this time, though.")]),
    ],
  }),
  scene("nightbefore", {
    place: "home", title: "The night before", if: all(told, lastHome, fit),
    lines: [
      parent("So who's coming tomorrow? Is everybody coming? Do they need to eat?"),
      parent("I'm going inside this time. In a real seat, with all that yelling."),
      iff(has("turn.scared"), parent("Are you scared? You can tell me. I still drive around with the radio off, you know.")),
    ],
    choices: [
      a("bit", "A little bit.", [parent("Oh, good, me too. I thought I was coming down with something.")]),
      a("no", "No, I'm good.", [see("You get a long look for that one."), parent("All right. If you say so.")]),
      a("stay", "Stick around after, okay?", [parent("Where else would I go? I came with you.")]),
    ],
  }),
  // (Today's "nfl.pro.last-home-game", on the day it belongs to. In a career of the league story that one stays quiet: aside.ts.)
  scene("sign", {
    when: "before-game", place: "tunnel", title: "The last one at home", if: all(told, lastHome, fit),
    lines: [
      see("Nobody announced anything, but the crowd knows. They're quieter than usual, and everybody's watching you warm up."),
      parent("I brought the sign I made for your first game. I got shy back then and never held it up. Well, I'm holding it up today."),
    ],
    choices: [
      a("hold", "Hold it up really high.", [see("You find it during the national anthem. The letters are faded, but you can still see the heart.")]),
      a("keep", "Save it for the next one.", [parent("What next one? This is it! I already missed my chance once.")], undefined, { if: not(oneMore) }),
      a("arms", "Your arms are going to get tired.", [parent("I've been carrying this thing around since your first game. My arms are fine.")]),
    ],
  }),
  scene("tape", {
    when: "before-game", place: "tunnel", title: "The tunnel", if: all(from(15), not(lastHome)),
    lines: [
      harold("There's your helmet. I went over the letters again, so they look nice today."),
      iff(has("again.chip"), see("The chip is still there. He rubs it with his thumb before he hands it over.")),
      see("Then he takes a strip of white tape out of his apron. It's gone yellow, and it has your name on it in marker."),
      harold("That's your very first one. I hung on to it. I don't do that for everybody."),
    ],
    choices: [
      a("on", "Put it on for me.", [see("He lays it right over the printed name and smooths it down."), harold("There. Now you've got both.")], "end.tape-on"),
      a("keep", "You keep it.", [see("He has to look somewhere else for a minute."), harold("Okay. Then I'll just leave it in the apron.")]),
    ],
  }),
  scene("youorme", {
    when: "before-game", place: "tunnel", title: "You or me", if: all(from(17), vickeryHere, not(lastHome), (n) => week(n) === 18 || lastHome(n, 18)),
    lines: [vick("So if it's close at the end today, who's going in? You or me?")],
    choices: [
      a("me", "Me.", [vick("Good. I'd say the same thing if it was my last one. I'm kind of relieved, actually.")], "end.me"),
      a("you", "You are.", [see("He just looks at you for a while."), vick("Are you serious? You don't have to do that. Thank you. Wait, are you sure?")], "end.him"),
      a("huddle", "Ask me in the huddle.", [see("In the huddle he looks over at you. He doesn't have to ask.")]),
    ],
  }),
  scene("speech", {
    when: "after-game", place: "field", title: "The microphone", must: true, if: all(told, saw("nfl.sign.a"), (n) => lastHome(n, week(n) - 1) || lastHome(n, week(n))),
    lines: [
      see("Somebody carries a microphone out to the middle of the field. It squeals once, and the whole place waits for it to stop."),
      iff(hung, gm("Before you start, we decided something upstairs. Nobody here wears your number after you. It goes up in the spring, so you'd better show up.")),
      see("You wrote a speech on a card, and the card's in your other pants."),
    ],
    choices: [
      a("town", "Thank the town.", [see("You thank the barber, the sandwich man, and whoever finally fixed your street. The barber stands up so everybody knows which one he is.")]),
      a("room", "Thank the locker room.", [see("You get through three names before you have to stop for a while. The man who does the helmets is one of them, and he suddenly has to look at his shoe.")]),
      a("short", "\"Thank you. That's all I've got.\"", [see("Nobody claps right away, because they think there's more. Then it gets really loud, and it stays that way while you walk off.")]),
    ],
  }),
  scene("secondthing", {
    when: "after-game", place: "locker", title: "After", must: true, if: all(told, vickeryHere, saw("nfl.youorme.a"), (n) => week(n) > 18),
    lines: [
      see("Nobody wanted to leave the field. When you finally get to your locker, Vickery's standing there."),
      iff(tullPlays, emory("I watched all of it, start to finish. I had a wonderful view, and I didn't take a single note.")),
      vick("Can I ask you one thing? And then there's a second thing."),
    ],
    choices: [
      a("stool", "Give him the stool.", [vick("Oh, man. That was the first thing! I'm going to take such good care of it.")]),
      a("helmet", "Give him your helmet.", [vick("But it's got your name on it."), see("It takes him a second."), vick("Oh. Right. That's the point. Okay.")]),
      a("second", "What's the second thing?", [vick("Who am I supposed to call when I don't get something?"), see("You point at yourself. He's had your number for years.")]),
    ],
  }),
  // ---- the town
  scene("nothim", {
    place: "home", title: "Fresh Cuts", if: from(11),
    lines: [barber("Come on in and sit. You're gonna want to hear this. Go on, tell him."), chair("Fine. That's him. That's him up there on the TV, okay?"), see("He's never said that before, not once."), chair("Don't look at me like that! Who am I supposed to argue about next year?")],
    choices: [
      a("kid", "Try the new kid.", [see("He leans in and squints at the screen."), chair("Him? No way. That's not him!"), see("You haven't seen him this happy in months.")]),
      a("me", "Say it one more time for me.", [chair("That's not you. That was never you. You feel better now?")]),
    ],
  }),
  scene("yourbags", {
    place: "locker", title: "Black bags, yours", if: all(told, over),
    lines: [see("All your stuff fits in one black bag. You thought there'd be more."), mulgrew("So that's us done, huh? Do we think we did enough?"), iff(has("end.cake"), see("Somebody kept a piece of that cake in the office freezer. It has your name on it now."))],
    choices: [
      a("did", "Yeah. We did.", [see("He writes that down, and for once he doesn't put a question mark after it.")]),
      a("some", "Some of us did.", [mulgrew("Which of us are we talking about?"), see("He thinks about it."), mulgrew("You know what, let's not. Not today.")]),
      a("you", "You tell me, Coach.", [see("It takes him a long time to answer."), mulgrew("We'd take you again. We'd take you again tomorrow.")]),
    ],
  }),
  // ---- after
  after("untold", {
    kind: "talk", place: "locker", title: "Nobody said", if: unsaid,
    lines: [
      see("The locker room is empty for the summer. Harold's there anyway, with your helmet under his arm."),
      harold("You didn't tell me you were done."),
      see("He's holding a strip of white tape. It's gone yellow, and it has your name on it in marker."),
      harold("I would've made you a new one. I would've done it really nice."),
    ],
    choices: [
      a("didnt", "I didn't know it myself.", [harold("No. Hardly anybody does."), see("He puts the tape in your hand and closes your fingers over it.")]),
      a("fuss", "I didn't want a big fuss.", [harold("A fuss? It's four inches of tape. I think you can handle four inches of tape.")]),
    ],
  }),
  after("lastpanel", {
    kind: "talk", place: "home", title: "The wall, finished", if: (n) => told(n) || painted(n),
    lines: [painter("This is the last empty spot. Monday I start on a dentist's office. So what do you want here?"), iff(has("again.painted"), see("Vickery's already up there, small, off to the side."))],
    choices: [
      a("tape", "The tape.", [painter("Good, I was hoping you'd say that. Everybody asks me about the tape.")]),
      a("else", "Somebody else.", [painter("On your own wall? That's nice. Okay, who is it?")]),
      a("choose", "You pick.", [painter("Really? Come back tomorrow, then. No peeking."), see("The next day there's a helmet up there, on a shelf.")]),
    ],
  }),
  after("later", {
    if: chosen,
    kind: "talk", place: "home", title: "After",
    lines: [
      lou("The board's full, so one of these has gotta go. Don't look at me like that. It's just a sandwich."),
      see("It's yours. He gets the rag wet, stands there for a while, and puts the rag back in the bucket."),
      iff(has("turn.lot-gone"), see("Junie's all grown up. She's behind the apartments, between the two painted lines.")),
      iff(not(has("turn.lot-gone")), see("Junie's all grown up, and she still has the whistle.")),
      junie("You're with the little kids. Sorry. You're STILL not ready."),
      iff(has("name.girl"), see("Then she looks at the small girl on your wall, and for once she doesn't say anything.")),
      iff(has("turn.sit-in"), see("Mulgrew kept a chair for you in the meeting room. A new guy asks about page sixty-two, and you hear yourself say: well, do we know why?")),
      iff(friendTalks, him("you're late. it's saturday")),
      iff(friendTalks, him("you're still really bad at tires btw. it's fine, i've got all day. i've got a lot of days")),
    ],
    choices: [
      a("me", "Can I be me now?", [see("Junie asks a little kid who has your old number on his shirt in marker."), see("The kid looks you up and down and says, \"Who's that?\"")]),
      a("who", "Okay, who am I today?", [junie("You're a lineman. You're always a lineman.")]),
    ],
  }),
  after("didyoueat", {
    kind: "phone", title: "Did you eat", closes: true,
    lines: [see("It's Sunday, one o'clock. You've got the game on with the sound off, and you're making a call."), parent("Hello? Oh, it's you! Aren't you supposed to be at work?"), parent("Right. No. I keep forgetting. So, did you eat?")],
    choices: [
      a("ate", "Yeah, I ate.", [parent("You did? Really? Like an actual meal?")]),
      a("notyet", "Not yet, actually.", [parent("Then what are you calling me for? Get in the car. I made the big pot.")]),
      a("you", "Did YOU eat?", [see("There's nothing on the line for a second."), parent("Hey, that's my question."), parent("...Yeah, I did. Thank you for asking, though.")]),
    ],
  }),
];
/** Marks nothing asks about yet. */
export const LAST_LATER: Record<string, string> = Object.fromEntries(
  ["end.final", "end.even", "end.yard", "end.tape-on", "end.me", "end.him"].map((m) => [m, "the last panel's own offers, once the wall reads them"]),
);
