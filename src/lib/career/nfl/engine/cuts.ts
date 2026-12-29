import type { PlayResult } from "@/lib/rebuild/play/sim";
import type { FootballPos } from "../../contract";

/**
 * FOOTBALL CAREER, he plays the receiver: his own cuts, where coach drew nothing. The passer leads him by the speed of his legs and not by the short burst out of a CUT (the ball came down two or three
 * yards ahead of him: 52 of 100 caught), waits until he is out of his turn, and CUT pressed right as his stick turns is worth more, one pressed too early or too late less (sim.ts OWN_CUT). BB Players/GET-OPEN-CAREER.md.
 * Career only: nobody plays a receiver before the catch anywhere else. Turning it off is this one line.
 */
export const CUTS = { on: true };
/** (Pages on this PC can look at it early with ?cuts=1; that is not in the app people get.) */
const early = (): boolean => import.meta.env?.DEV === true && typeof window !== "undefined" && window.location.search.includes("cuts=1");
export const cutsOn = (): boolean => CUTS.on || early();

/**
 * What keeps his seasons where they were now that more is caught. Once he has had his share the passer goes through the others first, but a few throws without him and he was looked for again
 * (session.ts `forgotten`), so a big day never ended. From so many yards on, all of it `over` yards later: what he has had counts `much` more, and it takes `dry` more throws until the passer comes back to him.
 */
export const BIG = { WR: 75, TE: 40, over: 60, much: 1.5, dry: 6 };
export function bigDay(pos: FootballPos, me: string, played: readonly { result: PlayResult }[]): number {
  if (pos !== "WR" && pos !== "TE") return 0;
  const yds = played.reduce((s, x) => s + (x.result.kind === "pass" && x.result.target === me ? x.result.yards : 0), 0);
  return Math.max(0, Math.min(1, (yds - BIG[pos]) / BIG.over));
}
