/** Presentation-only facts from a football play; never infer an unreported return. */
export function specialTeamsPlay(playType: string, text: string) {
  const all = `${playType} ${text}`;
  const kind = /field goal/i.test(all) ? "Field goal"
    : /extra point|pat\b|point after/i.test(all) ? "Extra point"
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
    const outcome = noPlay ? "No play" : blocked ? "Blocked"
      : /no good|not good|miss(?:ed|es)?|wide (?:left|right)|short\b|failed/i.test(text) ? "No good"
      : /\bgood\b|successful/i.test(text) ? "Good" : "Result pending";
    return { kind, kickDistance, kicker, outcome, returner: "", returnYards: undefined as string | undefined, spot: "", isReturn: false, summary: [kickDistance ? `${kickDistance} yds` : "", outcome].filter(Boolean).join(" · ") };
  }
  const returnMatch = text.match(/(?:^|[.;]\s*|\bto\s+)([A-Z][A-Za-z.'’\-]*(?:\s+[A-Z][A-Za-z.'’\-]*){0,3})\s+(?:(?:returns?|returned)\b|to\s+[A-Z]{2,4}\s*-?\d+\s+for)/);
  const returner = returnMatch?.[1]?.trim() ?? "";
  const returnYards = text.match(/(?:returns?|returned)\s+(?:for\s+)?(-?\d+)\s*(?:yards?|yds?)/i)?.[1]
    ?? text.match(/(?:returns?|returned)[^.]*?\bfor\s+(-?\d+)\s*(?:yards?|yds?)/i)?.[1]
    ?? (returnMatch ? text.slice((returnMatch.index ?? 0) + returnMatch[0].length).match(/^\s*(-?\d+)\s*(?:yards?|yds?)/i)?.[1] : undefined);
  const fair = /fair catch|fair caught/i.test(text);
  const touchback = /touchback/i.test(text);
  const out = /out of bounds|\bob\b/i.test(text);
  const downed = /downed|down by/i.test(text);
  const onside = /onside|on-side/i.test(all);
  const recovered = text.match(/recover(?:ed|y)\s+by\s+([^,;.()]+)/i)?.[1]?.trim();
  const isReturn = !fair && !touchback && (returnYards !== undefined || Boolean(returner) || /returns?|returned/i.test(text));
  const spotMatches = [...text.matchAll(/\b(?:to|at)\s+([A-Z]{2,4})\s*(-?\d+)\b/g)];
  const lastSpot = spotMatches.at(-1);
  const spot = lastSpot ? `${lastSpot[1]} ${lastSpot[2]}` : "";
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