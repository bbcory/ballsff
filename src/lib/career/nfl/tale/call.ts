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

const STREAM = same("the stream froze right there so");
const FROZE = same("it didn't freeze. anyway. the bench is next right");
const CALLED = (n: TaleNow) => (sameAgent(n) ? "I said I'd call." : "I called. That's what I'm for.");
const NERVES = same("i'm not nervous");
const GRASS = same("He parked on my grass.");
const GATE = same("The gate. A man with a list finds your name on the second page. Past him, a door with light in it, a smell of tape and grass seed.");
const AGENT_NEXT = same("Next.");
const TAKING = same("Is that you? Sit down. We're taking you. Don't talk, the television's behind and you'll spoil it for your family.");
// Lines that more than one answer ends on.
const L0 = same("I've written yours on my hand. Mine's on the other one. I won't say which hand is which.");
const L1 = same("Do you eat breakfast.");
const L2 = same("He waits for the true answer. Nobody knows what it's for.");
const L3 = same("At the door, not looking at you.");
const L4 = same("Third quarter, in the rain. You got up slow and you got up.");
const L5 = same("He goes back in.");
const L6 = same("Upstairs, an office with a window on the field. Mr. Koval, who does the money, has not looked up.");
const L7 = same("He reads them like a gas bill.");
const L8 = same("If we take you it isn't because we like you. Is that all right?");
const L9 = same("That's all right.");
const L10 = same("Good. It's later that we like people. Some of them.");
const L11 = same("There was a boy whose knee I passed.");
const L12 = same("Rusk looks at the left watch, then the right, and says the number once.");
const L13 = same("You throw it like it owes you. That's not a complaint. It stings.");
const L14 = same("If I'm not here, don't hold it against the building.");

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
  iff(has("call.a-little"), head((n) => `How's that ${part[job(n)]}.`)),
  iff(not(has("call.a-little")), head(L1)),
  iff(not(has("call.a-little")), see(L2)),
  see(L3),
  scout(L4),
  see(L5),
];
/** Upstairs, after the desk: the man who does the money. */
const money: TaleLine[] = [
  see(L6),
  koval((n) => `${forty(n)}.${pre(n).combine?.["bench"] ? ` ${reps(n)}.` : ""}`),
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
      see("A week after your last game. Coach's office. He is on the floor with a screwdriver, doing something to the door."),
      coach("Hold the top of this. No, the door. Hold the door."),
      see("You hold the door."),
      coach((n) => `It's stuck since August. ${record(n)} and nobody fixed it.`, { if: (n) => !!record(n) }),
      see("A screw drops."),
      coach("We open with a home game. Did you see that? Home."),
      you("I'm declaring, Coach."),
      see("The screwdriver stops, then goes on."),
      coach("Hand me that screw."),
      coach("Not that one."),
      see("It was that one. He takes it."),
      coach("Who have you told?"),
    ],
    choices: [
      a("first", "You first.", [see("He nods at the hinge."), coach("Huh."), coach("All right. You can use the field in spring. Don't make a thing of it.")], "call.told-first"),
      a("family", "My family.", [coach("Course."), see("He tries the door. It sticks."), coach("Course you did.")]),
      a("out", "It's kind of out already.", [coach("I know. My wife showed me."), see("He shuts the door on you, gently, and it won't open again.")]),
    ],
  }),
  scene("mail", {
    kind: "phone", title: (n) => n.tale.people["parent"]?.name ?? "Home", if: seen("hinge"),
    lines: [
      parent("Where does your mail go now?"),
      you("What?"),
      parent("Your mail. If you're not at the school. Some of it is going to be important and some of it is going to be the dentist."),
      you("Send it to you."),
      parent("I'll open it. I'm saying now that I'll open it."),
      parent("Is the car going to make it to wherever this is?"),
    ],
    choices: [
      a("wont", "It won't need to.", [parent("Everybody needs a car that goes."), see("You hear a pencil."), parent("I'll have the man look at it.")], "call.my-car"),
      a("not", "Probably not.", [parent("Then you'll take mine.")]),
      a("ok", "Are you all right?", [parent("I'm asking about a car."), see("The engine does not start."), parent("I'm sitting in it.")]),
    ],
  }),
  scene("booth", {
    place: "office", title: "The bad one now", if: all(done("showcase"), not(done("combine"))),
    lines: [
      see("A booth at the back of a sandwich place. A first meeting; nothing is signed. An agent has been there long enough to have two receipts. A folder, shut."),
      agent("Three percent. I'll say that first so you're not sitting there."),
      agent("Now I'll say the bad one. I can't get you picked. Anybody who tells you he can, ask him to write it down."),
      iff(kind("deal"), agent("I don't need to like you. I need to read page nine before you do.")),
      iff(kind("brand"), agent("Smile like that again. No, the first one. The one where you didn't know.")),
      iff(kind("steady"), agent("If you have a bad day out there I'll tell you it was bad. You'll hate it for about a day.")),
      agent("If it goes wrong on the night, I'll call you. I've had one who didn't pick up."),
      see("The folder stays shut."),
      agent("What did the last one promise you?"),
    ],
    choices: [
      a("first", "First round.", [agent("Did he."), see("They write on a napkin and turn it over."), agent("When it's over you turn that over.")], "call.first-round"),
      a("shoes", "Shoes. A shoe deal.", [agent("There might be shoes."), see("They look under the table at yours."), agent("Not those people.")]),
      a("none", "You're the first.", [see("A long pause. The folder moves an inch."), agent("Don't tell the others that. Tell them somebody's been.")]),
    ],
  }),
  scene("hm", {
    // (A step after the booth: with the line it would be three at once.)
    place: "training", title: "Hm", if: all(seen("booth", 1), not(done("combine"))),
    lines: [
      see("The combine. A curtain, a paper sheet, a line of men in the same shorts. Doc Pruett has cold hands and a form with a drawing of a body on it, front and back."),
      see("She does not look at your face. She presses."),
      pruett("Shoulder."),
      pruett("Hm."),
      pruett("Other shoulder."),
      pruett("Hm."),
      see((n) => `She goes back to your ${part[job(n)]}.`),
      pruett((n) => `Missed ${missed(n)} game${missed(n) === 1 ? "" : "s"}.`, { if: (n) => missed(n) > 0 }),
      pruett("Does that hurt."),
    ],
    choices: [
      a("no", "No.", [see("She presses harder, in the same place, and looks at you for the first time."), pruett("Does that."), see("At the curtain she stops."), pruett(L11), pruett(AGENT_NEXT)]),
      a("little", "A little.", [see("She stops. She writes for a long time."), pruett("Thank you. Nobody says a little."), see("The man behind the curtain says, \"don't say a little.\""), pruett(L11), pruett(AGENT_NEXT)], "call.a-little"),
      a("season", "It's from the season.", [pruett("Every month has been from a season. Which game."), see("You name one. She finds nothing on her form and draws a small question mark on the knee of the drawing."), pruett(AGENT_NEXT)]),
    ],
  }),
  scene("line", {
    place: "field", title: "The line", if: all(done("showcase"), not(done("combine")), (n) => pre(n).scores?.["forty"] == null),
    lines: [
      see("The combine floor. A tape line, two cones at forty yards, a man with a watch in each hand."),
      iff(texting, text("ok i've got the stream")),
      iff(texting, text("it's mostly a man in a blazer")),
      iff(texting, text("are you the little one by the cones. if you're the little one wave")),
      iff(texting, text("anyway i did the forty in the parking lot. i'm not telling you the time")),
      iff(tullIn, see("Beside you, Tull, stretching in two new sleeves.")),
      iff(tullIn, tull("I brought you a towel. I brought me one as well, don't think I've given you mine.")),
      iff(tullIn, tull("What are you hoping to run?")),
      iff(not(tullIn), rusk("On the line.")),
    ],
    choices: [
      a("number", "Give him a number.", [you((n) => `${hope(n)}.`), tull("That's a lovely number."), tull("I mean that nicely."), rusk("On the line.")], undefined, { if: tullIn }),
      a("faster", "Faster than you.", [see("He considers it honestly."), tull("Yes. That's the right thing to hope."), rusk("On the line.")], undefined, { if: tullIn }),
      a("none", "I don't think about it.", [tull("No? I've thought about yours a lot."), rusk("On the line.")], undefined, { if: tullIn }),
      a("line", "Get on the line.", [see("You crouch. The room gets quiet around the watches.")], undefined, { if: not(tullIn) }),
    ],
  }),
  scene("time", {
    place: "field", title: "The number", if: all(done("combine"), not(slow)),
    lines: [
      see(L12),
      ...first("rusk",
        rusk((n) => `${forty(n)}. Huh.`, { if: (n) => z("forty")(n) >= 0.5 }),
        rusk((n) => `${forty(n)}. Next.`),
      ),
      ...first("friend",
        text("i stood up. in here. a man asked me to sit down", { if: all(texting, (n) => z("forty")(n) >= 0.5) }),
        text("ok. that's a time. that's definitely one of the times", { if: texting }),
      ),
      ...hand,
    ],
  }),
  scene("time-slow", {
    place: "field", title: "The number", if: all(done("combine"), slow),
    lines: [see(L12), rusk((n) => `${forty(n)}.`), see("He waits."), rusk("Slipped?")],
    choices: [
      a("yes", "Yeah, I slipped.", [rusk("Didn't see it."), ...hand, iff(texting, text(STREAM)), iff(texting, text(FROZE))]),
      a("no", "No.", [see("He looks at you a moment."), rusk("Good answer. Next."), ...hand, iff(texting, text(STREAM)), iff(texting, text(FROZE))]),
    ],
  }),
  scene("bench", {
    place: "training", title: "Again", if: all(done("combine"), (n) => job(n) !== "qb" && !!pre(n).combine?.["bench"]),
    lines: [
      see("A bench under a bar. Two hundred and twenty-five pounds. A man you have never met has put his face upside down over yours."),
      spotter("I'm your best friend. What's my name."),
      you("I don't know."),
      spotter("Good, don't. Push."),
      spotter("Eight. Eight. Still eight. That one you did with your mouth."),
      ...first("reps",
        spotter((n) => `${reps(n)}.`, { if: (n) => z("bench")(n) >= 0.5 }),
        spotter((n) => `${reps(n)}. There's a man at the end. He looked up on the last one. Only the last one.`, { if: (n) => z("bench")(n) > -0.5 }),
        spotter((n) => `${reps(n)}.`),
      ),
      iff((n) => z("bench")(n) >= 0.5, see("He helps you rack it and stays upside down.")),
      iff((n) => z("bench")(n) >= 0.5, spotter("Where were you keeping that?")),
      iff((n) => z("bench")(n) <= -0.5, spotter("Arms aren't what they're buying from you. Don't do the face.")),
      iff(texting, text("how many was that")),
      iff(texting, text("i can do two of the bar. not the weights. the bar")),
    ],
  }),
  scene("throwing", {
    place: "field", title: "The throwing", if: all(done("combine"), (n) => job(n) === "qb"),
    lines: [see("A net, a row of men with tablets, a receiver you have never thrown to in your life."), receiver("Where do you like it?")],
    choices: [
      a("front", "Out in front.", [receiver("Everybody says out in front."), see("He lines up."), receiver("Then they throw it at my ear."), receiver(L13)]),
      a("run", "Just run.", [see("He nods as if that's a relief."), receiver("My kind."), receiver(L13)]),
    ],
  }),
  scene("room-614", {
    place: "office", title: "Room 614", if: all(done("combine"), rooms(1)),
    lines: [
      see((n) => `A hotel room, the bed pushed to the wall. The ${teamName(n, abel_(n))} staff in chairs too small for them. Mr. Abel has a stopwatch face down on his knee. A head coach who says nothing. A woman with a clipboard. A young man who is somebody's son.`),
      see("In the corner, a scout in an old windbreaker who has watched you in the rain."),
      abel("Sit. Fifteen minutes. We've had thirty-one of you and I've been told I was rude to the last nine."),
      abel("Tell me about your worst game."),
      see("The head coach closes his eyes. The scout does not."),
      iff(said("own"), you("I'll tell you what went wrong.")),
      iff(said("own"), abel("Good. Not the weather.")),
      iff(said("own"), see("You start. He lets you get to the middle.")),
      iff(said("own"), son("Was that the one with the...")),
      iff(said("own"), abel("He's talking.")),
      iff(said("own"), son("Sorry.")),
      iff(said("team"), you("The guys around me played hard.")),
      iff(said("team"), abel("I didn't ask about them. They're not here.")),
      iff(said("team"), abel("Scout's writing. Scout, what are you writing.")),
      iff(said("team"), scout("\"Nice kid.\"")),
      iff(said("sell"), you("I'm the best player in this class.")),
      iff(said("sell"), see("Nothing happens for a long time.")),
      iff(said("sell"), abel("Put \"none\" for worst game.")),
      iff(said("sell"), woman("With a question mark?")),
      iff(said("sell"), abel("Put two.")),
      woman("If I say a word, you say one. Fire."),
    ],
    choices: [
      a("truck", "Truck.", [woman("Do you have a truck?"), abel("That's not on the list."), ...leaving]),
      a("out", "Out.", [see("A long look."), woman("All right. Home."), ...leaving]),
      a("put-out", "Put it out.", [woman("That's three."), ...leaving]),
    ],
  }),
  scene("our-field", {
    place: "field", title: "Our field", if: all(done("workout"), (n) => !!pre(n).workouts[0]),
    lines: [
      see((n) => `${college(n)}. Spring. The sprinklers have only just been off. One man from the ${teamName(n, pre(n).workouts[0])}, in shoes that are wrong for grass.`),
      iff(has("call.told-first"), see("Coach is at the far end pretending to look at the sprinkler head. He stays all day.")),
      iff(not(has("call.told-first")), see("Coach's office light is on. The blind moves once.")),
      man("One day. No phones. My feet are wet already."),
      man("I don't want to see what you're good at. I've seen that. Show me the other thing."),
      see((n) => ({ qb: "You throw to the side you don't like.", rb: "You pick up the blitz.", wr: "You block.", db: "You tackle a man who has a run at you.", front: "You get off a block the second time." })[job(n)]),
      see("You do it until the grass is in your socks."),
      man("Would you keep that one?"),
    ],
    choices: [
      a("yes", "Yes.", [man("I'd have thrown that one away. All right. That's interesting."), iff(has("call.told-first"), coach(GRASS))]),
      a("no", "No.", [man("Good. Neither would I. All right. That's interesting."), iff(has("call.told-first"), coach(GRASS))]),
    ],
  }),
  scene("upstairs", {
    place: "office", title: "Upstairs", if: all(done("combine"), rooms(2)),
    lines: [
      see((n) => `The first visit: the ${teamName(n, upstairs(n))}. A lobby with trophies behind glass and a woman at a desk eating noodles out of a mug.`),
      desk("You're the eleven o'clock. It's ten past nine."),
      see("She does not offer you a chair. After a while she moves a box off one."),
      desk("Do you want to know something nobody'll tell you upstairs?"),
    ],
    choices: [
      a("yes", "Yes.", [desk("The ones who get taken wait. The ones who don't, they go up early because they're keen. You're early. Sit anyway."), ...money]),
      a("allowed", "Is that allowed?", [desk("No."), desk("He'll ask your time. Don't say it like you're sorry."), ...money]),
      a("fine", "I'm all right.", [desk("Suit yourself."), see("She turns the radio up."), ...money]),
    ],
  }),
  scene("laundry", {
    place: "locker", title: "The other one", if: all(done("combine"), rooms(3)),
    lines: [
      see((n) => `The second visit: the ${teamName(n, laundry(n))}. No desk. A man in a tracksuit finds you in the parking lot and walks you in the back way, through the laundry.`),
      doug("I'm the position coach. Might be. If I'm here in July."),
      doug("That's the room. That's the chair you wouldn't have. That one's taken. He's had it since the old stadium."),
      see((n) => `He stops at a screen paused on you, mid-play, in ${college(n)}'s colors.`),
      doug("What were you looking at, there?"),
    ],
    choices: [
      a("saw", "Say what you saw.", [see("He runs it back."), doug("That man isn't there till after."), see("He runs it again."), doug("He might be."), see("He lets it play."), doug("Huh."), doug(L14)]),
      a("forget", "I don't remember.", [doug("Nobody remembers. The ones who say they do, I send home."), doug(L14)]),
      a("behind", "Can I ask who I'd be behind?", [doug("You can ask."), see("He turns the screen off."), doug("Don't ask him."), doug(L14)]),
    ],
  }),
  scene("signing", {
    place: "office", title: "Page nine", if: all(done("agent"), seen("booth"), (n) => pre(n).agent === booth(n)),
    lines: [agent("You're signing."), see("They turn the folder around; it has been open the whole time on their side."), agent("I kept page nine at the top.")],
  }),
  scene("signed-other", {
    kind: "phone", title: (n) => n.tale.people["agent"]?.name ?? "A text", if: all(done("agent"), seen("booth"), (n) => pre(n).agent !== booth(n)),
    do: [{ world: "agent.signed" }],
    lines: [agent("Heard."), agent("Good people. Read page nine."), agent("Keep the napkin.")],
  }),
  scene("two-of-everything", {
    kind: "phone", title: "Emory Tull", if: all(done("workout"), tullIn),
    lines: [
      see("A parking lot. The draft board comes out soon."),
      tull("I've had both my visits. They were very kind to me. They were so kind I think I've been turned down."),
      tull("Are you nervous?"),
      you("Yes."),
      tull("Oh, good. I don't mean good. I mean I am, and I'd hoped it was both of us."),
      tull("If they call you first, will you pick up if I call?"),
    ],
    choices: [
      a("will", "I'll pick up.", [tull("I'll call. I'll time it so it's a bit after.")], "call.pickup"),
      a("depends", "Depends how it goes.", [tull("That's fair. That's very fair."), tull("I'd pick up yours.")]),
    ],
  }),
  scene("days", {
    place: "home", title: "The days", if: done("agent"),
    lines: [
      see("Your parent's kitchen. Three days. The phone is on the table and nobody is allowed to put anything on top of it."),
      parent("Is this a suit night or a shirt night?"),
      you("Shirt."),
      parent("With a collar, or the soft one? And who's coming?"),
    ],
    choices: [
      a("us", "Just us.", [parent("Then I'll do the small rice."), iff(texting, text(NERVES)), iff(texting, text("i'm coming anyway. later. i won't eat anything"))]),
      a("friend", "Somebody from home.", [parent("They're here. They've been here since Wednesday."), him(NERVES), him("i've eaten four of something your parent made and i don't know what it was")], undefined, { if: texting }),
      a("alone", "I want to be on my own.", [see("A long time."), parent("I'll watch it in the car. With the sound off. I watch them all with the sound off.")]),
    ],
  }),
  nightScene("night-first", taken(1, 1), [
    see("The first hour. The phone rings before the man on the television has got to the lectern."),
    iff((n) => mineAb(n) === abel_(n), abelCalls(TAKING)),
    iff((n) => mineAb(n) !== abel_(n) && mineAb(n) === upstairs(n), kovalCalls(TAKING)),
    iff((n) => mineAb(n) !== abel_(n) && mineAb(n) !== upstairs(n) && mineAb(n) === laundry(n), dougCalls(TAKING)),
    iff((n) => ![abel_(n), upstairs(n), laundry(n)].includes(mineAb(n)!), caller(TAKING)),
    see("Eight seconds later the room screams."),
    see("Your parent is standing, holding the remote."),
    parent("They said it right."),
    parent("Say it again. I didn't hear it over me."),
    agentCalls("Turn the napkin over.", { if: napkin }),
    agentCalls("He said first round. So did I, to myself, in the car. Don't tell anyone.", { if: napkin }),
    iff(texting, text("top. top of it. i'm on the couch. i'm not allowed on the couch")),
  ]),
  nightScene("night-second", taken(2, 3), [
    see("The first night goes by without you. Friday. Your parent has stopped pretending about the rice."),
    iff(tullFirst, tullCalls("I didn't call last night. I didn't know how to call. I'm calling.")),
    iff(all(tullFirst, has("call.pickup")), see("You pick up.")),
    iff(all(tullFirst, has("call.pickup")), tullCalls("Thank you. I've only got one tie on.")),
    iff(all(tullFirst, not(has("call.pickup"))), see("It rings until it stops. A message: \"Entirely understood.\"")),
    see("Then your name."),
    parent("Is two good? Somebody tell me if two is good."),
    agentCalls("Is two good? Two is a car."),
    agentCalls("Not a new one."),
    iff(texting, text("ok. ok ok. i'm not crying. it's the rice")),
  ]),
  nightScene("night-third", taken(4, 7), [
    see("Saturday afternoon. A different man at the lectern. They are reading them fast, and one team is out of the room."),
    iff(texting, text("why are they going so fast")),
    iff(texting, text("do they know you're still here")),
    see("Then, mumbled, your name, with the school wrong."),
    parent((n) => `${college(n)}. ${college(n)}.`),
    parent("He said the other one."),
    see("Your phone again. It is the scout, with rain behind them.", { if: (n) => !!n.tale.seen["nfl.call.room-614"] }),
    scoutCalls("I told them. I told them in February. They listen on Saturdays.", { if: (n) => !!n.tale.seen["nfl.call.room-614"] }),
    agentCalls((n) => `It's a chair. ${sameAgent(n) ? "I'll say the bad one now: it's" : "It's"} not a paid-for chair. Go and sit in it.`),
  ]),
  nightScene(
    "night-none",
    all(recent("draft.undrafted"), not(recent("draft.pick"))),
    [
      see("The last name is read. It isn't yours. The man on the television thanks everybody and they play him out."),
      see("Nobody moves. The phone lies on the table."),
      parent("Do you want it off?"),
      you("Leave it."),
      parent("All right."),
      see("They leave it on, a fishing show, very loud, for an hour."),
      see("Then the phone, and after it the other phone, and the first one again."),
      agentCalls("Don't pick up the first. Have I said don't? Pick up the second."),
      club("We've got a spot in camp. It isn't guaranteed. Do you want it or not, I've got six of you to call."),
    ],
    [
      a("yes", "Yes.", [club("Good. Bring your own socks."), agentCalls(CALLED)]),
      a("pay", "What does it pay?", [see("A laugh."), club("Now he asks. Ask your agent. Yes or no?"), agentCalls(CALLED)]),
      a("back", "Can I call you back?", [club("You can."), club("I wouldn't."), agentCalls(CALLED)]),
    ],
    "Not called",
  ),
  scene("drive", {
    end: "told",
    late: true, place: "home", title: "The drive", if: all(hadTheNight, onTeam),
    lines: [
      see("Your parent's car, or yours. A bag of food in the footwell that won't be allowed where you're going."),
      parent("You don't have to eat it. You have to take it."),
      parent("The man looked at it. He looked at it for a long time.", { if: has("call.my-car") }),
      iff(texting, him("i'm not at the window. i was passing. it's 5:40. i was passing anyway")),
      iff(texting, see("Gets in the passenger seat without being asked.")),
      iff(texting, him("i'm coming as far as the gas station")),
      iff(texting, see("Ninety minutes of road. At the gas station they don't get out.")),
      iff(texting, him("are you gonna be different")),
    ],
    choices: [
      a("probably", "Probably.", [him("yeah."), him("tell me when. so i know"), see(GATE)], "call.different", { if: texting }),
      a("no", "No.", [him("you said that fast"), see(GATE)], "call.same", { if: texting }),
      a("october", "Come up in October.", [him("with what."), him("which weekend"), see(GATE)], "call.october", { if: texting }),
      a("drive", "Drive.", [see(GATE)], undefined, { if: not(texting) }),
    ],
  }),
];

export const CALL_LATER: Record<string, string> = { "call.different": "chapter 2", "call.same": "chapter 2", "call.october": "chapter 2" };
