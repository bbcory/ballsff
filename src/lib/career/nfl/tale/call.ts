/**
 * Career · Football: chapter 1, "The Call", from declaring to the drive to camp (STORY-CHAPTER-1-FOOTBALL.md). Only in a career that was made
 * with the arcade look, and only the one time he declares. Nothing about his play is said that the game doesn't record: the college record, games
 * missed, the drills' numbers, what he answered in a room, where he was picked. Pure.
 */
import type { Moment, TaleChoice, TaleLine, TaleNow, Test } from "../../tale/types";
import { combineZ, COMBINE_NORMS } from "../world/draft";
import { AGENTS } from "../world/predraft";
import { school } from "../world/schools";
import { rivalIn } from "./friend";
import { all, has, him, mark, not, pros, saw, says, see, silent, W } from "./read";

// (Heard from somewhere else: nobody stands in the room for these.)
const text = says("friend.text"), agentCalls = says("agent.phone"), tullCalls = says("tull.phone"), scoutCalls = says("Scout.phone"), abelCalls = says("Mr. Abel.phone"), kovalCalls = says("Mr. Koval.phone"), dougCalls = says("Doug.phone");
const you = says("you"), coach = says("Coach"), parent = says("parent"), agent = says("agent"), pruett = says("Doc Pruett"), rusk = says("Rusk"), tull = says("tull");
const spotter = says("Spotter"), receiver = says("Receiver"), abel = says("Mr. Abel"), head = says("Head coach"), woman = says("Woman with a clipboard"), son = says("Somebody's son");
const scout = says("Scout"), man = says("The man"), desk = says("Desk"), koval = says("Mr. Koval"), doug = says("Doug"), club = says("A team.phone"), caller = says("A man.phone");

const same = (t: string) => () => t;

const STREAM = same("the stream froze right when you took off so i missed it");
const FROZE = same("ok it didn't freeze. i saw it. bench is next though right? you're good at bench");
const CALLED = (n: TaleNow) => (sameAgent(n) ? "Told you I'd call, didn't I? Okay, go pack." : "You said it right. That's a job. Now go pack, I'll do the paperwork.");
const NERVES = same("i'm not nervous. are you nervous");
const GRASS = same("He parked on my grass. You both saw that, right?");
const GATE = same("The gate. A man with a list finds your name on the second page and points you to an open door. It smells like tape in there.");
const AGENT_NEXT = same("Okay, you can get dressed. Next!");
const TAKING = same("Is that you? Sit down for this one. We're taking you! And keep it quiet a second, the TV's behind and you'll spoil it for your family.");
// Lines that more than one answer ends on.
const L0 = same("I wrote your time on my hand, and mine on the other. I'd rather not say which one's better. Is that all right?");
const L1 = same("You eat breakfast?");
const L2 = same("It's the only thing he asks. You say yes, and he nods like that settles it.");
const L3 = same("The scout walks you out to the hallway.");
const L4 = same("I was at that game in the rain, third quarter. You got hit and it took you a while, but you got up. I've been telling them about it all year.");
const L5 = same("He goes back in.");
const L6 = same("Upstairs, an office with a window on the field. Mr. Koval does the money here. He doesn't look up.");
const L7 = same("He reads your numbers like they're a gas bill.");
const L8 = same("I should tell you, if we take you, it won't be because we like you. Are you okay with that?");
const L9 = same("I mean... sure. As long as you take me.");
const L10 = same("Ha. Fine. We usually get around to liking people by the second contract.");
const L11 = same("I passed a boy's knee once when I shouldn't have. That's why I push so hard.");
const L12 = same("Rusk checks one watch, then the other one.");
const L13 = same("Man, you throw hard! No, keep doing it. I just need to feel my fingers again.");
const L14 = same("Listen, if I'm not here in July, don't hold it against the building. It's a good place, honest.");

/** The ones who are only in this chapter: a plain name each, no memory of their own. */
export const CALL_VOICES = ["Coach", "Doc Pruett", "Rusk", "Spotter", "Receiver", "Mr. Abel", "Head coach", "Woman with a clipboard", "Somebody's son", "Scout", "The man", "Desk", "Mr. Koval", "Doug", "A team", "A man"];

// ---------------------------------------------------------------- what the scenes ask

const chapter: Test = (n) => !!W(n).tale?.arcade && !!n.tale.people["agent"];
const before: Test = (n) => W(n).stage === "predraft" && !!W(n).pre;
const after: Test = (n) => W(n).stage === "pro" && n.games === 0 && pros(n) === 0;
const pre = (n: TaleNow) => W(n).pre!;
const done = (k: string): Test => (n) => pre(n).done.includes(k);
const rooms = (min: number): Test => (n) => Object.keys(pre(n).interviews).length >= min;
const texting: Test = (n) => !silent(n);
const recent = (k: string): Test => (n) => n.save.facts.some((f) => f.k === k && n.step - f.at <= 6);
const taken = (lo: number, hi: number): Test => all(recent("draft.pick"), (n) => {
  const r = Number([...n.save.facts].reverse().find((f) => f.k === "draft.round")?.v ?? 0);
  return r >= lo && r <= hi;
});

const rival = (n: TaleNow) => rivalIn(W(n));
const tullIn: Test = (n) => !!rival(n) && !rival(n)!.done;
/** Whether Tull's name was called on the first night. */
const tullFirst: Test = (n) => {
  const x = W(n).night?.find((p) => p.name === W(n).tale?.names.rival.name)?.pick;
  return !!x && x <= 32;
};

/** His college record the season just gone, and games missed to injuries. */
const record = (n: TaleNow) => [...W(n).hist].reverse().find((h) => h.stage === "college")?.record ?? "";
const missed = (n: TaleNow) => n.save.facts.filter((f) => f.k === "injury").reduce((a, f) => a + Number(/out (\d+) week/.exec(f.t ?? "")?.[1] ?? 0), 0);
const college = (n: TaleNow) => (W(n).col ? school(W(n).col!.ab).name : "your school");

type Job = "qb" | "rb" | "wr" | "db" | "front";
const job = (n: TaleNow): Job => ({ QB: "qb", RB: "rb", WR: "wr", TE: "wr", CB: "db", S: "db" } as Record<string, Job>)[n.save.player.pos] ?? "front";
const part: Record<Job, string> = { qb: "shoulder", rb: "ankle", wr: "hamstring", db: "groin", front: "knee" };

/** The drills: how far above or under his position's usual he was (standard deviations, up is better). */
const z = (k: "forty" | "bench") => (n: TaleNow) => combineZ(n.save.player.pos, pre(n).combine ?? {})[k] ?? 0;
const forty = (n: TaleNow) => (pre(n).combine?.["forty"] ?? 0).toFixed(2);
const reps = (n: TaleNow) => String(pre(n).combine?.["bench"] ?? 0);
const slow: Test = (n) => z("forty")(n) <= -0.5;
/** The number he says he hopes to run: a shade better than usual for his position. */
const hope = (n: TaleNow) => {
  const [m, sd] = (COMBINE_NORMS[n.save.player.pos] ?? COMBINE_NORMS["WR"])!.forty;
  return (m - sd).toFixed(2);
};

/** The teams of the chapter: the first room (Mr. Abel's), the team that works him out, and the two that have him in. */
const asked = (n: TaleNow) => Object.keys(pre(n).said ?? pre(n).interviews);
const teamName = (n: TaleNow, ab?: string) => W(n).pro?.league.teams.find((t) => t.ab === ab)?.n ?? "one team";
const abel_ = (n: TaleNow) => asked(n)[0];
const upstairs = (n: TaleNow) => asked(n)[1] ?? asked(n)[0];
const laundry = (n: TaleNow) => asked(n)[2] ?? asked(n)[0];
const mineAb = (n: TaleNow) => W(n).pro?.league.teams[W(n).pro!.t]?.ab;
const onTeam: Test = (n) => (W(n).pro?.t ?? -1) >= 0;
const said = (a: string): Test => (n) => (pre(n).said?.[abel_(n) ?? ""] ?? "team") === a;

/** The agent in the booth: one of the three, the same one all career. */
export const boothAgent = (seed: number) => AGENTS[seed % AGENTS.length]!.id;
const booth = (n: TaleNow) => boothAgent(W(n).seed);
const kind = (id: string): Test => (n) => booth(n) === id;

const first = (group: string, ...lines: TaleLine[]) => lines.map((l) => ({ ...l, group }));
const iff = (t: Test, l: TaleLine): TaleLine => ({ ...l, if: l.if ? all(t, l.if) : t });
const a = (id: string, t: string, lines: TaleLine[], m?: string, o: Partial<TaleChoice> = {}): TaleChoice => ({ id, t, lines, ...(m ? { do: [mark(m)] } : {}), ...o });

type Scene = Omit<Moment, "id" | "thread" | "stage" | "if" | "kind" | "when" | "must"> & { if: Test; kind?: Moment["kind"]; late?: true };
/** `late` = after the draft. Each is a `must`: the chapter comes whole, an unanswered scene holds nothing back, and its own tests set the pace. */
const scene = (name: string, s: Scene): Moment => {
  const { late, ...rest } = s;
  return { kind: "talk", when: "event", must: true, ...rest, id: `nfl.call.${name}`, thread: "nfl.call", stage: [late ? "pro" : "predraft"], if: all(chapter, late ? after : before, s.if) };
};
const seen = (name: string, ago = 0) => saw(`nfl.call.${name}`, ago);
const night = ["night-first", "night-second", "night-third", "night-none"];
export const hadTheNight: Test = (n) => night.some((x) => !!n.tale.seen[`nfl.call.${x}`]);

/** Tull, after his own run. */
const hand: TaleLine[] = [iff((n) => tullIn(n), tull(L0))];
/** How room 614 ends, whatever word he said. */
const leaving: TaleLine[] = [
  iff(has("call.a-little"), head((n) => `Our doctor says you told her it hurts a little. How's that ${part[job(n)]}?`)),
  iff(not(has("call.a-little")), head(L1)),
  iff(not(has("call.a-little")), see(L2)),
  see(L3),
  scout(L4),
  see(L5),
];
/** Upstairs, after the desk: the man who does the money. */
const money: TaleLine[] = [
  see(L6),
  koval((n) => `You ran a ${forty(n)}.${pre(n).combine?.["bench"] ? ` ${reps(n)} on the bench.` : ""} Is that right?`),
  see(L7),
  koval(L8),
  you(L9),
  koval(L10),
];

// ---------------------------------------------------------------- the night itself

const sameAgent: Test = (n) => W(n).pre?.agent === booth(n);
const napkin = all(has("call.first-round"), sameAgent);
const nightScene = (name: string, t: Test, lines: TaleLine[], choices?: TaleChoice[], title = "The night"): Moment =>
  scene(name, { late: true, place: "home", title, if: all(not(hadTheNight), t), lines, ...(choices ? { choices } : {}) });

export const CALL: Moment[] = [
  scene("hinge", {
    place: "office", title: "The hinge", if: not(done("combine")),
    do: [{ world: "arcade" }],
    lines: [
      see("A week after your last game. Coach is on the floor of his office with a screwdriver, fighting with the door."),
      coach("Oh good, you've got hands. Hold the top of this for me. No, the door. Hold the door."),
      coach((n) => `It's been sticking since August. We went ${record(n)} and I never once got it to close.`, { if: (n) => !!record(n) }),
      coach("Hey, did you see we open at home next year? At home! We haven't had that in forever."),
      you("Coach, I'm declaring for the draft."),
      see("The screwdriver stops, then goes on."),
      coach("Okay. Wow. Okay. Hand me that screw, would you? Not that one."),
      see("It was that one. He takes it."),
      coach("So who else knows?"),
    ],
    choices: [
      a("first", "Nobody. You're the first.", [see("He looks at the hinge for a while."), coach("Huh. Well, thank you for walking over here."), coach("You can use our field in the spring if you need one. Just don't tell the whole team, they'll all want it.")], "call.told-first"),
      a("family", "My family.", [coach("Of course. No, that's right, family goes first."), see("He tries the door. It sticks."), coach("I'm happy for you, you know. I'm just mad at the door.")]),
      a("out", "It's kind of out already.", [coach("Yeah, my wife showed me on her phone. I was wondering if you'd come by."), see("He shuts the door behind you. Then you hear him trying to get it open again.")]),
    ],
  }),
  scene("mail", {
    kind: "phone", title: (n) => n.tale.people["parent"]?.name ?? "Home", if: seen("hinge"),
    lines: [
      parent("Hi, it's me. Where does your mail go now?"),
      you("My mail?"),
      parent("If you're not at the school anymore. There's going to be important things in there. And the dentist."),
      you("Just have them send it to you."),
      parent("Okay, but I'm going to open it. I'm telling you now so you can't be mad later."),
      parent("And your car. Is it even going to make it to wherever they send you?"),
    ],
    choices: [
      a("wont", "I might not need it.", [parent("What? Everybody needs a car. What if they put you somewhere with no bus?"), parent("I'll have the man look at it. I'm writing it down.")], "call.my-car"),
      a("not", "Honestly? Probably not.", [parent("Then you're taking mine. No, don't start, I can walk to work.")]),
      a("ok", "Are you all right?", [parent("Me? I'm asking about a car."), parent("...I'm sitting in it, actually. In the driveway. I just didn't want to call you from the kitchen.")]),
    ],
  }),
  scene("booth", {
    place: "office", title: "The bad one now", lapses: ["none"], if: all(done("showcase"), not(done("combine"))),
    lines: [
      see("Lou's, at the counter. It's only a first meeting, nothing gets signed. The agent has a folder next to the napkins, shut."),
      agent("I take three percent. I like to get that out first, so you don't sit there wondering."),
      agent("Okay, bad news first. I can't get you picked. If somebody tells you they can, make them write it down."),
      iff(kind("deal"), agent("You don't have to like me, by the way. You just need somebody who reads page nine of a contract before you sign it.")),
      iff(kind("brand"), agent("Hey, do that smile again. No, the one before. When you didn't know I was looking. People will love that.")),
      iff(kind("steady"), agent("And if you have a bad day out there, I'll tell you it was bad. You'll hate me until about lunchtime the next day.")),
      agent("If draft night goes wrong, I'm going to call you, and I need you to pick up. I had a guy once who didn't."),
      agent("So what did the last agent promise you?"),
    ],
    choices: [
      a("first", "He said first round.", [agent("Did he now."), see("They write something on a napkin and turn it face down."), agent("Hang on to that. When it's all over, turn it around and we'll see who was right.")], "call.first-round"),
      a("shoes", "A shoe deal.", [see("They lean back and look down at your shoes."), agent("You might get one, sure. Not with the people who made those, I hope.")]),
      a("none", "There wasn't one. You're the first.", [agent("Really? Okay. Thanks for being straight with me."), agent("Don't tell the next one that, though. Say you've been talking to people.")]),
    ],
  }),
  scene("hm", {
    // (A step after the booth: with the line it would be three at once.)
    place: "training", title: "Hm", if: all(seen("booth", 1), not(done("combine"))),
    lines: [
      see("The combine. A curtain, a paper sheet, and a long line of men in the same shorts. Doc Pruett has a form with a drawing of a body on it."),
      pruett("Morning. My hands are cold, I'm sorry, everybody complains. Left shoulder first."),
      pruett("Hm. And the other one. Hm."),
      see((n) => `She goes back to your ${part[job(n)]}.`),
      pruett((n) => `It says here you missed ${missed(n)} game${missed(n) === 1 ? "" : "s"}.`, { if: (n) => missed(n) > 0 }),
      pruett("Does it hurt when I do this?"),
    ],
    choices: [
      a("no", "No, ma'am.", [see("She presses harder, in the same place, and watches your face."), pruett("How about now? No? You're a good liar or a lucky man."), pruett(L11), pruett(AGENT_NEXT)]),
      a("little", "A little.", [pruett("Thank you! You're the first one all morning who's said that."), see("She writes for a long time. Somebody behind the curtain whispers, \"Don't ever say a little.\""), pruett(L11), pruett(AGENT_NEXT)], "call.a-little"),
      a("season", "It's just from the season.", [pruett("They all say that. Which game?"), see("You name one. She can't find it on her form, so she draws a small question mark on the drawing."), pruett(AGENT_NEXT)]),
    ],
  }),
  scene("line", {
    place: "field", title: "The line", if: all(done("showcase"), not(done("combine")), (n) => pre(n).scores?.["forty"] == null),
    lines: [
      see("The combine floor. A tape line, two cones at forty yards, and a man named Rusk with a watch in each hand."),
      iff(texting, text("ok i got the stream working")),
      iff(texting, text("so far it's just a guy in a blazer talking")),
      iff(texting, text("wait are you the tiny one by the cones?? wave if that's you")),
      iff(texting, text("also i ran a forty in the parking lot. i'm not telling you my time")),
      iff(tullIn, see("Emory Tull is stretching next to you, in two brand-new sleeves.")),
      iff(tullIn, tull("Oh, hello! I brought you a water. Don't worry, I've got my own, I packed two.")),
      iff(tullIn, tull("Can I ask what you're hoping to run? You don't have to say.")),
      iff(not(tullIn), rusk("You're up! Toes behind the tape!")),
    ],
    choices: [
      a("number", "Tell him your number.", [you((n) => `${hope(n)}, if I get a good start.`), tull("Oh, that's a really good number. I had a worse one in mind for you. Sorry."), rusk("On the line!")], undefined, { if: tullIn }),
      a("faster", "Faster than you.", [tull("Well, yes. I suppose I'd say the same, if I were ruder."), rusk("On the line!")], undefined, { if: tullIn }),
      a("none", "I try not to think about it.", [tull("Really? I've been thinking about yours all week. I couldn't sleep."), rusk("On the line!")], undefined, { if: tullIn }),
      a("line", "Get on the line.", [see("You get down in your stance. Everybody near the watches stops talking.")], undefined, { if: not(tullIn) }),
    ],
  }),
  scene("time", {
    place: "field", title: "The number", if: all(done("combine"), not(slow)),
    lines: [
      see(L12),
      ...first("rusk",
        rusk((n) => `${forty(n)}! Whoa. Hey, did you get that too? ${forty(n)}!`, { if: (n) => z("forty")(n) >= 0.5 }),
        rusk((n) => `${forty(n)}! Good, get some water. Who's next?`),
      ),
      ...first("friend",
        text("I STOOD UP. i'm in a waiting room. a man asked me to sit back down", { if: all(texting, (n) => z("forty")(n) >= 0.5) }),
        text("ok that's a good time right? the blazer guy didn't say anything mean", { if: texting }),
      ),
      ...hand,
    ],
  }),
  scene("time-slow", {
    place: "field", title: "The number", if: all(done("combine"), slow),
    lines: [see(L12), rusk((n) => `${forty(n)}.`), rusk("What happened, did you slip?")],
    choices: [
      a("yes", "Yeah, I slipped.", [rusk("Funny, I was looking right at your feet. All right, off you go."), ...hand, iff(texting, text(STREAM)), iff(texting, text(FROZE))]),
      a("no", "No. That's just my time.", [rusk("Well, I've been doing this twenty years and everybody slips. Good for you. Next!"), ...hand, iff(texting, text(STREAM)), iff(texting, text(FROZE))]),
    ],
  }),
  scene("bench", {
    place: "training", title: "Again", if: all(done("combine"), (n) => job(n) !== "qb" && !!pre(n).combine?.["bench"]),
    lines: [
      see("The bench. Two hundred and twenty-five pounds on the bar, and a man you've never met leaning over your face, upside down."),
      spotter("LET'S GO! I'm your best friend for the next minute! What's my name?"),
      you("Uh... I don't know?"),
      spotter("Doesn't matter! PUSH! Come on, up, up, up!"),
      spotter("Eight! No, that's still eight! You gotta lock it out, baby!"),
      ...first("reps",
        spotter((n) => `${reps(n)}! ${reps(n)}, are you kidding me? Where were you hiding that?`, { if: (n) => z("bench")(n) >= 0.5 }),
        spotter((n) => `${reps(n)}! See the guy at the end of the table? He looked up on that last one!`, { if: (n) => z("bench")(n) > -0.5 }),
        spotter((n) => `${reps(n)}. Okay, breathe. Nobody's drafting you for your arms, all right? Don't let them see you pout.`),
      ),
      iff((n) => z("bench")(n) >= 0.5, see("He helps you rack it and high-fives you, still upside down.")),
      iff(texting, text("how many was that?? i lost count")),
      iff(texting, text("i can do two. not with the weights on. just the bar")),
    ],
  }),
  scene("throwing", {
    place: "field", title: "The throwing", if: all(done("combine"), (n) => job(n) === "qb"),
    lines: [see("A net, a row of men with tablets, and a receiver you've never thrown to in your life."), receiver("Hey, what's up. Where are you gonna put it?")],
    choices: [
      a("front", "Out in front of you.", [receiver("That's what the last guy said, and he hit me in the ear."), see("You throw him ten. None of them hit him in the ear."), receiver(L13)]),
      a("run", "Just run. I'll find you.", [receiver("Oh, good. The last guy drew me a map."), receiver(L13)]),
    ],
  }),
  scene("room-614", {
    place: "office", title: "Room 614", if: all(done("combine"), rooms(1)),
    lines: [
      see((n) => `A hotel room with the bed pushed against the wall. The ${teamName(n, abel_(n))} staff sit in chairs too small for them. Mr. Abel runs the meeting. The head coach just looks at you.`),
      see("There's a woman with a clipboard, a young man who's somebody's son, and in the corner a scout in an old windbreaker. You've seen him at your games."),
      abel("Come in, sit. You get fifteen minutes. You're number thirty-one, and they tell me I was rude to the last nine, so bear with me."),
      abel("Tell me about the worst game you ever played."),
      iff(said("own"), you("Okay. I can tell you exactly what I did wrong.")),
      iff(said("own"), abel("Good. If you say it was the weather, I'm going to lunch.")),
      iff(said("own"), see("You start telling it.")),
      iff(said("own"), son("Oh, was that the one with the...")),
      iff(said("own"), abel("Let him finish, please.")),
      iff(said("own"), son("Sorry. Sorry, go ahead.")),
      iff(said("team"), you("Well, the guys around me played really hard that day.")),
      iff(said("team"), abel("That's nice, but I'm not drafting the guys around you. I asked about you.")),
      iff(said("team"), abel("What are you writing back there?")),
      iff(said("team"), scout("I put \"nice kid.\" He is one!")),
      iff(said("sell"), you("I'm the best player in this class.")),
      iff(said("sell"), abel("That's not what I asked. So, what, you never had a bad game?")),
      iff(said("sell"), abel("Put down \"none\" for worst game.")),
      iff(said("sell"), woman("Do you want a question mark after that?")),
      iff(said("sell"), abel("Put two.")),
      woman("My turn. I say a word and you say the first thing you think of. Ready? Fire."),
    ],
    choices: [
      a("truck", "Truck.", [woman("Fire truck. Okay, that's cute. My son would've said that."), abel("Is he available?"), ...leaving]),
      a("out", "Out.", [woman("Hm. Most people say hot."), see("She underlines something."), ...leaving]),
      a("put-out", "Put it out.", [woman("That's three words, but I'll take it. You'd be amazed what people say."), ...leaving]),
    ],
  }),
  scene("our-field", {
    place: "field", title: "Our field", if: all(done("workout"), (n) => !!pre(n).workouts[0]),
    lines: [
      see((n) => `${college(n)} in the spring. The sprinklers just went off. One man has come from the ${teamName(n, pre(n).workouts[0])}, in dress shoes.`),
      iff(has("call.told-first"), see("Coach is at the far end, pretending to fix a sprinkler. He stays all day.")),
      iff(not(has("call.told-first")), see("The light's on in Coach's office. Once, the blind moves.")),
      man("Nobody told me it'd be wet. These are my good shoes. Okay, let's do this."),
      man("I've got hours of film of you doing what you're good at. Show me the thing you hate doing."),
      see((n) => ({ qb: "You throw to the side you don't like.", rb: "You pick up the blitz.", wr: "You block.", db: "You tackle a man who has a run at you.", front: "You get off a block the second time." })[job(n)]),
      see("You do it over and over, until your socks are full of grass."),
      man("How about that last one? If you were me, would you show that to my boss?"),
    ],
    choices: [
      a("yes", "Yeah, I would.", [man("See, I'd have thrown that one out. Huh. Okay, tell me why on the way to my car."), iff(has("call.told-first"), coach(GRASS))]),
      a("no", "No. Let me do another one.", [man("Good, because I wouldn't either. One more, and then I need dry socks."), iff(has("call.told-first"), coach(GRASS))]),
    ],
  }),
  scene("upstairs", {
    place: "office", title: "Upstairs", if: all(done("combine"), rooms(2)),
    lines: [
      see((n) => `The first visit: the ${teamName(n, upstairs(n))}. Trophies behind glass, and a woman at the front desk eating noodles out of a mug.`),
      desk("You're my eleven o'clock? Sweetie, it's ten after nine."),
      see("She moves a box off a chair for you."),
      desk("You want to know something they won't tell you upstairs?"),
    ],
    choices: [
      a("yes", "Yes, please.", [desk("They like it when you're early. They won't say so, but I hear them talk. Now sit, you're making me nervous."), ...money]),
      a("allowed", "Are you allowed to?", [desk("Oh, absolutely not. So, he's going to ask about your time. Just say it, don't apologize for it."), ...money]),
      a("fine", "I'm all right, thanks.", [desk("Okay, but you're going to sit there two hours wondering what it was."), ...money]),
    ],
  }),
  scene("laundry", {
    place: "locker", title: "The other one", if: all(done("combine"), rooms(3)),
    lines: [
      see((n) => `The second visit: the ${teamName(n, laundry(n))}. A man in a tracksuit finds you in the parking lot and takes you in the back way, through the laundry.`),
      doug("Hi, I'm Doug! I'd be your position coach. Probably. They haven't told me about July yet."),
      doug("So this is our room. Touch anything you want, except that remote. He's had it since the old stadium and he gets upset."),
      see((n) => `There's a screen on the wall, paused on you, in ${college(n)}'s colors.`),
      doug("Oh, right, I wanted to ask about this one. What were you looking at there?"),
    ],
    choices: [
      a("saw", "Tell him what you saw.", [see("He runs it back twice."), doug("Wait, that guy? He isn't even there yet when you... no, hold on. He is! I've watched this forty times."), doug(L14)]),
      a("forget", "I don't remember.", [doug("Oh, thank you. Everybody makes something up, and then I have to nod."), doug(L14)]),
      a("behind", "Who would I be behind?", [see("He turns the screen off and checks the hallway."), doug("The guy with the remote. Please don't tell him I said that. He's right down the hall."), doug(L14)]),
    ],
  }),
  scene("signing", {
    place: "office", title: "Page nine", if: all(done("agent"), seen("booth"), (n) => pre(n).agent === booth(n)),
    lines: [agent("So you're really signing with me? Good. I was hoping you would."), agent("I put page nine on top. Read that one first, and ask me anything. I'll wait, I ordered fries.")],
  }),
  scene("signed-other", {
    kind: "phone", title: (n) => n.tale.people["agent"]?.name ?? "A text", if: all(done("agent"), seen("booth"), (n) => pre(n).agent !== booth(n)),
    do: [{ world: "agent.signed" }],
    lines: [agent("Heard you signed with somebody else. No hard feelings, they're good people."), agent("Do me a favor and read page nine before anything else. And good luck, I mean it.")],
  }),
  scene("two-of-everything", {
    kind: "phone", title: "Emory Tull", lapses: ["depends"], if: all(done("workout"), tullIn),
    lines: [
      tull("Hello, it's Emory. I'm in a parking lot. I've had both my visits, and they were so kind to me that I think it's a no."),
      tull("Are you nervous? About the draft, I mean."),
      you("Yeah, I am."),
      tull("Oh, thank goodness. Sorry, that came out wrong. I just hoped it wasn't only me."),
      tull("If they call your name first, would you still pick up when I ring?"),
    ],
    choices: [
      a("will", "Yeah, I'll pick up.", [tull("Then I'll wait ten minutes, so your family can have you first.")], "call.pickup"),
      a("depends", "Depends how it goes, man.", [tull("No, that's fair. I'd pick up if it was you, though. Just so you know.")]),
    ],
  }),
  scene("days", {
    place: "home", title: "The days", lapses: ["us"], if: done("agent"),
    lines: [
      see("Your parent's kitchen, three days before the draft. The phone lies in the middle of the table and nobody's allowed to put anything near it."),
      parent("So what do people wear for this? Is it a suit? Do I need to iron something?"),
      you("Just a shirt."),
      parent("A shirt with a collar? And who's coming, because I have to know how much rice to make."),
    ],
    choices: [
      a("us", "Just us.", [parent("Okay. Then I'll do the small pot. The medium one."), iff(texting, text(NERVES)), iff(texting, text("i'm coming over anyway. just later. i won't eat anything i promise"))]),
      a("friend", "Somebody from home.", [parent("Oh, that one's already here. Since Wednesday. Who do you think finished the milk?"), him("I'm not nervous. I ate four of something in your fridge and I don't know what it was, but I'm not nervous.")], undefined, { if: texting }),
      a("alone", "I kind of want to be alone for it.", [parent("...Okay. No, that's okay."), parent("I'll be in the car, then, with the radio. I watch all your games with the sound off anyway, I get too nervous.")]),
    ],
  }),
  nightScene("night-first", taken(1, 1), [
    see("The first hour. Your phone rings while the man on TV is still walking to the microphone."),
    iff((n) => mineAb(n) === abel_(n), abelCalls(TAKING)),
    iff((n) => mineAb(n) !== abel_(n) && mineAb(n) === upstairs(n), kovalCalls(TAKING)),
    iff((n) => mineAb(n) !== abel_(n) && mineAb(n) !== upstairs(n) && mineAb(n) === laundry(n), dougCalls(TAKING)),
    iff((n) => ![abel_(n), upstairs(n), laundry(n)].includes(mineAb(n)!), caller(TAKING)),
    see("Eight seconds later the TV says it too, and the whole room screams."),
    parent("That's you! That's your name! They even said it right!"),
    parent("What did they say after that? I was yelling, I missed it. Can we play it again?"),
    agentCalls("Hey, first-rounder. Go get that napkin and turn it over.", { if: napkin }),
    agentCalls("See? I wrote \"first round\" too. I just wasn't going to say it to your face and jinx it.", { if: napkin }),
    iff(texting, text("FIRST ROUND. FIRST. i'm standing on the couch. i'm not allowed on the couch")),
  ]),
  nightScene("night-second", taken(2, 3), [
    see("The first night went by without you. It's Friday, and your parent has made the big pot of rice after all."),
    iff(tullFirst, tullCalls("Hello, it's me. I wanted to call last night and I didn't know what to say. I still don't, really.")),
    iff(all(tullFirst, has("call.pickup")), you("Congrats, man. I said I'd pick up.")),
    iff(all(tullFirst, has("call.pickup")), tullCalls("You did. Thank you. They'll say yours tonight, I'm sure of it. I've still got my tie on.")),
    iff(all(tullFirst, not(has("call.pickup"))), see("You let it ring. A minute later there's a message: \"I completely understand. Good luck tonight.\"")),
    see("Then they read your name."),
    parent("Is that good? That's good, right? Somebody tell me if that's good!"),
    agentCalls("Tell your family that's very good. That's a car. Not a new car, so don't go looking at any."),
    iff(texting, text("ok. ok ok ok. i'm not crying there's something in the rice")),
  ]),
  nightScene("night-third", taken(4, 7), [
    see("Saturday afternoon. There's a different man at the microphone now, and he's rushing through them."),
    iff(texting, text("why is he reading so fast")),
    iff(texting, text("do they know you're still here?? should i call somebody")),
    see("Then he mumbles your name, with the wrong school after it."),
    parent((n) => `${college(n)}! He went to ${college(n)}! Oh, who cares, that's you!`),
    see("Your phone rings. It's the scout from room 614, and it's raining wherever he is.", { if: (n) => !!n.tale.seen["nfl.call.room-614"] }),
    scoutCalls("There you are! I've been telling them about you since February. They never listen to me till Saturday.", { if: (n) => !!n.tale.seen["nfl.call.room-614"] }),
    agentCalls((n) => `Congratulations, you've got a chair. ${sameAgent(n) ? "Bad news first: nothing" : "Just so you know, nothing"} about it is guaranteed. So go show them it's yours.`),
  ]),
  nightScene(
    "night-none",
    all(recent("draft.undrafted"), not(recent("draft.pick"))),
    [
      see("They read the last name, and it isn't yours. The man on TV thanks everybody and the music plays."),
      parent("Do you want me to turn it off?"),
      you("No. Leave it on."),
      parent("Okay. I'll just sit here, then."),
      see("You both watch a fishing show for an hour. Then your phone rings, and then it rings again."),
      agentCalls("It's me. Two teams are going to call you. Let the first one ring, and pick up the second. Trust me on this."),
      club("Hey, we've got a spot for you in camp. It's not guaranteed, and I've got six more guys to call, so do you want it?"),
    ],
    [
      a("yes", "Yes. Absolutely.", [club("Great, see you there. Oh, and bring your own socks, we ran out last year."), agentCalls(CALLED)]),
      a("pay", "What does it pay?", [club("Ha! Not a lot. Your agent can give you the number. Is that a yes? I'm hearing a yes."), agentCalls(CALLED)]),
      a("back", "Can I call you back?", [club("You can, but I'll have given it to the next guy by then."), you("Okay, no, wait. Yes. I want it."), agentCalls(CALLED)]),
    ],
    "Not called",
  ),
  scene("drive", {
    end: "told",
    late: true, place: "home", title: "The drive", if: all(hadTheNight, onTeam),
    lines: [
      see("Early morning, the car's packed. There's a bag of food by your feet that they'll never let you bring in."),
      parent("I know they feed you. Just take it. You can give it to somebody."),
      parent("The man looked at your car, by the way. He looked at it for a really long time. So drive slow.", { if: has("call.my-car") }),
      iff(texting, him("Oh, hey. I wasn't waiting out here. I was just walking by. At 5:40 in the morning.")),
      iff(texting, see("Your friend is already in the passenger seat.")),
      iff(texting, him("I'm only coming as far as the gas station.")),
      iff(texting, see("Ninety minutes later you stop at the gas station. Nobody gets out.")),
      iff(texting, him("Are you gonna be different after this?")),
    ],
    choices: [
      a("probably", "Probably, yeah.", [him("Okay. Well, tell me when it starts, so I don't think it's something I said."), see(GATE)], "call.different", { if: texting }),
      a("no", "No. Come on, man.", [him("You said that really fast."), see(GATE)], "call.same", { if: texting }),
      a("october", "Come up and see me in October.", [him("With what car? No, I'll figure it out. Which weekend?"), see(GATE)], "call.october", { if: texting }),
      a("drive", "Drive.", [see(GATE)], undefined, { if: not(texting) }),
    ],
  }),
];

export const CALL_LATER: Record<string, string> = { "call.different": "chapter 2", "call.same": "chapter 2", "call.october": "chapter 2" };
