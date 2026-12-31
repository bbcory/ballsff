/**
 * Football trade desk, new look: a No always comes with one plain reason, first. The rules' own reasons stand; when nothing
 * among them says why (only good news, or how their GM trades, or nothing at all), the gap in value is said in words.
 */
import type { Verdict } from "./trade";

/** Lines that are no reason for a No: good news, and the note on how their GM trades. */
const NOT_WHY = /fills a need for them| GM: /;

export function reasonsFor(v: Pick<Verdict, "accept" | "blocked" | "short" | "theyGet" | "reasons">): string[] {
  if (v.accept || v.blocked) return v.reasons;
  const why = v.reasons.filter((r) => !NOT_WHY.test(r));
  const rest = v.reasons.filter((r) => NOT_WHY.test(r));
  if (why.length) return [...why, ...rest];
  const near = v.theyGet / (v.theyGet + v.short || 1);
  const lead = near >= 0.85 ? "Close. Add a little more and they'd do it." : near >= 0.6 ? "What they'd give up is worth more to them than what you're sending." : "It isn't close. They'd be giving up far more than they get.";
  return [lead, ...rest];
}
