/**
 * Career story · Basketball, chapter 2, "The Chair by the Door": the rookie season. It plays only in a career that was started with it (Dez is one of its
 * people), so no running career changes. Every number in a line comes from the last game; what the game can't say yet (who was passed to, the last shot,
 * a teammate's own line) is read from stand-ins: assists for "you fed him", and a drawn night for Sunny and Dez.
 */
import { DAY } from "@/lib/rebuild/nba/cba";
import type { HoopsWorld } from "../world/state";
import { byId } from "@/lib/rebuild/nba/save";
import { CHAPTER_COACH } from "../world/state";
import { makeRng, mixSeed } from "@/lib/games/rng";
import type { CareerSave } from "../../contract";
import type { Moment, TaleNow, TalePack, Test } from "../../tale/types";
import { LOU, TAY, act, all, any, first, mark, near, not, note, pick, rate, say, W } from "./read";
import { CALL_MOMENTS, CALL_PEOPLE } from "./call";
import { game, world, worldOf } from "./world";
import { suitors } from "../world/draft";

const DEZ = "dez", SUNNY = "nickel", RENNER = "renner", VANCE = "vance", PIKE = "pike", QUADE = "quade", PARENT = "parent", BELL = "bell";
const BARBER = "The barber", CHAIR2 = "Man in chair two", CHAIR3 = "Man in chair three", MAN = "Man with a tape", PAINTER = "The painter", WRITER = "A writer";

// ---- what is true
const hist = (n: TaleNow) => W(n).hist ?? [];
const proSeasons = (n: TaleNow) => hist(n).filter((h) => h.stage === "pro").length;
const ours: Test = (n) => !!n.tale.people[DEZ] && n.stage === "pro";
/** The first season, while it is being played. */
const rookie: Test = (n) => ours(n) && proSeasons(n) === 0 && W(n).pro?.ph === "season";
/** The season is over and nothing new has started. */
const over: Test = (n) => ours(n) && proSeasons(n) <= 1 && W(n).pro?.ph !== undefined && W(n).pro!.ph !== "season" && n.games >= 12;
/** From the draft to the end of the first season: the chair is there before the first game is. */
/** A career that played the road here waits for the door of camp. */
const inside: Test = (n) => !n.tale.seen["nba.call.car"] || !!n.tale.seen["nba.call.door"];
const newcomer: Test = (n) => ours(n) && inside(n) && proSeasons(n) === 0 && ["summer", "camp", "season"].includes(W(n).pro?.ph ?? "");
/** His regular-season games so far (summer league isn't one). */
const dressed = (n: TaleNow) => W(n).lg?.players.find((p) => p.id === W(n).id)?.s.gp ?? n.games;
const opener: Test = (n) => rookie(n) && dressed(n) === 0;
/** The next one at home is the last of the year. */
const lastHome: Test = (n) => {
  const lg = W(n).lg, mine = lg?.players.find((p) => p.id === W(n).id)?.t;
  if (!lg?.games || mine === undefined) return n.games >= 24;
  return lg.games.filter((x) => x.h === mine && x.hs === undefined && (x.k ?? "reg") === "reg").length === 1;
};
const g = (k: number): Test => (n) => n.games >= k;
const starts: Test = (n) => !!W(n).pro?.starter;
/** Picked in the top three: he starts from the first night, and everybody knows whose team it is going to be. */
const star: Test = (n) => (W(n).pro?.drafted?.pick ?? 99) <= 3;
const metDez: Test = (n) => !!(n.tale.seen["nba.chair.young-man"] || n.tale.seen["nba.chair.young-man-star"]);
const stat = (n: TaleNow, k: string) => n.last?.stats[k] ?? 0;
const pts = (n: TaleNow) => stat(n, "pts");
const lostRow = (k: number): Test => (n) => {
  const f = n.save.facts.filter((x) => x.k === "game.win" || x.k === "game.loss").slice(-k);
  return f.length === k && f.every((x) => x.k === "game.loss");
};
const seen = (id: string): Test => (n) => !!n.tale.seen[`nba.${id}`];
/** The game that scene set up is the one just played: a number in the line is never from another night. */
const just = (id: string): Test => (n) => { const x = n.tale.seen[`nba.${id}`]; return !!x && n.step - x.at <= 1; };
/** A night somebody else had, drawn once from the career: stands in until the game keeps a teammate's own line. */
const luck = (n: TaleNow, k: string) => makeRng(mixSeed(n.save.seed, `chair:${k}`)).next();
/** His passes to Sunny that went in, and that didn't, as the game counted them. */
const nkFed: Test = (n) => stat(n, "nkFed") > 0;
const nkMissed: Test = (n) => !nkFed(n) && stat(n, "nkMissed") > 0;
const nkSat: Test = (n) => stat(n, "nkMin") === 0;
const dzGot: Test = (n) => stat(n, "dzPts") >= 6;
/** He played and came out of it hurt, as the game keeps it (a world with no league: a short, lost night stands in). */
const hurt: Test = (n) => { const me = W(n).lg?.players.find((p) => p.id === W(n).id); return me ? !!me.inj && stat(n, "min") > 0 : !!n.last && !n.last.won && stat(n, "min") < 8; };
/** The league day has come (day 0 is October 1; a world with no league counts as there). */
const byDay = (day: number): Test => (n) => (W(n).lg?.day ?? day) >= day;
const him = (n: TaleNow) => n.last?.other?.["pts"] ?? 8 + Math.floor(luck(n, `bell:${n.games}`) * 18);

/** The last night they were both on the floor. */
const lastMet = (n: TaleNow) => [...(W(n).tale?.nights ?? []), ...(W(n).tale?.met ?? [])].filter((x) => x.his).at(-1);
const narr = act;
const dez = (t: Parameters<typeof say>[1], m?: Test) => say(DEZ, t, m ?? {});
const nick = (t: Parameters<typeof say>[1], m?: Test) => say(SUNNY, t, m ?? {});
const me = (t: Parameters<typeof say>[1], m?: Test) => say("you", t, m ?? {});
const lou = (t: Parameters<typeof say>[1], m?: Test) => say(LOU, t, m ?? {});
const tay = (t: Parameters<typeof say>[1], m?: Test) => say(TAY, t, m ?? {});
const par = (t: Parameters<typeof say>[1], m?: Test) => say(PARENT, t, m ?? {});
const renner = (t: Parameters<typeof say>[1], m?: Test) => say(RENNER, t, m ?? {});

const scene = (thread: string, name: string, kind: Moment["kind"], when: Moment["when"], cond: Test, rest: Omit<Moment, "id" | "thread" | "kind" | "when" | "stage" | "if">): Moment =>
  ({ id: `nba.${thread}.${name}`, thread: `nba.${thread}`, kind, when, stage: ["pro"], if: cond, ...rest });

export const CHAIR_MOMENTS: Moment[] = [
  scene("chair", "first-day", "talk", "between", all(newcomer, not(star), (n) => dressed(n) === 0), {
    place: "locker", must: true,
    lines: [
      narr((n) => `A folding chair by the door.${n.tale.seen["nba.call.door"] ? "" : " Your name on a strip of tape across the back. The tape is over another strip of tape."}`),
      nick("That's you. No, sit. Sit, sit, I want to see."), narr("The door swings and hits the chair."), nick("Yeah! There it is. That's what it does."),
      nick("I had that two years. Two. Most guys it's like a month. I'm not bitter, I'm just, I got a relationship with that hinge."),
      nick("Who's under you? Oh. Ohh. Kettering."),
      narr("Across the room Dez Hollis, gray in his beard, is taping his own ankle. He has the only stall with two hooks."),
    ],
    choices: [
      pick("who", "\"Who's Kettering?\"", [nick("Exactly."), narr("He presses the tape back down, carefully, and for a second says nothing."), nick("He was nice. He had a dog.")], [near(1, SUNNY)]),
      pick("long", "\"I'm not gonna be in it long.\"", [nick("Kettering said that. Then one day he wasn't in anything.")], [rate(1, SUNNY)]),
      pick("back", "\"Do you want it back?\"", [nick("Do I want it BACK. He's offering me the chair!"), narr("Somebody throws a sock. He catches it without looking and keeps it.")], [near(2, SUNNY)]),
    ],
  }),
  scene("chair", "young-man", "talk", "between", all(newcomer, not(star), seen("chair.first-day"), (n) => dressed(n) <= 6), {
    place: "gym",
    lines: [
      narr("The practice gym has one light on. Dez Hollis is in a folding chair under the basket with a coffee. He is in his socks."),
      dez("Good morning, young man. You're here to take my job. They've asked me to teach you how."), dez("That was very nice of them. To ask."),
      dez("I've got one more year in me. I'd like to still be starting at Christmas."),
      narr("He watches you shoot. Three. Four."), dez("When coach draws it up, you'll be in the corner. He'll point at the wing. Go to the corner."),
    ],
    choices: [
      pick("why", "\"Why does he point at the wing?\"", [dez("He's been pointing at the wing for six years. Six years. I've stopped arguing with him.")], [near(1, DEZ)]),
      pick("show", "\"Show me.\"", [narr("He gets up. It takes a while. Then he is in the corner before you saw him go."), dez("There. You were looking at my knees.")], [near(2, DEZ), note("dez-showed")]),
      pick("fine", "\"I've got it, thanks.\"", [dez("You do."), narr("He sits."), dez("I'll tell them I showed you.")], [rate(1, DEZ)]),
    ],
  }),
  scene("chair", "good-stall", "talk", "between", all(newcomer, star, (n) => dressed(n) === 0), {
    place: "locker", must: true,
    lines: [
      narr("Dez Hollis, gray in his beard, is carrying his things out of the only stall with two hooks. Nobody asked him to. He takes them to a folding chair by the door."),
      nick("I moved too. I'm next to you now. Nobody asked me either, I just, I wanted to be in it."),
      narr("Two men at the far end stop talking. One turns his stool to face the wall."),
      dez("It saves you asking. And it saves them asking me."),
    ],
    choices: [
      pick("back", "\"Put your things back.\"", [dez("No. They'd only move them again, and you'd have to watch.")], [near(2, DEZ)]),
      pick("thanks", "\"Thank you.\"", [dez("Don't thank me. Be worth carrying a bag for.")], [rate(1, DEZ)]),
      pick("hang", "Hang up your jersey.", [nick("He carried it himself. You saw that, right?")], [near(1, SUNNY)]),
    ],
  }),
  scene("chair", "young-man-star", "talk", "between", all(newcomer, star, seen("chair.good-stall"), (n) => dressed(n) <= 6), {
    place: "gym",
    lines: [
      narr("The practice gym has one light on. Dez is in a folding chair under the basket, in his socks."),
      dez("Good morning, young man. You have my job. They've asked me to teach you how to keep it."),
      dez("I've got one more year in me. I'd like to get out of that chair now and then."),
      dez("When coach draws it up, he'll point at the wing. Go to the corner."),
    ],
    choices: [
      pick("why", "\"Why does he point at the wing?\"", [dez("Six years. I've stopped arguing with him.")], [near(1, DEZ)]),
      pick("show", "\"Show me.\"", [narr("He stands, slowly. You look at his knees, and he is already in the corner."), dez("Knees. Everybody watches the knees.")], [near(2, DEZ), note("dez-showed")]),
      pick("fine", "\"I've got it, thanks.\"", [dez("You do."), narr("He sits."), dez("I'll report that it went very well.")], [rate(1, DEZ)]),
    ],
  }),
  scene("night", "opening-star", "faceoff", "before-game", all(opener, star, seen("chair.good-stall")), {
    place: "tunnel", must: true, do: [{ world: "note:Dez: take an open one first" }],
    lines: [
      nick("They're all here for you. So, don't look at them. Do not look at the top rows."),
      dez("Young man. They paid to see you. Give them the open one first."),
      narr((n) => `${n.tale.people[PARENT]!.name} is up near the roof, standing before anybody else is.`, mark("asked-come")),
    ],
  }),
  scene("night", "late", "faceoff", "before-game", all(rookie, star, g(6), metDez), {
    place: "tunnel", must: true,
    lines: [dez("When it's late they'll all look for you, ten of them and the building. Look for somebody else once.")],
    do: [note("took-it")],
  }),
  scene("night", "late-after", "talk", "after-game", all(rookie, just("night.late")), {
    place: "locker", must: true,
    lines: [...first("how",
      dez("You looked. I noticed.", (n) => stat(n, "dzFed") > 0 || stat(n, "nkFed") > 0),
      dez("You didn't look. That's allowed. It's your building.", (n) => stat(n, "lastMine") === 1),
      dez("Another night, then. I'm patient. I've been made to be."))],
    do: [near(1, DEZ)],
  }),
  scene("night", "last-home-star", "faceoff", "before-game", all(rookie, star, g(12), lastHome, metDez), {
    place: "tunnel", must: true, do: [{ world: "note:Play the last minutes with Dez" }],
    lines: [renner("Last five. It's yours, the, the team. Him, let him. He gets to walk off.")],
  }),
  scene("night", "last-home-star-after", "talk", "after-game", all(rookie, just("night.last-home-star")), {
    place: "locker", must: true, end: "played",
    lines: [...first("how",
      dez("Good. They'll remember that one as yours, and they should.", (n) => !!n.last?.won && stat(n, "lastMine") === 1),
      dez("In your own building. That was fool... that was.", (n) => !!n.last?.won && stat(n, "dzLast") === 1),
      dez("Good. That's a fine one to end a year on.", (n) => !!n.last?.won),
      narr("He sits in the chair by the door until the lights go to half. You pull up a stool."))],
  }),
  scene("eat", "asked", "phone", "between", all(newcomer, (n) => dressed(n) === 0), {
    end: "asked",
    lines: [narr("The night before your first game as a pro."), par("Hey. You eat yet?"), me("Yeah, I ate."), par("...Wait. You did?")],
    choices: [
      pick("they", "\"They feed us here.\"", [par("\"They.\" Listen to you, \"they.\""), narr("A pot lid clanks."), par("No, that's good. That's good, they should be feeding you."), par("Oh, Lou put a sandwich up on his board with your name on it. It's two dollars more than it should be.")], [near(-1, PARENT)]),
      pick("cereal", "\"Had some cereal.\"", [par("Cereal. Okay, hold on, I need to sit down."), par("So your sandwich is up on Lou's board. He's charging extra for your name, if you can believe that.")], [near(1, PARENT)]),
      pick("coming", "\"You coming tomorrow?\"", [par("Hang on, I was asking about food."), narr("A long pause."), par("The bus gets in at five, if it's on time, and it's never on time."), par("Don't go looking for me, okay? Never mind. Just wear socks.")], [near(2, PARENT), note("asked-come")]),
    ],
  }),
  scene("night", "opening", "faceoff", "before-game", all(opener, not(star), seen("chair.first-day")), {
    place: "tunnel", must: true, do: [{ world: "note:Dez: take an open one first" }],
    lines: [
      nick("Don't look at the top rows. First time, you look up there, your legs go. Mine went. I ran into a referee."),
      dez("Young man. Your first shot. Wait for an open one, not the one you've been dreaming about."), dez("I'll be watching that one. Just that one."),
      narr((n) => `${n.tale.people[PARENT]!.name} is in the second row from the top, holding a coat in both hands.`, mark("asked-come")),
    ],
  }),
  scene("night", "opening-after", "talk", "after-game", all(rookie, any(just("night.opening"), just("night.opening-star")), g(1)), {
    place: "locker", must: true,
    lines: [
      // (His first shot, when it was watched; how the night's shooting went when it was not.)
      ...first("shot",
        dez("You didn't take one. I'd like you to take one. You're allowed.", (n) => stat(n, "fga") === 0),
        dez("Your first one had a man on it. I'd like the next first one not to.", (n) => n.last?.stats["shot1Open"] === 0),
        dez("Your first one was open and it went in. I'd like to think you waited.", (n) => n.last?.stats["shot1"] === 1),
        dez("Your first one was a good one. It didn't go. Take that one again.", (n) => n.last?.stats["shot1Open"] === 1),
        dez("You shot it well. I'd like to think you waited.", (n) => stat(n, "fgm") >= stat(n, "fga") * 0.45),
        dez("Not much went in. Saturday, wait a beat longer.")),
      ...first("how",
        nick("That's what they bought. Can I stand next to you for the writers?", (n) => star(n) && !!n.last?.won && pts(n) >= 15),
        nick("Some of them booed. On a first night. That's, honestly, that's a new one.", (n) => star(n) && (!n.last?.won || pts(n) < 15)),
        nick("First one's in. Everybody's going to have a thing to say about it.", star),
        nick((n) => `${pts(n)}! From THAT chair! I'm sitting in it tonight.`, (n) => starts(n) && !!n.last?.won && pts(n) >= 15),
        nick("We lost, but that's not, you were good. I mean it.", (n) => starts(n) && !n.last?.won),
        nick("You came in and he called you Kettering! That's good. He only does that if you guard somebody.", (n) => !starts(n) && pts(n) >= 8),
        nick("My first one I didn't get in. I sat in my car after.", (n) => !starts(n) && pts(n) < 8),
        nick("First one. It's done. You can't have another first one, that's the good news.")),
      renner("The ball. Our, the color we're wearing. That one. To them.", (n) => stat(n, "tov") >= 4),
      narr("At the far end a man says it to his locker, not to you. \"Franchise.\"", star),
      narr((n) => `${n.tale.people[PARENT]!.name}'s coat is on the chair. No note.`, not(mark("asked-come"))),
    ],
  }),
  scene("town", "two-chairs", "talk", "between", all(rookie, g(2)), {
    place: "home",
    lines: [
      narr("Fresh Cuts. The whole shop is arguing about whether you'll last."), say(BARBER, "Sit down and don't talk. They're talking."),
      // (Chair two is always for him, chair three never is.)
      ...first("two", say(CHAIR2, (n) => `That's my boy! ${pts(n)} points, and it's only his first month.`, (n) => pts(n) >= 15), say(CHAIR2, "Nah, he's feeling it out. That's smart, he's supposed to.", (n) => pts(n) > 0), say(CHAIR2, "They're saving him, that's all. You don't show everything in month one.")),
      ...first("three", say(CHAIR3, "Man, anybody can score before the other team knows him.", (n) => pts(n) >= 15), say(CHAIR3, "He stood around out there. He stood around in here too.", (n) => pts(n) > 0), say(CHAIR3, "Oh, they've seen him. That's why he's sitting.")),
      say(CHAIR2, "Ask him, go ahead. Tell 'em, son."),
    ],
    choices: [
      pick("alright", "\"I did all right, I think.\"", [say(CHAIR2, "See? He did all right."), say(CHAIR3, "All right, he says. Write that down, somebody."), narr("The barber writes it on the mirror in soap.")], [note("soap")]),
      pick("hard", "\"It's way harder than I thought.\"", [narr("The clippers stop."), say(BARBER, "Yeah, man. Of course it is."), narr("Nobody argues for a while."), say(CHAIR3, "Well, at least he said it. Most of 'em won't.")], [near(2, LOU)]),
      pick("cut", "\"Is anybody gonna cut my hair?\"", [say(BARBER, "Thank you! Somebody noticed I work here."), narr("He turns your head with one finger.")], [near(1, LOU)]),
    ],
  }),
  scene("chair", "knee", "talk", "between", all(rookie, g(3), metDez), {
    place: "gym", must: true, do: [{ world: "dez-knee" }],
    lines: [
      narr("Full-court practice. Dez is guarding you. You go left, he goes with you, and his knee doesn't. He stays on the floor."),
      renner("Get. Somebody get. Not you."), narr("Later, the training room. His leg is wrapped to the hip."),
      dez("Six weeks. I was close to something I wanted. Now I'll be close to it later."),
      ...first("his", renner("His minutes. Yours already. Now the, the rest of it. All of it.", star), renner("His minutes. I'm going to try you. Don't, don't be happy in here.")),
    ],
    choices: [
      pick("did", "\"I did that.\"", [dez("No. Thirteen years did that. You happened to be standing there.")], [near(1, DEZ), note("knee")]),
      pick("need", "\"What do you need?\"", [narr("A long time."), dez("My bag carried. Don't tell anyone I asked.")], [near(2, DEZ), note("knee")]),
      pick("stay", "Stay, and say nothing.", [narr("He talks about his daughter's school for an hour. When you get up:"), dez("Ten more minutes.")], [near(3, DEZ), note("knee")]),
    ],
  }),
  scene("nickel", "tenth", "talk", "between", all(rookie, g(3), (n) => n.games <= 9), {
    place: "bus",
    lines: [
      nick("You know what's January tenth? No. Why would you. It's nothing. It's a Friday."),
      nick("It's the day they have to say. If they keep me past it, I get the whole year. Before that they just go \"Hey, Santiago.\" And that's it."), nick("Nobody calls me Santiago."),
    ],
    choices: [
      pick("fine", "\"You'll be fine.\"", [nick("Yeah."), narr("He looks out the window for a whole block."), nick("Kettering was fine.")], [near(1, SUNNY)]),
      pick("need", "\"What do they need to see?\"", [nick("I don't, honestly? If I knew I'd be doing it. Threes. Not fouling. Being a nice guy, which, I'm killing that one.")], [rate(1, SUNNY)]),
      pick("help", "\"Do you want help?\"", [nick("From a ROOKIE?"), narr("A long pause."), nick("Kick it out to the corner. If I'm in the corner. I'll be in the corner.")], [near(2, SUNNY), note("corner")]),
    ],
  }),
  scene("chair", "seat", "talk", "between", all(rookie, g(4)), {
    place: "bus",
    lines: [
      ...first("seat", narr("Dez lifts his bad leg off the seat beside him so you can sit. It takes both hands.", mark("dez-showed")), narr("The seat beside Dez has Dez's bag in it.")),
      dez("Sleep on the way out. Coming home nobody sleeps. They think they're going to.", mark("dez-showed")),
      dez("The first year I had a man ahead of me too. He showed me nothing. I thought about that the whole time I was deciding about you.", mark("dez-showed")),
      nick("You can sit with me. I don't sleep, though. I'm gonna talk.", not(mark("dez-showed"))),
    ],
  }),
  scene("tay", "pharmacy", "phone", "between", all(rookie, g(5)), {
    lines: [tay("no because she ASKED me"), tay("at the pharmacy. \"aren't you the friend\""), tay("the FRIEND"), tay("anyway are your tickets a thing or"), tay("dont make it a thing")],
    choices: [
      pick("two", "\"Two seats. Friday.\"", [tay("ok."), tay("i'll see if i'm free"), tay("i'm free")], [near(2, TAY), note("tickets")]),
      pick("step", "\"Say you taught me the step-back.\"", [tay("i DID teach you the step-back"), narr("A long typing bubble that stops."), tay("yeah ok")], [near(1, TAY)]),
      pick("not", "\"You're not 'the friend'.\"", [tay("don't do that"), tay("that's so much worse")], [near(-1, TAY)]),
    ],
  }),
  scene("nickel", "kettering", "talk", "between", all(rookie, g(7), seen("nickel.tenth")), {
    place: "locker",
    lines: [
      narr("The laundry room. Sunny is waiting on his own socks."), nick("He was good. That's the thing. He was actually, he was better than me."),
      nick("They told him on a plane. On the PLANE. Where's he gonna go? He sat there for two hours next to the guy."),
      nick("If it's me, I want to be somewhere with a door."),
    ],
    choices: [
      pick("not", "\"It won't be you.\"", [nick("You don't know that."), narr("A moment."), nick("But thanks.")], [near(1, SUNNY)]),
      pick("door", "\"I'll make sure you get a door.\"", [nick("...Okay. Weird thing to promise. Okay.")], [near(2, SUNNY), note("door")]),
      pick("better", "\"Was he better than me?\"", [narr("He thinks about it honestly, which is the worst part."), nick("Ask me in April.")], [rate(1, SUNNY)]),
    ],
  }),
  scene("bell", "count", "phone", "between", all(rookie, g(8), (n) => !n.tale.people[BELL]?.silent), {
    lines: [say(BELL, (n) => `${lastMet(n)!.pts}. that's what you had on me the last time it counted. i had ${lastMet(n)!.his?.["pts"] ?? 0}`, (n) => !!lastMet(n)), say(BELL, "last time it counted was a long time ago", (n) => !lastMet(n)), say(BELL, "i have it written down. i have all of them written down"), say(BELL, "everybody home is watching this one. they want to know which of us made it")],
    choices: [
      pick("strange", "\"You're a strange man.\"", [say(BELL, "yes")], [near(1, BELL)]),
      pick("thirty", "\"Get ready for 30.\"", [say(BELL, "ok. 30. writing it")], [rate(1, BELL)]),
      pick("see", "\"Good to see you too.\"", [say(BELL, "we haven't seen each other. warmups are at 6:40")], [near(-1, BELL)]),
    ],
  }),
  scene("bell", "count-after", "phone", "after-game", all(rookie, seen("bell.count"), (n) => !!n.last?.other), {
    lines: [...first("who",
      say(BELL, (n) => `that doesn't count. ${pts(n)} and ${him(n)}. we're going again`, (n) => Math.abs(pts(n) - him(n)) <= 2),
      say(BELL, (n) => `${pts(n)} to ${him(n)}. i'm not saving this one`, (n) => pts(n) > him(n)),
      say(BELL, (n) => `${him(n)} to ${pts(n)}. i wrote down both`))],
    choices: [
      pick("count", "\"You counted?\"", [say(BELL, "somebody has to")], [near(1, BELL)]),
      pick("next", "\"Next time.\"", [say(BELL, "i have a pen out")], [rate(1, BELL)]),
    ],
  }),
  scene("agent", "can", "talk", "between", all(rookie, g(9)), {
    place: "bus", end: "answered",
    lines: [
      narr("A car outside practice. The window comes down."), say(VANCE, "Have I got five minutes? I've got five minutes. Is it a drink company? It's a drink company. Do they want your face? They want your face on a can."),
      say(VANCE, "Would I sign it? I would not sign it. Why not? Because it says \"forever\" on page six, and who puts forever on page six?"),
    ],
    choices: [
      pick("no", "\"Then don't.\"", [say(VANCE, "Then don't. Good. Was that hard? That was the easy one.")], [near(2, VANCE), note("unsigned")]),
      pick("much", "\"How much?\"", [say(VANCE, (n) => `How much? More than ${n.tale.people[PARENT]!.name}'s house.`), narr("She waits."), say(VANCE, "Did that work? That wasn't fair. Still no.")], [rate(-1, VANCE), note("unsigned")]),
      pick("sign", "\"I'm signing it.\"", [say(VANCE, "Are you?"), narr("She looks at you a long time and gives no answer to herself for once."), say(VANCE, "Okay.")], [rate(-2, VANCE), note("can")]),
    ],
  }),
  scene("coach", "house", "talk", "after-game", all(rookie, lostRow(4)), {
    place: "office", end: "shown",
    lines: [
      narr("The film room. Renner stops the tape and doesn't start it."), renner("This. Right here. Kettering, where are you"), narr("He means you."),
      renner("Right. You. Where are you going. Nobody's. There's nobody there."), narr("His phone lights up: a realtor. There's been a sign on his lawn, ten minutes from the arena, since the club told him this is the last year of his deal."),
      renner("Last year on the deal. Four kids."), renner("Run it again."),
    ],
    choices: [
      pick("me", "\"That one's on me.\"", [renner("No it. Half. Take half."), narr("He points at the floor where you should be."), renner("There.")], [near(1, RENNER)]),
      pick("ok", "\"You okay, coach?\"", [narr("He looks at you as if you spoke another language."), renner("Go lift.")], [rate(-1, RENNER)]),
      pick("quiet", "Say nothing.", [narr("He nods at you anyway. He noticed you didn't.")], [rate(1, RENNER)]),
    ],
  }),
  scene("night", "corner", "faceoff", "before-game", all(rookie, g(11), byDay(DAY.guarantee - 7), seen("nickel.tenth")), {
    place: "tunnel", must: true, do: [{ world: "note:Sunny is in the corner" }],
    lines: [nick("Don't look for me. Play regular. If you play weird they'll know."), nick("My mom's watching. She doesn't know it's, I didn't tell her it's a thing. So. Regular."), narr("Passing to the corner is his night.")],
  }),
  scene("night", "corner-after", "talk", "after-game", all(rookie, just("night.corner")), {
    place: "locker", must: true,
    lines: [
      ...first("how",
        nick("Did you SEE that. No you did, you threw it.", nkFed),
        nick("You kept throwing it. Why'd you keep throwing it.", nkMissed),
        nick("I never got in. You looked over at me twice. I saw.", nkSat),
        nick("Great game. Seriously. You were. Yeah.", (n) => !!n.last?.won),
        nick("That was all of us. That one was, that was everybody.")),
      narr("He sits down on the floor.", nkFed),
      me("I thought you were open.", nkMissed), nick("Yeah. Yeah, I was.", nkMissed),
      narr("He showers fast and is gone before the writers.", (n) => !nkFed(n) && !nkMissed(n) && !nkSat(n) && !!n.last?.won),
    ],
    do: [near(1, SUNNY)],
  }),
  scene("night", "november", "faceoff", "before-game", all(rookie, g(6), not(star), starts, seen("chair.young-man"), (n) => (W(n).tale?.chair?.back ?? 0) <= (W(n).lg?.day ?? Infinity)), {
    place: "tunnel", must: true, do: [{ world: "note:Dez: a quiet first quarter" }],
    lines: [
      narr("Your shoes are under a real stall. Dez is in the folding chair by the door. Nobody put him there. He carried it over himself."),
      dez("Young man."), ...first("when", dez("It's November.", (n) => n.games <= 14), dez("You were very patient. I was hoping you'd be more patient.")),
    ],
    choices: [
      pick("chair", "\"Get out of that chair.\"", [dez("It's a good chair. You can hear the whole hall from it.")], [rate(1, DEZ), note("took-it")]),
      pick("ask", "\"I didn't ask for it.\"", [dez("No. Don't do that. Don't make me be nice about it.")], [near(1, DEZ), note("took-it")]),
      pick("start", "\"Show me how to start.\"", [narr("A long breath."), dez("The first three minutes, do nothing I would call interesting.")], [near(2, DEZ), note("took-it")]),
    ],
  }),
  scene("night", "november-after", "talk", "after-game", all(rookie, just("night.november")), {
    place: "locker", must: true,
    lines: [
      ...first("how",
        narr("Dez has your shoes off the floor and up on the stall shelf. He doesn't mention it.", (n) => pts(n) >= 12 || !!n.last?.won),
        dez("Again Saturday. They'll start you again Saturday.")),
      dez("If they ask me, I'll tell them to. I won't enjoy it.", (n) => pts(n) < 12 && !n.last?.won),
    ],
    do: [near(1, DEZ)],
  }),
  scene("chair", "april", "faceoff", "before-game", all(rookie, g(18), not(star), not(starts), not(mark("took-it"))), {
    place: "gym", must: true,
    lines: [dez("I told them you'd be ready in April. It was a lie in October."), narr("He checks the calendar on the wall."), dez("How annoying.")],
    do: [near(1, DEZ)],
  }),
  scene("press", "finished", "talk", "after-game", all(rookie, seen("night.november-after")), {
    place: "press", end: "asked",
    lines: [say(WRITER, "Is Dez finished?")],
    choices: [
      pick("him", "\"Ask him.\"", [say(WRITER, "Dez?"), dez("Not tonight.")], [rate(1, DEZ)]),
      pick("why", "\"He's why I can do this.\"", [narr("Dez is pulling on a sock. He stops, then finishes. Next practice he is early enough to open the gym for you.")], [near(3, DEZ)]),
      pick("time", "\"It was time.\"", [say(QUADE, "IT WAS TIME. Play it again."), narr("Dez says good morning, young man, and nothing else for a month.")], [near(-4, DEZ)]),
    ],
  }),
  scene("town", "quade", "moment", "between", all(rookie, g(13)), {
    place: "home",
    lines: [
      narr("The big screen at Lou's."),
      say(QUADE, "Look, I said it in June: you build a house out of jump shots, where's your kitchen? But this young man has a beautiful front door.", (n) => pts(n) < 15),
      say(QUADE, "Now people forget, and I do not forget, that I was the FIRST one to say this young man had a beautiful front door!", (n) => pts(n) >= 15),
      lou("Don't listen to him. My counter believes in you till you give 'em a reason not to. Also, he owes me for two sandwiches."),
    ],
  }),
  scene("town", "board", "talk", "after-game", all(rookie, lostRow(4), g(10), seen("town.two-chairs")), {
    place: "home",
    lines: [narr("Your sandwich has been wiped off Lou's board. In its place, fresh chalk: THE SUNNY."), lou("Okay, don't look at me like that. It's the same sandwich, I swear."), lou("You lose four in a row, people stop asking for it. Everybody's ordering the Sunny this week. I gotta sell fish, man.")],
    choices: [
      pick("back", "\"I'll get it back.\"", [lou("I hope so. Honestly? I like yours better.")], [near(1, LOU), note("off-board")]),
      pick("now", "\"Put it back now.\"", [lou("Ha! Win one first, then we'll talk.")], [near(-1, LOU), note("off-board")]),
      pick("earned", "\"He earned it.\"", [lou("He's been playing good, yeah. That's big of you to say.")], [rate(1, LOU), note("off-board")]),
    ],
  }),
  scene("town", "earned-back", "moment", "after-game", all(rookie, mark("off-board"), (n) => !!n.last?.won && pts(n) >= 12), {
    place: "home",
    lines: [narr("Your name's back up on the board, one size bigger."), narr("Lou hands you the sandwich and, just this once, won't take your money.")],
    do: [near(2, LOU)],
  }),
  scene("junie", "left", "talk", "between", all(rookie, g(10)), {
    place: "gym",
    end: "seen-it",
    lines: [say("junie", "Hey, can you still go left when you're really tired?"), say("junie", "'Cause the guy on TV said you can't, and I told him he's wrong.")],
    choices: [
      pick("show", "\"Okay, show me.\"", [say("junie", "Watch. You drop your shoulder first, like this. See? You do it too late."), narr("It's your own shoulder dip, slightly better.")], [near(2, "junie"), note("junie-1")]),
      pick("both", "\"I can go either way, June.\"", [say("junie", "Really? Do it. Like right now, while you're tired."), narr("She waits for you to do it.")], [rate(1, "junie")]),
      pick("not", "\"Not now, June.\"", [say("junie", "Oh. Okay. Later, though, right?"), narr("She's still there when you leave, going left by herself.")], [near(-2, "junie")]),
    ],
  }),
  scene("town", "tape", "moment", "between", all(rookie, g(14)), {
    place: "gym",
    lines: [say(MAN, "Don't mind me. Just the corners."), narr("He is walking the court by the fence with a long measuring tape."), lou("He measured my stand. I asked what for. He said nothing for now.")],
  }),
  scene("lid", "fall", "phone", "after-game", all(rookie, g(8), hurt), {
    end: "kept",
    lines: [par("I'm up anyway."), par("When you went down I had the lid of the pot in my hand. I've still got it. That's stupid.")],
    choices: [
      pick("fine", "\"I'm fine.\"", [par("You said that in third grade with a broken wrist.")], [near(1, PARENT)]),
      pick("lid", "\"Put the lid down.\"", [narr("A clink."), par("There."), narr("Breathing."), par("There.")], [near(2, PARENT)]),
      pick("scared", "\"Are you scared?\"", [par("What did you have for dinner.")], [near(1, PARENT)]),
    ],
  }),
  scene("office", "deadline", "talk", "between", all(rookie, g(16), (n) => { const day = W(n).lg?.day ?? DAY.deadline; return day >= DAY.deadline - 14 && day <= DAY.deadline; }), {
    place: "office",
    lines: [say(PIKE, "First, thank you. Truly. The effort, the professionalism, the way you've fit in."), say(PIKE, "We've had a call about you. Nothing's decided. We're so grateful you're the kind of person we can be open with."), narr("You came in thinking it was about Sunny.")],
    choices: [
      pick("am", "\"Am I traded?\"", [say(PIKE, "What a direct question. Thank you for it. No.")], [rate(1, PIKE)]),
      pick("who", "\"Who's it for?\"", [narr("He looks at a sheet of paper for too long."), say(PIKE, "We value everybody.")], [near(1, PIKE)]),
      pick("trade", "\"Trade me if you want.\"", [narr("He writes that down."), say(PIKE, "Noted, with real appreciation.")], [near(-2, PIKE)]),
    ],
  }),
  scene("tay", "hall", "phone", "between", all(rookie, mark("tickets"), g(12)), {
    end: "noticed",
    lines: [tay("your vet talked to me"), tay("in the hall. he asked if i played"), tay("i said a bit"), tay("he looked at my hands and said \"no. more than a bit.\""), tay("anyway")],
    do: [near(1, TAY)],
  }),
  scene("night", "number", "faceoff", "before-game", all(rookie, g(20)), {
    place: "tunnel", must: true, do: [{ world: "note:Dez is near a milestone" }],
    lines: [dez("Someone's been telling you a number."), nick("It's me. I told everybody."), nick("He'd have had it by now, without the knee.", mark("knee")), dez("Please play your own game."), narr("He tears his tape."), dez("The second half of it could be near me.")],
  }),
  scene("night", "number-after", "talk", "after-game", all(rookie, just("night.number")), {
    place: "locker", must: true,
    lines: [
      // (Six short of the number.)
      ...first("how",
        narr("They stop the game. He holds the ball and looks up, and then looks for one person, and it is you.", (n) => dzGot(n) && stat(n, "dzFed") > 0),
        dez("It's a nice ball.", dzGot),
        dez("Next time.")),
      dez("I'd have preferred it be somebody I liked less. It would've been easier to leave.", (n) => dzGot(n) && stat(n, "dzFed") > 0),
      narr("It goes in his bag.", (n) => dzGot(n) && stat(n, "dzFed") === 0),
      narr("He knows what you both know about next time. He takes the chair by the door to take his shoes off.", (n) => !dzGot(n)),
    ],
    do: [near(1, DEZ)],
  }),
  scene("nickel", "morning", "phone", "between", all(rookie, g(15), byDay(DAY.guarantee), seen("night.corner-after")), {
    lines: [
      ...first("how",
        nick("I'M NEVER PARKING ANYWHERE ELSE", (n) => kept(n.save.seed)),
        nick("They told me in the hall. By the drinking fountain. That's not a door.", mark("door")),
        narr("His stall is empty. There is one sock.")),
      narr("A picture: a parking space with his name on it, spelled SUNY.", (n) => kept(n.save.seed)),
      nick("Not your fault. You don't do the telling.", (n) => !kept(n.save.seed) && !!n.tale.marks["door"]),
    ],
    end: "told", do: [{ world: "nickel-tenth" }],
  }),
  scene("bell", "again", "phone", "before-game", all(rookie, g(22), seen("bell.count"), (n) => !n.tale.people[BELL]?.silent), {
    lines: [say(BELL, "you play different now"), say(BELL, "somebody taught you"), say(BELL, "who is the kid", mark("junie-1"))],
    end: "counted",
  }),
  scene("night", "last-home", "faceoff", "before-game", all(rookie, g(12), not(star), lastHome, seen("chair.young-man")), {
    place: "tunnel", must: true, do: [{ world: "note:Play the last minutes with Dez" }],
    lines: [renner("You two. Last five minutes. Don't. Just the two of you, don't."), narr("He points at you and then at Dez, and walks off before finishing.")],
  }),
  scene("night", "last-home-after", "talk", "after-game", all(rookie, just("night.last-home")), {
    place: "locker", must: true, end: "played",
    lines: [...first("how",
      dez("Good shot. I'd have liked that one.", (n) => !!n.last?.won && stat(n, "lastMine") === 1),
      dez("That was foolish, young man.", (n) => !!n.last?.won && stat(n, "dzLast") === 1),
      dez("Good. That's a good one to end a year on.", (n) => !!n.last?.won),
      narr("He sits in the chair by the door in his uniform until the lights go to half."))],
  }),
  scene("office", "exit", "talk", "between", all(over), {
    place: "office", must: true,
    lines: [say(PIKE, "Thank you for a year of real growth."), say(PIKE, "About Mr. Hollis. We'd love him to feel it was his decision."), say(PIKE, "He listens to you, we understand.")],
    choices: [
      pick("tell", "\"Tell him yourself.\"", [say(PIKE, "Of course. Thank you for the candor."), narr("Dez is told by a letter.")], [rate(-1, PIKE), note("letter")]),
      pick("talk", "\"I'll talk to him.\"", [say(PIKE, "Wonderful. Truly.")], [near(1, PIKE), note("talk-dez")]),
      pick("year", "\"He's got one more year.\"", [say(PIKE, "Noted.")], [rate(-1, PIKE), note("spoke-up")]),
    ],
    end: "met",
  }),
  scene("chair", "how", "talk", "between", all(over, mark("talk-dez")), {
    place: "gym", must: true, end: "told",
    lines: [narr("The practice gym, one light, the same folding chair."), dez("You've got a face on. Sit down, you're making me tired.")],
    choices: [
      pick("retire", "\"They want you to retire.\"", [narr("He is quiet for a long time."), dez("Thank you for not making it pretty.")], [rate(2, DEZ), note("plain")]),
      pick("want", "\"They want to know what you want.\"", [dez("They don't. You do."), narr("A long pause."), dez("One more year. Somewhere. I want to be bad at it one more year.")], [near(3, DEZ), note("one-more")]),
      pick("else", "Talk about anything else.", [narr("He lets you. At the door:"), dez("When you do get around to it, I already know.")], [near(1, DEZ)]),
    ],
  }),
  scene("town", "wall", "talk", "between", all(over), {
    place: "home", must: true, 
    lines: [narr("June on Coral Street. A painter up a ladder, with one big square chalked out."), say(PAINTER, "You get to pick the first one. I only paint stuff that really happened.")],
    choices: [
      pick("draft", "\"Draft night.\"", [say(PAINTER, "Good one. I'll get the suit in there too.")], [note("panel")]),
      pick("start", "\"My first start.\"", [say(PAINTER, "Chair and all, then. I like it.")], [note("panel")], mark("took-it")),
      pick("ball", "\"Dez's ball.\"", [say(PAINTER, "Him holding it, and you right there behind him.")], [note("panel")], seen("night.number-after")),
      pick("grey", "\"Let's leave it grey this year.\"", [say(PAINTER, "That's fine, no rush. You come find me when you know.")], [note("panel")]),
    ],
  }),
  scene("town", "chair-three", "talk", "between", all(over, mark("panel")), {
    place: "home", end: "wiped",
    lines: [say(CHAIR3, "He came in here saying \"all right\". Look at it.", mark("soap")), say(BARBER, "Sit down. Last one before you go.")],
    choices: [
      pick("leave", "\"Leave the mirror.\"", [say(BARBER, "I wasn't going to ask."), narr("On the way out, the folding chair is in your trunk. Somebody else is arriving in October.")], [near(1, LOU)]),
      pick("wipe", "\"Wipe it. I did better than that.\"", [say(BARBER, "Did you, though."), narr("He leaves it.")], [rate(1, LOU)]),
    ],
  }),
];

/** How many league days the knee takes. */
const KNEE = 42;
/** Does Sunny make it past January the tenth: the same answer every time it is asked in one career. */
const kept = (seed: number) => makeRng(mixSeed(seed, "chair:kept")).next() > 0.35;
/**
 *   begin         the two of them join his pro team's games.
 *   dez-knee      Dez is out for six weeks.
 *   nickel-tenth  the day comes: kept, or cut.
 */
function door(save: CareerSave, name: string): CareerSave {
  const s = name === "begin" ? world(save, name) : save;
  const w = worldOf(s);
  if (!w.tale) return s;
  if (name === "begin") return w.tale.chair ? s : { ...s, world: { ...w, tale: { ...w.tale, chair: {} } } };
  const chair = w.tale.chair;
  if (!chair) return s;
  if (name === "dez-knee") return { ...s, world: { ...w, tale: { ...w.tale, chair: { ...chair, back: w.lg.day + KNEE } } } };
  if (name.startsWith("room:")) return interviewed(s, Number(name.split(":")[1]), Number(name.split(":")[2]));
  if (name === "nickel-tenth" && !kept(s.seed)) return { ...s, world: { ...w, tale: { ...w.tale, chair: { ...chair, cut: true } } } };
  return s;
}

/** A scene that was an interview: the draft's own counts it (the team's board, what is said of him), and doesn't ask it again. */
function interviewed(save: CareerSave, i: number, worth: number): CareerSave {
  const w = structuredClone(worldOf(save)) as HoopsWorld, e = w.pre, chair = w.tale!.chair!;
  if (!e || e.step !== "interview" && e.step !== "pick") return save;
  const t = suitors(w, save.player, 8).find((x) => !e.met?.includes(x.t))?.t;
  if (t === undefined) return save;
  (chair.rooms ??= [])[i] = t;
  e.tv[t] = Math.round(((e.tv[t] ?? 0) + worth * 1.1) * 100) / 100;
  e.says += worth / 3;
  (e.met ??= []).push(t);
  e.asked.shift();
  if (e.step === "interview" && !e.asked.length) e.step = "pick";
  return { ...save, world: w };
}

const person = (id: string, name: string, close = 0, where: "team" | "other" | "home" = "team") => ({ id, name, close, respect: 0, where, memory: [] });

/** Renner's scenes are for as long as he is the coach: fired, or the boy gone to another team, and they stop. */
const hisCoach: Test = (n) => {
  const w = n.save.world as HoopsWorld, t = w.tale?.chair?.renner;
  return t === undefined || (byId(w.lg, w.id)?.t === t && w.lg.fo[t]!.coach.n === CHAPTER_COACH);
};
/** The turning points, where three things may come between two games: the first day, the tenth of January, the last home game. */
const TURN = /^nba\.(chair\.(first-day|good-stall|young-man|knee)|nickel\.(tenth|kettering)|night\.(november|last-home)|town\.wall)/;
const paced = (m: Moment): Moment => {
  const his = /"renner"|Renner/.test(JSON.stringify(m.lines));
  return { ...m, ...(his ? { if: (n: TaleNow) => hisCoach(n) && m.if(n) } : {}), ...(TURN.test(m.id) ? { turn: true as const } : {}) };
};

export const CHAIR: TalePack = {
  pace: true,
  hush: (save) => {
    const w = save.world as HoopsWorld;
    return !!w.tale?.chair && w.stage === "pro" && !w.hist.some((h) => h.stage === "pro") && (byId(w.lg, w.id)?.s.gp ?? 0) === 0;
  },
  people: (save) => [
    person(DEZ, "Dez Hollis"), person(SUNNY, "Sunny Reyes"), person(RENNER, "Coach Renner"), person(VANCE, "Vance", 0, "other"),
    person(PIKE, "Mr. Pike"), person(QUADE, "Quade", 0, "other"), person(PARENT, save.story.cast.parent ?? "Mom", 2, "home"),
    person(TAY, (save.story.cast.friend ?? "Tay").split(" ")[0]!, 2), person(LOU, "Lou", 0, "home"), person("junie", "Junie", 0, "home"), person(BELL, "", 0, "other"),
    ...CALL_PEOPLE.map(([id, name]) => person(id, name, 0, "other")),
  ],
  moments: [...CALL_MOMENTS, ...CHAIR_MOMENTS.map(paced)],
  /** Today's scenes that tell what this chapter tells, or bring a second mentor beside Dez. Trades, cuts, injuries and titles stay. */
  quiet: [
    "nba.pro.first-points",
    "all.pro.drafted-first",
    "all.pro.drafted-late",
    "all.pro.undrafted",
    "nba.pro.draft-pick-top",
    "nba.pro.draft-pick-mid",
    "nba.pro.draft-pick-late",
    "nba.pro.undrafted-night",
    "nba.predraft.agent-first-call",
    "nba.predraft.hotel-ironing",
    "nba.predraft.interview-table",
    "nba.predraft.mock-up",
    "nba.predraft.mock-down",
    "nba.predraft.green-room-parent",
    "all.pro.mentor-meets",
    "all.pro.first-check",
    "all.pro.trash-bag",
    "all.pro.mentor-leaves",
    "all.pro.benched",
    "nba.pro.first-locker",
    "nba.pro.rookie-wall",
    "nba.pro.minutes-low",
    "nba.pro.won-spot",
    "nba.pro.dud",
    "nba.pro.wing-stops",
    "nba.pro.bench-warm-jacket",
    "nba.pro.night-guard",
    "nba.pro.cold-tub-timer",
    "nba.pro.who-was-on-the-boat",
    "nba.pro.the-shrimp",
    "nba.pro.old-ankles",
  ],
  world: door,
  game,
  later: {
    "have-a-guy": "the man on the show, year two", "oduya-pass": "the first close game", "oduya-shoot": "the first close game", "oduya-depends": "the first close game", "farrell-tay": "the car on the first home night",
    "asked-dunn": "the first night against them", "ray-no": "the show in year two", "promised-seat": "chapter 4: who is in the seat", "promised-sunday": "chapter 3: whether he rang",
    "can": "chapter 5: the can on the train", "unsigned": "chapter 4: she is who you call", "corner": "chapter 3: how Sunny remembers it", 
    "plain": "chapter 6: the chair again", "one-more": "chapter 3: where Dez is", "letter": "chapter 3: what Dez heard", "spoke-up": "chapter 4: what it cost",
  },
};
