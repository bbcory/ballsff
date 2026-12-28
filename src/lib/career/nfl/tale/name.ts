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
    lines: [{ who: "Junie", t: "How come you're way bigger up there? Is that on purpose?" }, L.painter("It's a big wall. I had a lot of room."), L.junie("But he's not that big! I've stood right next to him.")],
    choices: [
      a("right", "Yeah, Junie's right.", [L.painter("Then get up on a box. I'm not redoing the legs.")]),
      a("big", "Nah, leave me big.", [L.junie("Okay, but I'm telling people it's not real size.")]),
      a("her", "Put Junie up there too.", [L.painter("Sure. What should Junie be doing?"), see("Junie thinks about that one for a long time.")], { do: [mark("name.girl")] }),
    ],
  }),
  scene("jersey.window", ch("open"), () => true, {
    place: "tunnel", title: "The jersey", end: "done",
    lines: [see("Your jersey is in the team store window, in four sizes. A man is holding the smallest one up against his dog."), L.dooley("Look at that, the dog's getting one. I've been here nine years and they don't make mine."), L.dooley("I went in and asked. The lady was nice about it. She said they'd need more than one person to want it.")],
    choices: [
      a("buy", "I'd buy a Dooley jersey.", [L.dooley("That's what my mom said too. So that's two. I'll go tell the lady.")]),
      a("take", "Here, have one of mine.", [see("He holds it up. It covers about one of his arms."), L.dooley("Aw, thanks. It'll never go on me, but I'm hanging it up at home.")], { do: [mark("name.jersey")] }),
      a("shout", "You want people yelling your name?", [L.dooley("Just once. From way up high. \"DOOLEY!\" Like that. I wouldn't even turn around.")]),
    ],
  }),
  scene("number.big", ch("summer", { role: ["star"] }), (n) => !L.cut(n), {
    place: "home", title: "The big one", end: "chosen",
    lines: [L.bad("It's a huge number, and only about a third of it is really yours. The rest they can take back."), L.agent("Still, you've got three offers. One pays the most, one's going to win, and one's back home. Finish your lunch, then tell me.")],
    choices: [
      a("most", "The one that pays the most.", [L.agent("Good, no shame in that. Then I'm going back in to fight for the guaranteed part. That's the part you can buy a house with.")], { do: [mark("name.money")] }),
      a("win", "The team that's going to win.", [L.agent("You know that's less money, right? A lot less?"), see("Your agent slides a pen and a napkin across the table."), L.agent("Then you write the number down. I physically can't do it.")], { do: [mark("name.title")] }),
      a("home", "I want to go home.", [L.agent("Banner Bay. You know, I had a feeling. You've been smiling at that one all lunch."), see("Your agent turns to page nine and leaves it open for you.")], { do: [mark("name.home")] }),
      a("take", "Wait, what can they take back?", [L.agent("Almost all of it. And thank you for asking now. Everybody else asks me that a year later.")], { do: [mark("name.asked-back")] }),
    ],
  }),
  scene("mercer.asks", ch("turn"), L.vickeryHere, {
    place: "tunnel", title: "Can I ask one thing",
    lines: [see("After practice, almost dark. Vickery, the young guy at your position, is standing by your truck."), L.vickery("Hi! Sorry. Can I ask you one thing? It's kind of two things."), L.vickery("So I told my dad I'd be starting by October. This October. And he's already told everybody he knows."),
      byJob(L.vickery, { qb: "So the first thing is, how do you know what they're in before the snap?", rb: "So the first thing is, how do you see the hole before it's there?", wr: "So the first thing is, how do you get open when they already know the route?", db: "So the first thing is, how do you stay with a guy who's faster than you?", front: "So the first thing is, what do you do when your first move doesn't work?" })],
    choices: [
      a("yes", "Meet me here tomorrow, 5:30.", [L.vickery("In the morning? No, yes! Yes, sir! I'll be here at five!")], { do: [mark("name.drafted-yes")] }),
      a("job", "That's Coach Mulgrew's job.", [L.vickery("I did ask him! He just kept asking me questions back. I was in there an hour.")], { do: [mark("name.drafted-coach")] }),
      a("after", "Ask me when you're not after my job.", [L.vickery("Okay! Sure. ...Wait, when would that be, though?")], { do: [mark("name.drafted-not")] }),
    ],
  }),
  // (He was told no: nothing more comes of it.)
  scene("mercer.over", then, (n) => ["job", "after"].includes(n.tale.seen["nfl.mercer.asks"]?.pick ?? ""), { kind: "moment", when: "event", end: "no", lines: [] }),
  scene("mercer.early", then, all(L.chose("nfl.mercer.asks", "yes"), L.vickeryHere, L.fit), {
    when: "before-game", place: "locker", title: "Five thirty",
    lines: [L.vickery("My dad's here! He drove fourteen hours! He's way up in the top row with a sign, and he spelled Vickery wrong. That's his name too!")],
  }),
  scene("mercer.after", then, L.just("nfl.mercer.early"), {
    must: true, when: "after-game", place: "locker", title: "The top row", end: "seen",
    lines: [...firstOf("how",
      L.vickery("We won, and he saw the whole thing! He held that sign up for three hours. It's still spelled wrong. I'm so happy.", { if: L.won }),
      L.vickery("My dad says we looked great in warm-ups. Fourteen hours for that. Did you see his sign, at least?"))],
  }),
  scene("table.quiet", ch("turn", { role: ["star"], team: ["winning"] }), () => true, {
    place: "locker", title: "Quiet at your table", end: "done",
    lines: [see("You sit down with your tray, and Dooley stops in the middle of a story."), L.dooley("We weren't talking about you. Okay, we were. They gave you the parking spot with the roof."), L.dooley("I'm not mad. It's just, I park in the gravel, and I'm three hundred and eighteen pounds. Gravel's a lot for me.")],
    choices: [
      a("spot", "Take my spot. I mean it.", [L.dooley("Really? I'm going to say yes, you know. I'm not going to be polite about it.")]),
      a("story", "Come on, finish the story.", [see("He starts over from the top, louder, and now he's doing an impression of you getting out of your car. It's pretty good.")]),
      a("away", "Go eat somewhere else.", [see("Nobody stops you. When you're at the door, the story goes on.")]),
    ],
  }),
  scene("upstairs.asks", ch("end", { role: ["star"], team: ["even", "losing"] }), () => true, {
    place: "office", title: "The man upstairs asks", end: "done",
    lines: [L.gm("I've got a call in four minutes, so briefly. I can keep your line together, or I can get you some help. I can't afford both. Which one?")],
    choices: [
      a("line", "Keep the line together.", [L.gm("Huh. I had the other one typed up already. Fine. They should send you a fruit basket.")]),
      a("help", "Get me some help.", [L.gm("Done. That means somebody on the line has to go, and I'd rather you didn't ask me who.")]),
      a("job", "Isn't that your job?", [L.gm("It is, yes. But if it goes wrong, I'd like to be able to say I asked you.")]),
    ],
  }),
  scene("knee.year", who("mari", "turn"), (n) => !L.cut(n), {
    place: "training", title: "The body, this year", end: "booked",
    lines: [...firstOf("part",
      byJob(L.mari, { qb: "Good morning, shoulder! Ooh, you don't sound good. How old are you now, sixty?", rb: "Good morning, knees! Ooh, you don't sound good. How old are you two now, sixty?", wr: "Good morning, hamstring! Ooh, you're tight. How old are you now, sixty?", db: "Good morning, groin! Ooh, you're tight. How old are you now, sixty?", front: "Good morning, neck! Ooh, you don't sound good. How old are you now, sixty?" })),
      L.mari("I want him to take Wednesdays off. If he keeps going like this, he's got maybe three more years, and then I can't help him.")],
    choices: [
      a("wed", "Okay. I'll take Wednesdays off.", [L.mari("You will? Just like that? I had a chart ready and everything.")]),
      a("practice", "I don't skip practice.", [L.mari("I know you don't. Hop up, then, and we'll tape whatever's left in there.")]),
      a("ask", "What does the body say?", [L.mari("Oh, we talked before you came in. It's two against one.")]),
    ],
  }),
  scene("front.before", ch("turn"), all(L.fit, (n) => L.week(n) >= 10), {
    when: "before-game", place: "locker", title: "In front of you",
    lines: [see("Dooley is eating a sandwich in full pads."), L.dooley("The guy across from me went on the radio and said he's going to run me over. My mom heard it. She called me, she was so upset."), L.dooley("So if I block him all day, could you maybe say something to somebody? After?")],
  }),
  scene("front.after", then, L.just("nfl.front.before"), {
    must: true, when: "after-game", place: "locker", title: "I had him", end: "done",
    lines: [...firstOf("how",
      see("A writer asks you about your day. Right behind him, Dooley is trying to look busy.", { if: all(L.won, L.didIt) }),
      L.dooley("I had him, though. The radio guy. Did you see? The whole game, I had him."))],
    choices: [
      a("him", "Go ask Dooley about it.", [L.dooley("Me? Oh, wow. Okay. So first of all, I had him."), see("He tells every writer in the room. He starts over each time.")]),
      a("saw", "I saw it open up out there.", [L.dooley("That was me! I was the one opening it!")]),
    ],
  }),
  scene("milk.call", who("tull", "end"), all(L.playsTull, L.playoffs, L.fit), {
    kind: "phone", when: "before-game", title: "Midnight",
    lines: [L.tull("Hello, did I wake you? I can't sleep. I've had two warm milks and now I just feel full."), L.tull("Can I ask you something? If you win this one, does it still matter what happened in all the others?")],
    choices: [
      a("right", "Not really, no.", [L.tull("No. I didn't think so. I'd sort of hoped you would lie, though.")]),
      a("all", "They all count, man.", [L.tull("Oh, good. Thank you. I've got them all written down, and I'd have hated to throw it away.")]),
      a("emory", "Go to bed, Emory.", [L.tull("You called me Emory! You never do that. All right. Good night.")], { do: [mark("name.emory")] }),
    ],
  }),
  scene("milk.after", then, L.just("nfl.milk.call"), {
    must: true, when: "after-game", place: "tunnel", title: "Both gloves off", end: "over",
    lines: [...firstOf("how",
      L.tull("Well played. I hope you win the whole thing now. I tried not to mean that, but I think I do.", { if: L.won }),
      L.tull("I'm sorry about your season. I really am. I know how that must sound from me, today of all days."))],
  }),
  scene("final.before", ch("end", { day: true }), all((n) => L.week(n) === 22, L.fit), {
    when: "before-game", place: "locker", title: "The last drive", must: true,
    lines: [see("It's so quiet in the locker room that you can hear Dooley's stomach."), iff(L.crandallGone, L.crandall("Hey, neighbor. Don't go looking for your people up in the stands. I checked on them for you. They've got chairs and they've got snacks.")), iff(L.vickeryHere, L.vickery("Please don't get hurt today. I'm not ready. I know I said I was, but I'm really not.")),
      byJob(see, { qb: "If it's close at the end, the ball will be in your hands.", rb: "If you're ahead at the end, they'll give you the ball and you have to hang on to it.", wr: "If it's close at the end, one of those passes is coming to you.", db: "If it's close at the end, they'll throw at you, and there's nobody behind you.", front: "If it's close at the end, somebody has to get to their quarterback." })],
  }),
  scene("final.after", then, L.just("nfl.final.before"), {
    must: true, when: "after-game", place: "locker", title: "After the last drive", end: "played",
    lines: [...firstOf("how",
      see("Dooley picks you up, and then he has to put you right back down. It's his back.", { if: all(L.won, L.scored) }),
      L.crandall("You won it, neighbor! Who cares if you scored? Everybody gets the same ring!", { if: L.won }),
      L.mulgrew("Could we have done anything different? I've been standing here trying to think of it. You were good, though. You know that, right?"))],
  }),
  scene("flatbed.parade", who("friend", "end"), all(L.thisYear("title"), L.friendOk), {
    place: "home", title: "The parade", end: "rode",
    lines: [see("The parade float is really just a flatbed truck. Your friend is up on it, and nobody knows who let that happen."), L.friend("I'm not supposed to be up here. Act normal."), L.friend("Some guy gave me a flag! I think I'm security now.")],
    choices: [
      a("stay", "Stay up here with me.", [L.friend("Okay, but if they ask, I'm your cousin."), see("An hour later your friend is still waving."), L.friend("They're waving back! At me! Who do they think I am?")]),
      a("tires", "Who's watching the tire shop?", [L.friend("Nobody! I closed it! On a Saturday! I've never done that before, I feel kind of sick.")]),
      a("hat", "Put your hat on your friend.", [L.friend("Hey, no, don't, that's the real one. ...Okay, wait, take a picture first.")]),
    ],
  }),
  scene("ninetyfour.sut", who("sut", "turn", { role: ["star"] }), L.sutCut, {
    kind: "phone", title: "Sut, late",
    lines: [L.sut("Hey, it's Sut. I'm going to tell you something, but you have to promise not to do anything about it."), L.sut("I've got ninety-four dollars till Friday. It's fine! I did a week on sixty once. I just wanted to say it to somebody.")],
    choices: [
      a("let", "Let me help you out, man.", [L.sut("See, you were supposed to promise! No. Thank you, though. I'll be okay till Friday.")]),
      a("need", "What do you need besides money?", [L.sut("Honestly? Somebody to run routes against. I've been using a trash can. Are you free Tuesdays?")]),
      a("dinner", "Say nothing, and buy him dinner.", [L.sut("I know what you're doing, and I'm writing it down. ...Are you going to finish those fries?")]),
    ],
  }),
  // (Whenever a club calls him, that season or a later one.)
  scene("ninetyfour.tuesdays", then, all(L.chose("nfl.ninetyfour.sut", "need"), L.since("nfl.ninetyfour.sut", 3), L.sutOn), {
    place: "tunnel", title: "Tuesdays", end: "called",
    lines: [L.sut("A team called me! They said they saw film of me, and it was from our Tuesdays."), L.sut("I didn't know anybody was filming our Tuesdays. So who sent it?")],
    choices: [
      a("me", "That was me.", [L.sut("You filmed me? From where, the bushes? ...I don't know what to say. Were you even allowed to do that?")]),
      a("no", "No idea, man.", [L.sut("Uh-huh. Okay."), see("He gets out the notebook and writes down your initials.")]),
    ],
  }),
  scene("sauce.man", who("friend", "turn", { role: ["star"] }), L.friendOk, {
    kind: "phone", title: "Somebody has a thing", end: "asked",
    lines: [L.friend("hey so a man at the shop wants to sell a sauce"), L.friend("with your face on it. he says i told him that was fine"), L.friend("i don't think i said that"), L.friend("ok i might have said that")],
    choices: [
      a("no", "No sauce. Tell him no.", [L.friend("ok yeah no problem"), L.friend("small problem. he already made four hundred bottles")]),
      a("good", "Wait, is it good?", [L.friend("that's the thing!! it's SO good. i put it on cereal")]),
      a("take", "What did he give you?", [L.friend("nothing"), L.friend("tires. he gave me tires. but they're really nice tires")]),
    ],
  }),
  scene("grass.less", ch("summer"), L.chose("nfl.number.big", "win"), {
    place: "office", title: "Less", end: "done",
    lines: [L.gm("Briefly, come look at this. You took less money, so we had some left over, and we spent it."), see("Out the window there's a brand-new practice field. There's no new player on it.")],
    choices: [
      a("man", "I thought you'd buy a player.", [L.gm("I looked into one. He cost more than the grass.")]),
      a("nice", "It is nice grass.", [L.gm("Isn't it? I come up here at lunch just to look at it. Don't tell anybody.")]),
      a("person", "Next time, spend it on a person.", [see("He writes \"person\" on a sticky note."), L.gm("Got it. Any position, or just generally a person?")]),
    ],
  }),
  scene("kept.board", town("stand", "summer"), L.chose("nfl.number.big", "home"), {
    place: "home", title: "Coming home", end: "home",
    lines: [L.lou("Yeah, I kept the board. Don't make that face, I was gonna toss it."), see("It's your sandwich from that first year, with the chalk gone brown."), L.lou("Fish costs more now. You get the old price once, 'cause you came back.")],
    choices: [
      a("bread", "Is it still just bread?", [L.lou("No, no. You earned a filling. Like, years ago. Sit down.")]),
      a("new", "I'll pay what it costs now.", [L.lou("Look at you, paying! ...That's good, kid. I'm glad you're home.")]),
    ],
  }),
  scene("chairtwo.found", town("barber", "turn"), L.ever("allstar", "allpro"), {
    place: "home", title: "That's him", end: "found",
    lines: [see("Chair Two is telling some stranger all about you."), L.two("I knew him back when he was nobody! I'm the one that found him!"), L.barber("Man, you spent a year and a half saying that wasn't even him.")],
    choices: [
      a("did", "It's true, he found me.", [see("Chair Two has to look at the floor for a second."), L.barber("Aw, now you did it. He's gonna be like this all week.")]),
      a("never", "I never saw this man before.", [L.two("See? Then that's not him. I said so from the start.")]),
      a("shut", "Man, sit down and close your eyes.", [L.barber("Thank you! I've been trying to cut that side for an hour.")]),
    ],
  }),
  scene("goodbye.dooley", ch("summer"), all(L.seen("nfl.jersey.window"), L.chose("nfl.upstairs.asks", "help")), {
    place: "home", title: "Dooley goes", end: "shouted",
    lines: [L.dooley("They let me go. They called at nine this morning, I was on my second breakfast. I couldn't even finish it."), L.dooley("I'm okay. It's just, nine years, and nobody up there ever yelled my name. I thought it'd happen by now.")],
    choices: [
      a("shout", "DOOLEY!", [see("You yell it across the whole parking lot. He stops walking. He doesn't turn around."), L.dooley("...Could you do it one more time?")]),
      a("best", "I'll tell everybody you were the best.", [L.dooley("You don't have to say the best. Just tell them I had him.")]),
      a("flat", "Do you still have my jersey?", [L.dooley("It's up in my hallway! My mom thinks it's for a baby.")], { if: L.chose("nfl.jersey.window", "take") }),
    ],
  }),
  scene("window.exit", ch("end"), L.over, {
    place: "office", title: "Exit", end: "done",
    lines: [see("Mulgrew has a box on his desk. He's taking things back out of it."), L.mulgrew("Somebody offered us a bigger job. Should we take it? I've packed twice already.")],
    choices: [
      a("take", "You should take it.", [L.mulgrew("And would we be okay here, though? By we I mean you. Would you be okay?")]),
      a("stay", "Stay here with us.", [L.mulgrew("Okay. Then can we please win a few more, so I don't feel dumb about it?")]),
      a("want", "What do you want, Coach?", [L.mulgrew("Me? Huh. Has anybody ever asked us that?"), L.mulgrew("I'd like an office with a window. That's really it. Is that sad?")]),
    ],
  }),
  scene("free.lou", town("stand", "end", { is: ["title"] }), L.thisYear("title"), {
    place: "home", title: "Before it's light out", end: "done",
    lines: [L.lou("I don't do free, you know that. ...This one's free. Don't tell anybody."), see("He puts your sandwich down and goes back to scraping the grill.")],
    choices: [
      a("money", "Leave the money anyway.", [see("By noon it's back in your pocket, and you've got no idea how.")]),
      a("eat", "Just eat it.", [you("Man, that's so good."), L.lou("Yeah, well. You won the whole thing. I got smoke in my eyes, that's all.")]),
    ],
  }),
  scene("ladder.wall", town("wall", "end"), () => true, {
    place: "home", title: "A longer ladder", end: "done",
    lines: [L.painter("I get the wall again this year. Who do you want up there?")],
    choices: [
      a("dooley", "Put Dooley up there.", [L.painter("The big guy? I'll need a longer ladder. No, I like it.")]),
      a("me", "Put me up there again.", [L.painter("Okay. Stand over there, and try not to talk for a minute.")]),
      a("title", "Paint the title.", [L.painter("That's a lot of gold paint. Give me till Thursday.")], { if: L.ever("title") }),
    ],
  }),
];
