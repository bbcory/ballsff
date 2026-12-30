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
    // (Dez is described across the room: he is there to be seen.)
    place: "locker", date: "Training camp", must: true, shows: [DEZ],
    lines: [
      narr((n) => `There's a folding chair by the door.${n.tale.seen["nba.call.door"] ? "" : " It's got your name on a strip of tape, stuck over somebody else's."}`),
      nick("Is that you? No, sit down. Sit, sit, I wanna see this."), narr("The door swings open and bangs right into the chair."), nick("Yeah! There it is! It does that every single time."),
      nick("I had that chair two years, man. Most guys get like a month. I'm not bitter, me and that door just got history."),
      narr("Across the room there's Dez Hollis, gray in his beard, taping his own ankle. He's got the only stall with two hooks."),
      nick("Wait, who's under you on the tape? Oh. Ohh. Kettering."),
    ],
    choices: [
      pick("who", "\"Who's Kettering?\"", [nick("Yeah, exactly!"), narr("He presses the tape back down real carefully, and for a second he doesn't say anything."), nick("He was nice, man. He had a dog.")], [near(1, SUNNY)]),
      pick("long", "\"I won't be in it long.\"", [nick("Kettering said that. Then one day he wasn't in anything.")], [rate(1, SUNNY)]),
      pick("back", "\"Do you want it back?\"", [nick("Do I want it BACK? Y'all hear this? He's offering me the chair!"), narr("Somebody throws a sock at him. He catches it without looking and keeps it.")], [near(2, SUNNY)]),
    ],
  }),
  scene("chair", "young-man", "talk", "between", all(newcomer, not(star), seen("chair.first-day"), (n) => dressed(n) <= 6), {
    place: "gym",
    lines: [
      narr("The practice gym's got one light on. Dez Hollis is sitting under the basket in his socks with a coffee."),
      dez("Morning. So you're the one taking my job, and they want me to show you how to do it."), dez("It was real nice of them to ask me."),
      dez("I got one more year in me. I'd like to still be starting at Christmas, so take it slow."),
      narr("He watches you shoot a few. Three of them. Four."), dez("When coach draws it up, you're in the corner. He's gonna point at the wing. Don't go there, go to the corner."),
    ],
    choices: [
      pick("why", "\"Then why's he point at the wing?\"", [dez("Man, he's been pointing at the wing for six years. I quit arguing with him.")], [near(1, DEZ)]),
      pick("show", "\"All right, show me.\"", [narr("He takes forever getting up. Then he's standing in the corner and you never saw him move."), dez("See? You were busy watching my knees.")], [near(2, DEZ), note("dez-showed")]),
      pick("fine", "\"I got it, thanks.\"", [dez("Oh, you got it."), narr("He sits back down."), dez("Well, I'll tell 'em I showed you.")], [rate(1, DEZ)]),
    ],
  }),
  scene("chair", "good-stall", "talk", "between", all(newcomer, star, (n) => dressed(n) === 0), {
    place: "locker", must: true,
    lines: [
      narr("Dez Hollis is carrying his stuff out of the good stall, the one with two hooks. Nobody asked him to. He's moving to a chair by the door."),
      nick("I moved too! I'm next to you now. Nobody asked me either, I just wanted in on it."),
      narr("Two guys at the far end quit talking, and one of them turns his stool to the wall."),
      dez("Saves you having to ask. Saves them asking me, too."),
    ],
    choices: [
      pick("back", "\"Put your stuff back, man.\"", [dez("Nah. They'd just move it again, and you'd have to sit there and watch.")], [near(2, DEZ)]),
      pick("thanks", "\"Thank you.\"", [dez("Don't thank me. Just be somebody worth carrying a bag for.")], [rate(1, DEZ)]),
      pick("hang", "Hang up your new jersey.", [nick("He carried it over there himself. You saw that, right?")], [near(1, SUNNY)]),
    ],
  }),
  scene("chair", "young-man-star", "talk", "between", all(newcomer, star, seen("chair.good-stall"), (n) => dressed(n) <= 6), {
    place: "gym",
    lines: [
      narr("The practice gym's got one light on. Dez is sitting under the basket in his socks."),
      dez("Morning. So you got my job, and now they want me to teach you how to keep it."),
      dez("I got one more year in me. I'd just like to get out of that chair now and then."),
      dez("When coach draws it up, he's gonna point at the wing. You go to the corner."),
    ],
    choices: [
      pick("why", "\"Then why's he point at the wing?\"", [dez("Man, six years. I quit arguing with him.")], [near(1, DEZ)]),
      pick("show", "\"All right, show me.\"", [narr("He gets up real slow. You're watching his knees, and he's already in the corner."), dez("It's the knees. Everybody watches the knees.")], [near(2, DEZ), note("dez-showed")]),
      pick("fine", "\"I got it, thanks.\"", [dez("You got it. All right."), narr("He drops back down under the basket."), dez("I'll let 'em know it went great.")], [rate(1, DEZ)]),
    ],
  }),
  scene("night", "opening-star", "faceoff", "before-game", all(opener, star, seen("chair.good-stall")), {
    place: "tunnel", must: true, do: [{ world: "note:Dez: take an open one first" }],
    lines: [
      nick("Okay, they're all here for you. So don't look at 'em. Seriously, do not look at the top rows."),
      dez("Listen, they paid to see you shoot. Take an open one first, all right?"),
      narr((n) => `${n.tale.people[PARENT]!.name}'s up near the roof, standing up before anybody else is.`, mark("asked-come")),
    ],
  }),
  scene("night", "late", "faceoff", "before-game", all(rookie, star, g(6), metDez), {
    place: "tunnel", must: true,
    lines: [dez("When it gets late, everybody in here's gonna be looking at you. You go find somebody else one time.")],
    do: [note("took-it")],
  }),
  scene("night", "late-after", "talk", "after-game", all(rookie, just("night.late")), {
    place: "locker", must: true,
    lines: [...first("how",
      dez("You looked over at me. I saw that.", (n) => stat(n, "dzFed") > 0 || stat(n, "nkFed") > 0),
      dez("You didn't look. That's all right. It's your building now.", (n) => stat(n, "lastMine") === 1),
      dez("Another night, then. I can wait. I've had to learn."))],
    do: [near(1, DEZ)],
  }),
  scene("night", "last-home-star", "faceoff", "before-game", all(rookie, star, g(12), lastHome, metDez), {
    place: "tunnel", must: true, do: [{ world: "note:Play the last minutes with Dez" }],
    lines: [renner("Last five minutes. It's yours, the team. Let him, let him have it. He gets to walk off.")],
  }),
  scene("night", "last-home-star-after", "talk", "after-game", all(rookie, just("night.last-home-star")), {
    place: "locker", must: true, end: "played",
    lines: [...first("how",
      dez("Good. People are gonna remember that one as yours, and they should.", (n) => !!n.last?.won && stat(n, "lastMine") === 1),
      dez("In your own building, too. That was fool... that was something.", (n) => !!n.last?.won && stat(n, "dzLast") === 1),
      dez("Good. That's a good one to finish a year on.", (n) => !!n.last?.won),
      narr("He sits in the chair by the door till they turn the lights halfway down. You pull up a stool."))],
  }),
  scene("eat", "asked", "phone", "between", all(newcomer, (n) => dressed(n) === 0), {
    end: "asked",
    lines: [narr("It's the night before your first game as a pro, and your phone rings."), par("Hey. You eat yet?"), me("Yeah, I ate."), par("...Wait. You did?")],
    choices: [
      pick("they", "\"Yeah, they feed us here.\"", [par("\"They.\" Listen to you, \"they\" feed you now."), narr("A pot lid clanks."), par("No, that's good. That's good. They should be feeding you."), par("Oh, and Lou put a sandwich up with your name on it. He's charging two dollars more than it's worth.")], [near(-1, PARENT)]),
      pick("cereal", "\"I had some cereal.\"", [par("Cereal? Okay, hold on, I gotta sit down."), par("So your sandwich is up on Lou's board. He's charging extra for your name, if you can believe that.")], [near(1, PARENT)]),
      pick("coming", "\"So are you coming tomorrow?\"", [par("Hang on, I was still asking about food."), narr("A long pause."), par("My bus gets in at five, if it's on time, and it's never on time."), par("And don't you go looking for me, okay? Never mind. Just wear socks.")], [near(2, PARENT), note("asked-come")]),
    ],
  }),
  scene("night", "opening", "faceoff", "before-game", all(opener, not(star), seen("chair.first-day")), {
    place: "tunnel", must: true, do: [{ world: "note:Dez: take an open one first" }],
    lines: [
      nick("Don't look at the top rows. First time you look up there, your legs quit. Mine did. I ran into a ref."),
      dez("Listen. First shot, you wait for an open one, not the one you've been dreaming about."), dez("I'm gonna be watching that one. Just that one."),
      narr((n) => `${n.tale.people[PARENT]!.name}'s in the second row from the top, holding a coat with both hands.`, mark("asked-come")),
    ],
  }),
  scene("night", "opening-after", "talk", "after-game", all(rookie, any(just("night.opening"), just("night.opening-star")), g(1)), {
    place: "locker", must: true,
    lines: [
      // (His first shot, when it was watched; how the night's shooting went when it was not.)
      ...first("shot",
        dez("You never shot it. I'd like you to shoot one. You're allowed, you know.", (n) => stat(n, "fga") === 0),
        dez("Your first one had a guy all over it. Make the next first one a clean one.", (n) => n.last?.stats["shot1Open"] === 0),
        dez("Your first one was wide open and it went in. I'm gonna tell myself you waited.", (n) => n.last?.stats["shot1"] === 1),
        dez("That was a good first shot. It didn't go in. Take the same one again.", (n) => n.last?.stats["shot1Open"] === 1),
        dez("You shot it nice. I'm gonna tell myself you waited.", (n) => stat(n, "fgm") >= stat(n, "fga") * 0.45),
        dez("Not much went in. Saturday, wait one more beat, all right?")),
      ...first("how",
        nick("Man, THAT's what they bought! Can I stand next to you for the writers?", (n) => star(n) && !!n.last?.won && pts(n) >= 15),
        nick("Some of 'em booed you. On your first night! Honestly, that's a new one.", (n) => star(n) && (!n.last?.won || pts(n) < 15)),
        nick("First one's in the books. Now everybody's gonna have something to say about it.", star),
        nick((n) => `${pts(n)} points! From THAT chair! I'm sitting in that thing tonight.`, (n) => starts(n) && !!n.last?.won && pts(n) >= 15),
        nick("Okay, we lost, but you were good. I mean it.", (n) => starts(n) && !n.last?.won),
        nick("You came in and coach called you Kettering! That's good! He only does that if you guard somebody.", (n) => !starts(n) && pts(n) >= 8),
        nick("I didn't even get in my first game. I sat in my car after.", (n) => !starts(n) && pts(n) < 8),
        nick("First one's done. You don't ever have to have a first one again, that's the good news.")),
      renner("The ball. Ours, the color we got on. Pass it to them. Not the other ones.", (n) => stat(n, "tov") >= 4),
      narr("At the far end some guy says \"Franchise\" into his locker, loud enough for you to hear.", star),
      narr((n) => `${n.tale.people[PARENT]!.name}'s coat is sitting on your chair. No note.`, not(mark("asked-come"))),
    ],
  }),
  scene("town", "two-chairs", "talk", "between", all(rookie, g(2)), {
    place: "home",
    lines: [
      narr("Back at Fresh Cuts, the whole shop's arguing about whether you'll last."), say(BARBER, "Sit, sit. These two have been arguing about you since eight this morning."),
      // (Chair two is always for him, chair three never is.)
      ...first("two", say(CHAIR2, (n) => `That's my boy! ${pts(n)} points, and it ain't even been a month!`, (n) => pts(n) >= 15), say(CHAIR2, "Nah, he's still feeling it out. That's smart, he's supposed to.", (n) => pts(n) > 0), say(CHAIR2, "They're saving him, that's all. You don't show everything the first month.")),
      ...first("three", say(CHAIR3, "Man, anybody can score before the other team knows who he is.", (n) => pts(n) >= 15), say(CHAIR3, "He just stood around out there. He stands around in here, too.", (n) => pts(n) > 0), say(CHAIR3, "Oh, they know who he is. That's why he's sitting.")),
      say(CHAIR2, "Ask him, go ahead. Tell 'em, son."),
    ],
    choices: [
      pick("alright", "\"I think I did all right.\"", [say(CHAIR2, "See? He did all right!"), say(CHAIR3, "\"All right,\" he says. Somebody write that down."), narr("And the barber writes it on the mirror in soap.")], [note("soap")]),
      pick("hard", "\"It's way harder than I thought.\"", [narr("The clippers shut off."), say(BARBER, "Yeah, man. Course it is."), narr("Nobody argues for a good while."), say(CHAIR3, "Well, at least he said it. Most of 'em won't.")], [near(2, LOU)]),
      pick("cut", "\"Is anybody gonna cut my hair?\"", [say(BARBER, "Thank you! Somebody finally remembers I work here."), narr("He turns your head with one finger.")], [near(1, LOU)]),
    ],
  }),
  scene("chair", "knee", "talk", "between", all(rookie, g(3), metDez), {
    place: "gym", must: true, do: [{ world: "dez-knee" }], drops: ["nba.chair.young-man", "nba.chair.young-man-star"],
    lines: [
      narr("Full-court practice, Dez on you. You go left, he goes with you, and his knee doesn't. He's down on the floor."),
      renner("Get. Somebody get somebody. Not you."), narr("Later, in the training room, his leg's wrapped up to the hip."),
      dez("Six weeks, they said. I was real close to something I wanted. Now I'll be close to it later."),
      ...first("his", renner("His minutes. You had some already. Now the rest of 'em. All of 'em.", star), renner("His minutes, I'm gonna try you in. Don't. Don't look happy in here.")),
    ],
    choices: [
      pick("did", "\"I did that to you.\"", [dez("No, you didn't. Thirteen years did that. You just happened to be standing there.")], [near(1, DEZ), note("knee")]),
      pick("need", "\"What do you need?\"", [narr("He waits a long time to answer."), dez("Somebody to carry my bag. And don't tell anybody I asked.")], [near(2, DEZ), note("knee")]),
      pick("stay", "Just stay there and don't say anything.", [narr("He talks about his daughter's school for an hour. When you finally get up:"), dez("Stay ten more minutes.")], [near(3, DEZ), note("knee")]),
    ],
  }),
  scene("nickel", "tenth", "talk", "between", all(rookie, g(3), (n) => n.games <= 9), {
    place: "bus",
    lines: [
      nick("You know what's January tenth? Nah, why would you. It's nothing. It's a Friday."),
      nick("That's the day they gotta decide. If they keep me past it, I get paid the whole year. Before that it's just \"Hey, Santiago,\" and that's it."), nick("Nobody calls me Santiago."),
    ],
    choices: [
      pick("fine", "\"You're gonna be fine.\"", [nick("Yeah."), narr("He stares out the window for a whole block."), nick("Kettering was gonna be fine.")], [near(1, SUNNY)]),
      pick("need", "\"What do they need to see from you?\"", [nick("I don't know, man. If I knew I'd be doing it. Make threes. Quit fouling. Be a nice guy, which, I'm killing that one.")], [rate(1, SUNNY)]),
      pick("help", "\"You want some help?\"", [nick("From a ROOKIE?"), narr("A long pause."), nick("...Kick it out to the corner. If I'm in the corner. I'm gonna be in the corner.")], [near(2, SUNNY), note("corner")]),
    ],
  }),
  scene("chair", "seat", "talk", "between", all(rookie, g(4)), {
    place: "bus",
    lines: [
      ...first("seat", narr("Dez has to use both hands to lift his bad leg off the seat so you can sit down.", mark("dez-showed")), narr("The seat next to Dez has Dez's bag sitting in it.")),
      dez("Sleep on the way there. Coming home nobody sleeps. They all think they're gonna.", mark("dez-showed")),
      dez("My first year I had a guy in front of me too. He didn't show me a thing. I kept thinking about that when I was making up my mind on you.", mark("dez-showed")),
      nick("You can sit with me. I don't sleep, though. I'm gonna talk the whole way.", not(mark("dez-showed"))),
    ],
  }),
  scene("tay", "pharmacy", "phone", "between", all(rookie, g(5)), {
    lines: [tay("no cause she ASKED me"), tay("at the pharmacy. \"arent you the friend\""), tay("the FRIEND"), tay("anyway are your tickets a thing or"), tay("dont make it a thing")],
    choices: [
      pick("two", "\"Two seats for you. Friday.\"", [tay("ok."), tay("ill see if im free"), tay("im free")], [near(2, TAY), note("tickets")]),
      pick("step", "\"Go ahead, say you taught me the step-back.\"", [tay("i DID teach you the step-back"), narr("He types for a long time, then stops."), tay("yeah ok")], [near(1, TAY)]),
      pick("not", "\"You're not just 'the friend.'\"", [tay("dude dont do that"), tay("thats so much worse")], [near(-1, TAY)]),
    ],
  }),
  scene("nickel", "kettering", "talk", "between", all(rookie, g(7), seen("nickel.tenth")), {
    place: "locker",
    lines: [
      narr("The laundry room. Sunny's waiting on his own socks."), nick("He was good, man. That's the thing. He was actually better than me."),
      nick("They told him on the PLANE. Where's he gonna go? He had to sit next to the guy for two more hours."),
      nick("If it's me, I wanna be someplace with a door."),
    ],
    choices: [
      pick("not", "\"It's not gonna be you.\"", [nick("You don't know that."), narr("It's quiet for a moment."), nick("Thanks, though.")], [near(1, SUNNY)]),
      pick("door", "\"I'll make sure you get a door.\"", [nick("...Okay. That's a weird thing to promise. Okay.")], [near(2, SUNNY), note("door")]),
      pick("better", "\"Was he better than me?\"", [narr("He really thinks about it, which is the worst part."), nick("Ask me again in April.")], [rate(1, SUNNY)]),
    ],
  }),
  scene("bell", "count", "phone", "between", all(rookie, g(8), (n) => !n.tale.people[BELL]?.silent), {
    lines: [say(BELL, (n) => `${lastMet(n)!.pts}. thats what you had on me the last time it counted. i had ${lastMet(n)!.his?.["pts"] ?? 0}`, (n) => !!lastMet(n)), say(BELL, "the last time it counted was a long time ago", (n) => !lastMet(n)), say(BELL, "i have it written down. i have all of them written down"), say(BELL, "everybody back home is watching this one. they want to know which of us made it")],
    choices: [
      pick("strange", "\"Man, you're so weird.\"", [say(BELL, "yes")], [near(1, BELL)]),
      pick("thirty", "\"Get ready. I'm getting thirty.\"", [say(BELL, "ok. 30. writing it down")], [rate(1, BELL)]),
      pick("see", "\"Good to see you too.\"", [say(BELL, "we have not seen each other yet. warmups are at 6:40")], [near(-1, BELL)]),
    ],
  }),
  scene("bell", "count-after", "phone", "after-game", all(rookie, seen("bell.count"), (n) => !!n.last?.other), {
    lines: [...first("who",
      say(BELL, (n) => `that one doesnt count. ${pts(n)} and ${him(n)}. we are going again`, (n) => Math.abs(pts(n) - him(n)) <= 2),
      say(BELL, (n) => `${pts(n)} to ${him(n)}. i am not saving this one`, (n) => pts(n) > him(n)),
      say(BELL, (n) => `${him(n)} to ${pts(n)}. i wrote down both`))],
    choices: [
      pick("count", "\"You've been counting?\"", [say(BELL, "somebody has to")], [near(1, BELL)]),
      pick("next", "\"Next time, then.\"", [say(BELL, "i have a pen out")], [rate(1, BELL)]),
    ],
  }),
  scene("agent", "can", "talk", "between", all(rookie, g(9)), {
    place: "bus", end: "answered",
    lines: [
      narr("A car pulls up outside practice, and the window rolls down."), say(VANCE, "You got five minutes? I got five minutes. Is it a drink company? It's a drink company. Do they want your face? Oh, they want your face on a can."),
      say(VANCE, "Would I sign it? I would not. Why not? 'Cause page six says \"forever,\" and who on earth puts forever on page six?"),
    ],
    choices: [
      pick("no", "\"Then don't sign it.\"", [say(VANCE, "Then we don't. Good. Was that hard? That was the easy one.")], [near(2, VANCE), note("unsigned")]),
      pick("much", "\"How much money?\"", [say(VANCE, (n) => `How much? More than ${n.tale.people[PARENT]!.name}'s house.`), narr("She waits a second."), say(VANCE, "Did that do it? That wasn't fair of me. It's still no.")], [rate(-1, VANCE), note("unsigned")]),
      pick("sign", "\"I'm gonna sign it.\"", [say(VANCE, "Are you, now?"), narr("She looks at you a long time, and for once she doesn't answer herself."), say(VANCE, "Okay.")], [rate(-2, VANCE), note("can")]),
    ],
  }),
  scene("coach", "house", "talk", "after-game", all(rookie, lostRow(4)), {
    place: "office", end: "shown",
    lines: [
      narr("The film room. Coach Renner stops the tape and doesn't start it back up."), renner("This. Right here. Kettering, where are you"), narr("He means you."),
      renner("Right. You. Where are you going? There's nobody there. That's nobody."), narr("His phone lights up, and it's a realtor. There's been a sign on his lawn since the club told him this is his last year."),
      renner("This is my last year on the deal. I got four kids."), renner("Run it again."),
    ],
    choices: [
      pick("me", "\"That one's on me, coach.\"", [renner("No, it. Half. You take half."), narr("He points at the floor where you were supposed to be."), renner("Right there.")], [near(1, RENNER)]),
      pick("ok", "\"You okay, coach?\"", [narr("He looks at you like you said that in another language."), renner("Go lift.")], [rate(-1, RENNER)]),
      pick("quiet", "Don't say anything.", [narr("He gives you a nod anyway. He noticed you didn't.")], [rate(1, RENNER)]),
    ],
  }),
  scene("night", "corner", "faceoff", "before-game", all(rookie, g(11), byDay(DAY.guarantee - 7), seen("nickel.tenth")), {
    place: "tunnel", must: true, do: [{ world: "note:Sunny is in the corner" }],
    lines: [nick("Don't look for me out there. Just play regular. If you play weird, they're gonna know."), nick("My mom's watching. She doesn't know, I didn't tell her it's a big thing. So, regular."), narr("Throw it to the corner and it's his night.")],
  }),
  scene("night", "corner-after", "talk", "after-game", all(rookie, just("night.corner")), {
    place: "locker", must: true,
    lines: [
      ...first("how",
        nick("Did you SEE that? No, course you did, you threw it!", nkFed),
        nick("You kept throwing it to me! Why'd you keep doing that?", nkMissed),
        nick("I never got in. You looked over at me two times. I saw.", nkSat),
        nick("Great game. Seriously. You were. Yeah.", (n) => !!n.last?.won),
        nick("That was all of us, man. That one was everybody.")),
      narr("He just sits down on the floor.", nkFed),
      me("I thought you had me. I was open.", nkMissed), nick("Yeah. Yeah, I was.", nkMissed),
      narr("He showers real fast and he's gone before the writers get in.", (n) => !nkFed(n) && !nkMissed(n) && !nkSat(n) && !!n.last?.won),
    ],
    do: [near(1, SUNNY)],
  }),
  scene("night", "november", "faceoff", "before-game", all(rookie, g(6), not(star), starts, seen("chair.young-man"), (n) => (W(n).tale?.chair?.back ?? 0) <= (W(n).lg?.day ?? Infinity)), {
    place: "tunnel", must: true, do: [{ world: "note:Dez: a quiet first quarter" }],
    lines: [
      narr("You've got a real stall for your shoes now. Dez is in the folding chair by the door. Nobody made him. He carried it over there himself."),
      dez("Hey. Come here a second."), ...first("when", dez("It's only November.", (n) => n.games <= 14), dez("You waited your turn real nice. I was hoping you'd wait a little longer.")),
    ],
    choices: [
      pick("chair", "\"Man, get up out of that chair.\"", [dez("Nah, it's a good chair. You can hear the whole hallway from here.")], [rate(1, DEZ), note("took-it")]),
      pick("ask", "\"I didn't ask for this.\"", [dez("No. Don't do that. Don't make me be nice about it.")], [near(1, DEZ), note("took-it")]),
      pick("start", "\"Then show me how to start.\"", [narr("He takes a long breath."), dez("First three minutes, don't do one thing I'd call interesting.")], [near(2, DEZ), note("took-it")]),
    ],
  }),
  scene("night", "november-after", "talk", "after-game", all(rookie, just("night.november")), {
    place: "locker", must: true,
    lines: [
      ...first("how",
        narr("Dez picked your shoes up off the floor and put 'em on the shelf. He doesn't bring it up.", (n) => pts(n) >= 12 || !!n.last?.won),
        dez("Saturday again. They're gonna start you again Saturday.")),
      dez("If they ask me, I'll tell 'em to do it. I'm not gonna enjoy it.", (n) => pts(n) < 12 && !n.last?.won),
    ],
    do: [near(1, DEZ)],
  }),
  scene("chair", "april", "faceoff", "before-game", all(rookie, g(18), not(star), not(starts), not(mark("took-it"))), {
    place: "gym", must: true,
    lines: [dez("I told 'em you'd be ready in April. It was October and I was lying."), narr("He looks over at the calendar on the wall."), dez("Well, that's annoying.")],
    do: [near(1, DEZ)],
  }),
  scene("press", "finished", "talk", "after-game", all(rookie, seen("night.november-after")), {
    place: "press", end: "asked",
    lines: [say(WRITER, "So is Dez finished?")],
    choices: [
      pick("him", "\"Go ask him.\"", [say(WRITER, "Dez? You done?"), dez("Not tonight.")], [rate(1, DEZ)]),
      pick("why", "\"He's the reason I can do this.\"", [narr("Dez is pulling on a sock. He stops, then he finishes. Next practice he's there early enough to unlock the gym for you.")], [near(3, DEZ)]),
      pick("time", "\"Hey, it was time.\"", [say(QUADE, "IT WAS TIME! Somebody play that again!"), narr("Dez says \"good morning, young man,\" and that's all you get for a month.")], [near(-4, DEZ)]),
    ],
  }),
  scene("town", "quade", "moment", "between", all(rookie, g(13)), {
    place: "home",
    lines: [
      narr("The big screen at Lou's."),
      say(QUADE, "Look, I said it in June: you build a house out of jump shots, where's your kitchen? But this young man has a beautiful front door.", (n) => pts(n) < 15),
      say(QUADE, "Now people forget, and I do not forget, that I was the FIRST one to say this young man had a beautiful front door!", (n) => pts(n) >= 15),
      lou("Don't listen to him. My counter's on your side till you give it a reason not to be. And that guy owes me for two sandwiches."),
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
    lines: [narr("Your name's back up on the board, one size bigger."), narr("Lou hands you the sandwich, and just this one time he won't take your money.")],
    do: [near(2, LOU)],
  }),
  scene("junie", "left", "talk", "between", all(rookie, g(10)), {
    place: "gym",
    end: "seen-it",
    lines: [say("junie", "Hey, can you still go left when you're really tired?"), say("junie", "'Cause the guy on TV said you can't, and I told him he's wrong.")],
    choices: [
      pick("show", "\"Okay, show me.\"", [say("junie", "Watch me. You drop your shoulder first, like this. See? You do it too late."), narr("It's your own shoulder move, a little bit better.")], [near(2, "junie"), note("junie-1")]),
      pick("both", "\"I can go either way, June.\"", [say("junie", "Really? Do it. Like right now, while you're tired."), narr("She waits for you to do it.")], [rate(1, "junie")]),
      pick("not", "\"Not now, June.\"", [say("junie", "Oh. Okay. Later, though, right?"), narr("She's still there when you leave, going left by herself.")], [near(-2, "junie")]),
    ],
  }),
  scene("town", "tape", "moment", "between", all(rookie, g(14)), {
    place: "gym",
    lines: [say(MAN, "Don't mind me. I'm just doing the corners."), narr("There's a man walking along the fence by the court with a long measuring tape."), lou("He measured my stand. I asked him what for. He said \"nothing, for now.\"")],
  }),
  scene("lid", "fall", "phone", "after-game", all(rookie, g(8), hurt), {
    end: "kept",
    lines: [par("It's fine, I'm up anyway."), par("When you went down I had the pot lid in my hand. I'm still holding it. That's so stupid.")],
    choices: [
      pick("fine", "\"I'm fine. Really.\"", [par("You said that in third grade with a broken wrist.")], [near(1, PARENT)]),
      pick("lid", "\"Put the lid down.\"", [narr("You hear it clink."), par("There. It's down."), narr("You can hear breathing."), par("Okay.")], [near(2, PARENT)]),
      pick("scared", "\"Are you scared?\"", [par("...What'd you have for dinner?")], [near(1, PARENT)]),
    ],
  }),
  scene("office", "deadline", "talk", "between", all(rookie, g(16), (n) => { const day = W(n).lg?.day ?? DAY.deadline; return day >= DAY.deadline - 14 && day <= DAY.deadline; }), {
    place: "office",
    lines: [say(PIKE, "First of all, thank you. Truly. The effort, the professionalism, the way you've fit right in."), say(PIKE, "We've had a phone call about you. Nothing's decided. We're just so grateful you're somebody we can be open with."), narr("You walked in here thinking this was about Sunny.")],
    choices: [
      pick("am", "\"Am I getting traded?\"", [say(PIKE, "What a direct question, thank you for that. No.")], [rate(1, PIKE)]),
      pick("who", "\"Then who's the call for?\"", [narr("He looks at a sheet of paper way too long."), say(PIKE, "We value everybody.")], [near(1, PIKE)]),
      pick("trade", "\"Go ahead and trade me.\"", [narr("He writes that down."), say(PIKE, "So noted, with real appreciation.")], [near(-2, PIKE)]),
    ],
  }),
  scene("tay", "hall", "phone", "between", all(rookie, mark("tickets"), g(12)), {
    end: "noticed",
    lines: [tay("your vet talked to me"), tay("out in the hall. he asked did i ever play"), tay("i said a little"), tay("he looked at my hands and said \"nah. more than a little.\""), tay("anyway")],
    do: [near(1, TAY)],
  }),
  scene("night", "number", "faceoff", "before-game", all(rookie, g(20)), {
    place: "tunnel", must: true, do: [{ world: "note:Dez is near a milestone" }],
    lines: [dez("I hear somebody's been telling you a number."), nick("It was me. I told everybody."), nick("He'd have had it by now, if not for the knee.", mark("knee")), dez("Please just play your own game."), narr("He rips the tape off."), dez("The second half of it could happen near me, though.")],
  }),
  scene("night", "number-after", "talk", "after-game", all(rookie, just("night.number")), {
    place: "locker", must: true,
    lines: [
      // (Six short of the number.)
      ...first("how",
        narr("They stop the game. He's holding the ball, he looks up, and he looks for one person, and it's you.", (n) => dzGot(n) && stat(n, "dzFed") > 0),
        dez("Well, it's a nice ball.", dzGot),
        dez("Next time.")),
      dez("I'd have liked it to be somebody I didn't like. It'd be a lot easier to leave.", (n) => dzGot(n) && stat(n, "dzFed") > 0),
      narr("He puts it in his bag.", (n) => dzGot(n) && stat(n, "dzFed") === 0),
      narr("You both know all about next time. He goes and sits in the chair by the door to take his shoes off.", (n) => !dzGot(n)),
    ],
    do: [near(1, DEZ)],
  }),
  scene("nickel", "morning", "phone", "between", all(rookie, g(15), byDay(DAY.guarantee), seen("night.corner-after")), {
    lines: [
      ...first("how",
        nick("I'M NEVER PARKING ANYWHERE ELSE", (n) => kept(n.save.seed)),
        nick("They told me out in the hall, by the water fountain. That's not even a door.", mark("door")),
        narr("His stall's cleaned out. There's one sock left.")),
      narr("Your phone buzzes with a picture of a parking space with his name on it, spelled SUNY.", (n) => kept(n.save.seed)),
      nick("Hey, it's not your fault. You're not the one who tells people.", (n) => !kept(n.save.seed) && !!n.tale.marks["door"]),
    ],
    end: "told", do: [{ world: "nickel-tenth" }],
  }),
  scene("bell", "again", "phone", "before-game", all(rookie, g(22), seen("bell.count"), (n) => !n.tale.people[BELL]?.silent), {
    lines: [say(BELL, "you play different now"), say(BELL, "somebody taught you"), say(BELL, "who is the kid", mark("junie-1"))],
    end: "counted",
  }),
  scene("night", "last-home", "faceoff", "before-game", all(rookie, g(12), not(star), lastHome, seen("chair.young-man")), {
    place: "tunnel", must: true, do: [{ world: "note:Play the last minutes with Dez" }],
    lines: [renner("You two. Last five minutes. Don't. Just the two of you, don't mess it up."), narr("He points at you, then at Dez, and walks off before he finishes.")],
  }),
  scene("night", "last-home-after", "talk", "after-game", all(rookie, just("night.last-home")), {
    place: "locker", must: true, end: "played",
    lines: [...first("how",
      dez("Good shot. I'd have liked to take that one.", (n) => !!n.last?.won && stat(n, "lastMine") === 1),
      dez("Now that was foolish.", (n) => !!n.last?.won && stat(n, "dzLast") === 1),
      dez("There you go. Now you get to like this one all summer.", (n) => !!n.last?.won),
      narr("He sits in the chair by the door, still in his uniform, till they turn the lights halfway down."))],
  }),
  scene("office", "exit", "talk", "between", all(over), {
    place: "office", must: true,
    lines: [say(PIKE, "Thank you for a year of real growth."), say(PIKE, "About Mr. Hollis. We'd just love for him to feel it was his own decision."), say(PIKE, "He listens to you, we hear.")],
    choices: [
      pick("tell", "\"Tell him yourself.\"", [say(PIKE, "Of course. Thank you for being so honest."), narr("And Dez gets told in a letter.")], [rate(-1, PIKE), note("letter")]),
      pick("talk", "\"Okay, I'll talk to him.\"", [say(PIKE, "Wonderful. Truly wonderful.")], [near(1, PIKE), note("talk-dez")]),
      pick("year", "\"He's got one more year in him.\"", [say(PIKE, "So noted.")], [rate(-1, PIKE), note("spoke-up")]),
    ],
    end: "met",
  }),
  scene("chair", "how", "talk", "between", all(over, mark("talk-dez")), {
    place: "gym", must: true, end: "told",
    lines: [narr("Practice gym, one light, same folding chair."), dez("You've got that face on. Sit down, you're making me tired.")],
    choices: [
      pick("retire", "\"They want you to retire.\"", [narr("He's quiet a long time."), dez("Thank you for not dressing it up.")], [rate(2, DEZ), note("plain")]),
      pick("want", "\"They want to know what you want.\"", [dez("Nah, they don't. You do."), narr("A long pause."), dez("One more year, someplace. I wanna be bad at it for one more year.")], [near(3, DEZ), note("one-more")]),
      pick("else", "Talk about anything else.", [narr("He lets you. When you get to the door:"), dez("Whenever you do get around to it, I already know.")], [near(1, DEZ)]),
    ],
  }),
  scene("town", "wall", "talk", "between", all(over), {
    place: "home", must: true, 
    lines: [narr("June on Coral Street. There's a painter up a ladder with one big empty square chalked out."), say(PAINTER, "You get to pick the first one. I only paint stuff that really happened.")],
    choices: [
      pick("draft", "\"Draft night.\"", [say(PAINTER, "Oh, good one. I'll get the suit in there too.")], [note("panel")]),
      pick("start", "\"My first start.\"", [say(PAINTER, "With the chair and everything, then. I like it.")], [note("panel")], mark("took-it")),
      pick("ball", "\"Dez's ball.\"", [say(PAINTER, "Him holding it, and you right there behind him.")], [note("panel")], seen("night.number-after")),
      pick("grey", "\"Just leave it gray this year.\"", [say(PAINTER, "That's fine, no rush. You come find me when you know.")], [note("panel")]),
    ],
  }),
  scene("town", "chair-three", "talk", "between", all(over, mark("panel")), {
    place: "home", end: "wiped",
    lines: [say(CHAIR3, "He used to walk in here saying \"all right.\" Look at him now.", mark("soap")), say(BARBER, "Sit down. One more before you go.")],
    choices: [
      pick("leave", "\"Leave the writing on the mirror.\"", [say(BARBER, "I wasn't gonna ask."), narr("On your way out, the folding chair's in your trunk. Somebody new shows up in October.")], [near(1, LOU)]),
      pick("wipe", "\"Wipe it off. I did better than that.\"", [say(BARBER, "Did you, though?"), narr("He leaves it up there.")], [rate(1, LOU)]),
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
