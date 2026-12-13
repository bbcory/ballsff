import { fakeKick, playBody } from "./football-play";

/** How a place kick came out, read only from the kick's own words. */
function kickOutcome(scan: string) {
  if (/block(?:ed)?/i.test(scan)) return "Blocked";
  if (/no good|not good|miss(?:ed|es)?|wide (?:left|right)|hits? (?:the )?(?:left |right )?upright|failed|unsuccessful/i.test(scan)) return "No good";
  if (/\bgood\b|successful|\bmade\b/i.test(scan)) return "Good";
  // "Short" alone means the kick fell short; checked last so a made kick is never read as a miss.
  if (/\bshort\b/i.test(scan)) return "No good";
  return "Result pending";
}

// "PAT" only in capitals: a college feed writes first names, and "Pat Bryant pass complete" is not a kick.
const TRY_WORDS = /\b(?:extra point|point after|two[- ]point|2[- ]?pt)\b/i;
const EXTRA_POINT = /extra point|point after/i;
const isExtraPoint = (s: string) => EXTRA_POINT.test(s) || /\bPAT\b/.test(s);

/**
 * A touchdown's text also carries its try ("... TOUCHDOWN. H.Butker extra
 * point is GOOD"). Returns where that part starts, or -1 when the play is not
 * a touchdown or reports no try.
 */
function tryStart(playType: string, text: string) {
  const td = text.search(/touchdown/i);
  if (td < 0 && !/touchdown/i.test(playType)) return -1;
  const from = Math.max(td, 0);
  const rest = text.slice(from);
  const found = [rest.search(TRY_WORDS), rest.search(/\bPAT\b/)].filter((n) => n >= 0);
  const at = found.length ? Math.min(...found) : -1;
  return at < 0 ? -1 : from + at;
}

/** The extra point or two-point try reported on a touchdown play, if any. */
export function touchdownTry(playType: string, text: string): { kind: "Extra point" | "2-pt try"; outcome: string } | null {
  const at = tryStart(playType, text);
  if (at < 0) return null;
  const clause = text.slice(at);
  if (/two[- ]point|2[- ]?pt/i.test(clause)) {
    const outcome = /succeeds|successful|\bgood\b/i.test(clause) && !/no good|unsuccessful/i.test(clause) ? "Good"
      : /fails|failed|no good|unsuccessful|incomplete|intercepted/i.test(clause) ? "No good" : "Result pending";
    return { kind: "2-pt try", outcome };
  }
  return { kind: "Extra point", outcome: /no play|nullified/i.test(clause) ? "No play" : kickOutcome(clause) };
}

/** Presentation-only facts from a football play; never infer an unreported return. */
export function specialTeamsPlay(playType: string, fullText: string) {
  // The try after a touchdown belongs to the touchdown card (touchdownTry): classify the
  // play on what came before it, so a touchdown pass is never drawn as an extra point.
  // A pass or run out of a kick formation is not a kick (football-play.ts fakeKick), and
  // "(Punt formation)" itself must never be what makes a play a punt.
  if (fakeKick(fullText)) return null;
  const cleaned = playBody(fullText);
  const cut = tryStart(playType, cleaned);
  const text = cut < 0 ? cleaned : cleaned.slice(0, cut);
  const all = `${playType} ${text}`;
  const kind = /field goal/i.test(all) ? "Field goal"
    : isExtraPoint(all) ? "Extra point"
    : /kickoff|kick off|kicks? off/i.test(all) ? "Kickoff"
    : /\bpunt(?:s|ed|ing| return)?\b/i.test(all) ? "Punt" : null;
  if (!kind) return null;
  const noPlay = /no play|nullified/i.test(text);
  const blocked = /block(?:ed)?/i.test(text);
  const kickDistance = text.match(/(?:kicks?(?: off)?|punts?|kickoff)\s+(?:for\s+)?(\d+)\s*(?:yards?|yds?)/i)?.[1]
    ?? (kind === "Field goal" ? text.match(/\b(\d+)\s*[- ]\s*(?:yards?|yds?)\s*(?:field goal|fg)/i)?.[1] : undefined);
  const kicker = text.match(/^\s*(?:\([^)]*\)\s*)?(.+?)\s+(?:kicks?(?: off)?|punts?)\b/i)?.[1]?.trim()
    ?? text.match(/^\s*(.+?)\s+\d+\s*[- ]\s*(?:yards?|yds?)\s*field goal/i)?.[1]?.trim() ?? "";
  if (kind === "Field goal" || kind === "Extra point") {
    // The feed's play type ("Field Goal Good", "Extra Point Missed") counts as part of the result.
    const outcome = noPlay ? "No play" : kickOutcome(all);
    return { kind, kickDistance, kicker, outcome, returner: "", returnYards: undefined as string | undefined, spot: "", isReturn: false, summary: [kickDistance ? `${kickDistance} yds` : "", outcome].filter(Boolean).join(" · ") };
  }
  const returnMatch = text.match(/(?:^|[.;]\s*|\bto\s+)([A-Z][A-Za-z.'’\-]*(?:\s+[A-Z][A-Za-z.'’\-]*){0,3})\s+(?:(?:returns?|returned)\b|to\s+[A-Z]{2,4}\s*-?\d+\s+for|for\s+-?\d+\s+(?:yards?|yds?),?\s+TOUCHDOWN)/);
  const returner = returnMatch?.[1]?.trim() ?? "";
  const returnYards = text.match(/(?:returns?|returned)\s+(?:for\s+)?(-?\d+)\s*(?:yards?|yds?)/i)?.[1]
    ?? text.match(/(?:returns?|returned)[^.]*?\bfor\s+(-?\d+)\s*(?:yards?|yds?)/i)?.[1]
    ?? (returnMatch ? text.slice((returnMatch.index ?? 0) + returnMatch[0].length).match(/^\s*(-?\d+)\s*(?:yards?|yds?)/i)?.[1] : undefined)
    // "D.Walker for 86 yards, TOUCHDOWN": a return the feed words without "returns".
    ?? text.match(/\bfor\s+(-?\d+)\s*(?:yards?|yds?),?\s+TOUCHDOWN/)?.[1];
  const fair = /fair catch|fair caught/i.test(text);
  const touchback = /touchback/i.test(text);
  const out = /out of bounds|\bob\b/i.test(text);
  const downed = /downed|down by/i.test(text);
  const onside = /onside|on-side/i.test(all);
  const recovered = text.match(/recover(?:ed|y)\s+by\s+([^,;.()]+)/i)?.[1]?.trim();
  const isReturn = !fair && !touchback && (returnYards !== undefined || Boolean(returner) || /returns?|returned/i.test(text));
  const spotMatches = [...text.matchAll(/\b(?:to|at)\s+([A-Z]{2,4})\s*(-?\d+)\b/g)];
  const lastSpot = spotMatches.at(-1);
  // On a return touchdown the last spot named is where the kick landed, not where the play ended.
  const spot = lastSpot && !/touchdown/i.test(text) ? `${lastSpot[1]} ${lastSpot[2]}` : "";
  const outcome = noPlay ? "No play" : onside ? (recovered ? `Recovered by ${recovered}` : "Onside kick — recovery pending")
    : /touchdown/i.test(text) ? "Return touchdown"
    : /muff/i.test(text) ? (recovered ? `Muffed · recovered by ${recovered}` : "Muffed")
    : /fumble/i.test(text) ? (recovered ? `Fumble · recovered by ${recovered}` : "Fumble")
    : blocked ? "Blocked" : touchback ? "Touchback" : fair ? "Fair catch" : downed ? "Downed"
    : isReturn ? (returnYards !== undefined ? `${returnYards}-yd return` : "Returned")
    : out ? "Out of bounds" : "Return pending";
  return { kind, kickDistance, kicker, outcome, returner, returnYards, spot, isReturn,
    summary: [outcome, spot ? `at ${spot}` : ""].filter(Boolean).join(" · ") };
}