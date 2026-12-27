/**
 * What a man of the Cage's one on one wears (lib/park/game/one.ts): his team's clothes (team-outfits.ts), and for the first eight what they are
 * remembered by from far away, with their hair and build (lib/park/game/one-looks.ts). Only here: with their teams they dress as the team does.
 */
import { alike, apart } from "@/lib/park/colors";
import type { OneMan } from "@/lib/park/game/one";
import { gameOutfits } from "./mine";
import { TEAM_OUTFITS } from "./team-outfits";
import type { Outfit } from "./wear";

/** `also`: his other colors on top, for somebody who comes in his first one. */
const HIS: Readonly<Record<string, Partial<Outfit> & { also: string }>> = {
  sunday0: { also: "#f4e3c1", hat: "none", glasses: "none" },
  sunday1: { also: "#f4e3c1", hat: "none", lowA: "#4b4038", sleeve: "both", sleeveC: "#f4e3c1" },
  sunday2: { also: "#f4e3c1", topP: "stripes", hat: "bucket", hatA: "#f4e3c1", hatB: "#8a4f1c" },
  rattlers0: { also: "#1b1b1b", hat: "none", number: false, sleeve: "none", band: "tie", bandC: "#f4f4f2", glasses: "visor", glassC: "#f4f4f2" },
  rattlers2: { also: "#1b1b1b", top: "tank", hat: "none", band: "none" },
  watch0: { also: "#23252c", hat: "phones", hatA: "#d4f04a", hatB: "#d4f04a", glasses: "round", glassC: "#d4f04a", shoeB: "#d4f04a", sole: "#d4f04a" },
  light2: { also: "#f3ead2", number: false, topP: "plain", band: "none" },
  deep2: { also: "#e8f4ff", topP: "plain", band: "wide", bandC: "#ff7a59", shoeB: "#ff7a59" },
};
/** Colors nobody minds, for whatever of his is too much like yours. */
const PLAIN = ["#1b1e26", "#8b92a3", "#f4f4f2"] as const;
const HEX = /^#[0-9a-f]{6}$/i;

/** Everybody in a game of one on one. Nothing a man has on is your color, and he stays as near to his team's as that lets him. */
export function oneOutfits(man: Pick<OneMan, "team" | "player">, mine: Outfit, you: string): Record<string, Outfit | undefined> {
  const usual = gameOutfits(man.team.id, mine, you);
  const { also, ...own } = HIS[man.player.id] ?? { also: "" };
  const place = man.team.players.findIndex((p) => p.id === man.player.id);
  const base = TEAM_OUTFITS[man.team.id]?.[place];
  if (!also || !base) return { [you]: mine, [man.player.id]: usual[man.player.id] };
  const o: Outfit = { ...base, ...own };
  const yours = (c: string) => alike(c, mine.topA);
  const main = [o.topA, also, usual[man.player.id]?.topA ?? also].find((c) => !yours(c)) ?? also;
  // (A number, stripes, the edge of a hat: they have to show on it.)
  const second = [o.topB, ...PLAIN].find((c) => !yours(c) && apart(c, main) > 105) ?? PLAIN[0];
  const worn: Record<string, unknown> = { ...o };
  for (const [k, v] of Object.entries(o)) if (typeof v === "string" && HEX.test(v) && yours(v)) worn[k] = second;
  return { [you]: mine, [man.player.id]: { ...(worn as unknown as Outfit), topA: main, topB: second } };
}
