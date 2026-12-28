/**
 * Career · Football: the rookie season, "The Tape on the Helmet". Only in a career that was made with the arcade look (`TaleWorld.arcade`), and
 * only in its first pro season. These are the scenes that need nothing new from the game: the veteran and the practice squad man are not yet on the roster,
 * so nothing here says where either of them stands on it. Pure.
 */
import type { Moment, TaleChoice, TaleLine, TaleNow, Test } from "../../tale/types";
import { leagueMe } from "../world/pro";
import { all, emory, has, him, mark, pros, saw, says, see, W } from "./read";

const harold = says("harold"), crandall = says("crandall"), sut = says("sut"), mulgrew = says("mulgrew"), hollings = says("hollings"), mari = says("mari"), parent = says("parent");
const lou = says("lou"), barber = says("barber"), chair = says("chair"), you = says("you");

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
      iff(high, see("Ninety helmets with tape across the front, and one with a printed name. It's yours, and everybody's looking at it.")),
      iff(high, harold("They had me print this one back in April! I said, I don't even know his head size yet. Try it on, please.")),
      iff((n) => !high(n), harold("Hi, I'm Harold, I do the helmets. There's ninety of you this week, and I only print names for fifty-three.")),
      iff((n) => !high(n), see("He tears off a strip of white tape, writes your name on it, and smooths it over the front of a helmet.")),
      iff((n) => !high(n), harold("So for now you get tape. Don't pick at it, everybody picks at it.")),
      iff(late, harold("That should hold for a week or two. I mean... well, you know what I mean.")),
    ],
    choices: [
      a("when", "When do I get a real one?", [harold("Oh, that's not up to me. They give me a list the last day, and I go find my printer.")], undefined, { if: (n) => !high(n), do: [mark("tape.asked")] }),
      a("spelled", "Hey, you spelled it right.", [harold("Well, I checked. Some fellas only get the one week here, so I want them to be able to keep it.")], "tape.spelled", { if: (n) => !high(n) }),
      a("tape", "Can I get tape like everybody else?", [harold("Over the printing? That took me an hour. ...No, I see what you're doing. Hand it here."), see("He puts a strip over your printed name. The guy next to you stops staring.")], "tape.over", { if: high }),
      a("good", "It looks good, thanks.", [harold("It's level, too. I used a level."), see("Behind you somebody goes \"It's LEVEL!\" in a high voice. You hear that one all week.")], "tape.level", { if: high }),
    ],
  }),
  scene("neighbor", {
    when: "between", place: "locker", title: "Neighbor", if: all(games(1), after("cheap-tape")),
    lines: [
      see("The locker next to yours is Crandall's. It's his twelfth season, and he plays your position. He's taping a knee that already has tape on it."),
      iff(high, crandall("Morning, neighbor. I put my stool in front of your locker already. Figured I'd save them the trouble of moving me.")),
      iff(high, crandall("You know I get a bonus if I play half the snaps this year? Guess who they drafted to play the other half.")),
      iff(high, crandall("So don't come asking me how anything works. They pay four coaches for that. One of them's even good.")),
      iff(middle, crandall("Morning, neighbor. You're on my stool.")),
      iff(late, crandall("Morning. Don't tell me your name yet, okay? I learned six of them last August. And that's my stool.")),
      iff((n) => !high(n), crandall("Look, one of us is keeping this job, and I've got a guy putting a new roof on my house right now. You see my problem.")),
      iff((n) => !high(n), crandall("So I won't be helping you. It's nothing personal. I just wanted to say it to you and not behind your back.")),
    ],
    choices: [
      a("fair", "That's fair.", [iff((n) => !high(n), crandall("Oh, don't be nice about it. Now I have to feel bad all day.")), iff(high, crandall("Don't agree with me, I had a whole speech left.")), iff(high, see("He turns his stool around to face the wall. In a room this small, that takes some work."))], "tape.fair"),
      a("ask", "I didn't ask for your job.", [iff((n) => !high(n), crandall("No, I know. Give it till week three. By then you'll want it so bad you'll be nice to my wife.")), iff(high, crandall("I know, somebody upstairs did. You're the fourth one he's drafted for my job, and I outlasted three."))], "tape.didnt-ask"),
      a("knee", "How's the knee?", [crandall("Which one? Ha. Here, make yourself useful and hold this end."), see("You hold the tape while he goes around, and around again.")], "tape.knee"),
    ],
  }),
  scene("page", {
    place: "office", title: "What do we do", if: all(games(2), after("neighbor")),
    lines: [
      see("That night, at the team hotel. You've got the playbook open on your tablet when somebody knocks."),
      mulgrew("Are we asleep? No? Great, I couldn't sleep either. Page sixty-two, what do we do here?"),
      by(mulgrew, {
        qb: "Two safeties, and one of them starts walking down. So where do our eyes go?",
        rb: "They're sending one more guy than we can block. Do we see him? And is he ours?",
        wr: "The corner's just sitting there waiting on our out route. So do we still run the out route?",
        db: "Two of them cross right in front of us. Which one do we have now?",
        front: "The back stays in to block. Do we still have him, or did we just let him go?",
      }),
    ],
    choices: [
      a("fast", "Answer fast.", [mulgrew("Ooh, that was quick! Was it right, though? Do we want to sleep on it?"), see("He says good night and goes. He never tells you if it was right.")], "tape.fast"),
      a("look", "Can I look it up?", [mulgrew("Will they let us look on Sunday?"), see("He turns the tablet over."), mulgrew("Try it again, no rush. If we blow this one, they won't yell at you, they'll yell at me.")], "tape.look"),
      a("dunno", "Honestly, I don't know.", [mulgrew("Okay! See, that I can work with. You know how many guys just make something up?"), see("He sits down on the other bed and stays an hour.")], "tape.dunno"),
    ],
  }),
  scene("fourth-august", {
    place: "locker", title: "Fourth August", if: all(games(1), (n) => n.games <= 4, (n) => !cut(n), after("cheap-tape")),
    lines: [
      see("Lunch, the last table. There's a guy of about twenty-six with two plates and a small notebook."),
      sut("You can sit, nobody's using it. I'm Sut. I'm not going to eat both of these at once, if you're wondering."),
      iff(high, sut("You get the first rep of every drill, did you know that? I counted. I spent three camps watching guys like you go first.")),
      iff(high, sut("This was my fourth. At the end of practice you were bent over and nobody wrote it down. If I bend over, somebody writes it down.")),
      iff((n) => !high(n), sut("I've got you in here, look. I do a page for everybody.")),
      iff((n) => !high(n), see("In the notebook there's a line for every man in camp. Under his own name he has marked every rep he got. There are nineteen.")),
      iff((n) => !high(n), sut("This was my fourth August. They've cut me three times and called me back twice, so I'm only down one.")),
      iff((n) => !high(n), sut("I just need to get on film more. Nobody signs a guy off nineteen reps.")),
    ],
    choices: [
      a("give", "You can take one of mine.", [sut("Seriously? Just one, then. I don't want you getting in trouble. Thank you."), see("He writes it down and draws a box around it.")], "tape.gave"),
      a("need", "Sorry, man, I need all of mine.", [sut("No, yeah, don't be sorry. I'd have told me the same thing my first year.")], "tape.kept"),
      a("why", "Why do you keep coming back?", [sut("Well, lunch is free."), by(sut, { qb: "No, it's... I had a guy wide open once, and they blew the whistle. I still think about it. He was so open.", rb: "No, it's... I broke through once, nobody in front of me, and they'd already stopped the drill. I still think about that.", wr: "No, it's... my second August I got wide open on a deep one, and he threw it the other way. I still think about that.", db: "No, it's... I picked one off once, clean, and there was a flag on the play. I still think about that one.", front: "No, it's... I got to the quarterback once, clean, and they'd already stopped the drill. I still think about that." })], "tape.why"),
    ],
  }),
  scene("fifty-three", {
    place: "tunnel", title: "Fifty-three", must: true, when: "event", if: all(camp, after("cheap-tape", 1)),
    lines: [
      see("The last day of camp. Harold is in the hall with a list and a roll of black bags."),
      iff(all(made, high), see("Nobody was ever going to cut you, and you're the only one in the hall who looks like he slept.")),
      iff(all(made, (n) => !high(n)), see("Harold takes your helmet away. When he brings it back, your name is printed on it, and he hands you the old strip of tape.")),
      iff(all(made, (n) => !high(n)), harold("Congratulations! Here, some fellas like to keep the tape. I would.")),
      iff(squad, harold("You're on the practice squad, so I'm leaving the tape on for now. I put a fresh piece, the old one was curling.")),
      iff(squad, see("You keep your locker. The pay is a lot smaller.")),
      iff(cut, see("Harold peels the tape off your helmet. He doesn't throw it away.")),
      iff(cut, harold("I'm sorry, kid. I'll hang on to this, okay? I've had to put them back on before.")),
    ],
  }),
  scene("eleven-days", {
    kind: "talk", place: "home", title: "Eleven days", if: all(after("fifty-three"), cut),
    lines: [
      see("Your parent's kitchen. Your phone has been on the table, face up, for every meal this week."),
      parent("Is the sound on? I called it from the hall before, just to make sure. That was me, sorry, I should've said."),
      see("It rings. It's Sut."),
      sut("Hey, it's Sut, from camp. It's not them, sorry, I should've texted. I just wanted to say, keep running. When they call, that's the first thing they ask."),
    ],
    choices: [
      a("run", "Okay. I'll go now.", [see("You run around the block until dark. Your parent times you from the car, with the oven timer.")], "tape.ran"),
      a("point", "What's the point, man?", [sut("I was on day thirty once when they called, and I was fat. Go put your shoes on. I'll wait, I've got minutes.")], "tape.ran"),
    ],
  }),
  scene("containers", {
    kind: "phone", title: "Four containers", if: all(after("fifty-three"), (n) => n.games <= 3),
    lines: [
      parent("Hi! So I made four containers of food and froze them. Do you have a freezer there? Can you mail a container? What's your address going to be on Friday?"),
    ],
    choices: [
      a("made", "I made the team.", [parent("I know! I've been hitting refresh since six this morning! I had to put my phone down and go outside. ...So is that a yes on the freezer?")], "tape.containers", { if: made }),
      a("squad", "I'm on the practice squad.", [parent("Okay. Is that good? So you go to work all week and then you don't go to the game. Well, somebody has to. I'm sending all four.")], "tape.containers", { if: squad }),
      a("cut", "They let me go.", [parent("Oh. Okay. Then don't tell me your address. Come home and eat them here.")], "tape.containers", { if: cut }),
      a("busy", "Can we do this later?", [parent("Sure, sure, go. They're frozen, they can wait. I'll just stand here with the lid off.")], "tape.later-call"),
    ],
  }),
  scene("our-eyes", {
    when: "after-game", place: "office", title: "Our eyes", if: games(1),
    lines: [
      see("Monday in the position room, lights off. Mulgrew has stopped the film on you. It's from Wednesday's practice."),
      mulgrew("Okay, who's this handsome guy? Is that us? What are we doing there?"),
      by(mulgrew, {
        qb: "We stared at him the entire way. Did we think they weren't going to notice?",
        rb: "The hole's over here, right? So why are we over there?",
        wr: "Did we catch it yet? Because it looks like we're already running with it.",
        db: "Are we watching our man or the quarterback? Because we can't really do both, can we?",
        front: "Look how fast we got around the edge! And where's the quarterback? Did we just run past him?",
      }),
      crandall("He ran that same clip on me last year, except he was yelling."),
    ],
    choices: [
      a("mine", "That's my fault.", [mulgrew("Is it? I'm the one who taught it to us. Let's say we split it."), see("He writes something down next to your name. He looks pleased.")], "tape.owned"),
      a("told", "I was told to do that.", [mulgrew("Were we? By who? Because I'd love to talk to him."), see("Crandall gets very busy with his shoelace.")], "tape.blamed"),
      a("quiet", "Say nothing.", [mulgrew("Are we thinking about it? Okay. We'll just leave it up, then."), see("You're on the screen for the rest of the meeting.")], "tape.silent"),
    ],
  }),
  scene("first-sunday", {
    when: "after-game", place: "locker", title: "The first Sunday", if: all(games(1), (n) => n.games <= 3),
    lines: [
      harold("Let me see the helmet before you sit down. Oh, good, only one scratch. You took nice care of it."),
      ...first("how",
        iff(all(played, (n) => !!n.last?.started), crandall("So you got to stand in my spot all day. How was it? Drafty, right?")),
        iff(all(played, didIt), crandall("Hey, neighbor. You had one job out there and you did it. I hate to say it, but that's a good first day.")),
        iff(played, crandall("Quit moping, neighbor. You'll see the same guy again next year, and he's not getting any younger either.")),
        crandall("Well, neighbor, that was three hours of standing. My feet hurt. How are yours?"),
      ),
    ],
    choices: [
      a("thanks", "Thanks, Crandall.", [crandall("For what? I didn't help you. If anybody asks, I didn't help you.")], "tape.first-thanks"),
      a("enjoy", "I loved every second of it.", [crandall("Yeah, well. Come tell me that again in December when you can't get your socks on.")], "tape.first-enjoyed"),
    ],
  }),
  scene("seats", {
    kind: "phone", title: (n) => n.tale.people["friend"]?.name ?? "A text", if: games(2),
    lines: [
      him("ok so i'm at your stadium. outside it. it's tuesday so there's nobody here"),
      him("i think i figured out which seat i want. you can kind of see in through the gate"),
      him("do players get free tickets or do i buy one? i can buy one. don't make it weird, i can totally buy one"),
    ],
    choices: [
      a("two", "I get two. They're yours.", [him("TWO"), him("who's the other one for. can i put my jacket on it")], "tape.seats-two"),
      a("broke", "Buy it, I'm broke till Friday.", [him("you're IN THE LEAGUE how are you broke"), him("ok fine i'm buying you a hot dog too then")], "tape.seats-buy"),
      a("tuesday", "Why are you there on a Tuesday?", [him("i had the day off"), him("i've kind of had a lot of days off")], "tape.days"),
    ],
  }),
  scene("card", {
    when: "between", place: "locker", title: "The order", if: all(games(2), after("our-eyes")),
    lines: [
      see("Wednesday. Crandall is lying on the floor of the position room with his legs up against the wall."),
      crandall("Don't look at me like that. Left knee, right hip, then the left knee again. That's how long it takes everything to wake up."),
      crandall("Since you're standing, get me the card off my shelf. The one in the sandwich bag."),
      see("It's a note card, worn soft. One line has a star next to it."),
      by(crandall, {
        qb: "\"Watch their safety's feet. He's lying with the rest of him.\" Yeah, I wrote that. He got me twice.",
        rb: "It says which one of our linemen is always late. Don't you dare tell him.",
        wr: "That's every corner who grabs, and which refs will actually call it. Took me nine years.",
        db: "Those are the receivers who quit running when the ball's going somewhere else. It's a longer list than you'd think.",
        front: "That's every tackle who slides his foot back when it's a pass. They don't know they do it.",
      }),
      crandall("And I'm not teaching you anything. I'm a man on a floor who left a card out."),
    ],
    choices: [
      a("thank", "Thank you. Really.", [crandall("Okay, okay, don't get misty. Help me up.")], "tape.card"),
      a("broke", "So much for not helping me.", [crandall("Hey, I lasted three weeks! My wife said two.")], "tape.card", { if: has("tape.didnt-ask") }),
      a("cant", "I can't take your card.", [crandall("Who said take it? Copy it, and put it back in the bag. I've had that bag since my second year.")], "tape.copied"),
    ],
  }),
  scene("ankle", {
    place: "training", title: "Good morning, ankle", if: games(3),
    lines: [
      see("The training room. Mari talks to your leg, not to you."),
      mari("Good morning, ankle! Good morning, shoulder. Did you two get any sleep?"),
      mari("I know he told everybody upstairs you're fine. I'm asking you, though."),
    ],
    choices: [
      a("sore", "It's pretty sore, actually.", [mari("Oh, he talks! Thank you. Sore is easy, I can fix sore. Lie back.")], "tape.honest"),
      a("good", "I'm good.", [see("She presses on it. You make a noise."), mari("Did you hear that, ankle? He says you're good.")], "tape.liar"),
      a("write", "Can you not write it down?", [mari("I have to write it down, sweetie. But nobody ever asks to read it unless I tell them to.")], "tape.hush"),
    ],
  }),
  scene("chicken", {
    place: "locker", title: "Lunch money", if: all(games(3), after("fourth-august")),
    lines: [
      see("Monday lunch. Sut has only bread and soup, and his phone is face down on the table."),
      sut("My rent goes out on Mondays. I pay by the week, since I never know how many weeks I've got."),
      sut("I'm not asking for anything, okay? You were looking at my soup, so I'm telling you."),
      iff(has("tape.gave"), sut("Hey, I've still got that rep you gave me. I've watched it nine times. I look pretty good.")),
    ],
    choices: [
      a("mine", "I'm buying you the chicken.", [sut("Okay, but I'm writing it down. No, I really do pay these back. I paid a guy last year who'd forgotten my name.")], "tape.chicken"),
      a("couch", "Come stay at my place.", [sut("You've known me five weeks! I could be anybody."), see("He thinks about it for most of the soup."), sut("...Do you have parking?")], "tape.couch"),
      a("next", "You can get the chicken next week.", [sut("Yeah. If I'm still here next week, I'm getting two.")], "tape.no-chicken"),
    ],
  }),
  scene("two-things", {
    kind: "phone", title: "Emory Tull", if: all(games(3), (n) => n.games <= 8, (n) => !!n.tale.people["tull"] && W(n).guys?.some((g) => g.id === "guy-tull" && !g.done && g.at.stage === "pro") === true),
    lines: [
      emory("Hello, it's Emory. I found a really good mouthguard, so I've mailed you two. Please don't feel you have to write back about it."),
      emory("I watched your first game, by the way. The whole thing. I had to ask the hotel to change the channel for me."),
    ],
    choices: [
      a("nervous", "Are you nervous out there?", [emory("Yes, terribly. Nobody here has asked me that. Are you?")], "tape.tull-nervous"),
      a("keep", "Keep your mouthguards, man.", [emory("They're already in the mail, I'm afraid. But I'll keep a spare here for when you change your mind.")], "tape.tull-held"),
      a("luck", "Good luck till we play you.", [emory("Oh. Thank you. I should have said that first, shouldn't I? Good luck to you too.")], "tape.tull-luck"),
    ],
  }),
  scene("not-him", {
    place: "home", title: "Fresh Cuts", if: games(5),
    lines: [
      see("Fresh Cuts. Your last game is on the TV, muted."),
      barber("Sit down, sit down. Hey, is that you on the screen? In the big hat?"),
      chair("Nah, that's not him. I'd know that head anywhere."),
      barber("Okay, so which one of these guys is your coach?"),
    ],
    choices: [
      a("sheet", "The one with the big sheet.", [barber("Him? He looks like he lost his car in a parking lot.")], "tape.shop-sheet"),
      a("three", "I've got three of them.", [barber("Three! And not one of them told you about that neckline?")], "tape.shop-three"),
      a("off", "Can you turn it off?", [barber("Aw, he's shy. Okay, okay, it's off."), chair("Good. Wasn't even him.")], "tape.shop-off"),
    ],
  }),
  scene("sandwich", {
    place: "home", title: "Lou's board", if: all(games(5), after("not-him")),
    lines: [
      see("Lou is at the board with a piece of chalk."),
      lou("No, I'm not putting your name up there. Everybody asks me that."),
      lou("Do something good twice, you get a sandwich. Right now you're a side."),
    ],
    choices: [
      a("what", "What would be in it?", [lou("So far? Bread. Play better and I'll put something on it."), lou("...Here, eat this one. You look thin.")], "tape.lou-bread"),
      a("friend", "Put my friend's name up instead.", [lou("That one? What'd your friend ever do twice?"), lou("Comes in every day, I guess. I'll think about it.")], "tape.lou-friend"),
    ],
  }),
  scene("ladder", {
    place: "home", title: "The roof", if: all(games(7), after("card")),
    lines: [
      see("A weeknight at Crandall's house. Half the roof is covered in blue plastic."),
      crandall("There he is! Hold this ladder for me, would you?"),
      see("You hold it. He doesn't climb it. He just stands next to you and looks up."),
      crandall("I'm not going up there with this knee, are you nuts? I just didn't want to stand out here by myself."),
      crandall("My wife wants me to quit. The knee wants me to quit. The roof guy wants half the money by Friday, so he's the only one on my side."),
    ],
    choices: [
      a("more", "So play one more year.", [crandall("At whose position, neighbor? ...Yeah. It gets quiet when you do the math, doesn't it?")], "tape.one-more"),
      a("stop", "I think you should stop.", [crandall("Sure you do! You'd get my locker, my stool, everything. ...She'd be so happy, though.")], "tape.stop"),
      a("talk", "Want me to talk to the team?", [crandall("And say what? \"Hi, I'm the rookie, please don't cut the old guy I'm replacing?\" That's sweet. Don't do it.")], "tape.talk"),
    ],
  }),
  scene("stool", {
    when: "between", place: "locker", title: "Neighbor's stool", if: all(games(1), made, after("neighbor"), (n) => !!n.last?.started),
    lines: [
      see("Crandall has put his stool in front of your locker."),
      crandall("You start now, so you get the good stool. Sit down, and please don't make a thing out of it."),
      iff(has("tape.card", "tape.copied"), crandall("And read line four on the card again. If you forget everything else, just do line four.")),
      hollings((n) => `${n.save.player.last.slice(0, -1)}! It's eleven fifty-two. Meeting's at eleven fifty-four, so walk fast.`),
      crandall("Ha, he almost had your name! It took him till my second contract to get mine."),
    ],
    choices: [
      a("sit", "Sit down on it.", [crandall("Wobbles, right? It's the left leg. You get used to it.")], "tape.sat"),
      a("stand", "Nah, that's your stool.", [crandall("Fine, then it goes back. I offered, you heard me offer."), see("He walks off and leaves it right where it is.")], "tape.stood"),
    ],
  }),
  scene("film-of-him", {
    when: "between", place: "office", title: "Do we know this man", if: all(tullAhead, (n) => !!n.tale.people["tull"]),
    lines: [
      see("Mulgrew has film of Emory Tull up on the screen. He plays your position, and he does everything very neatly."),
      mulgrew("Don't we know this guy? Didn't we go to school with him or something?"),
      mulgrew("Because look at his feet. That's our footwork! So why does it look better on him?"),
      crandall("Because that kid practices it in his kitchen. You can tell."),
      see("Your phone buzzes on the table. It's Emory himself."),
      emory("I imagine you're watching film of me today. I've been watching you, so I thought it was only fair to say so."),
    ],
    choices: [
      a("taught", "He taught me some of that.", [mulgrew("Did he? Then can we call him up and ask why we stopped doing it?")], "tape.taught"),
      a("beat", "He can be beat.", [mulgrew("Okay, great! By who?"), you("By me."), mulgrew("Can I write that down? I'm writing that down.")], "tape.beatable"),
    ],
  }),
  scene("your-seat", {
    kind: "phone", when: "between", title: (n) => n.tale.people["friend"]?.name ?? "A text", if: all((n) => week(n) >= 10 && week(n) <= 18, after("seats")),
    lines: [
      him("i'm in it"),
      him("my seat!! the real one. there's a cup holder"),
      iff(has("tape.called-back"), him((n) => `your ${n.tale.people["parent"]?.name.toLowerCase() ?? "parent"} is sitting next to me and tried to bring in a whole container of food. they took it. it got loud`)),
      iff((n) => !n.tale.marks["tape.called-back"], him("i bought it so it's kind of high up. you can't see me from there so don't even try")),
    ],
    choices: [
      a("look", "Look up anyway.", [him("DON'T LOOK you're supposed to be working"), him("oh no you looked. hi")], "tape.looked-up"),
      a("dont", "Don't look up.", [him("good. very professional"), him("ok it's been a minute. you could look a little")], "tape.didnt-look"),
    ],
  }),
  scene("last-one", {
    when: "between", place: "locker", title: "The last one", if: all((n) => week(n) === 18, made, after("neighbor")),
    lines: [
      see("Crandall is taping his knee. Halfway around he stops, with the roll in his hand."),
      crandall("I'm not saying this is my last one, neighbor. I haven't decided."),
      crandall("But if I'm slow packing up after, just let me be slow, okay?"),
      iff(has("tape.one-more"), crandall("And don't go being nice to me out there. If you're nice, I'll know you think it's the last one too.")),
    ],
    choices: [
      a("watch", "I'll wait for you after.", [crandall("You don't have to wait. It's a bag and a stool. ...Yeah, okay. You can carry the stool.")], "tape.watched"),
      a("not", "It's not your last one.", [crandall("Oh, now you're my doctor? Go get dressed.")], "tape.said-no"),
    ],
  }),
  scene("how-long", {
    when: "event", place: "training", title: "Two coffees", if: all(hurt, after("ankle", 0)),
    lines: [
      mari("Well, good morning, all of you. Looks like I'm going to be seeing you every day for a bit."),
      see("Hours later Crandall comes in with two coffees. He drinks from both of them."),
      crandall("Sorry, these are both mine, it's been a day. So how long did they say?"),
      see("You tell him."),
      crandall("I had that same thing. Three weeks. I told them it was one, and I limped till Christmas."),
      crandall("Look, I'm getting your snaps on Sunday, and I'm going to love it. So just don't watch my face, okay? I'll feel terrible."),
    ],
    choices: [
      a("watch", "Oh, I'm watching your face.", [crandall("Then I'm wearing the dark visor.")], "tape.heard"),
      a("three", "You came back after one week?", [crandall("I did, and I played like garbage. Take every week they give you. I'm saying that for me, too.")], "tape.heard"),
    ],
  }),
  scene("didnt-call", {
    kind: "phone", when: "after-game", title: (n) => n.tale.people["friend"]?.name ?? "A call", if: all(games(6), after("seats")),
    lines: [
      him("ok i just want you to know the game's been over for three hours and i didn't call. i gave you space"),
      him("ok i'm calling"),
      see("Your phone rings. You hear all about the stadium parking for six minutes."),
      ...first("end",
        iff(played, him("anyway you looked like you out there. like in the yard. ok that's all bye")),
        him("i know you didn't get in. i watched you on the sideline the whole time though. ok bye"),
      ),
    ],
    choices: [
      a("back", "Call right back.", [him("hello?? i just hung up! did i forget something")], "tape.called-back"),
      a("parked", "How far away did you park?", [him("SO far. there was a cow. i'm not joking")], "tape.parked"),
    ],
  }),
  scene("bags", {
    when: "event", place: "office", title: "Black bags again", must: true, end: "packed", if: all(over, after("neighbor")),
    lines: [
      see("Monday. The season's over, and Mulgrew is putting his office into a box."),
      ...first("room",
        iff(won, mulgrew("So did we do enough this year? I think we did! Didn't we?")),
        mulgrew("We didn't do enough, did we? No. Hey, do we want this lamp? I've got nowhere to put this lamp."),
      ),
      iff(has("tape.owned"), mulgrew("You remember when we said \"that's my fault\" in the film room? Do we know how many rookies never say that?")),
      iff(has("tape.blamed", "tape.silent"), mulgrew("Next year, could we talk a little more in the film room? Would that kill us?")),
      crandall("Here, neighbor, take the stool. It's not a present, all right? It won't fit in my car."),
      iff(has("tape.chicken", "tape.couch"), sut("I've still got you in the notebook for the chicken. Next one's on me, I mean it.")),
      iff(has("tape.honest"), mari("Goodbye, ankle! You did great. And tell him thanks for being honest with me, it helped.")),
      iff(won, hollings("Exit meetings are at eight tomorrow. If you walk in at eight, you're fifteen minutes late.")),
      iff((n) => !won(n), hollings("Bus leaves at nine. I'll be on it at eight fifty, and so will you.")),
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
