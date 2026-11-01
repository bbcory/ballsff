/**
 * Live in-game injury detection from play-by-play text. Pure, client-safe.
 *
 * Feeds write injuries into the play text ("TEN-23-K.Winston was injured
 * during the play", "J.Latham is questionable to return"). We only read what
 * the feed actually says — no inferred statuses.
 */

export type InjuryStatus = "injured" | "questionable" | "doubtful" | "out" | "return";

export interface LiveInjury {
  name: string;
  team: string;
  jersey: string;
  status: InjuryStatus;
}

const NAME = "([A-Z][A-Za-z'.\\-]*(?:\\s?[A-Z][A-Za-z'.\\-]+){0,2})";
const TAGGED = new RegExp(`(?:\\b([A-Z]{2,4})-(?:(\\d{1,2})-)?)?${NAME}\\s+(?:was|is|has been)\\s+(?:injured|shaken up|hurt)`, "g");
const STATUS = new RegExp(`${NAME}\\s+(?:is|has been|was)\\s+(?:ruled\\s+)?(questionable|doubtful|out)\\b(?:\\s+(?:to|for the|for)\\s+(?:return|game|rest of the game))?`, "g");
const BACK = new RegExp(`${NAME}\\s+(?:has\\s+)?return(?:s|ed)\\s+to the game`, "g");

const SKIP = /^(The|Play|Penalty|Injury|Timeout|No|He|Ball|Team)$/;

function clean(name: string) {
  return name.trim().replace(/\.$/, "");
}

export function playInjuries(text: string): LiveInjury[] {
  if (!text || !/injur|hurt|shaken|questionable|doubtful|ruled out|return(?:s|ed)? to the game/i.test(text)) return [];
  const out: LiveInjury[] = [];
  const push = (inj: LiveInjury) => {
    if (!inj.name || SKIP.test(inj.name)) return;
    if (out.some((o) => o.name === inj.name)) {
      const existing = out.find((o) => o.name === inj.name)!;
      if (inj.status !== "injured") existing.status = inj.status;
      if (!existing.team && inj.team) { existing.team = inj.team; existing.jersey = inj.jersey; }
      return;
    }
    out.push(inj);
  };
  for (const m of text.matchAll(TAGGED)) push({ team: m[1] ?? "", jersey: m[2] ?? "", name: clean(m[3] ?? ""), status: "injured" });
  for (const m of text.matchAll(STATUS)) push({ team: "", jersey: "", name: clean(m[1] ?? ""), status: (m[2]!.toLowerCase() as InjuryStatus) });
  for (const m of text.matchAll(BACK)) push({ team: "", jersey: "", name: clean(m[1] ?? ""), status: "return" });
  return out;
}

export function injuryLabel(i: LiveInjury) {
  const who = [i.team, i.jersey, i.name].filter(Boolean).join("-");
  if (i.status === "injured") return `${who} was injured`;
  if (i.status === "return") return `${who} returned`;
  return `${who} ${i.status === "out" ? "ruled out" : i.status}`;
}

/** Latest known status per player across the game, newest first. Plays come newest first. */
export function liveInjuryFeed(plays: Array<{ text: string; team?: string }>): LiveInjury[] {
  const seen = new Map<string, LiveInjury>();
  for (const p of plays) {
    for (const inj of playInjuries(p.text)) {
      const key = inj.name.replace(/\s+/g, "").toLowerCase();
      if (!seen.has(key)) seen.set(key, inj);
      else {
        const cur = seen.get(key)!;
        if (!cur.team && inj.team) seen.set(key, { ...cur, team: inj.team, jersey: inj.jersey });
      }
    }
  }
  return [...seen.values()].filter((i) => i.status !== "return");
}
