/**
 * Jump In — signature abilities. Who has one is decided by the franchise's
 * development traits (../traits.ts hasSignature: a Blue-Chip or Cornerstone
 * who has proven it on the field), never by his overall. Which one he gets is
 * picked here from his own ratings (never by name). Each is a small, fixed
 * edge in one spot of a down, the same for a person and the computer and for
 * both sides, so stars feel like stars without deciding games on their own.
 */
import { hasSignature } from "../traits";
import type { Player } from "../types";

export type Ability =
  | "cannon" | "dime" | "escape"
  | "ankle" | "truck"
  | "burner" | "jump" | "yac" | "route"
  | "anchor" | "wrecker" | "enforcer" | "lockdown" | "hawk";

export const ABILITY: Record<Ability, { name: string; note: string }> = {
  cannon: { name: "Cannon", note: "Throws it farther and faster, and deep balls stay on target." },
  dime: { name: "Dime", note: "Every throw is tighter to the spot." },
  escape: { name: "Escape artist", note: "Quicker in the pocket and no accuracy lost throwing on the move." },
  ankle: { name: "Ankle breaker", note: "Jukes fool more defenders and come back sooner." },
  truck: { name: "Bulldozer", note: "Lowering the shoulder breaks more tackles and he keeps his feet." },
  burner: { name: "Burner", note: "A step faster than his rating at full speed." },
  jump: { name: "Jump ball", note: "Wins more contested catches on balls with air under them." },
  yac: { name: "After the catch", note: "Keeps his speed through the catch and is harder to bring down." },
  route: { name: "Route artist", note: "Sharper breaks, so his man trails by more." },
  anchor: { name: "Anchor", note: "The man he blocks takes longer to get free." },
  wrecker: { name: "Game wrecker", note: "Beats his blocker sooner, pass or run." },
  enforcer: { name: "Enforcer", note: "Surer tackler, and trucking him doesn't work as well." },
  lockdown: { name: "Lockdown", note: "Sticks closer in man and wins more at the catch." },
  hawk: { name: "Ball hawk", note: "Breaks on throws sooner and catches more of the ones he reaches." },
};

const a = (p: Player, k: string, d = 60): number => (p.a as Record<string, number | undefined>)[k] ?? d;

/** His signature ability, or null if he hasn't earned one (or is a kicker). */
export function abilityOf(p: Player | undefined): Ability | null {
  if (!p || !hasSignature(p)) return null;
  switch (p.p) {
    case "QB": {
      const escape = a(p, "spd") - 70;
      const cannon = a(p, "thp") - 90;
      const dime = (a(p, "ths") + a(p, "thm")) / 2 - 93;
      return escape >= cannon && escape >= dime ? "escape" : cannon >= dime ? "cannon" : "dime";
    }
    case "RB":
      return a(p, "elu") + a(p, "agi") * 0.5 >= a(p, "pow") + a(p, "str") * 0.5 ? "ankle" : "truck";
    case "WR":
      if (p.ht >= 75) return "jump";
      if (a(p, "spd") >= 93) return "burner";
      if (a(p, "cit") >= 95) return "jump";
      if (a(p, "yac") >= 95) return "yac";
      return "route";
    case "TE":
      return a(p, "cit") >= 90 ? "jump" : "yac";
    case "OT":
    case "IOL":
      return "anchor";
    case "EDGE":
    case "IDL":
      return "wrecker";
    case "LB":
      return "enforcer";
    case "CB":
      return "lockdown";
    case "S":
      return "hawk";
    default:
      return null;
  }
}
