/**
 * Career story · Basketball — the short hands the league chapters (somebody.ts and after) are written with: who speaks, the season's tags, and the questions a scene asks about what has
 * been told and what the last game was. Only reads.
 */
import type { Chapter, Tag } from "../../tale/season";
import type { Moment, TaleEffect, TaleNow, Test } from "../../tale/types";
import { crewIn, L, phase } from "./league";
import { all, LOU, say, TAY, W } from "./read";
import { BELL } from "./world";

export const DEZ = "dez", SUNNY = "nickel", RENNER = "renner", VANCE = "vance", PIKE = "pike", QUADE = "quade", PARENT = "parent", JUNIE = "junie", DELL = "dell";
export const TWO = "Man in chair two", THREE = "Man in chair three", BARBER = "The barber", TAPE = "Man with a tape", PAINTER = "The painter", PERRY = "Perry", REUBEN = "Reuben", MANAGER = "The manager";
type Said = Parameters<typeof say>[1];
export const by = (who: string) => (t: Said, m?: Test) => say(who, t, m ?? {});
export const sunny = by(SUNNY), dez = by(DEZ), renner = by(RENNER), vance = by(VANCE), pike = by(PIKE), quade = by(QUADE), par = by(PARENT), bell = by(BELL), lou = by(LOU), tay = by(TAY), junie = by(JUNIE), dell = by(DELL), me = by("you");

export const ours: Test = (n) => !!n.tale.people[DEZ] && !!W(n).tale?.chair && n.stage === "pro";
export const season: Test = phase("season"), summer: Test = phase("summer", "camp"), over: Test = phase("review", "deal", "free");
export const seen = (id: string): Test => (n) => !!n.tale.seen[`nba.${id}`];
export const chose = (id: string, ...p: string[]): Test => (n) => p.includes(n.tale.seen[`nba.${id}`]?.pick ?? "");
/** The game that scene set up is the one just played. */
export const just = (id: string): Test => (n) => { const x = n.tale.seen[`nba.${id}`]; return !!x && n.step - x.at <= 1; };
/** At least so many steps after it. */
export const since = (id: string, k: number): Test => (n) => { const x = n.tale.seen[`nba.${id}`]; return !!x && n.step - x.at >= k; };
export const stat = (n: TaleNow, k: string) => n.last?.stats[k] ?? 0;
export const pts = (n: TaleNow) => stat(n, "pts");
export const known = (n: TaleNow, k: string) => n.last?.stats[k] !== undefined;
export const won: Test = (n) => !!n.last?.won;
export const him = (n: TaleNow) => n.last?.other?.["pts"] ?? 0;
export const talks: Test = (n) => !n.tale.people[BELL]?.silent;
export const vs = (n: TaleNow) => W(n).tale?.vs ?? [0, 0];
export const score = (n: TaleNow) => `${vs(n)[0]} to ${vs(n)[1]}`;
/** So far this season: more won than lost, by a lot, or the other way round. */
export const losing: Test = (n) => { const l = L(n); return !!l && l.w + l.l >= 25 && l.l > l.w; };
export const winning: Test = (n) => { const l = L(n); return !!l && l.w + l.l >= 25 && l.w >= (l.w + l.l) * 0.6; };
export const hurt = (days: number): Test => (n) => (L(n)?.out ?? 0) >= days;
export const dellHere: Test = (n) => crewIn(n, "dl"), junieHere: Test = (n) => crewIn(n, "jn");

type Rest = Omit<Moment, "id" | "thread" | "kind" | "when" | "stage" | "if" | "tag">;
type Of = (at: Tag["at"], o?: Partial<Tag>) => Tag;
/** The three kinds of tag, for one chapter. What is told of a person or the town may still come in the chapters of `later`, if it is true then and its own chapter had no room for it. */
export const tagsOf = (chapter: Chapter, ...later: Chapter[]) => ({
  part: ((at, o = {}) => ({ for: "chapter", chapter, ...(at ? { at } : {}), ...o })) as Of,
  person: (who: string, at: Tag["at"], o: Partial<Tag> = {}): Tag => ({ for: "person", who, chapter: [chapter, ...later], ...(at ? { at } : {}), ...o }),
  town: (t: NonNullable<Tag["town"]>, at: Tag["at"], o: Partial<Tag> = {}): Tag => ({ for: "town", town: t, chapter: [chapter, ...later], ...(at ? { at } : {}), ...o }),
});
export const THEN: Tag = { for: "chapter", then: true };
export const scene = (thread: string, name: string, kind: Moment["kind"], when: Moment["when"], tag: Tag | null, cond: Test, rest: Rest): Moment =>
  ({ id: `nba.${thread}.${name}`, thread: `nba.${thread}`, kind, when, stage: ["pro"], ...(tag ? { tag } : {}), if: all(ours, cond), ...rest });
export const door = (w: string): TaleEffect => ({ world: w });
/** A story that ends without a word when what it waited for can't come any more. */
export const quietly = (thread: string, end: string, cond: Test): Moment => scene(thread, "over", "moment", "event", THEN, cond, { end, lines: [] });
/** Said before in another scene, word for word on purpose. */
export const echo = (t: string) => () => t;
