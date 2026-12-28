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
  small("ballkept", all(on, (n) => scores(n) >= 40), { kind: "phone", title: (n) => n.tale.people["friend"]?.name ?? "A text", if: L.friendOk, lines: [him((n) => `${say(scores(n))} touchdowns`), him("i have one of the balls. you don't know which. i'm not saying how")],
    choices: [a("how", "How?", [him("i said i'm not saying")]), a("keep", "Keep it.", [him("i was going to"), him("but thanks")])] }),
  small("sutcount", all((n) => main(n) >= 1000, (n) => !L.onRoster(n, "g-tape-sut")), { kind: "phone", title: "Sut", lines: [L.sut((n) => `I've got you at ${say(main(n))} ${MAIN[L.job(n)][1]}. I checked it twice. Then once more because it's nice.`)] }),
  small("calendar", (n) => games(n) >= 60, { kind: "phone", title: "The calendar", lines: [L.parent((n) => `That's ${games(n)} games now. I write them on the calendar. I'm on my own handwriting from years ago.`)],
    choices: [a("keep", "You kept the calendars?", [L.parent("Where would I put them if I didn't keep them?")]), a("next", "What's on it for Sunday?", [L.parent("You. And the dentist, Monday.")])] }),
  small("morning", on, { place: "training", title: "Good morning, everybody", lines: [L.mari((n) => `Good morning, season ${pros(n) + 1}. Which of you is complaining today?`)],
    choices: [a("knee", "All of them.", [L.mari("One at a time. Left side first.")]), a("none", "Nobody.", [see("She waits. Your knee clicks."), L.mari("Thank you, knee.")])] }),
  small("samesize", all(on, L.sameClub), { place: "locker", title: "Same size", lines: [see("Harold has your helmet on one hand and is turning it under the light."), L.harold("Same size. Some of them, the head grows.")],
    choices: [a("mine", "Not mine?", [L.harold("I'd have said.")]), a("scratch", "What's that scratch?", [L.harold("That's from October. I leave the good ones.")])] }),
  small("mynumber", (n) => pros(n) + 1 > 12, { kind: "phone", title: "Crandall", lines: [L.crandall((n) => `Neighbor. This is year ${pros(n) + 1} for you. I had twelve. I'm not upset. I'm on the roof.`)] }),
  small("overthehill", all(on, older(30)), { place: "home", title: "How old", lines: [L.two((n) => `He's ${n.save.player.age}. In this chair that's nothing. Out there it's a building.`), L.barber("Hold that.")],
    choices: [a("feel", "I feel fine.", [L.two("The building says that.")]), a("chair", "You're in my chair.", [see("He gets up faster than you've ever seen him.")])] }),
  small("tiremath", all(L.friendOk, older(28)), { kind: "phone", title: (n) => n.tale.people["friend"]?.name ?? "A text", lines: [him("ok so i did the math"), him((n) => `${n.save.player.age} is nothing for a person`), him("for a tire it's a miracle")] }),
  small("byname", on, { place: "home", title: "The order", lines: [L.lou("A man asked for yours by the number."), see("Lou wipes the board around it."), L.lou("I told him it has a name.")],
    choices: [a("sold", "Did he buy it?", [L.lou("Two. He was sorry.")]), a("what", "What's in it these days?", [L.lou("What you've been doing. It's a bit dry.")])] }),
  small("stillhere", () => true, { place: "home", title: "Where you live", lines: [L.junie("My mom says you used to live here."), L.junie("I said he still does. He just sleeps somewhere else.")] }),
  small("shouted", all(on, L.seen("nfl.jersey.window"), not(L.seen("nfl.goodbye.dooley")), L.sameClub), { place: "locker", title: "Somebody shouted", lines: [L.dooley("Somebody shouted my name today. In front of people."), L.dooley("It was my wife. I'm counting it.")] }),
  small("thisplay", all(on, L.sameClub), { place: "office", title: "This play", lines: [L.mulgrew("Do we still have to tell you this one?"), see("It is the first play in the book.")],
    choices: [a("tell", "Tell me anyway.", [L.mulgrew("Good. We like telling it.")]), a("no", "No.", [L.mulgrew("Then tell us."), see("You do. He moves his lips.")])] }),
  small("goodsunday", L.tullOn, { kind: "phone", title: "Emory Tull", lines: [emory("I had a very good Sunday and nobody to tell. Then I thought of you. I don't know what that says about my evening.")],
    choices: [a("tell", "Tell me.", [see("It takes forty minutes. There are exact numbers in it.")]), a("saw", "I saw some of it.", [emory("Which some?")])] }),
  small("oldroom", all(on, (n) => pros(n) >= 6), { place: "locker", title: "The old room", lines: [kid("Were you here for the old locker room?"), see("There was no old locker room."), iff(L.crandallHere, L.crandall("Tell him about the fire."))],
    choices: [a("yes", "I was.", [see("You tell him about it for ten minutes. By lunch the whole team knows about the pond.")]), a("no", "How old do you think I am?", [kid("Sir, I don't want to get in trouble.")])] }),
  small("whatyoudo", () => true, { kind: "phone", title: "Next door", lines: [L.parent("The new neighbor asked what you do."), L.parent("I said you're outdoors a lot.")] }),
  small("knewit", all(on, (n) => { const [w, l] = record(n); return w >= l + 3; }), { place: "home", title: "He knew it", lines: [L.two((n) => `${record(n)[0]} and ${record(n)[1]}. I said so in August.`), L.barber("You said it in the wrong direction.")] }),
  small("fishtoo", all(on, (n) => { const [w, l] = record(n); return l >= w + 3; }), { place: "home", title: "Down", lines: [L.lou((n) => `${record(n)[0]} and ${record(n)[1]}. Fish is down too.`), see("He gives you the bigger half.")] }),
  small("socks", on, { place: "locker", title: "Socks", lines: [L.harold("Your socks came back with somebody else in them."), see("He holds up a pair. They are twice the size.")],
    choices: [a("dooley", "Those are a lineman's.", [L.harold("He says they're yours. He's proud of it.")]), a("keep", "I'll wear them.", [L.harold("You'd have to share.")])] }),
  small("legup", on, { kind: "phone", title: "Mari", lines: [L.mari("Put the leg up."), see("It is ten at night. You are on the stairs."), L.mari("The other one.")] }),
  small("nineoclock", all(on, L.sameClub), { place: "office", title: "Nine", lines: [L.hollings("Nine o'clock."), see("It is nine o'clock."), L.hollings("Good.")] }),
  small("likeyours", () => true, { place: "home", title: "Like yours", lines: [see("Fresh Cuts. There is a boy in the chair, very straight."), L.barber("He wants it like yours."), L.two("Nobody wants it like his.")],
    choices: [a("sure", "Are you sure?", [see("The boy is sure.")]), a("better", "Give him a better one.", [L.barber("I've only got the one.")])] }),
  small("taughtyou", L.friendOk, { kind: "phone", title: (n) => n.tale.people["friend"]?.name ?? "A text", lines: [him("a man just told me he taught you everything"), him("i asked him what"), him("he said parking")] }),
  small("freezertwo", () => true, { kind: "phone", title: "The second freezer", lines: [L.parent("I've bought a second freezer."), L.parent("It's not for you. It's for when you come.")],
    choices: [a("full", "What's in the first one?", [L.parent("Last year.")]), a("come", "I'm coming in the spring.", [L.parent("Then I'll start now.")])] }),
  small("yourwalk", () => true, { place: "home", title: "Your walk", lines: [L.junie("There's a kid at the end of my street who does your walk."), L.junie("It's better than when you do it.")] }),
  small("onradio", L.tullOn, { kind: "phone", title: "Emory Tull", lines: [emory("They asked me about you on the radio. I was generous. I'd like to know if you've been.")],
    choices: [a("was", "I was.", [emory("How generous? Exactly.")]), a("asked", "Nobody asked me.", [see("Nothing, for a while."), emory("That's worse.")])] }),
  small("thatseat", all(on, L.sameClub, (n) => pros(n) >= 4), { place: "bus", title: "That seat", lines: [says("The bus driver")("That seat's been broken since you got here."), see("You have sat in it for years.")],
    choices: [a("fix", "Why didn't you say?", [says("The bus driver")("You looked happy.")]), a("mine", "It's my seat.", [says("The bus driver")("That's what I tell the mechanic.")])] }),
  small("soundoff", (n) => !L.crandallHere(n), { kind: "phone", title: "Crandall", lines: [L.crandall("Neighbor. I watched with my eyes shut. My wife told me what you did."), L.crandall("She's started yelling.")] }),
  small("forhisdad", on, { place: "locker", title: "For his dad", lines: [kid("Would you sign this? It's for my dad."), see("He is holding it by the edges.")],
    choices: [a("name", "What's his name?", [kid("Sir."), see("He means it.")]), a("yours", "And one for you?", [kid("I didn't want to ask."), see("He has a second one under the first.")])] }),
];
