/**
 * Career · Football: the rookie season, "The Tape on the Helmet". Only in a career that was made with the arcade look (`TaleWorld.arcade`), and
 * only in its first pro season. These are the scenes that need nothing new from the game: the veteran and the practice squad man are not yet on the roster,
 * so nothing here says where either of them stands on it. Pure.
 */
import type { Moment, TaleChoice, TaleLine, TaleNow, Test } from "../../tale/types";
import { leagueMe } from "../world/pro";
import { all, emory, has, him, mark, pros, saw, says, see, W } from "./read";

const harold = says("harold"), crandall = says("crandall"), sut = says("sut"), mulgrew = says("mulgrew"), hollings = says("hollings"), mari = says("mari"), parent = says("parent");
const lou = says("lou"), barber = says("barber"), chair = says("chair");

// ---------------------------------------------------------------- what the scenes ask

/** The league's week, and whether his club plays Tull's in it. */
const week = (n: TaleNow) => W(n).pro?.league.week ?? 0;
const tullAhead: Test = (n) => {
  const l = W(n).pro?.league, me = mine(n), him = l?.players.find((x) => x.id === "guy-tull");
  if (!l?.schedule || !me || me.t < 0 || !him || him.t < 0 || him.t === me.t) return false;
  return l.schedule.some((g) => g.week === l.week && ((g.h === me.t && g.a === him.t) || (g.a === me.t && g.h === him.t)));
};

const rookie: Test = (n) => W(n).stage === "pro" && !!W(n).tale?.arcade && pros(n) === 0;
/** How high he went: the first round, the rounds after it, or the last two and not at all. */
const pick = (n: TaleNow) => W(n).night?.find((x) => x.me)?.pick;
const high: Test = (n) => (pick(n) ?? 999) <= 32;
const late: Test = (n) => (pick(n) ?? 999) > 180;
const middle: Test = (n) => !high(n) && !late(n);
const mine = (n: TaleNow) => (W(n).pro ? leagueMe(W(n).pro!.league, n.save.player) : undefined);
const squad: Test = (n) => mine(n)?.st === "ps";
const cut: Test = (n) => (mine(n)?.t ?? -1) < 0;
const made: Test = (n) => !cut(n) && !squad(n);
const hurt: Test = (n) => (mine(n)?.inj?.w ?? 0) > 0;
const games = (min: number): Test => (n) => n.games >= min;
/** The calendar: before the first game is camp, and the season is over when the league says so. */
const camp: Test = (n) => n.games === 0;
const over: Test = (n) => (W(n).pro?.league.week ?? 0) >= 23;
/** One of this chapter's scenes, and then a week before the next: a week never holds two of them. */
const apart: Test = (n) => Object.entries(n.tale.seen).every(([id, s]) => !id.startsWith("nfl.tape.") || n.step - s.at >= 2);
const played: Test = (n) => !!n.last && ["att", "car", "tgt", "tkl", "sack", "pd", "snaps"].some((k) => (n.last!.stats[k] ?? 0) > 0);
const won: Test = (n) => !!n.last?.won;

/** Quarterback, back, catcher, defensive back, front: the five the lines change for. */
type Job = "qb" | "rb" | "wr" | "db" | "front";
const job = (n: TaleNow): Job => ({ QB: "qb", RB: "rb", WR: "wr", TE: "wr", CB: "db", S: "db" } as Record<string, Job>)[n.save.player.pos] ?? "front";
const by = (who: ReturnType<typeof says>, words: Record<Job, string>): TaleLine => who((n) => words[job(n)]);
/** The one thing: what the game counts for his job. */
const didIt: Test = (n) => {
  const s = n.last?.stats ?? {};
  return ({ qb: (s["cmp"] ?? 0) > 0, rb: (s["car"] ?? 0) > 0 && !s["fum"], wr: (s["rec"] ?? 0) > 0, db: (s["pd"] ?? 0) > 0 || (s["dint"] ?? 0) > 0, front: (s["sack"] ?? 0) > 0 } as Record<Job, boolean>)[job(n)];
};

const first = (group: string, ...lines: TaleLine[]) => lines.map((l) => ({ ...l, group }));
const iff = (t: Test, l: TaleLine): TaleLine => ({ ...l, if: l.if ? all(t, l.if) : t });
const a = (id: string, t: string, said: TaleLine[], m?: string, o: Partial<TaleChoice> = {}): TaleChoice => ({ id, t, lines: said, ...(m ? { do: [mark(m)] } : {}), ...o });

type Scene = Omit<Moment, "id" | "thread" | "stage" | "if" | "kind" | "when"> & { if?: Test; kind?: Moment["kind"]; when?: Moment["when"] };
const scene = (name: string, s: Scene): Moment => {
  const base = s.must ? rookie : all(rookie, apart);
  return { kind: "talk", when: "between", ...s, id: `nfl.tape.${name}`, thread: "nfl.tape", stage: ["pro"], if: s.if ? all(base, s.if) : base };
};
const after = (name: string, ago = 1) => saw(`nfl.tape.${name}`, ago);

export const ROOKIE: Moment[] = [
  scene("cheap-tape", {
    when: "event", place: "locker", title: "Cheap tape", must: true,
    lines: [
      iff(high, see("Ninety helmets with tape on them, and one with a printed name. It is yours. The room has seen it.")),
      iff(high, harold("They had me print yours in April. April. I didn't have your head size.")),
      iff((n) => !high(n), harold("Ninety of you. Fifty-three helmets get a printed name.")),
      iff((n) => !high(n), see("He tears a strip of white tape, writes your name on it, and presses it across the front of a helmet.")),
      iff((n) => !high(n), harold("Till then you're tape.")),
      iff(late, harold("That'll hold. It only has to hold a while.")),
    ],
    choices: [
      a("when", "When do I get the real one?", [harold("When they tell me. I only do the tape.")], undefined, { if: (n) => !high(n), do: [mark("tape.asked")] }),
      a("spelled", "You spelled it right.", [harold("I spell them right till the end. People keep it.")], "tape.spelled", { if: (n) => !high(n) }),
      a("tape", "Give me tape like everybody.", [harold("That's a waste of two things."), see("He lays a strip over your own printed name. The man next to you stops looking.")], "tape.over", { if: high }),
      a("good", "It looks good.", [harold("It's level."), see("Behind you somebody says it's LEVEL in a high voice. It follows you all week.")], "tape.level", { if: high }),
    ],
  }),
  scene("neighbor", {
    when: "between", place: "locker", title: "Neighbor", if: all(games(1), after("cheap-tape")),
    lines: [
      see("Your locker is next to Crandall's, twelfth season, your position. He is taping a knee that already has tape on it."),
      iff(high, see("His stool is already in front of your locker.")),
      iff(high, crandall("Morning, neighbor. I carried that over. Save everybody the ceremony.")),
      iff(high, crandall("I've got money in my deal if I play half the snaps. You're the half.")),
      iff(high, crandall("So don't ask me how to do anything. You've got people paid to tell you. I've met them.")),
      iff(middle, crandall("Morning, neighbor. That's my stool.")),
      iff(late, crandall("Morning. You'll forgive me if I don't learn it yet. That's my stool.")),
      iff((n) => !high(n), crandall("If it's you, it isn't a man I know. If it's you and not me, I've got a roof on order and nothing to pay for it with.")),
      iff((n) => !high(n), crandall("So I'm not going to teach you anything. I'm saying it to your face.")),
    ],
    choices: [
      a("fair", "Fair.", [iff((n) => !high(n), crandall("It isn't. Don't be easy about it, it makes it worse.")), iff(high, crandall("Don't you hand me things.")), iff(high, see("He takes his stool and sits facing the other way, which in a room this size is difficult."))], "tape.fair"),
      a("ask", "I didn't ask for this.", [iff((n) => !high(n), crandall("No. You'll want to around week three. Everybody does.")), iff(high, crandall("No. Somebody in a nice shirt did. He's picked four of you for my job. Three were bad."))], "tape.didnt-ask"),
      a("knee", "How's the knee?", [crandall("Which one."), crandall("Hold the end of this."), see("You hold the tape while he goes around, and around again. Neither of you mentions it.")], "tape.knee"),
    ],
  }),
  scene("page", {
    place: "office", title: "What do we do", if: all(games(2), after("neighbor")),
    lines: [
      see("That night, the team hotel. Your tablet has the play book on it. A knock."),
      mulgrew("Are we asleep? We're not asleep. Page sixty-two. What do we do."),
      by(mulgrew, {
        qb: "Two safeties, and one of them walks. Where do our eyes go?",
        rb: "They send one more than we can block. Who's he? Is he ours?",
        wr: "He's sitting on our out route. Are we still running our out route?",
        db: "Two of them cross in front of us. Who do we have now?",
        front: "The back stays in to block. Do we still have him, or did we just lose him?",
      }),
    ],
    choices: [
      a("fast", "Answer fast.", [mulgrew("That was quick. Was it right?"), see("He waits. He leaves without telling you.")], "tape.fast"),
      a("look", "Can I look?", [mulgrew("Can we look on Sunday?"), see("He turns the tablet face down."), mulgrew("Again. If we get it wrong out there, they don't say you. They say my room.")], "tape.look"),
      a("dunno", "I don't know.", [mulgrew("Good. No, not good. Better than the other thing we do."), see("He stays an hour. He brought nothing to eat.")], "tape.dunno"),
    ],
  }),
  scene("fourth-august", {
    place: "locker", title: "Fourth August", if: all(games(1), (n) => n.games <= 4, (n) => !cut(n), after("cheap-tape")),
    lines: [
      see("Lunch, the last table. A man about twenty-six with two plates and a small notebook."),
      sut("Are you using that chair?"),
      iff(high, sut("You get every first rep. I had three camps of watching men get them.")),
      iff(high, sut("That was my fourth August. If you were tired at the end of practice, you could be really tired. Nobody would check. You're you.")),
      iff((n) => !high(n), sut("I have you down. Everybody gets a line.")),
      iff((n) => !high(n), see("He shows you the notebook: a name on every line, and under his own, every rep he got in camp. Nineteen.")),
      iff((n) => !high(n), sut("That was my fourth August. I've been cut three times and signed back twice.")),
      iff((n) => !high(n), sut("I need film. Film is reps.")),
    ],
    choices: [
      a("give", "Take one of mine.", [sut("One. All right. Thank you."), see("He writes it down and draws a box around it.")], "tape.gave"),
      a("need", "I need mine too.", [sut("You do. I'd have said the same my first August."), see("He writes nothing.")], "tape.kept"),
      a("why", "Why do you keep coming back?", [sut("They feed you."), by(sut, { qb: "And I had a man open and they blew the whistle.", rb: "And I was through. They'd stopped the drill.", wr: "And I was open. In the second August. Nobody threw it.", db: "And I had it in my hands. It didn't count.", front: "And I was through. They'd stopped the drill." })], "tape.why"),
    ],
  }),
  scene("fifty-three", {
    place: "tunnel", title: "Fifty-three", must: true, when: "event", if: all(camp, after("cheap-tape", 1)),
    lines: [
      see("The last day of camp. Harold is in the hall with a roll of black bags."),
      iff(all(made, high), see("Nobody is coming for you, and everybody in the hall knows you slept.")),
      iff(all(made, (n) => !high(n)), see("Harold takes your helmet. It comes back with your name printed. He hands you the strip of tape, rolled up.")),
      iff(all(made, (n) => !high(n)), harold("Some keep it.")),
      iff(squad, harold("Keep the tape. You're still tape.")),
      iff(squad, see("Your locker stays. Your game check doesn't.")),
      iff(cut, see("Harold peels it off carefully and doesn't throw it away.")),
      iff(cut, harold("I'll hold it a while.")),
    ],
  }),
  scene("eleven-days", {
    kind: "talk", place: "home", title: "Eleven days", if: all(after("fifty-three"), cut),
    lines: [
      see("Your parent's kitchen. The phone is on the table, face up. It has been there for every meal."),
      parent("Is it on? Did you check it's on? I called it. From the hall. So we'd know."),
      see("It rings. It is Sut."),
      sut("It's Sut. From camp. It isn't them. I didn't want you to get up for nothing. Run. Every day. When it's them they ask if you've been running."),
    ],
    choices: [
      a("run", "Run.", [see("Your parent times you from the car with the oven timer.")], "tape.ran"),
      a("point", "What's the point?", [sut("Then I've called for nothing."), see("He waits on the line until you have your shoes on.")], "tape.ran"),
    ],
  }),
  scene("containers", {
    kind: "phone", title: "Four containers", if: all(after("fifty-three"), (n) => n.games <= 3),
    lines: [
      parent("I froze you four containers. How do I send a container. Do you have a freezer. Do you have an address past Friday."),
    ],
    choices: [
      a("made", "I made it.", [parent("I know. I've been refreshing. So that's a yes on the freezer.")], "tape.containers", { if: made }),
      a("squad", "Practice squad.", [parent("Is that a team? So you go to work and you don't go to the game. Your uncle did that for a bank.")], "tape.containers", { if: squad }),
      a("cut", "They let me go.", [parent("Come get the containers, then. I'm not being funny. Come and eat them here.")], "tape.containers", { if: cut }),
      a("busy", "Can we do this later?", [parent("We can. They're frozen. I'm not.")], "tape.later-call"),
    ],
  }),
  scene("our-eyes", {
    when: "after-game", place: "office", title: "Our eyes", if: games(1),
    lines: [
      see("Monday. The position room, lights off, a clip stopped. It is from Wednesday's practice, never from a game you played."),
      mulgrew("Whose room is this?"),
      mulgrew("Where are our eyes."),
      by(mulgrew, {
        qb: "We looked at him the whole way. Did we think they couldn't see us looking?",
        rb: "The hole is here. Where are we?",
        wr: "Are we catching it, or are we already running with it?",
        db: "Are we watching our man, or the quarterback, because one of those is how we get on television.",
        front: "We're around the edge. Past the edge. Where's the quarterback? Behind us.",
      }),
      crandall("He ran that clip on me last year. He was a lot louder about it."),
    ],
    choices: [
      a("mine", "My fault.", [mulgrew("Is it? It's our fault."), see("He writes something under your name.")], "tape.owned"),
      a("told", "I was told to.", [mulgrew("Were we? Who told us?"), see("Crandall finds something on his shoe.")], "tape.blamed"),
      a("quiet", "Say nothing.", [see("He leaves the clip stopped on you for the rest of the meeting.")], "tape.silent"),
    ],
  }),
  scene("first-sunday", {
    when: "after-game", place: "locker", title: "The first Sunday", if: all(games(1), (n) => n.games <= 3),
    lines: [
      see("Harold checks a screw on your face mask on the way in."),
      harold("Printed. Don't scratch it."),
      ...first("how",
        iff(all(played, (n) => !!n.last?.started), crandall("You stood where I stand. How was the view.")),
        iff(all(played, didIt), crandall("One man, one thing. That's a day.")),
        iff(played, crandall("It's there next week. He's not dead.")),
        crandall("We had a nice afternoon, neighbor. Same view."),
      ),
    ],
    choices: [
      a("thanks", "Thanks.", [crandall("For what. I didn't do anything. I was very careful not to.")], "tape.first-thanks"),
      a("enjoy", "I enjoyed it.", [crandall("No you didn't. You'll enjoy it in March.")], "tape.first-enjoyed"),
    ],
  }),
  scene("seats", {
    kind: "phone", title: (n) => n.tale.people["friend"]?.name ?? "A text", if: games(2),
    lines: [
      him("ok i'm at the stadium. outside. it's tuesday. there's nobody here"),
      him("i'm sitting in your seat from outside, i worked out which one"),
      him("anyway do i get a real one or do i buy it. i can buy it. don't say anything, i can buy it"),
    ],
    choices: [
      a("two", "You get two.", [him("two"), him("who's the other one for. me also")], "tape.seats-two"),
      a("broke", "Buy it, I'm broke till Friday.", [him("you're IN THE LEAGUE"), him("ok i'll buy you one too")], "tape.seats-buy"),
      a("tuesday", "What are you doing there on a Tuesday?", [him("i had the day"), him("i've got a lot of days")], "tape.days"),
    ],
  }),
  scene("card", {
    when: "between", place: "locker", title: "The order", if: all(games(2), after("our-eyes")),
    lines: [
      see("Wednesday. Crandall is on the floor of the position room with his legs up a wall."),
      crandall("Left knee. Right hip. Left knee again. That's the order they wake up."),
      crandall("Don't look at me like that. Get the card off my shelf."),
      see("A note card in a sandwich bag, soft from handling."),
      by(crandall, {
        qb: "What their safety does with his feet before he lies to you.",
        rb: "Which of our linemen is late. Don't tell him.",
        wr: "Which corners grab. And which refs look.",
        db: "Which receivers quit on a route when it isn't theirs.",
        front: "Which tackle drops his back foot when it's a pass.",
      }),
      crandall("This isn't teaching. It's a card. I left it lying around."),
    ],
    choices: [
      a("thank", "Thank you.", [crandall("For what. I'm lying down.")], "tape.card"),
      a("broke", "You broke your rule.", [crandall("In two weeks? Three. I was counting.")], "tape.card", { if: has("tape.didnt-ask") }),
      a("cant", "I can't take that.", [crandall("Then copy it. Put it back in the bag. The bag matters.")], "tape.copied"),
    ],
  }),
  scene("ankle", {
    place: "training", title: "Good morning, ankle", if: games(3),
    lines: [
      see("The training room. Mari doesn't look up from the table."),
      mari("Good morning, ankle. Good morning, shoulder. How did we sleep."),
      mari("The mouth says fine. The ankle doesn't."),
    ],
    choices: [
      a("sore", "It's sore.", [mari("Thank you. Nobody gives me sore. I can work with sore.")], "tape.honest"),
      a("good", "I'm good.", [see("She presses. You make a noise."), mari("The ankle's called you a liar.")], "tape.liar"),
      a("write", "Don't write it down.", [mari("I write everything down. I just choose who I read it to.")], "tape.hush"),
    ],
  }),
  scene("chicken", {
    place: "locker", title: "Lunch money", if: all(games(3), after("fourth-august")),
    lines: [
      see("Monday. Sut, with his phone face down on the table."),
      sut("Rent's by the week. It's Monday."),
      sut("I'm not asking for money. I'm saying why I'm not getting the chicken."),
      iff(has("tape.gave"), sut("I still have your rep. I've watched it nine times.")),
    ],
    choices: [
      a("mine", "I've got the chicken.", [sut("I'll write it down. I pay these. I paid a man once who'd forgotten me.")], "tape.chicken"),
      a("couch", "Move in with me.", [sut("You've known me five weeks."), see("A long silence."), sut("Is there parking.")], "tape.couch"),
      a("next", "Get the chicken next week.", [sut("If I'm here next week.")], "tape.no-chicken"),
    ],
  }),
  scene("two-things", {
    kind: "phone", title: "Emory Tull", if: all(games(3), (n) => n.games <= 8, (n) => !!n.tale.people["tull"] && W(n).guys?.some((g) => g.id === "guy-tull" && !g.done && g.at.stage === "pro") === true),
    lines: [
      emory("I've sent you two of those mouthguards. Don't argue, they were no trouble."),
      emory("I saw your first game. All of it. I had it put on. I mean that nicely."),
    ],
    choices: [
      a("nervous", "Are you nervous?", [emory("Yes. Are you allowed to ask that?")], "tape.tull-nervous"),
      a("keep", "Keep your mouthguards.", [emory("I'll hold one. You'll want it.")], "tape.tull-held"),
      a("luck", "Good luck till then.", [emory("That's kind. I hadn't gotten around to wishing you any.")], "tape.tull-luck"),
    ],
  }),
  scene("not-him", {
    place: "home", title: "Fresh Cuts", if: games(5),
    lines: [
      see("The barber has your last game on, muted."),
      barber("Sit. Hold that. You're the one on the screen?"),
      chair("That's not him. I know the back of that head."),
      barber("Which one's your coach?"),
    ],
    choices: [
      a("sheet", "The one with the sheet.", [barber("He looks like he owes somebody.")], "tape.shop-sheet"),
      a("three", "I've got three.", [barber("Three. And none of them sent you to a barber.")], "tape.shop-three"),
      a("off", "Turn it off.", [barber("He's asking. In here."), chair("Still not him.")], "tape.shop-off"),
    ],
  }),
  scene("sandwich", {
    place: "home", title: "Lou's board", if: all(games(5), after("not-him")),
    lines: [
      see("Lou's stand, chalk in hand."),
      lou("I'll put your name on a sandwich when you've done something twice."),
      lou("Right now you're a side."),
    ],
    choices: [
      a("what", "What's in it?", [lou("Depends how you play. So far, bread.")], "tape.lou-bread"),
      a("friend", "Put my friend's name on it.", [lou("Has your friend done something twice?"), lou("Comes here every day. That's something.")], "tape.lou-friend"),
    ],
  }),
  scene("ladder", {
    place: "home", title: "The roof", if: all(games(7), after("card")),
    lines: [
      see("A weeknight, late. Crandall's house. Half the roof is blue plastic."),
      crandall("Hold the ladder."),
      see("You hold the ladder. He doesn't go up it."),
      crandall("I'm not going up there. I wanted to see if you'd hold it."),
      crandall("My wife says stop. My knee says stop. The roofer says half now."),
    ],
    choices: [
      a("more", "One more year, then.", [crandall("Whose job do I have it in?"), see("He waits. You both know.")], "tape.one-more"),
      a("stop", "Stop.", [crandall("You'd say that. You'd get the whole room.")], "tape.stop"),
      a("talk", "Want me to talk to them?", [crandall("Talk to them. Who are you going to say you are?")], "tape.talk"),
    ],
  }),
  scene("stool", {
    when: "between", place: "locker", title: "Neighbor's stool", if: all(games(1), made, after("neighbor"), (n) => !!n.last?.started),
    lines: [
      see("Your locker. Crandall has put his stool in front of it."),
      crandall("Sit on it. Don't say anything about it."),
      iff(has("tape.card", "tape.copied"), crandall("Line four. Just line four.")),
      hollings((n) => `${n.save.player.last.slice(0, -1)}. Eleven fifty-two. Two minutes.`),
      crandall("He's close. He got my name wrong till my second contract."),
    ],
    choices: [
      a("sit", "Sit on it.", [crandall("There. Now it's been sat on. I can't have it looking new.")], "tape.sat"),
      a("stand", "Stay standing.", [crandall("Suit yourself. It's going back where it was."), see("He leaves it where it is.")], "tape.stood"),
    ],
  }),
  scene("film-of-him", {
    when: "between", place: "office", title: "Do we know this man", if: all(tullAhead, (n) => !!n.tale.people["tull"]),
    lines: [
      see("Mulgrew has Tull on the screen. Tull does the thing you both do, very neatly."),
      mulgrew("Do we know this man?"),
      mulgrew("He's better at our footwork than we are. Why is that?"),
      crandall("Because he means it."),
      emory("I expect you're watching me. I've been watching you. It seemed only fair to say."),
    ],
    choices: [
      a("taught", "He taught me some of it.", [mulgrew("Then why is he still using it and we're not?")], "tape.taught"),
      a("beat", "He's beatable.", [mulgrew("By who?"), see("He waits for a name. You give yours. He writes it down with a question mark.")], "tape.beatable"),
    ],
  }),
  scene("your-seat", {
    kind: "phone", when: "between", title: (n) => n.tale.people["friend"]?.name ?? "A text", if: all((n) => week(n) >= 10 && week(n) <= 18, after("seats")),
    lines: [
      him("i'm in it"),
      him("the seat. the real one"),
      iff(has("tape.called-back"), him((n) => `your ${n.tale.people["parent"]?.name.toLowerCase() ?? "parent"} is next to me and brought a container. into a stadium. they took it`)),
      iff((n) => !n.tale.marks["tape.called-back"], him("i bought it. it's fine. it's higher up than the other one. you can't see me so don't try")),
    ],
    choices: [
      a("look", "Look up and find them.", [him("DON'T LOOK"), him("ok you looked")], "tape.looked-up"),
      a("dont", "Don't look.", [him("good. professional."), see("A minute goes by."), him("little bit rude")], "tape.didnt-look"),
    ],
  }),
  scene("last-one", {
    when: "between", place: "locker", title: "The last one", if: all((n) => week(n) === 18, made, after("neighbor")),
    lines: [
      see("Crandall is taping the knee. He stops with the roll in his hand."),
      crandall("I'm not saying this is it."),
      crandall("I'm saying watch how I put my stuff away after."),
      iff(has("tape.one-more"), crandall("And don't be nice out there. If you're nice I'll know what you think.")),
    ],
    choices: [
      a("watch", "I'll watch.", [crandall("Not the whole time. It's a bag and a stool.")], "tape.watched"),
      a("not", "It isn't.", [crandall("Did I ask you.")], "tape.said-no"),
    ],
  }),
  scene("how-long", {
    when: "event", place: "training", title: "Two coffees", if: all(hurt, after("ankle", 0)),
    lines: [
      mari("Good morning, patient. We're going to be seeing a lot of each other."),
      see("Then nobody for a long while. Then Crandall, with two coffees, both of them for him."),
      crandall("How long."),
      see("You tell him."),
      crandall("I had that for three. I told them one."),
      crandall("I'm going to play your snaps and I'm going to enjoy it and I don't want you watching my face."),
    ],
    choices: [
      a("watch", "I'll watch your face.", [crandall("Then I'll wear a hat.")], "tape.heard"),
      a("three", "Three, and you said one?", [crandall("I said one. I walked like one. Don't try it.")], "tape.heard"),
    ],
  }),
  scene("didnt-call", {
    kind: "phone", when: "after-game", title: (n) => n.tale.people["friend"]?.name ?? "A call", if: all(games(6), after("seats")),
    lines: [
      him("i didn't call. i want it noted. it's been three hours and i didn't call"),
      him("ok i'm calling"),
      see("The phone rings. It is six minutes about the parking at the stadium."),
      ...first("end",
        iff(played, him("you looked like you. out there. ok bye")),
        him("i watched the sideline the whole time. ok bye"),
      ),
    ],
    choices: [
      a("back", "Call back.", [him("what. i've gone. i'm gone.")], "tape.called-back"),
      a("parked", "Saw you parked far.", [him("SO far. anyway.")], "tape.parked"),
    ],
  }),
  scene("bags", {
    when: "event", place: "office", title: "Black bags again", must: true, end: "packed", if: all(over, after("neighbor")),
    lines: [
      see("Monday, the season over. Mulgrew is packing a box."),
      mulgrew("Did we do enough?"),
      ...first("room",
        iff(won, mulgrew("Apparently we did.")),
        mulgrew("We didn't. Do we need that lamp? We don't have anywhere to put that lamp."),
      ),
      iff(has("tape.owned"), mulgrew("I told them one of us says my fault. I didn't say which.")),
      iff(has("tape.blamed", "tape.silent"), mulgrew("We're going to work on the talking.")),
      crandall("Take the stool. It's not a present. I can't get it in the car."),
      iff(has("tape.chicken", "tape.couch"), sut("I have you down for the chicken. I have the next one.")),
      iff(has("tape.honest"), mari("The ankle and I are still on speaking terms. That's down to you.")),
      iff(won, hollings("Exit meetings at eight. Eight is seven forty-five.")),
      iff((n) => !won(n), hollings("Bus at nine. Nine is eight fifty.")),
    ],
  }),
];

/** Marks nothing reads yet: each is for a scene that needs the veteran on the roster, Tull's line, or the line in the game. */
export const ROOKIE_LATER: Record<string, string> = Object.fromEntries(
  [
    "tape.asked", "tape.spelled", "tape.over", "tape.level", "tape.fair", "tape.knee", "tape.fast", "tape.look", "tape.dunno", "tape.kept", "tape.why", "tape.ran", "tape.containers", "tape.later-call",
    "tape.first-thanks", "tape.first-enjoyed", "tape.seats-two", "tape.seats-buy", "tape.days", "tape.card", "tape.copied", "tape.liar", "tape.hush", "tape.no-chicken", "tape.tull-nervous", "tape.tull-held", "tape.tull-luck",
    "tape.sat", "tape.stood", "tape.taught", "tape.beatable", "tape.looked-up", "tape.didnt-look", "tape.watched", "tape.said-no",
    "tape.shop-sheet", "tape.shop-three", "tape.shop-off", "tape.lou-bread", "tape.lou-friend", "tape.one-more", "tape.stop", "tape.talk", "tape.heard", "tape.called-back", "tape.parked",
  ].map((m) => [m, "the rest of the rookie season: the veteran on the roster, Tull's line, the in-game line, the wall"]),
);
