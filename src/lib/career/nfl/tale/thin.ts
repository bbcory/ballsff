/**
 * Career · Football, the league years: the small things of a season nothing else is told in. They come last (years.ts) and only while a season has had little, so that no
 * year of a long career goes by without a word. Every number is the career's own; a line that would not be true waits. Pure.
 */
import type { Moment, TaleNow, Test } from "../../tale/types";
import { seasonOf, type Tag } from "../../tale/season";
import * as L from "./later";
import { all, emory, him, not, pros, says, W } from "./read";

const { a, iff, see } = L;
const { scene } = L.chapter("last");
const tag: Tag = { for: "chapter", chapter: ["name", "turn", "again", "last"], at: ["open", "turn", "end"] };
/** About three a season: one more only when fewer than that have come for how far the season is. */
/** (Asked by every one of them at every look: read once for each state of the story.) */
const asked = new WeakMap<object, { week: number; v: boolean }>();
const little: Test = (n) => {
  const had = asked.get(n.tale.notes), week = L.week(n);
  if (had?.week === week) return had.v;
  const v = few(n);
  asked.set(n.tale.notes, { week, v });
  return v;
};
const few: Test = (n) => {
  const d = seasonOf(n.tale);
  return !d || d.slots.filter((x) => x.beat !== "summer" && x.by && x.by !== "-").length + (d.extra ?? 0) <= Math.floor((Math.min(L.week(n), 18) / 18) * 3);
};
const book = (n: TaleNow) => W(n).pro?.lines?.[String(L.season(n))];
const total = (n: TaleNow, k: string) => Math.round(W(n).hist.filter((h) => h.stage === "pro").reduce((x, h) => x + (h.stats?.[k] ?? 0), 0) + (book(n)?.stats?.[k] ?? 0));
const games = (n: TaleNow) => W(n).hist.filter((h) => h.stage === "pro").reduce((x, h) => x + h.gp, 0) + (book(n)?.gp ?? 0);
const MAIN: Record<L.Job, [string, string]> = { qb: ["pyd", "passing yards"], rb: ["ryd", "yards on the ground"], wr: ["recyd", "receiving yards"], db: ["tkl", "tackles"], front: ["tkl", "tackles"] };
const main = (n: TaleNow) => total(n, MAIN[L.job(n)][0]);
const scores = (n: TaleNow) => ["ptd", "rtd", "rectd", "dtd"].reduce((x, k) => x + total(n, k), 0);
const say = (x: number) => x.toLocaleString("en-US");
/** His club this season, played games only. */
const record = (n: TaleNow): [number, number] => {
  const l = W(n).pro?.league, t = L.mine(n)?.t ?? -1;
  let w = 0, lo = 0;
  for (const g of l?.schedule ?? []) {
    if (t < 0 || g.po || g.hs == null || g.as == null || (g.h !== t && g.a !== t) || g.hs === g.as) continue;
    if ((g.h === t) === g.hs > g.as) w++;
    else lo++;
  }
  return [w, lo];
};
const on: Test = (n) => !L.cut(n);
const older = (k: number): Test => (n) => n.save.player.age >= k;
const small = (id: string, cond: Test, s: Omit<Parameters<typeof scene>[3], "end">): Moment => scene(`${id}.small`, tag, all(little, cond), { ...s, end: "done" });
const kid = says("A rookie");

export const THIN: Moment[] = [
  small("ballkept", all(on, (n) => scores(n) >= 40), { kind: "phone", title: (n) => n.tale.people["friend"]?.name ?? "A text", if: L.friendOk, lines: [him((n) => `did you know you have ${say(scores(n))} touchdowns`), him("i have one of the balls. i'm not telling you how i got it")],
    choices: [a("how", "How'd you get it?", [him("i JUST said i'm not telling you")]), a("keep", "You can keep it.", [him("oh i was going to"), him("but thank you, now it's legal")])] }),
  small("sutcount", all((n) => main(n) >= 1000, (n) => !L.onRoster(n, "g-tape-sut")), { kind: "phone", title: "Sut", lines: [L.sut((n) => `Hey, it's Sut. I've got you at ${say(main(n))} ${MAIN[L.job(n)][1]} in the notebook. I added it up three times, because I didn't believe it.`)] }),
  small("calendar", (n) => games(n) >= 60, { kind: "phone", title: "The calendar", lines: [L.parent((n) => `You've played ${games(n)} games, did you know that? I write every one on the calendar. I had to go buy a new pen.`)],
    choices: [a("keep", "You kept all the calendars?", [L.parent("Of course I kept them. They're in your closet. That's why you can't open your closet.")]), a("next", "What does it say for Sunday?", [L.parent("It says you, one o'clock. And Monday's the dentist. That one's mine.")])] }),
  small("morning", on, { place: "training", title: "Good morning, everybody", lines: [L.mari((n) => `Good morning, everybody! Season ${pros(n) + 1} already, huh? Okay, who's going to complain first?`)],
    choices: [a("knee", "All of them at once.", [L.mari("Then we'll go left to right, like always. Good morning, ankle!")]), a("none", "Nobody. Everything's great.", [see("You sit up, and your knee clicks."), L.mari("Thank you, knee. At least somebody in here tells me things.")])] }),
  small("samesize", all(on, L.sameClub), { place: "locker", title: "Same size", lines: [see("Harold has your helmet on one hand and is turning it under the light."), L.harold("I measured you again, and you're still the same size. You'd be surprised how many heads grow once they get famous.")],
    choices: [a("mine", "So mine didn't grow?", [L.harold("Not a bit! I was telling my wife about it.")]), a("scratch", "What's that scratch there?", [L.harold("That one's from October. I could buff it out, but it was such a nice game.")])] }),
  small("mynumber", (n) => pros(n) + 1 > 12, { kind: "phone", title: "Crandall", lines: [L.crandall((n) => `Neighbor! They tell me this is year ${pros(n) + 1} for you. I only got to twelve. I'm not jealous, I'm up on my roof enjoying the view.`)] }),
  small("overthehill", all(on, older(30)), { place: "home", title: "How old", lines: [L.two((n) => `He's ${n.save.player.age}? In football that's like a hundred and four!`), L.barber("Leave him alone. Tilt your head for me.")],
    choices: [a("feel", "I feel fine, thanks.", [L.two("That's what my uncle said, and he threw his back out that same day.")]), a("chair", "You're sitting in my chair.", [see("He's out of it before you've finished the sentence.")])] }),
  small("tiremath", all(L.friendOk, older(28)), { kind: "phone", title: (n) => n.tale.people["friend"]?.name ?? "A text", lines: [him("ok so i did the math"), him((n) => `${n.save.player.age} is nothing for a person`), him("but if you were a tire i'd have to call you in")] }),
  small("byname", on, { place: "home", title: "The order", lines: [L.lou("Some guy walks up and asks for your sandwich by the number."), see("Lou wipes the board around your sandwich, and not over it."), L.lou("I said it's got a name, buddy. Read the board.")],
    choices: [a("sold", "Did he buy it?", [L.lou("He bought two! And he said sorry to me. Nice guy.")]), a("what", "What's in it these days?", [L.lou("Whatever's fresh. I put more sauce on it, you were getting dry.")])] }),
  small("stillhere", () => true, { place: "home", title: "Where you live", lines: [L.junie("My mom says you used to live here. Did you move?"), L.junie("I told her you still live here, you just sleep at work.")] }),
  small("shouted", all(on, L.seen("nfl.jersey.window"), not(L.seen("nfl.goodbye.dooley")), L.sameClub), { place: "locker", title: "Somebody shouted", lines: [L.dooley("Somebody yelled my name today! From way up in the stands, in front of everybody!"), L.dooley("Okay, it was my wife. But she was really far away, so I'm counting it.")] }),
  small("thisplay", all(on, L.sameClub), { place: "office", title: "This play", lines: [L.mulgrew("Do we still need to go over this one? How many years have we been running it?"), see("It's the first play in the book.")],
    choices: [a("tell", "Go over it anyway.", [L.mulgrew("Oh, good! I love this one. Can we turn the lights off?")]), a("no", "No, I know it.", [L.mulgrew("Do we? Okay, then you teach it. I'll sit here and be you."), see("You explain the whole play. He keeps nodding, and he raises his hand twice.")])] }),
  small("goodsunday", L.tullOn, { kind: "phone", title: "Emory Tull", lines: [emory("Hello, it's Emory. I had a really good Sunday, and I wanted to tell somebody, and I thought of you. Is that a bit sad?")],
    choices: [a("tell", "No, come on, tell me.", [see("He tells you for forty minutes. He has the exact numbers for everything.")]), a("saw", "I saw some of it, actually.", [emory("Did you? Which part? Was it the good part?")])] }),
  small("oldroom", all(on, (n) => pros(n) >= 6), { place: "locker", title: "The old room", lines: [kid("Excuse me, were you here for the old locker room?"), see("There never was an old locker room. Somebody's pulling his leg."), iff(L.crandallHere, L.crandall("Go on, neighbor, tell him about the fire."))],
    choices: [a("yes", "Oh yeah. It was something.", [see("You make things up for ten minutes. By lunch the whole team's asking about the pond.")]), a("no", "How old do you think I am?", [kid("I'd rather not say, sir. They told me not to make you mad.")])] }),
  small("whatyoudo", () => true, { kind: "phone", title: "Next door", lines: [L.parent("So I met the new neighbors, and they asked me what you do for work."), L.parent("I didn't want to brag, so I said you work outside.")] }),
  small("knewit", all(on, (n) => { const [w, l] = record(n); return w >= l + 3; }), { place: "home", title: "He knew it", lines: [L.two((n) => `${record(n)[0]} and ${record(n)[1]}! Didn't I say so in August?`), L.barber("You said the opposite! You said it in that chair!")] }),
  small("fishtoo", all(on, (n) => { const [w, l] = record(n); return l >= w + 3; }), { place: "home", title: "Down", lines: [L.lou((n) => `${record(n)[0]} and ${record(n)[1]}, huh? Yeah. Fish isn't selling either.`), see("He cuts a sandwich in two and gives you the bigger half.")] }),
  small("socks", on, { place: "locker", title: "Socks", lines: [L.harold("I'm so sorry about this. I think somebody's been wearing your socks."), see("He holds up a pair. They're stretched to twice the size.")],
    choices: [a("dooley", "Those have to be a lineman's.", [L.harold("He told me they were yours! He looked me right in the eye.")]), a("keep", "It's fine, I'll wear them.", [L.harold("Both feet will fit in the one, if you'd like to save the other.")])] }),
  small("legup", on, { kind: "phone", title: "Mari", lines: [L.mari("Hi, it's Mari. Are you off that leg? I bet you're not off that leg."), see("It's ten at night, and you're halfway up the stairs."), L.mari("Put it up on a pillow. No, the other one! I can hear you doing the wrong one.")] }),
  small("nineoclock", all(on, L.sameClub), { place: "office", title: "Nine", lines: [L.hollings("It's nine o'clock."), see("You were sitting down at eight forty-five."), L.hollings("Hm. You're the only one who listens. Good.")] }),
  small("likeyours", () => true, { place: "home", title: "Like yours", lines: [see("Fresh Cuts. There's a boy in the chair, sitting up very straight."), L.barber("He wants his hair just like yours! I told him it takes me an hour."), L.two("How come nobody ever asks for mine?")],
    choices: [a("sure", "You sure about that, little man?", [see("He nods so hard that the barber has to stop.")]), a("better", "Give him something better.", [L.barber("Better? I'm the one who gave you yours!")])] }),
  small("taughtyou", L.friendOk, { kind: "phone", title: (n) => n.tale.people["friend"]?.name ?? "A text", lines: [him("ok a man at the shop just told me he taught you everything you know"), him("so i asked him like what"), him("he said parking")] }),
  small("freezertwo", () => true, { kind: "phone", title: "The second freezer", lines: [L.parent("I bought a second freezer. It was on sale, so don't say anything."), L.parent("I'm not going to fill it. Well, I put a few things in. For when you come home.")],
    choices: [a("full", "What happened to the first one?", [L.parent("It's full! There's still soup in there from last year. You never came to get your soup.")]), a("come", "I'm coming in the spring.", [L.parent("In the spring! Okay. Okay, then I have to start cooking now.")])] }),
  small("yourwalk", () => true, { place: "home", title: "Your walk", lines: [L.junie("There's a kid on my street who walks just like you. He practices."), L.junie("He's kind of better at it. Do you want me to tell him to stop?")] }),
  small("onradio", L.tullOn, { kind: "phone", title: "Emory Tull", lines: [emory("Hello! They asked me about you on the radio today, and I said some very nice things. Have they ever asked you about me?")],
    choices: [a("was", "Yeah, I said nice things too.", [emory("Oh, lovely! What did you say? You can just tell me roughly. Or word for word.")]), a("asked", "Nobody's asked me, man.", [see("He's quiet for a bit."), emory("No, of course. Why would they? Well, if they ever do, I'm good at footwork.")])] }),
  small("thatseat", all(on, L.sameClub, (n) => pros(n) >= 4), { place: "bus", title: "That seat", lines: [says("The bus driver")("You know that seat's been broken since before you got here, right?"), see("You've been sitting in it for years.")],
    choices: [a("fix", "Why didn't you ever tell me?", [says("The bus driver")("You always fell right asleep in it! I figured you liked it.")]), a("mine", "It's my seat. I like it.", [says("The bus driver")("Good, because every spring they want to fix it, and I tell them they'd better not.")])] }),
  small("soundoff", (n) => !L.crandallHere(n), { kind: "phone", title: "Crandall", lines: [L.crandall("Hey, neighbor. I can't watch your games, I get too worked up. So I shut my eyes and my wife tells me what's going on."), L.crandall("The trouble is, now she's the one yelling. She threw a slipper on Sunday.")] }),
  small("forhisdad", on, { place: "locker", title: "For his dad", lines: [kid("Excuse me, could you sign this? It's for my dad."), see("He's holding the picture by the edges, so he doesn't smudge it.")],
    choices: [a("name", "Sure. What's his name?", [kid("Um. Sir. I call him sir."), see("He's so nervous that he really can't think of it.")]), a("yours", "You want one for yourself, too?", [kid("Could I? I didn't want to ask for two."), see("He already has a second one, under the first.")])] }),
];
