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
      narr("The arena tunnel, on your back. Ceiling lights go by one at a time. Somebody is holding your shoe."),
      ...first("who", sunny("I've got the shoe. I've got it. Nobody's taking the shoe.", sunnyHere), dell("Which, do I keep the shoe or does a doctor want it?")),
    ],
    choices: [
      pick("bad", "\"How bad?\"", [...first("a", sunny("I'm not, I don't do bad. There's a man for bad. He's coming.", sunnyHere), dell(echo("There's a man for bad. He's coming.")))], [near(1, SUNNY)]),
      pick("call", "\"Call home.\"", [...first("a", sunny("It's ringing. It's been ringing. They picked up before I dialed.", sunnyHere), dell(echo("It's ringing. It's been ringing.")))], [near(1, PARENT)]),
      pick("hold", "\"Don't let go of the shoe.\"", [...first("a", sunny("Never. I'll be buried with it.", sunnyHere), dell(echo("Never.")))], [near(2, SUNNY)]),
    ],
  }),
  scene("shoe", "lid", "phone", "between", THEN, since("shoe.floor", 1), {
    must: true, end: "sat",
    lines: [narr("That night. For a long time there is only breathing and a tap running."), par("I turned it off and on again. The TV. It still happened.")],
    choices: [
      pick("right", "\"I'm all right.\"", [par("No you're not. Say the true one.")], [near(-1, PARENT)]),
      pick("scared", "\"I'm scared.\"", [narr("The tap stops."), par("All right."), narr("A chair."), par("All right. I'm sitting.")], [near(3, PARENT), note("true-one")]),
      pick("eat", "\"Did you eat?\"", [narr("A long breath."), par("No.")], [near(2, PARENT)]),
    ],
  }),
  scene("gaspump", "gas", "phone", "between", part(["summer", "open", "turn", "end"], { day: true }), all(filed(1, "trade"), unasked, (n) => W(n).tale?.went?.from === homeClub(n) && chair(n).pf === undefined), {
    must: true, hush: ["all.pro.trade"], end: "gone",
    lines: [
      narr("Mr. Pike, on the phone, at a gas pump."), pike("First, thank you. For everything, and I do mean the list of things."),
      pike((n) => `You'll love the ${club(n, W(n).tale?.went?.to)}. They've had a hard few years and they're so ready to share them.`),
    ],
    choices: [
      pick("awning", "\"I put a name on your awning.\"", [pike("I believe that was a sandwich vendor.")], [rate(-1, PIKE)], seen("awning.up")),
      pick("why", "\"Why?\"", [narr("Paper."), pike("Your number was next to some other numbers.")], [near(-1, PIKE)]),
      pick("hang", "Hang up.", [narr("He sends a fruit basket to your old address.")], [near(-2, PIKE)]),
    ],
  }),
  scene("smallnumbers", "shop", "talk", "between", part(["turn", "end"]), all(season, slump), {
    place: "home", end: "sat",
    lines: [
      narr("The shop, closed. Chair two."), barber("I'm not cutting. Sit."), barber("They argued about you till nine. Three won. First time since the spring of the flood."),
    ],
    choices: [
      pick("say", "\"What did three say?\"", [barber("That you shoot like you're asking.")], [near(1, LOU)]),
      pick("cut", "\"Cut it all off.\"", [barber((n) => `No. A man shaves his head at ${Math.round(nowAvg(n) ?? 0)} a night, people talk.`)], [near(1, LOU)]),
      pick("sit", "\"Can I just sit?\"", [narr("He puts the radio on low and sweeps around you.")], [near(2, LOU), note("after-nine")]),
    ],
  }),
  scene("expert", "sock", "talk", "between", person(SUNNY, ["open", "turn", "end"]), all(season, any(slump, benched), sunnyHere), {
    place: "bus", end: "ate",
    lines: [
      narr("A road trip, a hotel hallway. Sunny in one sock."), sunny("Okay. I'm the expert. I've been bad in four time zones."),
      sunny("Rule one, don't watch yourself. Rule two, I forget rule two. Rule three, eat with somebody."),
    ],
    choices: [
      pick("eat", "\"Eat with me, then.\"", [sunny("Obviously. That was the whole rule. I wrote it for me.")], [near(2, SUNNY)]),
      pick("not", "\"I'm not bad.\"", [sunny("No. Sure. You're resting your good.")], [near(-1, SUNNY)]),
      pick("how", "\"How did you stand it?\"", [narr("A long one, for him."), sunny("Somebody threw me the ball anyway."), sunny("It was you. Just so you know who.", mark("corner"))], [near(2, SUNNY)]),
    ],
  }),

  // ================================================================ B. who still calls
  scene("missed", "calls", "phone", "between", part(["turn", "end"]), all(any(season, over), any(turned, benched, thisYear("trade"))), {
    end: "listed",
    lines: [
      narr((n) => `${30 + (n.save.seed % 24)} calls in week one. Three in week four. The list is short enough to read.`),
      vance("Is this a good time? Is there one? I'll try Friday."), dez("I'm not calling about anything. That's the whole message."), bell("you didn't play. i wrote a dash", all(talks, seen("shoe.floor"))),
    ],
    choices: [
      pick("vance", "Call Vance.", [vance("You called back? Who calls back? Good.")], [near(2, VANCE), note("called-vance")]),
      pick("dez", "Call Dez.", [dez("Ah. I wasn't ready. Give me a moment to sit.")], [near(2, DEZ), note("called-dez")]),
      pick("bell", "Call Bell.", [bell("a dash is not a zero. it means wait")], [near(2, BELL), note("called-bell")], all(talks, seen("shoe.floor"))),
      pick("over", "Turn the phone over.", [narr("It buzzes against the table twice and stops.")], [near(-1, VANCE)]),
    ],
  }),
  scene("ceiling", "nearby", "talk", "between", person(TAY, ["open", "turn", "end"]), all(low, any(mark("unpaid"), mark("tay-key"))), {
    place: "home", end: "thursday",
    lines: [narr("A knock. Tay, who walks past you and lies down on your floor."), tay("don't"), tay("i was nearby"), narr("The rec center is across town.", mark("tay-key"))],
    choices: [
      pick("thanks", "\"Thanks for coming.\"", [tay("shut up"), tay("your ceiling is boring"), tay("how do you stand it")], [near(2, TAY), note("thursdays")]),
      pick("company", "\"I'm not good company.\"", [tay("you weren't before")], [near(1, TAY), note("thursdays")]),
      pick("work", "\"Go back to work.\"", [tay("ok"), narr("An hour later, still on the floor:"), tay("going")], [near(1, TAY)]),
    ],
  }),
  scene("junior", "half", "phone", "between", person(RENNER, ["turn", "end"]), all(low, rennerOut), {
    end: "called",
    lines: [
      narr("A voice you know, over a gym's echo."), renner("It's me. The. Me."), renner("I've got a junior team. Nine of. Twelve. They don't listen either."),
      renner("You took half. So. Give me yours. Half.", chose("coach.house", "me")),
    ],
    choices: [
      pick("lot", "\"It's a lot.\"", [renner("Yeah. Start. Start with the part at night.")], [near(2, RENNER), note("renner-called")]),
      pick("fine", "\"I'm fine, coach.\"", [renner("Lift, then."), narr("A pause."), renner("That was a joke. I practiced it.")], [near(1, RENNER), note("renner-called")]),
      pick("come", "\"Come see me.\"", [renner("I've got them till June. July. Early.")], [near(2, RENNER), note("renner-called")]),
    ],
  }),
  scene("twoos", "done", "talk", "between", part(["turn", "end"]), all(season, low, mark("room"), dellHere, sunnyHere), {
    place: "locker", end: "no",
    lines: [say(RADIO, "Are you done?"), narr("Before you can answer, the room does."), dell("He's not done. Ask me. I'm the one he stays late with."), sunny("Write down that I said no. Write it big. Two O's.")],
    choices: [
      pick("paid", "\"They're paid to say that.\"", [sunny("We are NOT. I checked. I asked.")], [near(2, SUNNY)]),
      pick("quiet", "Say nothing.", [narr("Dell is still talking when you get to the car.")], [near(1, SUNNY)]),
    ],
  }),

  // ================================================================ C. the ground
  // (A year after the man with the tape said "till spring after next".)
  scene("rect", "sign", "talk", "between", { ...town("grounds", ["summer", "open", "turn", "end"], { day: true }), chapter: GROUND }, any(chapterIs("turn", "again"), all(seen("rectangle.tape"), ended("rectangle.tape", 1))), {
    place: "gym",
    lines: [
      narr("The Cage. A board on the fence, with a date."), lou("Thirty days to say something. Then they say it for you."), narr("Junie, older, is holding the gate."),
      // (She was by the fence when he said it was just a court. Then she doesn't ask.)
      junie("Are you going to say something? People keep asking me if you are.", not(mark("just-a-court"))),
    ],
    choices: [
      pick("pay", "\"I'll pay for the ground.\"", [junie("Can you do that? Is that a thing a person can do?")], [near(2, JUNIE), note("ground-pay")]),
      pick("play", "\"We'll play for it. One night, here.\"", [lou("I'll need more fish.")], [near(3, JUNIE), note("ground-play")]),
      pick("name", "\"I'll put my name on it.\"", [lou("Then it's your fence.")], [near(1, LOU), note("ground-name")]),
      pick("not", "\"Not this year.\"", [junie("Okay."), narr("She lets go of the gate.")], [near(-3, JUNIE)]),
    ],
  }),
  scene("deed", "key", "talk", "between", { ...town("grounds", ["open", "turn", "end"], { day: true }), chapter: GROUND }, all(mark("ground-pay"), since("rect.sign", 4)), {
    place: "office", end: "signed",
    lines: [narr("A lawyer's table. Vance came anyway."), vance("Do you want to own a basketball court? Does anyone? Can you fix it when it cracks? Who has the key?")],
    choices: [
      pick("me", "\"I do.\"", [vance("Then say it in June, not in a mood.")], [rate(1, VANCE)]),
      pick("town", "\"Give it to the town.\"", [vance("Give it? With nothing on it?"), narr("She writes very slowly.")], [near(1, VANCE), near(2, JUNIE)]),
      pick("tay", "\"The rec center holds the key.\"", [tay("me"), tay("oh no"), tay("ok")], [near(3, TAY)]),
    ],
  }),
  scene("bulbs", "night", "talk", "between", { ...town("grounds", ["summer", "open", "turn", "end"], { day: true }), chapter: GROUND }, all(mark("ground-play"), any(summer, over), since("rect.sign", 2)), {
    place: "gym", end: "played",
    lines: [
      narr("Summer, strings of bulbs, the whole street on crates."), bell("i came. it doesn't count. i'm counting it", talks), sunny("I sold wristbands. They're hair ties. Nobody's complained.", (n) => chair(n).nt !== -1),
      narr("You sit on a crate by the gate with your leg up, and keep score on Lou's board.", hurt(1)),
    ],
    choices: [
      pick("last", "\"Play to the last man.\"", [narr("It goes past midnight. The garage people stay.")], [near(2, LOU)]),
      pick("junie", "\"Junie takes my spot.\"", [narr("She is already tying her shoes.")], [near(3, JUNIE)]),
    ],
  }),
  scene("napkins", "garage", "talk", "between", { ...town("grounds", ["open", "turn", "end"], { day: true }), chapter: GROUND }, all(mark("ground-name"), since("rect.sign", 4)), {
    place: "office", end: "printed",
    lines: [brochure((n) => `We love it. The ${NAME5(n)} Garage. Court on the roof. A very good rectangle, up high.`)],
    choices: [
      pick("stays", "\"The court stays on the ground.\"", [narr("He looks at his tape."), brochure("That's twelve fewer cars.")], [near(2, JUNIE), note("on-the-ground")]),
      pick("roof", "\"A roof is fine.\"", [narr("Junie, later:"), junie("There's an elevator. You need a card for the elevator.")], [near(-2, JUNIE)]),
      pick("off", "\"Take my name off.\"", [brochure("It's printed."), narr("A moment."), brochure("It's on the napkins.")], [near(1, LOU)]),
    ],
  }),
  scene("measured", "bench", "talk", "between", { ...town("grounds", ["open", "turn"], { day: true }), chapter: GROUND }, all(second, not(seen("hall.town"))), {
    place: "gym", end: "ate",
    lines: [
      narr("The man with the tape is sitting on your bench by the fence, eating."), man("I measured a playground on Tuesday. A little girl helped me hold the end."),
      man("I'm not saying anything. I'm saying she held it very straight."),
    ],
    choices: [
      pick("shoot", "\"Do you want to shoot one?\"", [narr("He misses by a long way. He knows exactly how long.")], [near(1, LOU), note("tape-shot")]),
      pick("lunch", "\"Finish your lunch.\"", [man("Lou made it. It's very exact.")], [near(1, LOU)]),
    ],
  }),

  // (Two losing years in a row at the club he runs: his name comes off the door. Nobody says a word about it, until he calls.)
  scene("candor", "door", "moment", "event", null, all(summer, chapterIs("name", "turn", "again"), (n) => chair(n).pf === undefined && losingClub(n)), { must: true, lines: [], do: [door("pike-year")] }),

  // ================================================================ D. coming back
  scene("dash", "back", "faceoff", "before-game", part(["open", "turn", "end"], { day: true }), all(season, any(all(seen("shoe.lid"), not(hurt(1)), since("shoe.lid", 2)), all(seen("smallnumbers.shop"), (n) => { const g = (W(n).pro?.grades ?? []).slice(-1)[0]; return since("smallnumbers.shop", 3)(n) && (g ?? 0) >= 80; }), all(seen("gaspump.gas"), oldPlace))), {
    place: "tunnel", must: true, do: [door("note:First night back")],
    lines: [
      narr("Renner is in row three, in another club's colors, on purpose or not.", mark("renner-called")),
      ...first("who",
        dez("Don't prove anything. It's very tiring to watch.", mark("called-dez")), vance("Did you sleep? You didn't.", mark("called-vance")), narr("Bell is up in the stands, with the notebook shut on his knee.", mark("called-bell")),
        narr("Your parent is there, in the wrong entrance.")),
      sunny("I brought the shoe.", all(seen("shoe.floor"), sunnyHere)),
    ],
  }),
  scene("dash", "after", "phone", "after-game", THEN, just("dash.back"), {
    must: true, end: "back", do: [note("night-back")],
    lines: [
      ...first("how",
        bell((n) => `${pts(n)}. dash is over`, (n) => talks(n) && pts(n) >= 20), par("You ran. I watched you run.", won), tay("ok")),
      tay("you showed up", (n) => !won(n) && !(talks(n) && pts(n) >= 20)), tay("thursday", (n) => mark("thursdays")(n) && !won(n) && !(talks(n) && pts(n) >= 20)),
    ],
  }),
  quietly("dash", "unplayed", all(since("dash.back", 2), not(seen("dash.after")))),
  scene("curtains", "knock", "talk", "between", person(QUADE, ["turn", "end"]), all(season, low), {
    place: "home",
    lines: [narr("The screen at Lou's."), quade("I take no pleasure. I want that on the record, the no pleasure. A house must be lived in, and this house has its curtains drawn, and I for one have knocked.")],
    choices: [
      pick("all", "Watch it all.", [narr("Lou sets your plate in front of the screen.")], [near(1, LOU)]),
      pick("ever", "\"Has he ever played?\"", [lou("One year. Junior college. Two points.")], [near(2, LOU)]),
    ],
  }),
  scene("curtains", "never", "moment", "between", THEN, all(seen("curtains.knock"), seen("dash.after")), { place: "home", end: "knocked", lines: [quade("I never stopped knocking!")] }),
  quietly("curtains", "drawn", all(since("curtains.knock", 60), not(seen("dash.after")))),
  scene("stallbench", "lacing", "talk", "between", part(["open", "turn", "end"], { day: true, is: ["benched"] }), all(season, benched, dellHere), {
    place: "locker", end: "given",
    lines: [narr("Dell is on your stall bench, lacing."), dell("I didn't ask for it."), narr("You have heard that before. You may have said it.")],
    choices: [
      pick("nice", "\"Don't make me be nice about it.\"", [narr("He laughs, then isn't sure he should have.")], [near(1, DEZ)]),
      pick("three", "\"The first three minutes, do nothing interesting.\"", [dell("Who told you that?")], [near(2, DEZ), note("gave-dell")]),
      pick("past", "Walk past.", [dell("Okay."), narr("He waits a while for something else.")], [near(-1, DEZ)]),
    ],
  }),
  scene("weather", "were", "talk", "between", person(DEZ, ["open", "turn", "end"]), all(season, low), {
    place: "home", end: "sat",
    lines: [dez("Lovely weather."), dez("You keep asking when you'll be what you were. I'd stop. He was twenty-three and had never been anywhere.")],
    choices: [
      pick("now", "\"Then what am I now?\"", [dez("I don't know. I'm looking forward to it.")], [near(2, DEZ)]),
      pick("easy", "\"Easy for you.\"", [dez("It was not."), narr("He puts his cup down."), dez("It was not, young man.")], [rate(1, DEZ)]),
      pick("sit", "\"Sit a while.\"", [dez("Yes.")], [near(2, DEZ)]),
    ],
  }),
  scene("ice", "small", "phone", "between", person(SUNNY, ["summer", "open", "turn", "end"], { day: true }), all(low, (n) => chair(n).nt === -1), {
    end: "ice",
    lines: [sunny("Hey, no, you've got your thing. You've got a real thing. Mine's a small one."), sunny("They didn't call.")],
    choices: [
      pick("come", "\"Come over.\"", [...first("a", sunny("To the hurt house? Two of us?", hurt(1)), sunny("To the bad house? Two of us?")), narr("A moment."), sunny("I'll bring ice.")], [near(3, SUNNY), note("good-to-him")]),
      pick("vance", "\"I'll call Vance.\"", [vance("Sunny? Do I do Sunnys?"), narr("A long pause."), vance("Send me the tape.")], [near(3, SUNNY), note("good-to-him"), door("sunny-room")]),
      pick("cant", "\"I can't today.\"", [sunny("Totally. No. Totally.")], [near(-3, SUNNY)]),
    ],
  }),
  scene("eighthours", "stove", "talk", "between", person(PARENT, ["open", "turn", "end"], { day: true }), all(season, thisYear("trade")), {
    place: "home", end: "cooked",
    lines: [narr("A new town, the first off day. Your parent at the station with a pot."), par("It's eight hours. I changed twice."), par("Show me where the stove is and go away.")],
    choices: [
      pick("week", "\"Stay the week.\"", [par("I packed for two.")], [near(3, PARENT)]),
      pick("have", "\"You didn't have to.\"", [narr("Still walking:"), par("Which way is the stove.")], [near(1, PARENT)]),
    ],
  }),
  scene("crooked", "tunnel", "faceoff", "before-game", part(["open", "turn", "end"], { day: true }), all(season, seen("gaspump.gas"), oldPlace, seen("dash.after")), {
    place: "tunnel",
    lines: [
      narr("The crowd stands, or some of it. The usher turns you toward the right tunnel without being asked."), narr("Lou, by phone:", mark("awning")), lou("I hung it up again. For the night. It's crooked.", mark("awning")),
    ],
  }),
  scene("crooked", "after", "phone", "after-game", THEN, just("crooked.tunnel"), { end: "down", must: true, lines: first("how", lou("I'm taking it down.", won), lou("I'm leaving it till morning.")) }),
  quietly("crooked", "unplayed", all(since("crooked.tunnel", 2), not(seen("crooked.after")))),

  // ================================================================ E. where it ends up
  scene("hall", "town", "talk", "between", { ...town("grounds", "end", { day: true }), chapter: GROUND }, all(over, second), {
    place: "stage",
    lines: [narr("The town hall. Folding chairs. The garage family from the sign is not here. They were never anybody."), head("Anyone to speak for the rectangle?")],
    choices: [
      pick("speak", "Speak.", [narr("Your voice does something in the second sentence. Lou looks at the floor.")], [near(2, LOU)]),
      pick("junie", "Let Junie.", [junie("I go left there."), narr("She sits down. That was all of it.")], [near(3, JUNIE)]),
      pick("home", "Stay home.", [narr("Somebody reads your name off a card, wrong.")], [near(-2, JUNIE)]),
    ],
  }),
  scene("hall", "stands", "moment", "between", THEN, all(since("hall.town", 1), stands), {
    place: "gym", do: [note("cage-stands")],
    lines: [narr("It stands. The fence gets new mesh and the lines are repainted."), head("His report says, \"The court is in use.\" He has underlined it.", mark("tape-shot"))],
  }),
  scene("hall", "falls", "moment", "between", THEN, all(since("hall.town", 1), not(stands)), {
    place: "gym", do: [note("cage-gone")], lines: [narr("A chain goes on the gate. By fall there is a ramp. Lou moves the stand two blocks.")],
  }),
  scene("hall", "summer", "talk", "between", THEN, all(summer, any(seen("hall.stands"), seen("hall.falls"))), {
    place: "gym", end: "settled",
    lines: [
      narr("A dozen kids. Junie is running it, with Tay's whistle.", mark("cage-stands")), junie("You're on the small ones. You're not ready for mine.", mark("cage-stands")),
      narr("Junie is shooting at a crate nailed to a pole behind Lou's new spot.", mark("cage-gone")), junie("It's fine. It's lower. I'm very good on it.", mark("cage-gone")),
    ],
    choices: [
      pick("where", "\"Where do you want me?\"", [narr("She points.")], [near(2, JUNIE)]),
      pick("watch", "Just watch.", [junie("Don't watch like that.")], [near(1, JUNIE)]),
    ],
  }),
  // (Somebody who said "not this year" and nothing after it: the hall still meets, a year on.)
  quietly("rect", "said", any(seen("hall.town"), seen("deed.key"), seen("bulbs.night"), seen("napkins.garage"), all(not(ground), since("rect.sign", 30)))),
  scene("candor", "fair", "phone", "between", person(PIKE, "summer", { day: true }), (n) => chair(n).pf !== undefined && W(n).season > chair(n).pf!, {
    end: "asked",
    lines: [pike("First, thank you for taking this. Truly. Not many have."), pike("I'm exploring what's next. Would you say I was fair?")],
    choices: [
      pick("polite", "\"You were polite.\"", [narr("A long silence."), pike("Yes. Thank you.")], [near(2, PIKE)]),
      pick("no", "\"No.\"", [pike("Noted."), narr("You hear him write it down.")], [rate(1, PIKE)]),
      pick("right", "\"Are you all right?\"", [pike("Nobody's asked."), narr("He hangs up very gently.")], [near(3, PIKE)]),
    ],
  }),
  scene("chalk", "square", "talk", "between", town("wall", "end", { day: true }), all(over, turned, lastOfIt), {
    place: "home", end: "filled", must: true,
    lines: [narr("The painter has left one square half done since the turn: a chalk outline with no face."), painter("I wasn't going to guess.")],
    choices: [
      pick("back", "\"The night back.\"", [narr("The painter mixes for a long time.")], [note("wall-back")], seen("dash.after")),
      pick("over", "\"Who came over.\"", [narr("The painter asks their shoe size, and writes it on a hand.")], [note("wall-over")], any(seen("ceiling.nearby"), mark("good-to-him"), seen("eighthours.stove"))),
      pick("grey", "\"Gray.\"", [painter("All of it gray?"), narr("A look."), painter("All right. Good gray.")], [note("wall-grey")]),
      pick("gate", "\"The gate.\"", [narr("The gate goes up first, then whatever was behind it.")], [note("wall-gate")]),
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
