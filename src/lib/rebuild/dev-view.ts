/**
 * Rebuild — what the screens say about a player's development. Pure.
 *
 * Everything here goes through the read (traits.ts traitRead), never the true
 * trait: a screen built on these functions cannot leak a trait the user
 * hasn't uncovered. Ability progress is shown only once the trait is confirmed.
 */
import { ABILITY, abilityOf } from "./play/stars";
import { AGE_CURVE, ATTR_LABEL } from "./positions";
import { WHY_TEXT, type Change } from "./progress";
import type { RebuildSave } from "./season";
import { SPOT_KEYS, SPOT_LIFT, SPOT_RULE } from "./spotlight";
import { abilityTracks, CONF_LABEL, hasSignature, hasSpotlight, PEAK_BONUS, potentialRead, TRAIT_LABEL, TRAIT_NOTE, traitRead, traitText, type ReadConf, type Trait } from "./traits";
import type { Player } from "./types";

export interface DevBrief {
  /** "Cornerstone", "Reads as Riser" or "No read yet". */
  title: string;
  /** The trait as it reads (null = no read). */
  tier: Trait | null;
  conf: ReadConf;
  confLabel: string;
  /** How settled the read is, 0–100. */
  known: number;
  sure: boolean;
  /** What the trait means, or how the read gets better. */
  note: string;
  /** Potential as a grade or a range of grades. */
  potential: string;
  potentialExact: boolean;
  /** Where he is on his position's age curve. */
  growth: string;
  /** His signature ability, once earned. */
  ability: { name: string; note: string } | null;
  /** The next thing he can earn and how far along he is (confirmed traits only). */
  next: { label: string; have: number; need: number } | null;
  /** Spotlight, for confirmed Cornerstones: earned or not, and what it does. */
  spotlight: { on: boolean; note: string } | null;
}

const IF_HOLDS = [
  "If that holds he grows at a normal pace.",
  "If that holds he grows faster than most while he's young.",
  "If that holds he grows fast, holds his peak a year longer and can earn a signature ability.",
  "If that holds he grows fastest, holds his peak two years longer and can earn a signature ability and Spotlight.",
] as const;

/** The development panel for a player or prospect. */
export function devBrief(save: Pick<RebuildSave, "seed" | "settings">, p: Player): DevBrief {
  const r = traitRead(save, p);
  const sure = r.conf === "known";
  const pot = potentialRead(save, p);
  const [grow, peak0] = AGE_CURVE[p.p];
  const peak = peak0 + (sure && r.tier != null ? PEAK_BONUS[r.tier] : 0);
  const growth = p.age < grow ? `Still growing: most players at ${p.p} grow until ${grow}` : p.age <= peak ? `At his peak through about age ${peak}` : `Past his peak (age ${peak} at ${p.p})`;
  let note: string;
  if (r.tier == null) note = p.pr ? "Too early to tell. Scouting gives a first read; it only settles once he plays." : "Too early to tell. Practice builds the read slowly, playing builds it fast: a starter is settled in about half a season.";
  else if (sure) note = TRAIT_NOTE[r.tier];
  else note = `${IF_HOLDS[r.tier]} ${p.pr ? "A read on a prospect is never certain: it settles once he plays." : "Reads can be wrong until they're confirmed. Playing time settles it fastest."}`;
  const ab = sure && hasSignature(p) ? abilityOf(p) : null;
  const tracks = sure ? abilityTracks(p) : { signature: null, spotlight: null };
  let next: DevBrief["next"] = null;
  if (tracks.signature && !tracks.signature.done) next = { label: "Signature ability", have: tracks.signature.have, need: tracks.signature.need };
  else if (tracks.spotlight && !tracks.spotlight.done) next = { label: "Spotlight", have: tracks.spotlight.have, need: tracks.spotlight.need };
  let spotlight: DevBrief["spotlight"] = null;
  if (sure && r.tier === 3 && p.p !== "K" && p.p !== "P") {
    const keys = ab ? SPOT_KEYS[ab].map((k) => ATTR_LABEL[k].toLowerCase()).join(" and ") : "the ratings behind his signature ability";
    spotlight = { on: hasSpotlight(p), note: `Plays ${SPOT_LIFT} points better at ${keys}. ${SPOT_RULE}` };
  }
  return {
    title: traitText(r),
    tier: r.tier,
    conf: r.conf,
    confLabel: CONF_LABEL[r.conf],
    known: Math.round(r.known),
    sure,
    note,
    potential: pot.text,
    potentialExact: pot.exact,
    growth,
    ability: ab ? { name: ABILITY[ab].name, note: ABILITY[ab].note } : null,
    next,
    spotlight,
  };
}

/** A short label for lists: the confirmed trait when it is a rare one, nothing otherwise. */
export function traitFlag(save: Pick<RebuildSave, "seed" | "settings">, p: Player): string | null {
  const r = traitRead(save, p);
  return r.conf === "known" && r.tier != null && r.tier >= 2 ? TRAIT_LABEL[r.tier] : null;
}

export interface ChangeBrief {
  /** Why the rating moved, most important first ("Still growing · Started all year"). A breakout or slump is a flag, not repeated here. */
  why: string;
  /** Short flags for the row. */
  flags: { text: string; tone: "good" | "bad" | "gold" | undefined }[];
}

/** One line of the Progression step: the reasons, and anything that happened to his trait or abilities. */
export function changeBrief(save: Pick<RebuildSave, "seed" | "settings">, p: Player, c: Change): ChangeBrief {
  const flags: ChangeBrief["flags"] = [];
  if (c.tag === "breakout") flags.push({ text: "Breakout", tone: "gold" });
  if (c.tag === "slump") flags.push({ text: "Slump", tone: "bad" });
  const r = traitRead(save, p);
  const sure = r.conf === "known" && r.tier != null;
  // A trait the user hasn't uncovered stays uncovered: its moves are not announced, and "develops fast" is not given as a reason.
  if (sure) {
    const name = TRAIT_LABEL[r.tier as Trait];
    if (c.trait === "up") flags.push({ text: `Now a ${name}`, tone: "gold" });
    else if (c.trait === "down") flags.push({ text: `Now a ${name}`, tone: undefined });
    else if (c.reveal) flags.push({ text: `Confirmed: ${name}`, tone: (r.tier as Trait) >= 2 ? "gold" : undefined });
    if (c.ab === "gain") flags.push({ text: "Earned an ability", tone: "gold" });
    if (c.ab === "loss") flags.push({ text: "Lost his ability", tone: "bad" });
  }
  // Older saves recorded a change of development speed.
  if (!c.trait && c.dev === "up") flags.push({ text: "Developing faster", tone: "good" });
  if (!c.trait && c.dev === "down") flags.push({ text: "Developing slower", tone: undefined });
  const reasons = (c.why ?? []).filter((w) => w !== "midseason" && w !== "breakout" && w !== "slump" && (sure || w !== "trait")).slice(0, 3).map((w) => WHY_TEXT[w]);
  let why = reasons.join(" · ");
  if (c.mid) why += `${why ? " · " : ""}${c.mid > 0 ? "+" : ""}${c.mid} more during the season`;
  return { why, flags };
}
