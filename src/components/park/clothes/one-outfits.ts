/**
 * What a man of the Cage's one on one wears (lib/park/game/one.ts): his team's clothes (team-outfits.ts), and what they are
 * remembered by from far away, with their hair and build (lib/park/game/one-looks.ts). Only here: with their teams they dress as the team does.
 */
import { alike, apart } from "@/lib/park/colors";
import type { OneMan } from "@/lib/park/game/one";
import { gameOutfits } from "./mine";
import { TEAM_OUTFITS } from "./team-outfits";
import type { Outfit } from "./wear";

/** The second colors of the two teams whose own is a blue or next to one: near it, and not your blue. */
const [ORCHID, TEAL] = ["#c04fd0", "#19b8a6"];
/** `also`: his other color on top, for somebody who comes in his first one. `alsoB`: the same for his second color. */
const HIS: Readonly<Record<string, Partial<Outfit> & { also: string; alsoB?: string }>> = {
  sunday0: { also: "#f4e3c1", hat: "none", glasses: "none" },
  sunday1: { also: "#f4e3c1", hat: "none", lowA: "#4b4038", sleeve: "both", sleeveC: "#f4e3c1" },
  sunday2: { also: "#f4e3c1", topP: "stripes", hat: "bucket", hatA: "#f4e3c1", hatB: "#8a4f1c" },
  rattlers0: { also: "#1b1b1b", hat: "none", number: false, sleeve: "none", band: "wide", bandC: "#f4f4f2", glasses: "visor", glassC: "#f4f4f2", lowA: "#f4f4f2", lowB: "#b3261e" },
  rattlers2: { also: "#1b1b1b", top: "tank", number: false, hat: "none", band: "none" },
  watch0: { also: "#23252c", hat: "phones", hatA: "#d4f04a", hatB: "#d4f04a", glasses: "round", glassC: "#d4f04a", shoeB: "#d4f04a", sole: "#d4f04a" },
  light2: { also: "#f3ead2", number: false, topP: "plain", band: "none" },
  deep2: { also: "#e8f4ff", topP: "plain", band: "wide", bandC: "#ff7a59", shoeB: "#ff7a59" },
  screen0: { also: "#1b1e26", alsoB: ORCHID, hat: "none" },
  watch2: { also: "#23252c", hatA: "#ff8a2a", hatB: "#ff8a2a", glasses: "visor", glassC: "#ff8a2a", shoeB: "#ff8a2a", sole: "#ff8a2a" },
  deep0: { also: "#1b1e26", alsoB: TEAL, top: "tee", front: "none", sleeve: "left", sleeveC: TEAL, hatA: TEAL, hatB: "#e8f4ff" },
  hands0: { also: "#0f1f17", hat: "none", topP: "plain" },
  regulars1: { also: "#f4f4f2", hat: "beanie", hatA: "#d0342c", hatB: "#d0342c", band: "none", glasses: "shades", glassC: "#1b1e26", top: "vest", topP: "plain", number: true, low: "cargo" },
  screen1: { also: "#1b1e26", alsoB: ORCHID, bag: "yes", bagC: ORCHID },
  hands1: { also: "#0f1f17", hat: "none" },
  hands2: { also: "#0f1f17", topP: "plain", band: "none", hat: "capback", hatA: "#f4f4f2", hatB: "#1b1e26", sleeve: "right", sleeveC: "#f4f4f2" },
  light0: { also: "#f3ead2", number: false },
  regulars2: { also: "#f4f4f2", hat: "none", glasses: "round", glassC: "#f4f4f2", gloves: "both", gloveC: "#f4f4f2" },
  regulars0: { also: "#f4f4f2", hat: "cap", hatA: "#d4af37", hatB: "#101010", chain: "none", number: false },
  deep1: { also: "#1b1e26", alsoB: TEAL, top: "tank", hatA: TEAL, hatB: "#e8f4ff", glasses: "none", lowA: "#e8f4ff", lowB: TEAL },
  rattlers1: { also: "#1b1b1b", hat: "none", band: "wide", bandC: "#f4f4f2", socks: "high", sockC: "#f4f4f2" },
  screen2: { also: "#1b1e26", alsoB: ORCHID, hat: "none", top: "ltee", topP: "plain" },
  light1: { also: "#f3ead2", hat: "none" },
  watch1: { also: "#23252c", top: "vest", topP: "plain", hat: "none", wrist: "both", wristC: "#f4f4f2" },
};
/** Colors nobody minds, for whatever of his is too much like yours. */
export const PLAIN = ["#1b1e26", "#8b92a3", "#f4f4f2"] as const;
const HEX = /^#[0-9a-f]{6}$/i;

/** He in `main`, and whatever else he has on that is like your color in his second one (or, where that can't be: one of `seconds`, a plain one). */
export function leaveYours(o: Outfit, main: string, yours: string, seconds: readonly string[] = []): Outfit {
  // (A number, stripes, the edge of a hat: they have to show on it.)
  const second = [o.topB, ...seconds, ...PLAIN].find((c) => !alike(c, yours) && apart(c, main) > 105) ?? PLAIN[0];
  const worn: Record<string, unknown> = { ...o };
  for (const [k, v] of Object.entries(o)) if (typeof v === "string" && HEX.test(v) && alike(v, yours)) worn[k] = second;
  return { ...(worn as unknown as Outfit), topA: main, topB: second };
}

/** Everybody in a game of one on one. Nothing a man has on is your color, and he stays as near to his team's as that lets him. */
export function oneOutfits(man: Pick<OneMan, "team" | "player">, mine: Outfit, you: string): Record<string, Outfit | undefined> {
  const usual = gameOutfits(man.team.id, mine, you);
  const { also, alsoB, ...own } = HIS[man.player.id] ?? { also: "" };
  const place = man.team.players.findIndex((p) => p.id === man.player.id);
  const base = TEAM_OUTFITS[man.team.id]?.[place];
  if (!also || !base) return { [you]: mine, [man.player.id]: usual[man.player.id] };
  const o: Outfit = { ...base, ...own };
  const main = [o.topA, also, usual[man.player.id]?.topA ?? also].find((c) => !alike(c, mine.topA)) ?? also;
  return { [you]: mine, [man.player.id]: leaveYours(o, main, mine.topA, alsoB ? [alsoB] : []) };
}
