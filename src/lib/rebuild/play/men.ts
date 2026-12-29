/**
 * His own men per formation (Cory, Dec 29, 2026: "both now"): who stands where in the game you play against the computer, in the new look. I-form has a fullback where the third receiver was, two tight
 * ends a second one, and in any formation he can put another man in one of the five spots (`save.men`). Ranked, online, Park, the career, simmed games and the old look never see this file's work. Pure.
 */
import { arcadeOn } from "../arcade";
import { isActive, type Lineup } from "../depth";
import { blocks, fullbacks } from "../formations";
import type { OffScheme } from "../schemes";
import type { Player } from "../types";
import type { FormId, Slot } from "./design";

export type Men = Partial<Record<FormId, Partial<Record<Slot, Player>>>>;
/** What he picked, by id. */
export type Picks = Partial<Record<string, Partial<Record<string, string>>>>;

/** A lead blocker comes with a run-up: worth so many points of run blocking. */
const LEAD = 12;
/** Turning it off is this one line. */
export const FORMATIONS = { on: true };
export const formationsOn = (): boolean => FORMATIONS.on && arcadeOn();

/** The men of every formation that differ from the lineup's own. */
export function menOf(l: Lineup, roster: Player[], picks: Picks = {}, fullback?: string): Men {
  const byId = new Map(roster.map((p) => [p.id, p])), out: Men = {};
  const can = fullbacks(roster, l), fb = can.find((p) => p.id === fullback) ?? can[0];
  // (A back has no number for run blocking: how well he blocks at all stands in for it.)
  if (fb) out.iform = { SLOT: fb.a.rbk === undefined ? { ...fb, a: { ...fb.a, rbk: Math.round(blocks(fb)) + LEAD } } : fb };
  const second = l.TE[1] ?? can.find((p) => p.p === "TE");
  if (second) out.twote = { SLOT: second };
  for (const [form, spots] of Object.entries(picks) as [FormId, Partial<Record<Slot, string>>][]) {
    // (Nobody stands in two places: a pick who is already out there in this formation doesn't count.)
    const here: Record<Slot, Player | undefined> = { WR1: l.WR[0], WR2: l.WR[1], SLOT: out[form]?.SLOT ?? l.WR[2] ?? l.TE[1], TE: l.TE[0], RB: l.RB[0] };
    for (const [slot, id] of Object.entries(spots) as [Slot, string][]) {
      const p = byId.get(id);
      if (!p || !isActive(p) || p.id === l.QB.id || (Object.keys(here) as Slot[]).some((s) => s !== slot && here[s]?.id === p.id)) continue;
      here[slot] = p;
      out[form] = { ...out[form], [slot]: p };
    }
  }
  return out;
}
/** Does the computer's team line up like that? Those whose scheme lives on it. */
export const runsForms = (o: OffScheme | undefined): boolean => o === "pro" || o === "power" || o === "te" || o === "multi" || o === "inside";
