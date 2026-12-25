/** Jump In — the result of a down, slammed onto the field: bigger for the plays that deserve it. */
import type { PlayResult } from "@/lib/rebuild/play/sim";
import { bannerTone, headlineOf } from "./practice";

/** A play worth the big type: a score, a turnover, a sack, or 15 yards and up. */
export function isBigPlay(r: PlayResult): boolean {
  return Boolean(r.td || r.defTd) || r.kind === "int" || r.kind === "fum" || r.kind === "sack" || ((r.kind === "pass" || r.kind === "run") && r.yards >= 15);
}

/** How a two-point try came out. */
const tryWord = (r: PlayResult) => (r.defTd ? "Two the other way" : r.td ? "Two points" : "No good");

export function ResultBanner({ r, def, first, two }: { /** This down was a try for two. */ two?: boolean | undefined; r: PlayResult; def?: boolean | undefined; /** The play moved the chains. */ first?: boolean | undefined }) {
  const big = isBigPlay(r) || !!two;
  return (
    <>
      <span className={`jump-slam jp-result font-display uppercase leading-none ${big ? "text-[3rem]" : "text-[1.7rem]"} ${bannerTone(r, def)}`}>{two ? tryWord(r) : headlineOf(r)}</span>
      {first && <span className="jump-chain jp-first-down">First down</span>}
    </>
  );
}
