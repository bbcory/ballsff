/** Jump In — the result of a down, slammed onto the field: bigger for the plays that deserve it. */
import type { PlayResult } from "@/lib/rebuild/play/sim";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { isBigPlay } from "./big-play";
import { bannerTone, headlineOf } from "./practice";

export { isBigPlay };

/** How a two-point try came out. */
export const tryWord = (r: PlayResult) => (r.defTd ? "Two the other way" : r.td ? "Two points" : "No good");

export function ResultBanner({ r, def, first, two, tail }: { /** New look: what else the one line says (who, how). */ tail?: string | undefined; /** This down was a try for two. */ two?: boolean | undefined; r: PlayResult; def?: boolean | undefined; /** The play moved the chains. */ first?: boolean | undefined }) {
  const big = isBigPlay(r) || !!two;
  // (New look: one slim line under the score, so the field and the men on it stay in sight.)
  if (arcadeOn())
    return (
      <div className="jp-strip">
        <span className={`jp-strip-word font-display uppercase ${bannerTone(r, def)}`}>{two ? tryWord(r) : headlineOf(r)}</span>
        {first && <span className="jp-strip-first">First down</span>}
        {tail && <span className="jp-strip-tail">{tail}</span>}
      </div>
    );
  return (
    <>
      <span className={`jump-slam jp-result font-display uppercase leading-none ${big ? "text-[3rem]" : "text-[1.7rem]"} ${bannerTone(r, def)}`}>{two ? tryWord(r) : headlineOf(r)}</span>
      {first && <span className="jump-chain jp-first-down">First down</span>}
    </>
  );
}
