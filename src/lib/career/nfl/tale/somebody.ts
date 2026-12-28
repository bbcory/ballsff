/**
 * Career · Football, chapter 3, "Somebody": seasons two to about five. Written from BB Players/STORY-CHAPTER-3-FOOTBALL.md (numbers below are its scenes).
 * Waiting for the game: 27 (no head coach is ever let go in the pro league yet), and Sut's own box line. Pure.
 */
import { all, any, has, not } from "./read";
import type { Moment } from "../../tale/types";
import * as L from "./later";

const { a, byJob, firstOf, iff, see, you } = L;
const { scene, ch, who, town, then } = L.chapter("somebody");
const last = (name: string) => name.slice(name.lastIndexOf(" ") + 1);

export const SOMEBODY: Moment[] = [
  // ---- A. summers and openings
  scene("street.somebody", town("stand", "summer"), () => true, {
    place: "home", title: "Coral Street", end: "told",
    lines: [see("A woman with a stroller stops outside Fresh Cuts."), { who: "Woman", t: "Hey, you're one of the football guys, right?" }, L.lou((n) => `He's ${n.save.player.last}! Go on, say it, it's free.`), { who: "Woman", t: "Wait, are you the one my husband keeps yelling at?" }],
    choices: [
      a("probably", "Yeah, that's probably me.", [{ who: "Woman", t: "Well, can you fix it? Whatever it is, he's real loud." }]),
      a("number", "Depends. What number is he yelling?", [{ who: "Woman", t: "Honestly? A big one. Or a small one." }]),
      a("cousin", "Nah, that's my cousin.", [{ who: "Woman", t: "Oh! Then tell your cousin to quit it." }]),
    ],
  }),
  scene("caller.first", ch("open"), () => true, {
    place: "office", title: "The new caller",
    lines: [see("A man you have never seen is writing on the board with a dead marker."), { who: "The new caller", t: "We're keeping it simple." }, see("The board has sixty words on it."), { who: "The new caller", t: "What did the last man call that?" },
      byJob(see, { qb: "He points at a protection.", rb: "He points at a run to the left.", wr: "He points at your own route.", db: "He points at a coverage.", front: "He points at a stunt." })],
    choices: [
      a("old", "Say the old word.", [{ who: "The new caller", t: "Great. That now means the opposite." }]),
      a("his", "What do you call it?", [{ who: "The new caller", t: "Sit down, this has a history." }, see("He is far too pleased to be asked.")]),
      a("quiet", "Say nothing.", [...firstOf("old", L.crandall("He knows. He's hoarding it.", { if: L.crandallHere }), see("The oldest man in the room says you know, and you are hoarding it."))]),
    ],
  }),
  scene("caller.again", ch("open", { years: 1 }), L.seen("nfl.caller.first"), {
    place: "office", title: "Simple", end: "simple",
    lines: [see("A different man, the same dead marker."), { who: "The new caller", t: "We're keeping it very simple." }, see("You say it with him. He is delighted and does not know why the room is looking at you."), see("You have already taught two rookies the word for that protection of his. It is the wrong one.")],
  }),
  scene("year.toyear", ch("summer"), (n) => !L.cut(n), {
    place: "home", title: "Year to year", end: "read",
    lines: [L.bad("The big number on page one isn't yours. The small one is."), L.agent("Guaranteed means you get it if you're cut. Go and find that line. I'll wait.")],
    choices: [
      a("what", "What do I do?", [L.agent("Play in September. It's the only trick anyone's found.")]),
      a("more", "Get me more.", [L.agent("From whom, with what?"), see("A napkin."), L.agent("Give me six good games and ask me rudely.")]),
      a("nine", "Did you read page nine?", [L.agent("Twice. You're learning. I don't care for it.")]),
    ],
  }),
  scene("tires.job", who("friend", "summer"), L.friendTires, {
    kind: "phone", title: (n) => n.tale.people["friend"]?.name ?? "A text",
    lines: [L.friend("ok so"), L.friend("tire place. ten minutes from your stadium"), L.friend("they want a person for saturdays. all saturdays"), L.friend("i know. you play sundays. i worked it out. i worked it out twice")],
    choices: [
      a("take", "Take it.", [L.friend("you said that fast"), L.friend("ok")]),
      a("work", "Work for me instead.", [L.friend("doing what. being there?"), see("An hour."), L.friend("i'm taking the tires")]),
      a("road", "You'd miss road games.", [L.friend("i'd miss them ANYWAY. from nearer")]),
    ],
  }),
  scene("drafted.camp", ch("summer"), all((n) => !L.cut(n), (n) => !L.vickeryHere(n)), {
    place: "home", title: "The man they drafted", do: [{ world: "league.vickery" }],
    lines: [L.parent("There's a young man on the television and they've put him next to your name. I had it on mute. I could tell.")],
    choices: [
      a("fine", "It's fine.", [L.parent("Is it? Is he bigger?")]),
      a("job", "He's after my job.", [L.parent("Well, have you told him it's taken?")]),
      a("off", "Turn it off.", [L.parent("It's off. It's been off. I'm looking at it off.")]),
    ],
  }),
  scene("drafted.firstday", then, L.seen("nfl.drafted.camp"), {
    place: "locker", title: "First day",
    lines: [{ who: "The rookie", t: "Is it true you only get fifty-three printed names?" }],
    choices: [
      a("tape", "Tell him about the tape.", [L.harold("That's mine. I do the tape.")]),
      a("ask", "Ask somebody else.", [{ who: "The rookie", t: "I did. He said ask you." }, iff(L.crandallHere, see("Across the room, Crandall waves."))]),
    ],
  }),
  // ---- B. the turn, by what his job is that year
  scene("round.you", ch("turn", { role: ["star"], team: ["losing"] }), () => true, {
    place: "office", title: "Seven forty", end: "said",
    lines: [L.hollings("Seven forty."), see("It is a long while before anything else."), L.hollings("The man upstairs wants it through you. Every down. I want to be here in January. January is December.")],
    choices: [
      a("me", "Give it to me.", [see("He writes a time."), L.hollings("All right.")]),
      a("others", "Use the others.", [L.hollings("Which. Name them by Wednesday.")]),
      a("want", "What do you want?", [see("A very long look."), L.hollings("Nobody's. Practice is at nine.")]),
    ],
  }),
  scene("face.cardboard", ch("turn", { role: ["star"], team: ["winning"] }), () => true, {
    place: "locker", title: "The you",
    lines: [{ who: "A man from the stadium", t: "We need you to approve the you." }, see("He is carrying a cardboard you. It has somebody else's arms.")],
    choices: [
      a("arms", "Those aren't my arms.", [{ who: "A man from the stadium", t: "They're better arms. People liked them." }]),
      a("where", "Where's it going?", [{ who: "A man from the stadium", t: "Everywhere. Banks. One dentist." }]),
      a("line", "Can the line be in it?", [{ who: "A man from the stadium", t: "The linemen don't test well." }, see("Behind you, a lineman sits down slowly.")]),
    ],
  }),
  scene("face.bank", then, all(L.seen("nfl.face.cardboard"), L.friendOk), { kind: "phone", title: "At the bank", end: "flat", lines: [L.friend("i'm standing next to you at the bank. you're very flat")] }),
  scene("sheet.number", ch("turn", { role: ["starter"] }), () => true, {
    place: "office", title: "The number on the sheet", end: "told",
    lines: [L.gm((n) => `You're good. You're also ${n.save.player.age}. There's a man on the list who is cheaper and nearly you.`), L.gm("Tell me the difference. Briefly.")],
    choices: [
      a("week", "I'm here every week.", [see("He checks."), L.gm("You are. Annoying.")]),
      a("watch", "Watch me Sunday.", [L.gm("I watch all of them. It's the trouble.")]),
      a("nearly", "Nearly isn't me.", [see("He writes \"nearly\" and looks at it."), L.gm("Nearly's how we pay for the roof.")]),
    ],
  }),
  scene("room.alarm", ch("turn", { role: ["starter"], team: ["losing"] }), L.lostRow(3), {
    place: "tunnel", title: "The players' lot", end: "quiet",
    lines: [see("A car alarm. Nobody moves to stop it."), { who: "A teammate", t: "Somebody ought to say something. You're somebody now." }],
    choices: [
      a("meet", "Call a players' meeting.", [see("Nine come. One brings a sandwich."), iff(L.crandallHere, L.crandall("Is this the meeting about meetings?")), see("It's short and, on the whole, all right.")]),
      a("play", "I'll just play.", [{ who: "A teammate", t: "That's what the last one said. He played great." }]),
      a("alarm", "Turn off the alarm.", [see("It was his car."), { who: "A teammate", t: "Leadership." }]),
    ],
  }),
  scene("second.column", ch("turn", { role: ["bench"] }), (n) => !L.cut(n), {
    place: "office", title: "The second column", end: "told",
    lines: [L.mulgrew("Have we dropped?"), see("You have."), L.mulgrew("We have. We don't love it. What are we going to do on Sundays?")],
    choices: [
      a("ready", "Be ready.", [L.mulgrew("Ready how? Show us on Wednesday, not on your face."), iff(L.crandallHere, L.crandall("Neighbor. It's not a bad view. Don't get used to it."))]),
      a("special", "Play special teams.", [L.mulgrew("We'd run down under a kick?"), see("He is moved. He writes it.")]),
      a("why", "I want a reason.", [L.mulgrew("So do we."), see("He really does.")]),
    ],
  }),
  scene("tuesday.six", ch("summer", { role: ["bench"] }), () => true, {
    place: "home", title: "Tuesday",
    lines: [see("The phone on the table at six in the morning. Nobody calls till nine. Your parent calls at seven."), L.parent("Is it today? I've cooked as if it's today.")],
    choices: [
      a("off", "Get off the line.", [L.parent("Yes. Yes."), see("The line stays open.")]),
      a("maybe", "It might not be me.", [L.parent("Then I've cooked for somebody.")]),
    ],
  }),
  scene("tuesday.after", then, all(L.seen("nfl.tuesday.six"), L.since("nfl.tuesday.six", 1)), {
    place: "locker", title: "Nine o'clock", end: "known",
    lines: [...firstOf("what",
      { who: "A man you have never met", t: "Coach wants to see you. Bring your tablet.", if: L.cut },
      see("Harold walks past without looking at your locker. That's how you know.")),
      iff(L.cut, see("He carries it for you, which is the worst part.")), iff(L.cut, L.sut("Run. Every day."))],
  }),
  // ---- C. Crandall, Sut, Tull
  scene("roof.still", who("crandall", "summer"), L.crandallHere, {
    place: "home", title: "Half a roof", end: "done",
    lines: [L.crandall("They offered me the small number again. I've got half a roof and half a knee. Hold the ladder.")],
    choices: [
      a("small", "Was it very small?", [L.crandall("You could read it from here, and I'm not opening it.")]),
      a("camp", "Come to camp.", [L.crandall("I'm coming to camp. That's the small number. That's what it's for.")]),
      a("hold", "Hold the ladder.", [see("This time he goes up it.")]),
    ],
  }),
  scene("roof.sofa", who("crandall", "summer"), L.crandallGone, {
    place: "home", title: "The sofa", end: "done",
    lines: [L.crandall("I watch you on the television now. You're late off the snap. I yelled. My wife says I'm not allowed to yell.")],
    choices: [
      a("late", "Was I late?", [L.crandall("No. I wanted to yell.")]),
      a("camp", "Come to camp.", [L.crandall("As what?"), see("A long silence."), L.crandall("As what, though.")]),
      a("hold", "Hold the ladder.", [see("He goes up it, for once.")]),
    ],
  }),
  scene("sofa.sideline", who("crandall", "open"), all(L.chose("nfl.roof.sofa", "camp"), L.crandallGone), {
    place: "tunnel", title: "We", end: "card",
    lines: [see("Crandall, on the sideline, in a team polo a size too small."), L.crandall("I say \"we\" now. Hear that? Mulgrew's catching."), L.crandall("We are late off the snap, neighbor.")],
    choices: [
      a("sofa", "You said that on the sofa.", [L.crandall("I was paid nothing on the sofa.")]),
      a("are", "We are.", [see("He is moved, and hides it in a sandwich bag with a card in it.")]),
    ],
  }),
  scene("august.again", who("sut", "summer"), L.sutOn, {
    place: "home", title: "Fifth August",
    lines: [see("Sut, in a car with everything he owns."), L.sut("Fifth August. Same notebook."), L.sut("If I'm still on a team in October I'm going to rent a real place. With a lease. Don't say anything.")],
    choices: [
      a("say", "Say it, then.", [L.sut("A lease."), see("He says it again, to hear it.")]),
      a("stay", "Stay with me till October.", [L.sut("Is there parking."), see("There is.")]),
      a("write", "What did you write today?", [L.sut("Forty-one. Forty-one of mine, sixty of yours. I still count yours.")]),
    ],
  }),
  scene("august.lease", who("sut", "turn"), all(L.seen("nfl.august.again"), L.sutOn, (n) => L.week(n) >= 5), {
    place: "home", title: "The key", end: "leased",
    lines: [see("Sut holds up a key and says nothing for a while."), L.sut("There's one window. It looks at a wall. It's my wall till June.")],
    choices: [
      a("june", "Till June?", [L.sut("It's a lease. They end. Everything says when it ends except my job.")]),
      a("chair", "Bring a chair.", [see("He sits on it, offers it to you, then takes it back.")]),
    ],
  }),
  scene("van.notebooks", who("sut", "any"), L.sutCut, {
    place: "home", title: "The van with his things", end: "left",
    lines: [L.sut("I'm leaving the notebooks with Lou. Four. Don't read them."), L.lou("I've read one. It's mostly you.")],
    choices: [
      a("go", "Keep going.", [L.sut("Till when? Give me a month and I will.")]),
      a("stop", "Stop now.", [see("A long blink."), L.sut("You'd know how to say it, would you.")]),
      a("call", "I'll call somebody.", [L.sut("Call who?")]),
    ],
  }),
  scene("promoted.phone", who("tull", "open"), all(L.tullOn, (n) => L.tullStarts(n) !== L.iStart(n)), {
    kind: "phone", title: "Emory Tull", end: "called",
    lines: [...firstOf("who",
      L.tull("I've been given the job. I wanted to tell you before the television. The television told you. I mean that nicely, about the television.", { if: L.tullStarts }),
      L.tull("I hear you're starting. I've sent two bottles. One's for you to break."))],
    choices: [
      a("well", "Well done.", [L.tull("Thank you."), see("A silence he fills."), L.tull("I don't sleep on Saturdays now. Is that usual?")]),
      a("hurt", "Don't get hurt.", [L.tull("I wouldn't. Not while you're watching.")]),
      a("mail", "Let it go to voicemail.", [L.tull("Understood. Very busy. Me too, as it turns out.")]),
    ],
  }),
  scene("across.before", who("tull", "turn"), all(L.playsTull, L.fit), {
    kind: "faceoff", when: "before-game", place: "tunnel", title: "Across, the second time",
    lines: [L.tull("It's on again. I have it written, you and me. Do you keep it?")],
    choices: [
      a("no", "I don't keep it.", [L.tull("No. You'd have people.")]),
      a("yes", "I keep it.", [L.tull("You do keep it."), see("He is very happy.")]),
    ],
  }),
  scene("across.after", then, L.just("nfl.across.before"), {
    must: true, when: "after-game", place: "tunnel", title: "After Tull", end: "shook",
    lines: [...firstOf("how",
      L.tull("One of us should have been out there.", { if: not(L.played) }),
      L.tull("I'm going to go and be sick, very quietly.", { if: L.won }),
      L.tull("I'm sorry. I'm not. I'm a bit sorry."))],
  }),
  // ---- D. games that count
  scene("short.before", ch("end"), all(L.sutOn, L.fit, (n) => L.week(n) >= 8), {
    when: "before-game", place: "locker", title: "Fourth and short",
    lines: [see("Sut is retying a shoe that is tied."), L.sut("If it comes to the end. If they put me in at the end."), see("He stops."), L.sut("Nothing. Shoe."),
      byJob(see, { qb: "The last throw may be yours to give: to him, or to the man who's open.", rb: "The goal line may be yours to give: you, or tell the caller Sut.", wr: "The last one is drawn for you. You could say his name instead.", db: "You could come off so he has the last series.", front: "You could come off so he has the last series." })],
    choices: [
      a("him", "Give it to him.", [L.sut("I didn't ask. I want that written down. I'll write it.")]),
      a("keep", "Keep it.", [L.sut("Course. I'd keep it. Shoe's fine now.")]),
    ],
  }),
  scene("short.after", then, L.just("nfl.short.before"), {
    must: true, when: "after-game", place: "locker", title: "On the bus", end: "rode",
    lines: [...firstOf("how",
      L.sut("I was there. That's in the book. I was there at the end.", { if: L.won }),
      L.sut("I'd have dropped it."))],
  }),
  scene("january.first", ch("end", { team: ["winning"] }), all(L.playoffs, L.fit), {
    kind: "phone", when: "before-game", title: "Your parent",
    lines: [L.parent("If you win, is there another one? If you lose, do you come home?")],
    choices: [
      a("yes", "Yes, and yes.", [L.parent("Then I'll do the big rice, and it'll keep.")]),
      a("sound", "Watch it with the sound on. Once.", [see("A very long pause."), L.parent("I'll have it on for the first bit.")]),
    ],
  }),
  scene("january.after", then, L.just("nfl.january.first"), {
    kind: "phone", must: true, when: "after-game", title: "After", end: "watched",
    lines: [...firstOf("how",
      L.parent("I had the sound on. It's a lot of shouting.", { if: all(L.won, L.chose("nfl.january.first", "sound")) }),
      L.parent("I turned it off before. I knew from your walk.", { if: all(not(L.won), L.chose("nfl.january.first", "sound")) }),
      L.parent("The big rice kept. That's all I'm saying.", { if: L.won }),
      L.parent("Come home when they let you. There's rice."))],
  }),
  scene("drafted.film", ch("turn"), all(L.seen("nfl.drafted.camp"), L.vickeryHere, (n) => L.week(n) >= 6), {
    place: "office", title: "Film of the drafted man", end: "taught",
    lines: [see("He is on the screen, very good."), { who: "The new caller", t: "Do we know who taught him that?" }, see("The rookie points at you.")],
    choices: [
      a("once", "I showed him once.", [...firstOf("who", L.crandall("Once. You want to show him less.", { if: L.crandallHere }), L.mulgrew("Once. Do we want to show him less?"))]),
      a("anyway", "He'd have got it anyway.", [{ who: "The rookie", t: "I wouldn't." }, see("He means it, which is the trouble.")]),
    ],
  }),
  scene("body.long", ch("any", { is: ["hurt"] }), L.hurtFor(5), {
    place: "training", title: "Old friend or new", end: "told",
    lines: [L.mari("Good morning. Old friend or new?"), L.mari("You're going to tell me it's better than it is. I'm saying so now to save us Thursday.")],
    choices: [
      a("worse", "It's worse than I said.", [see("She sits down, which she never does."), L.mari("Right. Thank you. Right.")]),
      a("back", "Get me back soon.", [L.mari("Get you back as what?")]),
      a("upstairs", "Does the man upstairs know?", [L.mari("He knows a knee. He doesn't know yours.")]),
    ],
  }),
  // ---- E. people, between games
  scene("tires.saturday", who("friend", "turn"), all(L.chose("nfl.tires.job", "take", "road", "work"), L.justNow(3, "game.loss")), {
    kind: "phone", title: "Smelling of rubber",
    lines: [L.friend("i swapped a saturday. don't ask what i gave him"), L.friend("i watched it. you were bad"), L.friend("i'm allowed, i've got a job")],
    choices: [
      a("never", "You've never said that.", [L.friend("i've thought it. loads")]),
      a("know", "I know.", [L.friend("ok good. chips?")]),
      a("easy", "Easy for you.", [see("A long typing bubble."), L.friend("yeah. it is a bit. that's why i got it")]),
    ],
  }),
  scene("lot.play", town("grounds", "any"), () => true, {
    place: "home", title: "The Lot",
    lines: [see("Hard ground, one bent post, Junie and nine smaller."), L.junie("You can play but you can't be you.")],
    choices: [
      a("who", "Who am I, then?", [L.junie("A lineman."), see("You are a lineman for an hour.")]),
      a("why", "Why not?", [L.junie("Because he's you."), see("A child with your number in felt pen."), L.junie("He's been you since Christmas.")]),
    ],
  }),
  scene("lot.sign", then, L.seen("nfl.lot.play"), {
    place: "home", title: "Before you go", end: "done",
    lines: [iff(L.chose("nfl.second.column", "special"), L.junie("My uncle says you run down under kicks. Is that real? Do the run.")), L.junie("There's a sign on the fence. My mom read it and went quiet."), see("It has a picture of apartments and a family smiling at them.")],
  }),
  scene("board.resting", town("stand", "any", { is: ["benched"] }), L.ever("benched"), {
    place: "home", title: "Lou, twice", end: "chalked",
    lines: [L.lou("I can't sell you right now. People point at it and then they order the soup.")],
    choices: [
      a("down", "Just take it down.", [L.lou("I don't take things down. I'll put a line under it."), see("He chalks: resting.")]),
      a("sut", "Put Sut up there.", [L.lou("What's Sut ever done twice?"), see("You think."), L.lou("He turns up, I'll give him that. Fine, the Turned Up, on rye.")]),
    ],
  }),
  scene("money.call", ch("summer"), (n) => !L.cut(n), {
    place: "home", title: "Three of them", end: "done",
    lines: [L.agent("Three of them. One pays most, one plays you most, one is here."), L.agent("Don't answer today. That's my one don't. Have I used it?")],
    choices: [
      a("money", "Money.", [L.agent("Good. Honest."), iff(L.chose("nfl.van.notebooks", "call"), L.agent("And tell them about your friend while they're fond of you."))]),
      a("snaps", "Snaps.", [L.agent("At your age?"), see("A pause."), L.agent("All right. At your age.")]),
      a("here", "Here.", [L.agent("They know you want here. It's on page nine, with the price.")]),
      a("today", "Sign today.", [see("Your agent puts both hands flat."), ...firstOf("today", L.agent("I'll say the bad one now.", { if: L.boothOne }), L.agent("Today is the day they hope you'll say that."))]),
    ],
  }),
  scene("night.off", who("friend", "turn", { team: ["losing"] }), all(L.friendOk, any(L.lostRow(2), L.hurtFor(3))), {
    place: "home", title: "The night off", end: "done",
    lines: [see("Nobody can think of anything. Your parent's containers, your friend asleep on the floor, Sut reading the back of a cereal box, the television on mute."), L.sut("Is this what people do?")],
    choices: [
      a("sound", "Put the sound on.", [L.parent("What are you watching that for.")]),
      a("leave", "Leave it.", [see("You watch a man mend a boat for two hours. It is the best night of the season.")]),
    ],
  }),
  scene("tires.seat", who("friend", "any"), all(L.chose("nfl.tires.job", "take", "road", "work"), L.friendOk, (n) => L.week(n) >= 3), {
    kind: "phone", title: "A better seat", end: "sat",
    lines: [L.friend("i've moved. better seat. i paid for it with tires"), L.friend("there's a man next to me wearing you. he says you're finished"), L.friend("what do i do")],
    choices: [
      a("nothing", "Nothing.", [L.friend("too late")]),
      a("know", "Tell him you know me.", [L.friend("i did. he says HE knows you. he was at your school. he wasn't")]),
    ],
  }),
  scene("cuts.signature", town("barber", "any"), L.justNow(3, "game.win", "game.big"), {
    place: "home", title: "Fresh Cuts", end: "signed",
    lines: [L.barber("Sit down and hold this for me."), ...firstOf("him", L.two("I always said it, from day one!", { if: has("tape.shop-sheet", "tape.shop-three") }), L.two("Nah, that's still not him. He's put weight on someplace else.")), L.barber("My nephew wants a signature. He doesn't care whose, but he asked for Tull.")],
    choices: [
      a("tull", "Sign it \"Tull.\"", [L.barber("Aw, see, that's nice of you.")]),
      a("own", "Sign your own name.", [L.barber("Eh, he'll live.")]),
    ],
  }),
  // ---- F. the end of a season
  scene("bags.again", ch("end"), L.over, {
    place: "office", title: "Black bags, again", end: "done",
    lines: [L.mulgrew("Did we do enough?"), see("Somebody's locker is bare. It is a man whose first name you never learned, and Harold is pulling off the tape."), L.harold("I only do the tape."), see("A long while."), L.harold("I do both ends of it.")],
  }),
  scene("painted.year", town("wall", "summer"), () => true, {
    place: "home", title: "Another panel", end: "done",
    lines: [L.painter("I only paint what happened, so tell me what happened.")],
    choices: [
      a("win", "Paint January.", [L.painter("One January, yeah. I can do one.")], { if: L.ever("title") }),
      a("tull", "Paint me and Tull.", [L.painter("Two of you up there? He's gonna want to look neater.")], { if: L.seen("nfl.across.after") }),
      a("tires", "Paint the tire place.", [L.painter("Tires are all circles, man. That's extra work.")], { if: L.seen("nfl.tires.job") }),
      a("leave", "Leave it blank.", [L.painter("Blank's fine. Just know it's still gonna be a wall.")]),
    ],
  }),
  scene("stool.trunk", ch("end"), L.seen("nfl.drafted.camp"), {
    place: "home", title: "Your trunk", end: "done",
    lines: [{ who: "The rookie", t: "Why do you have a stool in your car?" }],
    choices: [
      a("mans", "It was a man's.", [{ who: "The rookie", t: "Is he dead?" }, see("Your phone: Crandall, a picture of a finished roof.")]),
      a("take", "Take it in.", [see("Monday it is in front of your own locker. You know what that means.")]),
      a("leave", "Leave it.", [see("It stays in the trunk. It rattles on every corner."), you("It's fine there.")]),
    ],
  }),
];
