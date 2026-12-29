import type { Played } from "./story/types";

/** Longer than this it would be cut off on the small button. */
const FITS = 8;
/** Not somebody's name: a number that calls, a stool, nobody in particular. */
const NOBODY = /number|unknown|^(chair|him|her|woman|man|somebody|before)\b/i;

/**
 * Who is waiting, short enough for the small button on Career's home: always a short real name or a plain word for him ("Reyes", "Junie",
 * "Coach", "Barber"), and "Message" for everybody else. Never half of something ("Ms.", "New", "Chair").
 */
export function waitingName(q: Pick<Played, "kind" | "from" | "name">): string {
  if (q.kind === "feed" || q.kind === "headline") return "News";
  if (q.kind === "group") return "Team";
  if (q.from === "hsCoach" || q.from === "coach") return "Coach";
  const all = (q.name ?? "").trim();
  if (!all || NOBODY.test(all)) return "Message";
  // ("Ms. Reyes", "Cousin Ray": the name after it. "The barber", "Your coach", "A scout": the one word after it, and only if it is one.)
  const [, title, name] = /^(ms|mrs|mr|miss|dr|cousin|uncle|aunt)\.?\s+(.+)$/i.exec(all) ?? [];
  const [, , plain] = /^(the|an?|your|my)\s+(.+)$/i.exec(all) ?? [];
  const word = title ? name!.split(/\s+/).at(-1)! : plain ? (/\s/.test(plain) ? "" : plain) : all.split(/\s+/)[0]!;
  return word.length > 1 && word.length <= FITS && /^\p{L}[\p{L}'’-]*$/u.test(word) && !NOBODY.test(word) ? word.charAt(0).toUpperCase() + word.slice(1) : "Message";
}
