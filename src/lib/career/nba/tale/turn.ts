/**
 * Career story · Basketball, chapter 5, "The Turn": hurt, traded or a long bad stretch, who still calls, and the ground under the Cage. Written from BB Players/STORY-CHAPTER-5.md,
 * line by line; a fact the game doesn't have keeps its scene waiting.
 */
import type { CareerSave } from "../../contract";
import { opensNext, seasonOf } from "../../tale/season";
import type { Moment, TaleNow, TalePack, Test } from "../../tale/types";
import { BARBER, bell, by, chose, dell, dellHere, dez, DEZ, door, echo, hurt, junie, JUNIE, just, lou, losing, over, PAINTER, par, PARENT, pike, PIKE, pts, quade, QUADE, quietly, renner, RENNER, scene, season, seen, since, summer, sunny, SUNNY, tagsOf, talks, TAPE, tay, THEN, vance, VANCE, won } from "./kit";
import { chair, chapterIs, club, dezNear, homeClub, just as filed, L, nowAvg, ofBest, rennerHere, rennerOut, seasonsAvg, slump, sunnyHere, sunnyTeam, thisYear } from "./league";
import { act as narr, all, any, first, LOU, mark, near, not, note, pick, rate, say, TAY, W } from "./read";
import { nameDoors } from "./name";
import { BELL, game, worldOf } from "./world";

const { part, person, town } = tagsOf("turn", "again", "last");
/** The court's own story runs over the chapters around this one. */
const GROUND = ["name", "turn", "again", "last"] as const;
const MAN = "A man with a brochure", RADIO = "A radio man", CHAIRWOMAN = "The chairwoman", NAME5 = (n: TaleNow) => n.save.player.last;
const man = by(TAPE), brochure = by(MAN), head = by(CHAIRWOMAN), painter = by(PAINTER), barber = by(BARBER);
/** Hurt for a long time, this season. */
const down: Test = (n) => hurt(25)(n) && filed(14, "injury")(n);
/** Traded without having asked. */
const unasked: Test = (n) => thisYear("trade")(n) && !n.save.facts.some((f) => f.k === "trade.ask" && (f.s ?? 0) >= W(n).season - 1);
const benched: Test = (n) => W(n).pro?.starter === false && n.save.facts.some((f) => f.k === "benched" && (f.s ?? 0) >= W(n).season - 1);
/** The chapter's turn has come, whichever it is, and one of its first scenes has been told. */
const turned: Test = any(seen("shoe.floor"), seen("gaspump.gas"), seen("smallnumbers.shop"));
/** The same without a scene for it yet: a trade, a bad stretch, his place gone, weeks out. */
const low: Test = any(turned, slump, benched, thisYear("trade", "injury"));
const ground: Test = any(mark("ground-pay"), mark("ground-play"), mark("ground-name"));
/** He counts for the hall: paid; or the night was played; or the court stays on the ground and the man with the tape has shot one. */
const stands: Test = any(mark("ground-pay"), all(mark("ground-play"), seen("bulbs.night")), all(mark("on-the-ground"), mark("tape-shot")));
const losingClub: Test = (n) => { const h = W(n).lg.hist?.slice(-2) ?? [], t = homeClub(n); return t !== undefined && h.length === 2 && h.every((x) => { const r = x.rec?.[t]; return !!r && r[0] < r[1]; }); };
/** So many seasons have ended since. */
const ended = (id: string, k: number): Test => (n) => { const x = n.tale.seen[`nba.${id}`]; return !!x && n.save.facts.filter((f) => f.k === "season.over" && f.at > x.at).length >= k; };
const lastOfIt: Test = (n) => { const d = seasonOf(n.tale); return !!d && d.ch === "turn" && opensNext(n.save, d); };
const second: Test = (n) => { const d = seasonOf(n.tale), at = d?.th["nba.rect"]; return !!d && at !== undefined && d.n > at; };
/** The first game after the injury; the first good one after the slump; the old building after the trade. */
const oldPlace: Test = (n) => { const l = L(n), w = W(n).tale?.went; return !!l?.next && !!w && l.next.opp === w.from && !l.next.home && w.s >= W(n).season - 1; };

export const TURN_MOMENTS: Moment[] = [
  // ================================================================ A. the turn
  scene("shoe", "floor", "talk", "between", part(["open", "turn", "end"], { day: true, is: ["hurt"] }), all(down, any(sunnyHere, dellHere)), {
    place: "tunnel", must: true,
    lines: [
      narr("They're wheeling you down the tunnel on your back. Somebody's holding your shoe."),
      ...first("who", sunny("Hey, hey, look at me. I got your shoe. Are you okay? Don't look at your leg.", sunnyHere), dell("Coach said stay with you, so I'm staying. Do I give the doctor the shoe or what?")),
    ],
    choices: [
      pick("bad", "\"Tell me. How bad is it?\"", [...first("a", sunny("I don't know, man! I'm not the guy. There's a doctor guy, he's coming, he's running.", sunnyHere), dell(echo("I don't know! There's a doctor guy, he's coming.")))], [near(1, SUNNY)]),
      pick("call", "\"Can you call home for me?\"", [...first("a", sunny("Yeah, yeah, it's ringing. Hi! It's me. No, he's okay. I mean he's talking. Here, talk.", sunnyHere), dell(echo("It's ringing. Okay, it's still ringing.")))], [near(1, PARENT)]),
      pick("hold", "\"Don't you let go of that shoe.\"", [...first("a", sunny("Never, man. They can bury me with it.", sunnyHere), dell(echo("Never, man.")))], [near(2, SUNNY)]),
    ],
  }),
  scene("shoe", "lid", "phone", "between", THEN, since("shoe.floor", 1), {
    must: true, end: "sat",
    lines: [narr("That night your parent calls, and for a while doesn't say anything."), par("I saw it on the TV. I turned it off, I turned it back on. How's the leg?")],
    choices: [
      pick("right", "\"I'm okay. Really.\"", [par("Don't do that. You sound just like me. How bad does it hurt?")], [near(-1, PARENT)]),
      pick("scared", "\"I'm scared.\"", [narr("The tap shuts off."), par("Okay."), narr("You hear a chair scrape."), par("Okay, baby. I'm sitting down. I've got all night.")], [near(3, PARENT), note("true-one")]),
      pick("eat", "\"Did you eat tonight?\"", [narr("It gets quiet again."), par("...No. I didn't.")], [near(2, PARENT)]),
    ],
  }),
  scene("gaspump", "gas", "phone", "between", part(["summer", "open", "turn", "end"], { day: true }), all(filed(1, "trade"), unasked, (n) => W(n).tale?.went?.from === homeClub(n) && chair(n).pf === undefined), {
    must: true, hush: ["all.pro.trade"], end: "gone",
    lines: [
      narr("Mr. Pike's on the phone, calling from a gas pump."), pike("First of all, thank you. For everything, and I do mean the whole list of things."),
      pike((n) => `You're gonna love the ${club(n, W(n).tale?.went?.to)}. They've had a really hard few years, and they are so ready to share that with you.`),
    ],
    choices: [
      pick("awning", "\"I put a name on your awning, man.\"", [pike("Well, I believe that was a sandwich vendor.")], [rate(-1, PIKE)], seen("awning.up")),
      pick("why", "\"Why me?\"", [narr("You hear paper shuffling."), pike("Honestly? Your number was sitting next to some other numbers.")], [near(-1, PIKE)]),
      pick("hang", "Just hang up.", [narr("He sends a fruit basket to your old address.")], [near(-2, PIKE)]),
    ],
  }),
  scene("smallnumbers", "shop", "talk", "between", part(["turn", "end"]), all(season, slump), {
    place: "home", end: "sat",
    lines: [
      narr("The shop's closed. You're in chair two."), barber("Relax, I'm not cutting. Just sit."), barber("They argued about you till nine o'clock, and chair three finally won one. First time since the flood."),
    ],
    choices: [
      pick("say", "\"Okay, what did he say?\"", [barber("He said you shoot like you're asking permission.")], [near(1, LOU)]),
      pick("cut", "\"Just cut it all off.\"", [barber((n) => `No way. You're at ${Math.round(nowAvg(n) ?? 0)} a night, you shave your head now, they're gonna say you lost it.`)], [near(1, LOU)]),
      pick("sit", "\"Can I just sit here a while?\"", [narr("He turns the radio down low and sweeps around your feet.")], [near(2, LOU), note("after-nine")]),
    ],
  }),
  scene("expert", "sock", "talk", "between", person(SUNNY, ["open", "turn", "end"]), all(season, any(slump, benched), sunnyHere), {
    place: "bus", end: "ate",
    lines: [
      narr("Road trip, hotel hallway. Sunny's standing there in one sock."), sunny("Okay, listen. I'm the expert on this. I've been terrible in like four time zones."),
      sunny("So rule one, don't watch yourself. Rule two, man, I forgot rule two. But rule three is eat with somebody!"),
    ],
    choices: [
      pick("eat", "\"Then come eat with me.\"", [sunny("Obviously! That was the whole point of the rule. I made it up for me.")], [near(2, SUNNY)]),
      pick("not", "\"I'm not playing that bad.\"", [sunny("Okay, sure, you're great. So come eat with me 'cause you're so great.")], [near(-1, SUNNY)]),
      pick("how", "\"How did you get through it?\"", [narr("He thinks about it, which for him takes a long time."), sunny("I don't know, somebody kept throwing me the ball anyway."), sunny("That was you, by the way. In case you didn't know.", mark("corner"))], [near(2, SUNNY)]),
    ],
  }),

  // ================================================================ B. who still calls
  scene("missed", "calls", "phone", "between", part(["turn", "end"]), all(any(season, over), any(turned, benched, thisYear("trade"))), {
    end: "listed",
    lines: [
      narr((n) => `${30 + (n.save.seed % 24)} calls the first week. Three by week four. You can read the whole list without scrolling.`),
      vance("Is this a good time? Is there a good time? You know what, I'll try you Friday."), dez("I'm not calling about anything. I just wanted you to know that."), bell("you didn't play. i just wrote a dash", all(talks, seen("shoe.floor"))),
    ],
    choices: [
      pick("vance", "Call Vance back.", [vance("Wait, you called me back? Nobody calls me back. Okay, this is great.")], [near(2, VANCE), note("called-vance")]),
      pick("dez", "Call Dez.", [dez("Oh! I wasn't ready for you. Hang on, let me sit down first.")], [near(2, DEZ), note("called-dez")]),
      pick("bell", "Call Bell.", [bell("its not a zero. i left it so i can fill it in")], [near(2, BELL), note("called-bell")], all(talks, seen("shoe.floor"))),
      pick("over", "Flip the phone over.", [narr("It buzzes on the table two more times, then quits.")], [near(-1, VANCE)]),
    ],
  }),
  scene("ceiling", "nearby", "talk", "between", person(TAY, ["open", "turn", "end"]), all(low, any(mark("unpaid"), mark("tay-key"))), {
    place: "home", end: "thursday",
    lines: [narr("A knock. It's Tay, who walks right past you and lies down on your floor."), tay("Don't."), tay("I was in the area."), narr("The rec center is clear across town.", mark("tay-key"))],
    choices: [
      pick("thanks", "\"Thanks for coming over.\"", [tay("Shut up."), tay("Your ceiling is so boring."), tay("How do you stand looking at it?")], [near(2, TAY), note("thursdays")]),
      pick("company", "\"I'm not much fun right now.\"", [tay("You weren't that fun before.")], [near(1, TAY), note("thursdays")]),
      pick("work", "\"Don't you have work?\"", [tay("Okay."), narr("An hour later, still on your floor:"), tay("Going.")], [near(1, TAY)]),
    ],
  }),
  scene("junior", "half", "phone", "between", person(RENNER, ["turn", "end"]), all(low, rennerOut), {
    end: "called",
    lines: [
      narr("A voice you know, echoing around some gym."), renner("Hey, it's me. It's, you know. Me."), renner("So I've got a junior team now. Nine of 'em. Twelve. None of them listen either."),
      renner("You took half a step back out there. So give me the other half, you know?", chose("coach.house", "me")),
    ],
    choices: [
      pick("lot", "\"That's a lot to ask.\"", [renner("Yeah. It is. Start with the part that keeps you up.")], [near(2, RENNER), note("renner-called")]),
      pick("fine", "\"I'm good, coach. Really.\"", [renner("Okay. Go lift, then."), narr("He waits a second."), renner("That was a joke. I practiced it in the car.")], [near(1, RENNER), note("renner-called")]),
      pick("come", "\"Why don't you come see me?\"", [renner("I've got these kids till June. July. Early July.")], [near(2, RENNER), note("renner-called")]),
    ],
  }),
  scene("twoos", "done", "talk", "between", part(["turn", "end"]), all(season, low, mark("room"), dellHere, sunnyHere), {
    place: "locker", end: "no",
    lines: [say(RADIO, "Are you finished?"), narr("Before you can answer him, somebody else does."), dell("No, he's not finished! Ask me! I'm the one he stays late with."), sunny("Put down that I said no. Write it real big, two O's.")],
    choices: [
      pick("paid", "\"Man, they get paid to say that.\"", [sunny("We do NOT get paid! I checked. I asked somebody.")], [near(2, SUNNY)]),
      pick("quiet", "Don't say a thing.", [narr("Dell's still going by the time you get to your car.")], [near(1, SUNNY)]),
    ],
  }),

  // ================================================================ C. the ground
  // (A year after the man with the tape said "till spring after next".)
  scene("rect", "sign", "talk", "between", { ...town("grounds", ["summer", "open", "turn", "end"], { day: true }), chapter: GROUND }, any(chapterIs("turn", "again"), all(seen("rectangle.tape"), ended("rectangle.tape", 1))), {
    place: "gym",
    lines: [
      narr("The Cage. There's a board on the fence with a date on it."), lou("So you've got thirty days to say something. After that they say it for you, I guess."), narr("Junie, older now, is holding the gate open."),
      // (She was by the fence when he said it was just a court. Then she doesn't ask.)
      junie("Are you gonna say something? 'Cause people keep asking me if you are.", not(mark("just-a-court"))),
    ],
    choices: [
      pick("pay", "\"I'll pay for the land.\"", [junie("Can you even do that? Like, is that a thing a person can just do?")], [near(2, JUNIE), note("ground-pay")]),
      pick("play", "\"Let's play for it. One night, right here.\"", [lou("Okay, then I'm gonna need a lot more fish.")], [near(3, JUNIE), note("ground-play")]),
      pick("name", "\"I'll put my name on it.\"", [lou("So then it's your fence now.")], [near(1, LOU), note("ground-name")]),
      pick("not", "\"Not this year. I can't.\"", [junie("...Okay."), narr("She lets go of the gate.")], [near(-3, JUNIE)]),
    ],
  }),
  scene("deed", "key", "talk", "between", { ...town("grounds", ["open", "turn", "end"], { day: true }), chapter: GROUND }, all(mark("ground-pay"), since("rect.sign", 4)), {
    place: "office", end: "signed",
    lines: [narr("A lawyer's table. Vance showed up anyway."), vance("Do you really wanna own a basketball court? Does anybody? Who fixes it when it cracks? Who's got the key?")],
    choices: [
      pick("me", "\"Yeah. I do.\"", [vance("Okay, then tell me that in June, when you're not in a mood.")], [rate(1, VANCE)]),
      pick("town", "\"Just give it to the town.\"", [vance("Give it away? With no name on it or anything?"), narr("She writes that down very, very slowly.")], [near(1, VANCE), near(2, JUNIE)]),
      pick("tay", "\"Let the rec center keep the key.\"", [tay("Me."), tay("Oh no."), tay("Okay.")], [near(3, TAY)]),
    ],
  }),
  scene("bulbs", "night", "talk", "between", { ...town("grounds", ["summer", "open", "turn", "end"], { day: true }), chapter: GROUND }, all(mark("ground-play"), any(summer, over), since("rect.sign", 2)), {
    place: "gym", end: "played",
    lines: [
      narr("It's summer, there are strings of bulbs up, and the whole street's sitting on crates."), bell("i came. it doesn't count. okay i'm counting it", talks), sunny("I'm selling wristbands! They're hair ties, but nobody's complained yet.", (n) => chair(n).nt !== -1),
      narr("You sit on a crate by the gate with your leg propped up and keep score on Lou's board.", hurt(1)),
    ],
    choices: [
      pick("last", "\"Play till there's one man left.\"", [narr("It goes way past midnight. Even the garage people stick around.")], [near(2, LOU)]),
      pick("junie", "\"Junie can take my spot.\"", [narr("She's already tying her shoes.")], [near(3, JUNIE)]),
    ],
  }),
  scene("napkins", "garage", "talk", "between", { ...town("grounds", ["open", "turn", "end"], { day: true }), chapter: GROUND }, all(mark("ground-name"), since("rect.sign", 4)), {
    place: "office", end: "printed",
    lines: [brochure((n) => `We love it! Picture this: the ${NAME5(n)} Garage, with a court right up on the roof. Still a rectangle, just higher.`)],
    choices: [
      pick("stays", "\"No. The court stays on the ground.\"", [narr("He stares at his tape measure for a while."), brochure("Okay, but that's twelve fewer parking spots.")], [near(2, JUNIE), note("on-the-ground")]),
      pick("roof", "\"Sure, the roof works.\"", [narr("Junie, a while later:"), junie("So there's an elevator, and you need a card to use the elevator. I don't have a card.")], [near(-2, JUNIE)]),
      pick("off", "\"Take my name off it.\"", [brochure("Honey, it's already printed."), narr("She thinks."), brochure("It's even on the napkins.")], [near(1, LOU)]),
    ],
  }),
  scene("measured", "bench", "talk", "between", { ...town("grounds", ["open", "turn"], { day: true }), chapter: GROUND }, all(second, not(seen("hall.town"))), {
    place: "gym", end: "ate",
    lines: [
      narr("The man with the tape measure is eating lunch on your bench by the fence."), man("I measured a playground on Tuesday, and this little girl helped me by holding the other end."),
      man("I'm not saying anything. I'm just saying she held it real straight."),
    ],
    choices: [
      pick("shoot", "\"You wanna take a shot?\"", [narr("He misses by a mile, and you can tell he knows exactly how far.")], [near(1, LOU), note("tape-shot")]),
      pick("lunch", "\"Go finish your lunch.\"", [man("Lou made it. He put in exactly what you like.")], [near(1, LOU)]),
    ],
  }),

  // (Two losing years in a row at the club he runs: his name comes off the door. Nobody says a word about it, until he calls.)
  scene("candor", "door", "moment", "event", null, all(summer, chapterIs("name", "turn", "again"), (n) => chair(n).pf === undefined && losingClub(n)), { must: true, lines: [], do: [door("pike-year")] }),

  // ================================================================ D. coming back
  scene("dash", "back", "faceoff", "before-game", part(["open", "turn", "end"], { day: true }), all(season, any(all(seen("shoe.lid"), not(hurt(1)), since("shoe.lid", 2)), all(seen("smallnumbers.shop"), (n) => { const g = (W(n).pro?.grades ?? []).slice(-1)[0]; return since("smallnumbers.shop", 3)(n) && (g ?? 0) >= 80; }), all(seen("gaspump.gas"), oldPlace))), {
    place: "tunnel", must: true, do: [door("note:First night back")],
    lines: [
      narr("Renner's in row three, wearing another team's colors, maybe on purpose.", mark("renner-called")),
      ...first("who",
        dez("Don't go out there trying to prove something. It's exhausting to watch.", mark("called-dez")), vance("Did you sleep at all? You didn't, did you?", mark("called-vance")), narr("Bell's up in the stands with the notebook shut on his knee.", mark("called-bell")),
        narr("And there's your parent, coming in through the wrong door.")),
      sunny("I brought you your shoe!", all(seen("shoe.floor"), sunnyHere)),
    ],
  }),
  scene("dash", "after", "phone", "after-game", THEN, just("dash.back"), {
    must: true, end: "back", do: [note("night-back")],
    lines: [
      ...first("how",
        bell((n) => `${pts(n)} points. no more dashes`, (n) => talks(n) && pts(n) >= 20), par("You ran! I watched you, you actually ran.", won), tay("ok")),
      tay("hey you showed up", (n) => !won(n) && !(talks(n) && pts(n) >= 20)), tay("thursday", (n) => mark("thursdays")(n) && !won(n) && !(talks(n) && pts(n) >= 20)),
    ],
  }),
  quietly("dash", "unplayed", all(since("dash.back", 2), not(seen("dash.after")))),
  scene("curtains", "knock", "talk", "between", person(QUADE, ["turn", "end"]), all(season, low), {
    place: "home",
    lines: [narr("The big screen at Lou's."), quade("Now I take no pleasure in this, and I want that on the record, zero pleasure. But this young man's house has got the curtains drawn, and I have knocked.")],
    choices: [
      pick("all", "Watch the whole thing.", [narr("Lou sets your plate down right in front of the screen.")], [near(1, LOU)]),
      pick("ever", "\"Has this guy even played?\"", [lou("One year in junior college. Scored two points.")], [near(2, LOU)]),
    ],
  }),
  scene("curtains", "never", "moment", "between", THEN, all(seen("curtains.knock"), seen("dash.after")), { place: "home", end: "knocked", lines: [quade("And I never once stopped knocking!")] }),
  quietly("curtains", "drawn", all(since("curtains.knock", 60), not(seen("dash.after")))),
  scene("stallbench", "lacing", "talk", "between", part(["open", "turn", "end"], { day: true, is: ["benched"] }), all(season, benched, dellHere), {
    place: "locker", end: "given",
    lines: [narr("Dell's sitting on your stool, lacing up."), dell("I didn't ask you."), narr("You've heard that one before. Pretty sure you've said it.")],
    choices: [
      pick("nice", "\"Don't make me be nice about this.\"", [narr("He laughs, and then he's not sure he should have.")], [near(1, DEZ)]),
      pick("three", "\"First three minutes, don't do anything fancy.\"", [dell("Okay, who told you that?")], [near(2, DEZ), note("gave-dell")]),
      pick("past", "Just keep walking.", [dell("Okay."), narr("He waits around in case there's more.")], [near(-1, DEZ)]),
    ],
  }),
  scene("weather", "were", "talk", "between", person(DEZ, ["open", "turn", "end"]), all(season, low), {
    place: "home", end: "sat",
    lines: [dez("Nice weather out, huh?"), dez("You keep asking when you'll be the old you. Quit it. That kid hadn't been through anything. What can you do today?")],
    choices: [
      pick("now", "\"So what am I now?\"", [dez("I don't know! That's what I wanna see. Come shoot with me and we'll find out.")], [near(2, DEZ)]),
      pick("easy", "\"Easy for you to say.\"", [dez("It wasn't, actually."), narr("He sets his cup down."), dez("It was not easy, young man. Not one bit.")], [rate(1, DEZ)]),
      pick("sit", "\"Stay and sit a while.\"", [dez("Yeah. All right.")], [near(2, DEZ)]),
    ],
  }),
  scene("ice", "small", "phone", "between", person(SUNNY, ["summer", "open", "turn", "end"], { day: true }), all(low, (n) => chair(n).nt === -1), {
    end: "ice",
    lines: [sunny("Hey, no, no, you got your own thing. Yours is a real thing. Mine's just a little one."), sunny("So they didn't call me.")],
    choices: [
      pick("come", "\"Come on over.\"", [...first("a", sunny("To the hurt house? With both of us in there?", hurt(1)), sunny("To the bad-game house? Both of us?")), narr("He thinks it over."), sunny("Okay, I'll bring ice.")], [near(3, SUNNY), note("good-to-him")]),
      pick("vance", "\"I'll get Vance to call.\"", [vance("A Sunny? Do people do anything about Sunnys?"), narr("He's quiet a long time."), vance("Just send me your tape.")], [near(3, SUNNY), note("good-to-him"), door("sunny-room")]),
      pick("cant", "\"I can't today, man.\"", [sunny("Totally, yeah. No, totally.")], [near(-3, SUNNY)]),
    ],
  }),
  scene("eighthours", "stove", "talk", "between", person(PARENT, ["open", "turn", "end"], { day: true }), all(season, thisYear("trade")), {
    place: "home", end: "cooked",
    lines: [narr("New town, first day off. Your parent's at the station, holding a cooking pot."), par("Eight hours on that bus, and I changed buses twice."), par("Now show me the stove and get out of my way.")],
    choices: [
      pick("week", "\"Stay the whole week.\"", [par("Oh, I already packed for two.")], [near(3, PARENT)]),
      pick("have", "\"You didn't have to come.\"", [narr("Already walking:"), par("Yeah, yeah. Which way's your stove?")], [near(1, PARENT)]),
    ],
  }),
  scene("crooked", "tunnel", "faceoff", "before-game", part(["open", "turn", "end"], { day: true }), all(season, seen("gaspump.gas"), oldPlace, seen("dash.after")), {
    place: "tunnel",
    lines: [
      narr("The crowd stands up, or some of them do. An usher points you to the right tunnel before you even ask."), narr("Lou, on the phone:", mark("awning")), lou("I hung it back up. Just for tonight. It's crooked.", mark("awning")),
    ],
  }),
  scene("crooked", "after", "phone", "after-game", THEN, just("crooked.tunnel"), { end: "down", must: true, lines: first("how", lou("I'm taking the thing down.", won), lou("I'll leave it up till morning.")) }),
  quietly("crooked", "unplayed", all(since("crooked.tunnel", 2), not(seen("crooked.after")))),

  // ================================================================ E. where it ends up
  scene("hall", "town", "talk", "between", { ...town("grounds", "end", { day: true }), chapter: GROUND }, all(over, second), {
    place: "stage",
    lines: [narr("Town hall, folding chairs. The garage family from the sign never shows, because there's no such family."), head("All right, anybody here to speak for the rectangle?")],
    choices: [
      pick("speak", "Stand up and say it.", [narr("Your voice does something funny on the second sentence. Lou stares at the floor.")], [near(2, LOU)]),
      pick("junie", "Let Junie do it.", [junie("That's where I learned to go left."), narr("And she sits right back down. That was the whole speech.")], [near(3, JUNIE)]),
      pick("home", "Don't even go.", [narr("Some guy reads your name off a card and gets it wrong.")], [near(-2, JUNIE)]),
    ],
  }),
  scene("hall", "stands", "moment", "between", THEN, all(since("hall.town", 1), stands), {
    place: "gym", do: [note("cage-stands")],
    lines: [narr("So it stays. The fence gets new wire and they paint the lines again."), head("His report says \"The court is in use,\" and he's underlined it.", mark("tape-shot"))],
  }),
  scene("hall", "falls", "moment", "between", THEN, all(since("hall.town", 1), not(stands)), {
    place: "gym", do: [note("cage-gone")], lines: [narr("A chain goes on the gate. By fall there's a ramp there, and Lou's moved the stand two blocks down.")],
  }),
  scene("hall", "summer", "talk", "between", THEN, all(summer, any(seen("hall.stands"), seen("hall.falls"))), {
    place: "gym", end: "settled",
    lines: [
      narr("A dozen kids, and Junie's running the whole thing with Tay's whistle.", mark("cage-stands")), junie("You get the little ones. No offense, you're not ready for my guys.", mark("cage-stands")),
      narr("Junie's shooting at a crate nailed to a pole behind Lou's new spot.", mark("cage-gone")), junie("No, it's fine. It's lower, so I'm really good on it.", mark("cage-gone")),
    ],
    choices: [
      pick("where", "\"So where do you want me?\"", [narr("She points at a spot.")], [near(2, JUNIE)]),
      pick("watch", "Just watch me.", [junie("No, don't watch like that.")], [near(1, JUNIE)]),
    ],
  }),
  // (Somebody who said "not this year" and nothing after it: the hall still meets, a year on.)
  quietly("rect", "said", any(seen("hall.town"), seen("deed.key"), seen("bulbs.night"), seen("napkins.garage"), all(not(ground), since("rect.sign", 30)))),
  scene("candor", "fair", "phone", "between", person(PIKE, "summer", { day: true }), (n) => chair(n).pf !== undefined && W(n).season > chair(n).pf!, {
    end: "asked",
    lines: [pike("First off, thank you for picking up. Really. Not a lot of people have."), pike("So I'm looking at what's next. Would you say I was fair to you?")],
    choices: [
      pick("polite", "\"You were always polite.\"", [narr("A real long silence."), pike("Yes. Well. Thank you.")], [near(2, PIKE)]),
      pick("no", "\"Not really, no.\"", [pike("Noted."), narr("You can hear him writing it down.")], [rate(1, PIKE)]),
      pick("right", "\"Hey, are you doing okay?\"", [pike("Nobody's asked me that."), narr("He hangs up real gently.")], [near(3, PIKE)]),
    ],
  }),
  scene("chalk", "square", "talk", "between", town("wall", "end", { day: true }), all(over, turned, lastOfIt), {
    place: "home", end: "filled", must: true,
    lines: [narr("Ever since that night the painter's had one square half done, just a chalk outline with no face."), painter("I didn't want to guess.")],
    choices: [
      pick("back", "\"Paint the night I came back.\"", [narr("The painter spends a long time mixing colors.")], [note("wall-back")], seen("dash.after")),
      pick("over", "\"Paint who came over.\"", [narr("The painter asks their shoe size and writes it down on one hand.")], [note("wall-over")], any(seen("ceiling.nearby"), mark("good-to-him"), seen("eighthours.stove"))),
      pick("grey", "\"Just make it gray.\"", [painter("The whole thing gray?"), narr("A long look."), painter("All right, then. I'll make it a good gray.")], [note("wall-grey")]),
      pick("gate", "\"Paint the gate.\"", [narr("Okay, the gate. Was it open or shut? You tell me, you were the one standing there.")], [note("wall-gate")]),
    ],
  }),
];

/** A summer: Mr. Pike's own job, told by how his team did. (A door of chapter 3's silent summers, league-year, runs first.) */
export function turnDoors(save: CareerSave, name: string): CareerSave {
  if (name !== "pike-year") return nameDoors(save, name);
  const w = worldOf(save), t = w.tale, c = t?.chair;
  if (!t || !c || c.pf !== undefined) return save;
  return { ...save, world: { ...w, tale: { ...t, chair: { ...c, pf: w.season } } } };
}

export const TURN: TalePack = {
  people: () => [],
  moments: TURN_MOMENTS,
  quiet: [],
  world: turnDoors,
  game,
  later: {
    "true-one": "chapter 7: what is said back", "after-nine": "chapter 7: the light in the shop", "gave-dell": "chapter 6: what Junie heard", "cage-stands": "chapter 6: where the summers are", "good-to-him": "chapter 7: does he pick up", "thursdays": "chapter 7: the rec center",
    "wall-back": "chapter 7: the wall", "wall-over": "chapter 7: the wall", "wall-grey": "chapter 7: the wall", "wall-gate": "chapter 7: the wall", "night-back": "chapter 7: the wall",
  },
};
void [seasonsAvg, ofBest, losing, rennerHere, chapterIs, sunnyTeam];
