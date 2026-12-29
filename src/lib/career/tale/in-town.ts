/**
 * Career, the new story, in the town: a scene that has a real place in the City may be played there. Which scenes, where they wait, and what he
 * answered. Nothing is ever only in the town: a scene stays in `save.story.queue` until it is answered, here or in the career.
 *
 * The town never writes a career. It leaves a small note on this phone, and the career takes it up the next time it opens (`takeUp`), through the
 * same door as an answer given on the career's own screen.
 */
import type { CareerSave } from "../contract";
import type { TaleShow } from "./engine";

export type TownRoom = "FRESH CUTS" | "LOU" | "JUNIE" | "YOUR PLACE" | "THE WALL" | "YOUR PHONE" | "THE COURT" | "AT HOME" | "THE CAGE" | "THE LOT";
/** `main`: the main story turns on it, so it comes before the small ones. `night`: its words say it is night (here it waits in the evening; in the career at any time). `text`: read, not held to his ear. */
export interface InTown { room: TownRoom; line: string; main?: true; night?: true; text?: true }
/** No more than this many wait at once: a mark over a door stays something to go and see. */
export const AT_ONCE = 2;
/** The scenes that have a place in the town: the room, and what is said about it at the door. */
export const IN_TOWN: Readonly<Record<string, InTown>> = {
  "nba.town.two-chairs": { room: "FRESH CUTS", line: "they're talking about you" },
  "nba.town.quade": { room: "LOU", line: "you're on his TV" },
  "nba.town.board": { room: "LOU", line: "look at the board" },
  "nba.town.earned-back": { room: "LOU", line: "look at the board" },
  "nba.junie.left": { room: "JUNIE", line: "has a question" },
  "nba.eat.asked": { room: "YOUR PLACE", line: "your phone is ringing" },
  "nba.town.wall": { room: "THE WALL", line: "the painter is waiting", main: true },
  // The first years, and the run-up to the draft.
  "nba.chalk.square": { room: "THE WALL", line: "one square isn't finished", main: true },
  "nfl.lastpanel.a": { room: "THE WALL", line: "the last empty spot", main: true },
  "nba.home.two": { room: "LOU", line: "somebody is waiting for you", main: true, night: true },
  "nba.bell.quick-one": { room: "YOUR PHONE", line: "the newspaper is calling" },
  "nba.call.parent": { room: "YOUR PHONE", line: "it keeps ringing", main: true, night: true },
  "nba.call.uncle": { room: "LOU", line: "somebody says he's family", main: true },
  "nfl.friend.four-minutes": { room: "YOUR PHONE", line: "he sent you a video", text: true },
  "nfl.friend.saturdays": { room: "YOUR PHONE", line: "he keeps count", main: true, text: true },
  "nfl.call.booth": { room: "LOU", line: "an agent wants to meet you", main: true },
  "nfl.call.two-of-everything": { room: "YOUR PHONE", line: "Emory is calling", main: true },
  // In his own place, behind Number 14 (scripts/city/home-tales.ts).
  "nfl.call.days": { room: "AT HOME", line: "dinner, and a lot of questions", main: true },
  "nfl.call.night-first": { room: "AT HOME", line: "the draft is on", main: true },
  "nfl.call.night-second": { room: "AT HOME", line: "the draft is on", main: true },
  "nfl.call.night-third": { room: "AT HOME", line: "the draft is still on", main: true },
  "nfl.call.night-none": { room: "AT HOME", line: "the draft is on", main: true },
  "nfl.couch.friday": { room: "AT HOME", line: "Crandall is on your couch" },
  "nfl.lastcoffee.a": { room: "AT HOME", line: "your agent brought coffee" },
  "nfl.bestfirst.a": { room: "AT HOME", line: "the phone is ringing" },
  "nba.call.iron": { room: "AT HOME", line: "somebody is ironing", main: true, night: true },
  "nba.call.night-top": { room: "AT HOME", line: "the draft is on", main: true, night: true },
  "nba.call.night-first": { room: "AT HOME", line: "the draft is on", main: true, night: true },
  "nba.call.night-late": { room: "AT HOME", line: "the draft is still on", main: true, night: true },
  "nba.call.night-none": { room: "AT HOME", line: "the draft is on", main: true, night: true },
  "nba.grape.kitchen": { room: "AT HOME", line: "Dez is in your kitchen" },
  "nba.ceiling.nearby": { room: "AT HOME", line: "Tay is here" },
  "nba.mvp.one": { room: "AT HOME", line: "the phone is ringing", main: true },
  // Basketball, in the league. (All of these small.)
  "nba.clip.three-years": { room: "LOU", line: "you're on his TV" },
  "nba.tie.all-along": { room: "LOU", line: "you're on his TV" },
  "nba.curtains.knock": { room: "LOU", line: "you're on his TV" },
  "nba.findings.once": { room: "LOU", line: "you're on his TV" },
  "nba.paint.board": { room: "LOU", line: "look at the board" },
  "nba.cominghome.bowl": { room: "LOU", line: "he kept something for you" },
  "nba.shop.that-week": { room: "FRESH CUTS", line: "they're talking about you" },
  "nba.taller.left": { room: "THE CAGE", line: "Junie wants to show you something" },
  "nba.letter.camp": { room: "THE CAGE", line: "Junie needs a letter" },
  "nba.town.tape": { room: "THE COURT", line: "a man is measuring something" },
  // Football, in the league. (All of these small.)
  "nfl.lot.play": { room: "THE LOT", line: "Junie has a game going" },
  "nfl.court.drainage": { room: "LOU", line: "Ms. Orr got a letter" },
  "nfl.tape.not-him": { room: "FRESH CUTS", line: "your game is on" },
  "nfl.cuts.signature": { room: "FRESH CUTS", line: "the barber wants a favor" },
  "nfl.chairtwo.found": { room: "FRESH CUTS", line: "they're talking about you" },
  "nfl.nothim.a": { room: "FRESH CUTS", line: "Chair Two has something to say" },
  "nfl.whonow.a": { room: "FRESH CUTS", line: "the game is on" },
  "nfl.tape.sandwich": { room: "LOU", line: "he's at the board" },
  "nfl.board.resting": { room: "LOU", line: "it's about your sandwich" },
  "nfl.byname.small": { room: "LOU", line: "somebody ordered you" },
};
/** An answer given in the town. `pick` is "" where nothing was asked: he has been through it. */
export interface TownAnswer { sport: string; slot: number; seed: number; id: string; pick: string }
export interface TownScene extends InTown { of: Omit<TownAnswer, "id" | "pick">; show: TaleShow }
type Save = Pick<CareerSave, "sport" | "slot" | "seed" | "story" | "storyMode" | "tale">;

const same = (a: Omit<TownAnswer, "id" | "pick">, s: Save) => a.sport === s.sport && a.slot === s.slot && a.seed === s.seed;
const tales = (s: Save) => s.story.queue.filter((q): q is TaleShow => "tale" in q);

/** The scenes that wait for him in the town, one for a place and two in all, those the main story turns on first. One he has been through there already doesn't wait any more. */
export function waitingInTown(save: Save | null | undefined, told: readonly TownAnswer[] = []): TownScene[] {
  const out: TownScene[] = [];
  if (!save || save.storyMode === "off" || !save.tale) return out;
  const main = (q: TaleShow) => (IN_TOWN[q.id]?.main ? 0 : 1);
  for (const show of tales(save).sort((a, b) => main(a) - main(b))) {
    const at = IN_TOWN[show.id];
    if (out.length >= AT_ONCE) break;
    if (at && !out.some((x) => x.room === at.room) && !told.some((a) => a.id === show.id && same(a, save))) out.push({ of: { sport: save.sport, slot: save.slot, seed: save.seed }, show, ...at });
  }
  return out;
}
/** A scene is behind him: he answered it here, or it is out of the career's queue. */
const behind = (save: Save, told: readonly TownAnswer[], id: string): boolean => told.some((a) => a.id === id && same(a, save)) || (!!save.tale?.seen[id] && !tales(save).some((q) => q.id === id));
/** What is on Lou's board, and how. */
export interface Board { words: string; big: boolean; /** Small, under the name. */ under?: string; /** In paint and not in chalk: he is staying. */ paint?: true }
/** What the board at Lou's says: nothing yet, his name since the night before his first game, the other man's, or his again and bigger. */
export function louBoard(save: (Save & { player: { last: string } }) | null | undefined, told: readonly TownAnswer[] = []): Board | null {
  if (!save?.tale) return null;
  if (save.sport === "nfl") return footballBoard(save, told);
  const his = `THE ${save.player.last}`.toUpperCase(), is = (id: string) => behind(save, told, `nba.town.${id}`);
  // (Painted from the day Lou says so: it waits there painted already.)
  if (behind(save, told, "nba.paint.board") || tales(save).some((q) => q.id === "nba.paint.board")) return { words: his, big: true, paint: true };
  if (is("earned-back")) return { words: his, big: true };
  if (is("board")) return { words: "THE SUNNY", big: false };
  return save.tale.seen["nba.eat.asked"] || save.tale.seen["nba.town.board"] ? { words: his, big: false } : null;
}
/** Football: his name once Lou sells it ("do something good twice"), "resting" under it from a rough month until somebody orders it again. */
function footballBoard(save: Save & { player: { last: string } }, told: readonly TownAnswer[]): Board | null {
  const has = (id: string) => behind(save, told, id) || tales(save).some((q) => q.id === id), said = (id: string) => told.find((a) => a.id === id && same(a, save))?.pick ?? save.tale!.seen[id]?.pick;
  if (!has("nfl.board.resting") && !has("nfl.byname.small")) return null;
  return { words: `THE ${save.player.last}`.toUpperCase(), big: false, ...(said("nfl.board.resting") === "down" && !has("nfl.byname.small") ? { under: "resting" } : {}) };
}
/** The first panel on the wall: chalked out while the painter waits, then what he chose. */
export function wallOf(save: Save | null | undefined, told: readonly TownAnswer[] = []): string | null {
  if (!save?.tale) return null;
  if (save.sport === "nfl") {
    // (Football's one picture: the last empty spot, and what he had painted into it. Vickery stays, small, where he is on it already.)
    const is = pictureOf(save, told, "nfl.lastpanel.a", "last");
    return is && `${{ tape: "tape", else: "else", choose: "helmet" }[is] ?? "last"}${save.tale.marks["again.painted"] ? "+v" : ""}`;
  }
  return pictureOf(save, told, "nba.town.wall", "chalk");
}
/** The second square beside it: somebody in chalk without a face, for as long as the painter waits, then what he said. */
export function squareOf(save: Save | null | undefined, told: readonly TownAnswer[] = []): string | null {
  return save?.tale ? pictureOf(save, told, "nba.chalk.square", "nobody") : null;
}
function pictureOf(save: Save, told: readonly TownAnswer[], id: string, waits: string): string | null {
  const here = told.find((a) => a.id === id && same(a, save))?.pick;
  return here ?? save.tale!.seen[id]?.pick ?? (tales(save).some((q) => q.id === id) ? waits : null);
}
/** What the barber wrote on the mirror stays there for good: the shop's last scene has him leave it, whatever he is told. */
export const soapOnMirror = (save: Save | null | undefined, told: readonly TownAnswer[] = []): boolean =>
  !!save?.tale && (save.tale.seen["nba.town.two-chairs"]?.pick === "alright" || told.some((a) => a.id === "nba.town.two-chairs" && a.pick === "alright" && same(a, save)));

/** The answers given in the town, put into the career. `done`: those of this career, which need not be kept any longer. */
export function takeUp(save: CareerSave, told: readonly TownAnswer[], reply: (s: CareerSave, id: string, pick?: string) => CareerSave): { save: CareerSave; done: TownAnswer[] } {
  const done = told.filter((a) => same(a, save));
  let s = save;
  // (Answered in the career meanwhile: that answer stands.)
  for (const a of done) if (tales(s).some((q) => q.id === a.id && (q.choices?.length ? q.choices.some((c) => c.id === a.pick) : !a.pick))) s = reply(s, a.id, a.pick || undefined);
  return { save: s, done };
}

const KEY = "bb-town-said";
const isAnswer = (a: unknown): a is TownAnswer => {
  const x = a as TownAnswer | null;
  return !!x && typeof x.sport === "string" && typeof x.slot === "number" && typeof x.seed === "number" && typeof x.id === "string" && typeof x.pick === "string";
};
export function toldInTown(): TownAnswer[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter(isAnswer) : [];
  } catch {
    return [];
  }
}
const put = (list: TownAnswer[]) => {
  try {
    if (list.length) localStorage.setItem(KEY, JSON.stringify(list));
    else localStorage.removeItem(KEY);
  } catch {
    // (No room on the phone: the scene waits in the career, as if he had not been asked.)
  }
};
const is = (a: TownAnswer) => (b: TownAnswer) => a.id === b.id && a.sport === b.sport && a.slot === b.slot && a.seed === b.seed;
export const tellTown = (a: TownAnswer) => put([...toldInTown().filter((b) => !is(a)(b)), a]);
export const forget = (done: readonly TownAnswer[]) => put(toldInTown().filter((b) => !done.some((a) => is(a)(b))));
