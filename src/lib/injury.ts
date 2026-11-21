/**
 * One shared reading of a player's injury designation so every screen shows
 * the same short tag the networks use (Q, D, O, IR, PUP, SUS).
 */
export type InjuryTone = "warn" | "bad";
/** How serious, for color: questionable (yellow) < doubtful (orange) < out (solid red). */
export type InjuryLevel = "questionable" | "doubtful" | "out";

export interface InjuryInfo {
  /** Short badge text, e.g. "Q" or "IR". */
  code: string;
  /** Full word, e.g. "Questionable". */
  label: string;
  tone: InjuryTone;
  /** True when the player is not expected to play. */
  out: boolean;
  level: InjuryLevel;
}

const MAP: { test: RegExp; code: string; label: string; tone: InjuryTone; out: boolean }[] = [
  { test: /^(q|questionable)$/i, code: "Q", label: "Questionable", tone: "warn", out: false },
  { test: /^(d|doubtful)$/i, code: "D", label: "Doubtful", tone: "warn", out: false },
  { test: /^(o|out|inactive)$/i, code: "OUT", label: "Out", tone: "bad", out: true },
  { test: /^(ir|injured[_ ]?reserve)$/i, code: "IR", label: "Injured Reserve", tone: "bad", out: true },
  { test: /^(pup|nfi)$/i, code: "PUP", label: "Physically Unable to Perform", tone: "bad", out: true },
  { test: /^(sus|susp|suspended|suspension)$/i, code: "SUS", label: "Suspended", tone: "bad", out: true },
  { test: /^(dnr|did[_ ]?not[_ ]?report)$/i, code: "DNR", label: "Did Not Report", tone: "bad", out: true },
  { test: /^(cov|covid.*)$/i, code: "COV", label: "COVID list", tone: "warn", out: false },
];

/** Null when the player carries no meaningful designation. */
export function injuryInfo(raw: string | null | undefined): InjuryInfo | null {
  const value = (raw ?? "").trim();
  if (!value || /^(na|active|healthy)$/i.test(value)) return null;
  const hit = MAP.find((m) => m.test.test(value));
  if (hit) return { code: hit.code, label: hit.label, tone: hit.tone, out: hit.out, level: hit.out ? "out" : hit.code === "D" ? "doubtful" : "questionable" };
  const cleaned = value.replace(/_/g, " ");
  return {
    code: cleaned.slice(0, 3).toUpperCase(),
    label: cleaned,
    tone: "warn",
    out: false,
    level: "questionable",
  };
}

/** Convenience for lists: is this player carrying any designation? */
export function isInjured(raw: string | null | undefined) {
  return injuryInfo(raw) !== null;
}
