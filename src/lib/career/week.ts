/**
 * Career — the week's choice gives what it says (arcade look). The answers that promise more followers moved a number nobody is shown, the
 * weekend camp moved nothing, and two answers could do nothing at all. Pure; the core asks here when the screens say `show`.
 */
import type { CareerSport, Person, Stage, Todo } from "./contract";
import { PROSPECT } from "./prospect";

/** How much of his following an answer brings, in percent. */
const FANS: Record<CareerSport, Record<string, number>> = {
  nfl: { post: 12, camp: 4, media: 12, community: 5, shoot: 16 },
  nba: { media: 12, kids: 5, shoot: 16 },
};
export const isWeek = (todo: string) => todo === "choice:week" || /^(hs|c|p):choice:/.test(todo);

/** What is left of the answers when the ones that would do nothing are taken out: no classes in high school, no rest for a man who isn't tired. */
export function worthAsking(t: Todo, stage: Stage, wear: number): Todo {
  if (!t.options || !isWeek(t.id)) return t;
  const options = t.options.filter((o) => !(o.id === "class" && stage === "hs") && !(o.id === "rest" && wear < 1));
  return options.length > 1 && options.length < t.options.length ? { ...t, options } : t;
}

/**
 * His following after an answer. `near` = the size it settles near by how he plays (core.ts): the further past that he already is, the less talk
 * alone adds, so nobody talks his way to a pro star's following from a high school bench.
 */
export function followersFrom(sport: CareerSport, option: string | undefined, now: number, near: number): number {
  return moreFans(now, FANS[sport][option ?? ""] ?? 0, near);
}
/** That many percent more, less of it the further he is past the size his play is worth. */
export function moreFans(now: number, pct: number, near: number): number {
  if (!pct) return now;
  const room = Math.max(0.03, Math.min(1, 2 - now / Math.max(1, near)));
  return now + Math.max(1, Math.round((now * pct * room) / 100));
}

/** Who decides about him: the head coach (the one of his school while he is there). */
const boss = (people: Person[], stage: Stage) => people.find((p) => p.role === (stage === "hs" ? "hsCoach" : "coach"))?.trust;
const n = (x: number) => Math.round(x).toLocaleString("en-US");

/** What moved, in a few words behind the line it already says. */
export function moved(stage: Stage, was: { people: Person[]; fans: number; points: number; wear: number }, is: { people: Person[]; fans: number; points: number; wear: number }): string {
  const [a, b] = [boss(was.people, stage), boss(is.people, stage)];
  const out: string[] = [];
  if (is.fans !== was.fans) out.push(`Followers: ${n(was.fans)} to ${n(is.fans)}.`);
  if (a !== undefined && b !== undefined && Math.round(a) !== Math.round(b)) out.push(`Coach's trust: ${n(a)} to ${n(b)}.`);
  if (is.points > was.points) out.push(`Training points: ${is.points}.`);
  if (was.wear - is.wear >= 1) out.push(`Wear: ${n(was.wear)} to ${n(is.wear)}.`);
  return out.join(" ");
}

// ---------------------------------------------------------------- the news of a night

export interface News {
  k: "stars" | "offer" | "name";
  /** How many stars he has now. */
  stars?: number;
  title: string;
  text?: string;
}
const OFFER = /^(New offers?|A college wants you|Colleges want you): (.+)$/;
const NAMED = new RegExp(`^(${Object.values(PROSPECT).join("|")}): (.+-star(?: now)?\\.)$`);
export const isOffer = (note: string) => OFFER.test(note);

/**
 * A stretch of weeks said in order (new offers rule): the offers as one count with their names, then who pulled out and why,
 * then his stars, then everything else. (A week's line names three and counts the rest, so a long stretch has some unnamed.)
 */
export function sortNight(notes: string[]): { offers?: { n: number; names: string }; rest: string[] } {
  const names: string[] = [], pulled: string[] = [], stars: string[] = [], rest: string[] = [];
  let n = 0;
  for (const note of notes) {
    const offer = OFFER.exec(note);
    if (offer) {
      const more = / and (\d+) more\.$/.exec(offer[2]!);
      const said = offer[2]!.replace(/( and \d+ more)?\.$/, "").split(/, | and /);
      names.push(...said.filter((x) => !names.includes(x)));
      n += said.length + Number(more?.[1] ?? 0);
    } else if (/ pulled their offer\./.test(note)) pulled.push(note);
    else if (/(-star(?: now)?\.|^Up to \d stars\.)/.test(note)) stars.push(note);
    else rest.push(note);
  }
  const left = n - names.length;
  return { ...(n ? { offers: { n, names: `${names.join(", ")}${left > 0 ? ` and ${left} more` : ""}.` } } : {}), rest: [...pulled, ...stars, ...rest] };
}

/** The best news of a game out of its notes, to be shown first; the rest stays where it is. After a beating an offer isn't cheered. */
export function newsOf(notes: string[], badly: boolean): { news: News[]; rest: string[] } {
  const news: News[] = [], rest: string[] = [];
  for (const note of notes) {
    const up = /^Up to (\d) stars\.$/.exec(note) ?? /^You're a (\d)-star now\. ?(.*)$/.exec(note);
    const offer = OFFER.exec(note);
    if (up) news.unshift({ k: "stars", stars: Number(up[1]), title: `${up[1]} stars now`, ...(up[2] ? { text: up[2] } : {}) });
    else if (offer && !badly) news.push({ k: "offer", title: offer[1]!, text: offer[2]! });
    else rest.push(note);
  }
  // (What two nights made of him has his stars in it: one panel, not two.)
  const i = rest.findIndex((x) => NAMED.test(x));
  if (i >= 0) {
    const [, title, text] = NAMED.exec(rest.splice(i, 1)[0]!)!, up = news[0]?.k === "stars" ? news.shift() : undefined;
    news.unshift({ k: "name", stars: ["one", "two", "three", "four", "five"].indexOf(/a (\w+)-star/.exec(text!)?.[1] ?? "") + 1, title: title!, text: up?.text ? `${text} ${up.text}` : text! });
  }
  return { news, rest };
}
