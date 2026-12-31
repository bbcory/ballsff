/**
 * City · the town knows how his career is going: his last name and his last game, said by the street's people and printed by the
 * newsstand. Words only, read from a save. Nothing is said that the save doesn't know: a line that needs the score waits for one.
 */
import type { CareerSave } from "@/lib/career/contract";
import { cityKnows, movedOn } from "./city-knows";
import { frontPage, PAPER, type FrontPage, type NewsFact } from "./newsstand";

export interface LastNight {
  /** His last name. */
  name: string;
  sport: "nba" | "nfl";
  won: boolean;
  /** Tells one game from the next. */
  key: string;
  score?: [number, number];
  foe?: string;
  stage?: string;
  started?: boolean;
  stats?: Record<string, number>;
}

type Save = Pick<CareerSave, "sport" | "slot" | "facts" | "story" | "player">;

export function lastNight(save: Save | null | undefined): LastNight | null {
  const name = save?.player.last?.trim();
  if (!save || !name) return null;
  const who = { name, sport: save.sport as "nba" | "nfl" }, at = `${save.sport}:${save.slot}`;
  const g = save.story.last;
  // (345: once his life has moved past that game, nobody shouts its score at him, and the newsstand drops it.)
  if (cityKnows() && movedOn(save.facts, g?.at)) return null;
  if (g) return { ...who, won: g.won, key: `${at}:${g.at}`, score: g.score, stats: g.stats, stage: g.stage, ...(g.foe ? { foe: g.foe } : {}), ...(g.started !== undefined ? { started: g.started } : {}) };
  // (A career from before the last game was kept: only that he won or lost.)
  for (let i = save.facts.length - 1; i >= 0; i--) {
    const k = save.facts[i]!.k;
    if (k === "game.win" || k === "game.loss") return { ...who, won: k === "game.win", key: `${at}:f${i}` };
  }
  return null;
}

/** [called out in passing, said when tapped]. {n}: his last name. {s}: the score, the bigger number first. */
type Pair = readonly [string, string];
const LINES: Readonly<Record<string, { win: readonly Pair[]; loss: readonly Pair[] }>> = {
  "city-lou": {
    win: [["{n}! {s}. Come here.", "{s}. I wrote it on the board under the fish, which is the highest honor I got."], ["There's my winner.", "A {n} won, so the onions are on me. One scoop. Don't push it."]],
    loss: [["{s}, huh. Sit down, {n}.", "I've had {s} kind of days. Mine were about soup. Eat this."], ["Hey, {n}. Hungry?", "You lost. The fryer didn't notice and neither did I. Extra crispy."]],
  },
  "city-pell": {
    win: [["{s}! Well done, {n}!", "Biscuit heard {s} and went round in three circles. That is his highest mark."], ["Our {n} won!", "I've told the whole street, dear. Some of them twice. The dog once."]],
    loss: [["{s}. Never mind, {n}.", "{s} is only two numbers, dear. My husband kept worse ones in a notebook."], ["Head up, {n}.", "Come and pat the dog. He doesn't follow the results and it shows."]],
  },
  "city-junie": {
    win: [["{n}! {n}! {s}!", "Is it true it was {s}? I've been telling it bigger. Can I keep telling it bigger?"], ["{n} WON!", "I'm {n} now. The twins are the other team. They don't know yet."]],
    loss: [["{s}? Aw, {n}.", "So {s} means you do it again, right? That's what you told me about my shots."], ["You'll get 'em, {n}.", "I'm still being you. I just lose a little first, so it's right."]],
  },
  "city-barber": {
    win: [["{n}! {s}! Sit!", "{s} gets the hot towel. Win by more and we'll talk about the straight razor."], ["Winner walking.", "A {n} walks past my window after a win with that neckline? Absolutely not."]],
    loss: [["{s}. Chair. Now.", "I don't discuss {s} in my shop. I discuss sideburns. Yours need a talk."], ["Come sit, {n}.", "Losing's bad. Losing with that hair is a choice. Let me fix one of them."]],
  },
  "city-drip": {
    win: [["{n}!! {s}!!", "I'm putting {s} in the window in gold letters. Silver. I only have silver."], ["Winner! Look at you!", "Somebody asked for a {n} shirt. I drew one on a plain one. It's a first draft."]],
    loss: [["{s}. You okay, {n}?", "{s} isn't going in the window. There's a very nice hat there instead."], ["Hey, {n}.", "New socks help. I don't know why. I've never once seen them not help."]],
  },
  "city-busker": {
    win: [["{n} took it, {s}!", "Ohh, it was {s}, and the whole tram stop sang. Well. I sang."], ["A song for {n}!", "You won, so it's the fast one. I only know it at one speed, but I mean it faster."]],
    loss: [["{s}, {n}. Rough one.", "Nothing rhymes with {s}, and I'm taking that as a sign to leave it out."], ["Slow one for {n}?", "It's got three chords and none of them are mad at you."]],
  },
  "city-amos": {
    win: [["{s}. Good, {n}.", "{s}. Enjoy it till supper, then tell me what you'd do better."], ["Nice work, {n}.", "You won. The rim out here still wants you Saturday, same as if you hadn't."]],
    loss: [["{s}. Head up, {n}.", "{s}. You don't fix that tonight. You fix one thing tomorrow."], ["Walk with me, {n}.", "I lost more games than you've played. I still have the whistle. Get some sleep."]],
  },
  "city-renata": {
    win: [["{s}! Go, {n}!", "Somebody on the ward read {s} off a phone and we all pretended to keep working."], ["Heard you won, {n}!", "Bed six says congratulations. Bed six also says turn the radio up next time."]],
    loss: [["{s}. Sorry, {n}.", "I've had a worse shift than {s}. Not by much, but it counts."], ["Rough one, {n}?", "Drink some water. That's free advice, and normally it's on a chart."]],
  },
  "city-moe": {
    win: [["{n}! {s}! HA!", "I yelled {s} at a man on the tram. He didn't ask. He knows now."], ["I KNEW it, {n}!", "I told Renata you'd win. I tell her every time, but this time counts."]],
    loss: [["{s}. Not funny. I know.", "I'm not laughing at {s}. I'm laughing at my shoe. Separate thing."], ["Aw, {n}.", "Want a joke? No. Right. I'll hold onto it till you win."]],
  },
  "city-dee": {
    win: [["{n}! {s}, right?", "The twins are fighting over who gets to be you. {s}, they know, they can count now, don't, get down."], ["You won! Say hi!", "Say hi to {n}, both of you, no, with words, not with the fish!"]],
    loss: [["Aw, {n}. {s}.", "They asked what {s} means and I said it means eat your dinner."], ["Still our {n}!", "They made you a card. It's mostly ketchup. It's meant nicely."]],
  },
};

const fill = (t: string, l: LastNight) => t.replace(/\{n\}/g, l.name).replace(/\{s\}/g, l.score ? `${Math.max(...l.score)}-${Math.min(...l.score)}` : "");
const hash = (s: string) => [...s].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, 7);
export const CAREER_VOICES = Object.keys(LINES);
export const careerPairs = (id: string, won: boolean): readonly Pair[] => LINES[id]?.[won ? "win" : "loss"] ?? [];

/** What has been said already: per person, the game they last spoke of (once in passing, once on a tap) and the words. */
export type Told = Record<string, { key: string; pass?: 1; tap?: 1; said?: string } | undefined>;

/** What `id` says about his last game, or "" (they have said it, or have nothing to say): then they talk as they always do. */
export function careerSays(last: LastNight | null, id: string, how: "pass" | "tap", told: Told): { line: string; told: Told } {
  const none = { line: "", told };
  if (!last) return none;
  const before = told[id], now = before?.key === last.key ? before : { key: last.key };
  if (now[how]) return none;
  const all = careerPairs(id, last.won).map((p) => p[how === "pass" ? 0 : 1]).filter((t) => last.score || !t.includes("{s}"));
  if (!all.length) return none;
  let i = hash(`${last.key}:${id}`) % all.length;
  if (fill(all[i]!, last) === before?.said) i = (i + 1) % all.length;
  const line = fill(all[i]!, last);
  return { line, told: { ...told, [id]: { ...now, [how]: 1, said: line } } };
}

/** The big page at the newsstand. Null: no game to print. */
export function lastPage(l: LastNight | null): (FrontPage & { paper: string; score?: string }) | null {
  if (!l?.score) return null;
  const s = l.stats ?? {}, [mine, theirs] = l.score, score = `${Math.max(mine, theirs)}-${Math.min(mine, theirs)}`;
  if (!l.foe) return { id: "career.skipped", paper: PAPER, score, head: `${l.name.toUpperCase()} ${l.won ? "WINS" : "FALLS SHORT"}`, under: `${score}.` };
  const line: Partial<NewsFact> = l.sport === "nba" ? { pts: s["pts"] ?? 0, reb: s["reb"] ?? 0, ast: s["ast"] ?? 0 } : { yds: (s["pyd"] ?? 0) || (s["ryd"] ?? 0) + (s["recyd"] ?? 0), td: (s["ptd"] ?? 0) + (s["rtd"] ?? 0) + (s["rectd"] ?? 0) };
  const stage = l.stage === "hs" || l.stage === "college" || l.stage === "pro" ? { stage: l.stage as "hs" | "college" | "pro" } : {};
  const page = frontPage({ ...line, ...stage, name: l.name, where: "career", sport: l.sport === "nba" ? "hoops" : "football", won: l.won, mine, theirs, foe: l.foe, ...(l.started !== undefined ? { started: l.started } : {}) }, hash(l.key));
  return { ...page, paper: PAPER, score };
}
